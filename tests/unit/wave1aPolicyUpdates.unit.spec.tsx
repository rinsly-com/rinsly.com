// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { PayloadRequest } from 'payload'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Button: ({ children, ...props }: { children: React.ReactNode } & Record<string, unknown>) => (
    <button {...props}>{children}</button>
  ),
  Buttons: () => null,
  Icon: () => <span aria-hidden="true" />,
  Turnstile: () => null,
  turnstileHeaders: () => ({}),
  Section: ({ children, ...props }: { children: React.ReactNode } & Record<string, unknown>) => (
    <section {...props}>{children}</section>
  ),
  SectionHeading: ({ header }: { header?: { title?: string | null } }) =>
    header?.title ? <h2>{header.title}</h2> : null,
}))

vi.mock('@/lib/bindings', () => ({
  getRuntime: () =>
    Promise.resolve({
      env: {},
      waitUntil: (task: Promise<unknown>) => {
        void task.catch(() => undefined)
      },
    }),
}))

import { Contact } from '@/components/custom/Contact'
import { BUROJAZZ_QUOTE_NL, LiveProof, LIVE_PROOF_SITES } from '@/components/custom/product/LiveProof'
import { TrustBar } from '@/components/custom/product/TrustBar'
import { RevenueCalculator } from '@/components/custom/RevenueCalculator'
import { OfferteForm } from '@/components/OfferteForm'
import { offerteHandler } from '@/endpoints/offerte'
import { appendCallbackNote, formatCallbackNote } from '@/lib/callbackRequest'
import { partnerFormCopyV33 } from '@/lib/partnerLadder'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

function makeOfferteRequest(body: unknown) {
  const create = vi.fn((_input: { collection: string; data: Record<string, unknown> }) => Promise.resolve({ id: 1 }))
  const sendEmail = vi.fn((_mail: { text: string; subject: string }) => Promise.resolve(undefined))
  const req = {
    json: () => Promise.resolve(body),
    headers: new Headers(),
    payload: {
      create,
      sendEmail,
      logger: { error: vi.fn() },
    },
  } as unknown as PayloadRequest
  return { req, create, sendEmail }
}

describe('Policy 1: live proof on rinsly.com (Buro J.A.Z.Z. + Up2Brand)', () => {
  it('lists Buro J.A.Z.Z. and Up2Brand with verified HTTPS URLs', () => {
    expect(LIVE_PROOF_SITES.map((s) => s.url)).toEqual(['https://burojazz.nl', 'https://up2brand.com'])
    expect(LIVE_PROOF_SITES.map((s) => s.name)).toEqual(['Buro J.A.Z.Z.', 'Up2Brand'])
  })

  it.each(['nl', 'en'] as const)('renders Buro J.A.Z.Z. and Up2Brand links via LiveProof and TrustBar (%s)', (locale) => {
    const html = renderToStaticMarkup(
      <TrustBar locale={locale} items={[{ id: 't1', text: 'Trust line' }]} />,
    )
    expect(html).toContain('https://burojazz.nl')
    expect(html).toContain('https://up2brand.com')
    expect(html).toContain('Buro J.A.Z.Z.')
    expect(html).toContain('Up2Brand')
    expect(html).toContain('rel="noopener noreferrer"')

    const standalone = renderToStaticMarkup(<LiveProof locale={locale} />)
    expect(standalone).toContain('burojazz.nl')
    expect(standalone).toContain('up2brand.com')
  })
})

describe('Buro J.A.Z.Z. testimonial from Egbert de Boer', () => {
  const VERBATIM_NL =
    'Wij zijn als Buro J.A.Z.Z. zeer tevreden over de dienstverlening van Rinsly. Rinsly heeft onze website professioneel geprogrammeerd en succesvol gelanceerd, waarbij er gedurende het hele traject sprake was van korte lijnen, prettig overleg en een goede samenwerking. Zowel het persoonlijke contact als het technische eindresultaat hebben onze verwachtingen volledig waargemaakt.'

  it('renders the verbatim Dutch quote on /nl with his role', () => {
    expect(BUROJAZZ_QUOTE_NL).toBe(VERBATIM_NL)
    const html = renderToStaticMarkup(<LiveProof locale="nl" />)
    expect(html).toContain(VERBATIM_NL)
    expect(html).toContain('Egbert de Boer')
    expect(html).toContain('Bestuurder Buro J.A.Z.Z.')
    expect(html).not.toContain('translated from Dutch')
  })

  it('renders the English translation on /en, attributed and marked as translated', () => {
    const html = renderToStaticMarkup(<LiveProof locale="en" />)
    expect(html).toContain('As Buro J.A.Z.Z., we are very satisfied with the service Rinsly provided.')
    expect(html).toContain('Egbert de Boer')
    expect(html).toContain('Director at Buro J.A.Z.Z.')
    expect(html).toContain('(translated from Dutch)')
    expect(html).not.toContain(VERBATIM_NL)
  })

  it('shows no quote for Up2Brand', () => {
    expect(LIVE_PROOF_SITES.find((s) => s.id === 'up2brand')?.testimonial).toBeUndefined()
    for (const locale of ['nl', 'en'] as const) {
      const html = renderToStaticMarkup(<LiveProof locale={locale} />)
      expect(html.match(/data-testimonial/g)).toHaveLength(1)
    }
  })
})

describe('Policy 2: callback request option and zero raw Rinsly phone number', () => {
  it('Contact strips phone items so no raw phone number or tel: link renders', () => {
    for (const locale of ['nl', 'en'] as const) {
      const html = renderToStaticMarkup(
        <Contact
          blockType="contact"
          locale={locale}
          header={{ title: 'Contact' }}
          items={[
            { id: '1', kind: 'email', label: 'E-mail', value: 'contact@rinsly.com' },
            { id: '2', kind: 'phone', label: 'Telefoon', value: '+31 6 24118912' },
          ]}
        />,
      )
      expect(html).toContain('contact@rinsly.com')
      expect(html).not.toContain('+31 6 24118912')
      expect(html).not.toContain('24118912')
      expect(html).not.toContain('href="tel:')
    }
  })

  it('OfferteForm toggles callback phone and preferred time window and submits them to /api/offerte', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITEKEY', '')
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)

    render(<OfferteForm locale="nl" />)
    fireEvent.click(screen.getByText('Ik wil een website'))

    fireEvent.change(screen.getByLabelText('Bedrijf'), { target: { value: 'Salon Nova' } })
    fireEvent.change(screen.getByLabelText('Contactpersoon'), { target: { value: 'Sam' } })
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'sam@salonnova.nl' } })

    expect(screen.queryByLabelText(/Telefoonnummer/)).toBeNull()
    fireEvent.click(screen.getByLabelText('Bel mij terug'))

    const phoneInput = screen.getByLabelText(/Telefoonnummer/)
    fireEvent.change(phoneInput, { target: { value: '06-12345678' } })
    const windowSelect = screen.getByLabelText(/Voorkeurstijd/)
    fireEvent.change(windowSelect, { target: { value: 'morning' } })

    fireEvent.click(screen.getByText('Volgende'))
    fireEvent.click(screen.getByText('One-pager'))
    fireEvent.click(screen.getByText('Volgende'))
    fireEvent.click(screen.getByText('Volgende'))

    expect(screen.getByText(/06-12345678/)).toBeTruthy()
    const b2bBox = document.getElementById('offerte-b2b')
    if (!b2bBox) throw new Error('missing b2b checkbox')
    fireEvent.click(b2bBox)
    fireEvent.click(screen.getByText('Aanvraag versturen'))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    const init = fetchMock.mock.calls[0]?.[1]
    const payload = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown>
    expect(payload.callbackRequested).toBe(true)
    expect(payload.callbackPhone).toBe('06-12345678')
    expect(payload.callbackWindow).toBe('morning')
  })

  it('/api/offerte appends structured callback details to bericht and sales email without DB schema changes', async () => {
    const { req, create, sendEmail } = makeOfferteRequest({
      bedrijf: 'Salon Nova',
      naam: 'Sam',
      email: 'sam@salonnova.nl',
      subscription: 'onepager',
      bericht: 'Graag een voorstel.',
      callbackRequested: true,
      callbackPhone: '06-12345678\r\nInjected',
      callbackWindow: 'afternoon',
      b2bConfirmed: true,
    })

    const res = await offerteHandler(req)
    expect(res.status).toBe(200)
    const stored = create.mock.calls[0][0].data
    expect(stored.bericht).toContain('Graag een voorstel.')
    expect(stored.bericht).toContain('Terugbelverzoek: ja')
    expect(stored.bericht).toContain('06-12345678Injected')
    expect(stored.bericht).toContain('middag')

    await vi.waitFor(() => {
      expect(sendEmail).toHaveBeenCalledTimes(1)
    })
    expect(sendEmail.mock.calls[0][0].text).toContain('Terugbelverzoek: ja')
    expect(sendEmail.mock.calls[0][0].text).toContain('06-12345678Injected')
  })

  it('/api/offerte rejects oversized callbackPhone with 422', async () => {
    const { req, create } = makeOfferteRequest({
      bedrijf: 'Salon Nova',
      naam: 'Sam',
      email: 'sam@salonnova.nl',
      subscription: 'care',
      callbackRequested: true,
      callbackPhone: '9'.repeat(201),
      callbackWindow: 'any',
      b2bConfirmed: true,
    })
    const res = await offerteHandler(req)
    expect(res.status).toBe(422)
    expect(create).not.toHaveBeenCalled()
  })

  it('formatCallbackNote and appendCallbackNote handle disabled and enabled states', () => {
    expect(formatCallbackNote({ requested: false, phone: '06-1', window: 'any' })).toBe('')
    const note = formatCallbackNote({ requested: true, phone: '', window: 'any' })
    expect(note).toContain('Terugbelverzoek: ja')
    expect(appendCallbackNote('', note)).toBe(note)
  })
})

describe('Partner offer: no build referral fee (Yaron, 24 Dec 2026)', () => {
  const referral = /5[–-]10%|doorverwijsvergoeding|referral/i
  const setupB =
    /eigen factuur en koopt|own invoice and buy|Je kiest ook hoe het gefactureerd wordt|You also choose how it is invoiced/i

  it.each(['nl', 'en'] as const)('RevenueCalculator shows no build referral fee note (%s)', (locale) => {
    const html = renderToStaticMarkup(<RevenueCalculator locale={locale} title="Calc" />)
    expect(html).not.toMatch(referral)
    expect(html).not.toMatch(/Partner One-pager/i)
  })

  it('the /partner aside keeps the v3.3 ladder and the design-tool note, without the referral fee', () => {
    for (const locale of ['nl', 'en'] as const) {
      const copy = JSON.stringify(partnerFormCopyV33(locale))
      expect(copy).not.toMatch(referral)
      expect(copy).toContain(locale === 'nl' ? 'Basis 10%' : 'Base 10%')
      expect(copy).toContain(locale === 'nl' ? 'tool is aan jullie' : 'tool is up to you')
    }
  })

  it('/partner and /en/partner render no referral block and say Rinsly invoices the client', () => {
    const page = readFileSync(resolve(process.cwd(), 'src/app/(frontend)/[locale]/partner/page.tsx'), 'utf8')
    expect(page).not.toMatch(referral)
    expect(page).not.toMatch(setupB)
    expect(page).toContain('Wij factureren de klant en betalen jou uit zodra die betaald heeft, op zijn eigen factuurritme.')
    expect(page).toContain('We bill the client and pay you once they have paid, on their own billing rhythm.')
  })

  it('scripts/seed.ts partner copy has no build referral fee', () => {
    const seed = readFileSync(resolve(process.cwd(), 'scripts/seed.ts'), 'utf8')
    expect(seed).not.toMatch(referral)
    expect(seed).not.toContain('Bouwkosten en meerwerk worden niet gedeeld')
    expect(seed).not.toContain('Build fees and meerwerk are not shared')
    // The /partnerprogramma FAQ "Wat kost het mij?" uses the live wording (audit SM-C06).
    expect(seed.replace('Eenmalige bouwkosten en meerwerk worden niet gedeeld.', '')).not.toContain('worden niet gedeeld')
    expect(seed.replace('One-off build fees and extra work are not shared.', '')).not.toContain('are not shared')
    expect(seed).toContain("'Vier pakketten', 'Four plans'")
  })
})

describe('Policy 4: One-pager backups include point-in-time restore in plain language', () => {
  it('scripts/seed.ts includes One-pager with plain-language point-in-time restore and no D1 Time Travel jargon in marketing/pricing copy', () => {
    const seed = readFileSync(resolve(process.cwd(), 'scripts/seed.ts'), 'utf8')
    const legalStart = seed.indexOf('const privacyNodes:')
    expect(legalStart).toBeGreaterThan(0)
    const marketingSeed = seed.slice(0, legalStart)
    expect(marketingSeed).toContain("name: 'One-pager'")
    expect(marketingSeed).toContain('€19,95')
    const onePagerTier = marketingSeed.slice(marketingSeed.indexOf("name: 'One-pager'"), marketingSeed.indexOf("name: 'Care'"))
    expect(onePagerTier).toContain('inhoud terugzetten naar een eerder moment')
    expect(onePagerTier).toContain('restore content to an earlier moment')
    expect(marketingSeed).not.toContain('D1 Time Travel')
    expect(marketingSeed).not.toContain('vanaf Care, zonder onderscheid')
    expect(marketingSeed).not.toContain('from Care up, with no distinction')
  })
})

describe('Seeded pricing after retiring Managed', () => {
  const seed = readFileSync(resolve(process.cwd(), 'scripts/seed.ts'), 'utf8')
  const tier = (start: string, end: string) => seed.slice(seed.indexOf(start), seed.indexOf(end))

  it('keeps the former Managed inclusions in Growth: 1 hr/mo changes and a dedicated contact (NL & EN)', () => {
    const growth = tier("name: 'Growth'", "name: t(locale, 'Op maat'")
    expect(growth).toContain('Alles uit Care')
    expect(growth).toContain("'Tot 1 uur/mnd wijzigingen', 'Up to 1 hr/mo changes'")
    expect(growth).toContain("'Eén vast aanspreekpunt', 'One dedicated point of contact'")
  })

  it('marks Care as the single recommended plan with the Aanbevolen/Recommended badge', () => {
    const care = tier("name: 'Care'", "name: 'Growth'")
    expect(care).toContain('recommended: true')
    expect(care).toContain("badge: t(locale, 'Aanbevolen', 'Recommended')")
    const marketingSeed = seed.slice(0, seed.indexOf('const privacyNodes:'))
    expect(marketingSeed.match(/recommended: true/g)).toHaveLength(1)
  })
})

