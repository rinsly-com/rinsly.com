// @vitest-environment jsdom

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act, type ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'

import type { ContestEntryBlock } from '@/payload-types'
import { ContestEntryForm } from '@/components/contest/ContestEntryForm'

const turnstile = vi.hoisted(() => ({
  props: null as null | { action: string; onToken: (token: string | null) => void },
}))

vi.mock('@rinsly-com/site-core/ui', () => ({
  Turnstile: (props: { action: string; onToken: (token: string | null) => void }) => {
    turnstile.props = props
    return <div data-testid="turnstile-widget" data-action={props.action} />
  },
  turnstileHeaders: (token: string | null) => (token ? { 'cf-turnstile-response': token } : {}),
  Section: ({ children }: { children?: React.ReactNode }) => <section>{children}</section>,
  SectionHeading: ({ header }: { header: { title?: string } }) => <h2>{header.title}</h2>,
}))

const P = '[PLACEHOLDER]'
const block = {
  blockType: 'contestEntry',
  title: `${P} titel`,
  labels: {
    email: `${P} email`,
    emailPlaceholder: 'naam@jouwbedrijf.nl',
    kvkNummer: `${P} kvk`,
    kvkNummerPlaceholder: '12345678',
    kvkNummerHelper: `${P} 8 cijfers <!-- 13 Dec: Lawyer -->`,
    website: `${P} website`,
    websitePlaceholder: 'https://www.jouwbedrijf.nl',
  },
  boxes: {
    terms: `${P} akkoord met de {link}. <!-- 13 Dec: Lawyer -->`,
    termsLinkLabel: 'voorwaarden-link',
    publicity: `${P} winnaar genoemd, zie {link}.`,
    publicityLinkLabel: 'publiciteit-link',
  },
  privacyLine: `${P} privacy, lees de {link}.`,
  privacyLineLinkLabel: 'privacy-link',
  declineNote: `${P} weigeren`,
  submitLabel: `${P} doe mee`,
  errors: {
    emailRequired: `${P} vul je e-mail in`,
    emailInvalid: `${P} e-mail klopt niet`,
    kvkRequired: `${P} vul je KvK in`,
    kvkFormat: `${P} KvK is 8 cijfers`,
    websiteRequired: `${P} vul je website in`,
    websiteInvalid: `${P} website klopt niet`,
    termsRequired: `${P} vink de voorwaarden aan`,
    publicityRequired: `${P} vink vakje 2 aan`,
  },
  messages: {
    missing: `${P} ontbreekt`,
    successTitle: `${P} ontvangen`,
    successText: `${P} bedankt`,
    verifySent: { title: `${P} kijk in uw e-mail`, text: `${P} we stuurden een link`, noMail: `${P} geen mail? contact@rinsly.com` },
    verified: { title: `${P} bevestigd`, text: `${P} dank u` },
    verifyExpired: { title: `${P} niet geldig`, text: `${P} verlopen` },
    verifyConfirm: { title: `${P} bevestigen`, text: `${P} klik`, confirmLabel: `${P} knop` },
    error: `${P} fout`,
    notYetOpen: `${P} opent op [datum uit CMS]`,
    closed: `${P} gesloten`,
    rateLimited: `${P} te vaak`,
  },
  share: { title: `${P} tip een bedrijf`, text: `${P} deel`, buttonLabel: `${P} deel de link`, shareText: `${P} doe mee`, copyLabel: `${P} kopieer`, copiedLabel: `${P} gekopieerd` },
  organiser: `${P} organisator`,
} as unknown as ContestEntryBlock

const roots: Root[] = []
function hydrate(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  container.innerHTML = renderToString(ui)
  let root!: Root
  act(() => {
    root = hydrateRoot(container, ui)
  })
  roots.push(root)
  return container
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-02-01T10:00:00.000Z')) // inside the window
})

afterEach(() => {
  vi.useRealTimers()
  for (const root of roots) root.unmount()
  roots.length = 0
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

const fill = (id: string, value: string) => {
  const el = document.getElementById(id)
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement))
    throw new Error(`missing ${id}`)
  fireEvent.change(el, { target: { value } })
}

describe('ContestEntryForm', () => {
  it('renders the three agreed fields with placeholders, two unticked boxes, "Doe mee" and the privacy line under it', () => {
    const container = hydrate(<ContestEntryForm {...block} locale="nl" />)
    const inputs = [
      ...container.querySelectorAll('input:not([type="checkbox"]):not([type="hidden"]), textarea'),
    ]
    expect(inputs.map((el) => el.getAttribute('name'))).toEqual(['homepage', 'email', 'kvkNummer', 'website'])
    expect(inputs.slice(1).map((el) => el.getAttribute('placeholder'))).toEqual([
      'naam@jouwbedrijf.nl',
      '12345678',
      'https://www.jouwbedrijf.nl',
    ])
    expect(container.querySelector('textarea')).toBeNull()
    expect(container.querySelector('input[type="tel"]')).toBeNull()
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(2)
    for (const box of boxes) expect(box.getAttribute('aria-checked')).toBe('false')

    const submit = screen.getByRole('button', { name: `${P} doe mee` })
    const line = screen.getByTestId('contest-privacy-line')
    expect(submit.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(line.textContent).toBe(`${P} privacy, lees de privacy-link.`)
    expect(container.textContent).toContain(`${P} weigeren`)
  })

  it('renders the Turnstile widget (action actie-inzending) and sends its token as cf-turnstile-response', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(screen.getByTestId('turnstile-widget').getAttribute('data-action')).toBe('actie-inzending')
    act(() => {
      turnstile.props?.onToken('tok-1')
    })
    fill('contest-email', 'ada@bakkerij.nl')
    fill('contest-kvkNummer', '12345678')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: P + ' doe mee' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    const init = fetchMock.mock.calls[0]?.[1]
    expect((init?.headers as Record<string, string>)['cf-turnstile-response']).toBe('tok-1')
    // The token travels only in the header, never in the JSON body.
    expect(String(init?.body)).not.toContain('tok-1')
  })

  it('never renders editorial markers from the CMS (Lawyer A9)', () => {
    const container = hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(container.innerHTML).not.toContain('13 Dec: Lawyer')
    expect(container.innerHTML).not.toContain('&lt;!--')
    expect(document.getElementById('contest-kvkNummer-help')?.textContent).toBe(`${P} 8 cijfers`)
  })

  it('puts the box links inline at {link} (terms page) and the privacy-line link on the privacy page', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(screen.getByRole('link', { name: 'voorwaarden-link' }).getAttribute('href')).toBe(
      '/nl/prijsvraag/actievoorwaarden',
    )
    expect(screen.getByRole('link', { name: 'publiciteit-link' }).getAttribute('href')).toBe(
      '/nl/prijsvraag/actievoorwaarden',
    )
    expect(screen.getByRole('link', { name: 'privacy-link' }).getAttribute('href')).toBe(
      '/nl/prijsvraag/privacy',
    )
  })

  it('the EN form links to the EN terms and privacy pages', () => {
    hydrate(<ContestEntryForm {...block} locale="en" />)
    expect(screen.getByRole('link', { name: 'voorwaarden-link' }).getAttribute('href')).toBe(
      '/en/contest/terms',
    )
    expect(screen.getByRole('link', { name: 'privacy-link' }).getAttribute('href')).toBe(
      '/en/contest/privacy',
    )
  })

  it('shows the CMS error text at each field on submit, linked with aria-describedby', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    fill('contest-email', 'geen-mail')
    fill('contest-kvkNummer', '1234')
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByTestId('contest-email-error').textContent).toBe(`${P} e-mail klopt niet`)
    expect(screen.getByTestId('contest-kvkNummer-error').textContent).toBe(`${P} KvK is 8 cijfers`)
    expect(screen.getByTestId('contest-website-error').textContent).toBe(`${P} vul je website in`)
    expect(screen.getByTestId('contest-terms-error').textContent).toBe(`${P} vink de voorwaarden aan`)
    expect(screen.getByTestId('contest-publicityAcknowledged-error').textContent).toBe(`${P} vink vakje 2 aan`)
    expect(document.getElementById('contest-kvkNummer')?.getAttribute('aria-describedby')).toBe(
      'contest-kvkNummer-help contest-kvkNummer-error',
    )
    expect(document.getElementById('contest-email')?.getAttribute('aria-invalid')).toBe('true')
  })

  it('falls back to the general missing text when the CMS has no field error text', () => {
    vi.stubGlobal('fetch', vi.fn())
    const bare = { ...block, errors: {} } as unknown as ContestEntryBlock
    hydrate(<ContestEntryForm {...bare} locale="nl" />)
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    expect(screen.getByTestId('contest-email-error').textContent).toBe(`${P} ontbreekt`)
  })

  it('maps a server 422 errors map onto the fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({ ok: false, error: 'validation', fields: ['email'], errors: { email: 'emailInvalid', evil: '<b>' } }),
            { status: 422 },
          ),
        ),
      ),
    )
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    fill('contest-email', 'ada@bakkerij.nl')
    fill('contest-kvkNummer', '12345678')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    await waitFor(() => {
      expect(screen.getByTestId('contest-email-error').textContent).toBe(`${P} e-mail klopt niet`)
    })
    expect(screen.queryByTestId('contest-website-error')).toBeNull()
  })

  it('"Tip een bedrijf" only shares the plain page link: no query, no hash, nothing posted', async () => {
    window.history.replaceState(null, '', '/nl/prijsvraag?utm_source=x#inzending')
    const fetchMock = vi.fn()
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('fetch', fetchMock)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    fireEvent.click(screen.getByTestId('contest-share-button'))
    await waitFor(() => {
      expect(screen.getByTestId('contest-copied').textContent).toBe(`${P} gekopieerd`)
    })
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/nl/prijsvraag`)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('uses Web Share with the share text when the browser has it', async () => {
    window.history.replaceState(null, '', '/en/contest?ref=abc')
    const share = vi.fn((_data: ShareData) => Promise.resolve())
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    hydrate(<ContestEntryForm {...block} locale="en" />)
    fireEvent.click(screen.getByTestId('contest-share-button'))
    await waitFor(() => {
      expect(share).toHaveBeenCalledWith({ url: `${window.location.origin}/en/contest`, text: `${P} doe mee` })
    })
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
  })

  it('before 12 Jan the form is already open (Yaron 13 Dec 01:49), no opening text', () => {
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'))
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(screen.getByTestId('contest-form')).toBeTruthy()
    expect(screen.queryByTestId('contest-notYetOpen')).toBeNull()
    expect(document.body.textContent).not.toContain(`${P} opent op [datum uit CMS]`)
  })

  it('after the window: the form is replaced by the CMS closed text', () => {
    vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z'))
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(screen.getByTestId('contest-closed').textContent).toContain(`${P} gesloten`)
    expect(screen.queryByTestId('contest-form')).toBeNull()
  })

  it('does not post until every required field and box is done', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(`${P} ontbreekt`)
  })

  it('posts the entry with the locale and shows the CMS success text', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="en" />)
    fill('contest-email', 'ada@bakkerij.nl')
    fill('contest-kvkNummer', '12345678')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    await waitFor(() => {
      expect(screen.getByText(`${P} kijk in uw e-mail`)).toBeTruthy()
    })
    // M-2: the success view tells the entrant where to turn when no mail arrives.
    expect(screen.getByTestId('contest-no-mail').textContent).toBe(`${P} geen mail? contact@rinsly.com`)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/actie-inzending')
    expect(JSON.parse(init.body as string)).toMatchObject({
      terms: true,
      publicityAcknowledged: true,
      locale: 'en',
      homepage: '',
    })
  })

  it('shows no "no mail" line when the CMS field is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))),
    )
    const empty = {
      ...block,
      messages: { ...block.messages, verifySent: { title: `${P} kijk in uw e-mail`, text: `${P} we stuurden een link` } },
    } as unknown as ContestEntryBlock
    hydrate(<ContestEntryForm {...empty} locale="nl" />)
    fill('contest-email', 'ada@bakkerij.nl')
    fill('contest-kvkNummer', '12345678')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    await waitFor(() => {
      expect(screen.getByText(`${P} kijk in uw e-mail`)).toBeTruthy()
    })
    expect(screen.queryByTestId('contest-no-mail')).toBeNull()
  })

  it('shows the CMS closed text when the server says the entries are closed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ ok: false, error: 'closed' }), { status: 404 }),
        ),
      ),
    )
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    fill('contest-email', 'ada@bakkerij.nl')
    fill('contest-kvkNummer', '12345678')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: `${P} doe mee` }))
    await waitFor(() => {
      expect(screen.getByText(`${P} gesloten`)).toBeTruthy()
    })
  })
})
