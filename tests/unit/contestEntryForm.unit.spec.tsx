// @vitest-environment jsdom

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { readFileSync } from 'node:fs'
import { act, type ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'

import type { ContestEntryBlock } from '@/payload-types'
import { ContestEntryForm } from '@/components/contest/ContestEntryForm'
import { ContestEnterButton } from '@/components/contest/ContestEnterButton'
import { ContestEntriesFlagProvider } from '@/components/contest/ContestEntriesFlag'
import { contestRenderers } from '@/components/contest/renderers'
import { CONTEST_ENTRY_EVENT } from '@/components/contest/contestEntryOpen'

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
  entriesOpen: true,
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
    verifySent: {
      title: `${P} kijk in uw e-mail`,
      text: `${P} we stuurden een link`,
      noMail: `${P} geen mail? contact@rinsly.com`,
    },
    verified: { title: `${P} bevestigd`, text: `${P} dank u` },
    verifyExpired: { title: `${P} niet geldig`, text: `${P} verlopen` },
    verifyConfirm: { title: `${P} bevestigen`, text: `${P} klik`, confirmLabel: `${P} knop` },
    error: `${P} fout`,
    notYetOpen: `${P} opent op [datum uit CMS]`,
    closed: `${P} gesloten`,
    rateLimited: `${P} te vaak`,
  },
  share: {
    title: `${P} tip een bedrijf`,
    text: `${P} deel`,
    buttonLabel: `${P} deel de link`,
    shareText: `${P} doe mee`,
    copyLabel: `${P} kopieer`,
    copiedLabel: `${P} gekopieerd`,
  },
  organiser: `${P} organisator`,
} as unknown as ContestEntryBlock & { entriesOpen?: boolean }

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

const openDialog = () => {
  act(() => {
    window.dispatchEvent(new Event(CONTEST_ENTRY_EVENT))
  })
}

const next = (locale: 'nl' | 'en' = 'nl') => {
  fireEvent.click(screen.getByRole('button', { name: locale === 'en' ? 'Next' : 'Volgende' }))
}

const toLastStep = (locale: 'nl' | 'en') => {
  openDialog()
  fill('contest-email', 'ada@bakkerij.nl')
  next(locale)
  fill('contest-kvkNummer', '1234 5678')
  next(locale)
}

const finishLastStep = () => {
  fill('contest-website', 'bakkerij.nl')
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
  fireEvent.click(screen.getByRole('button', { name: P + ' doe mee' }))
}

describe('admin live preview gets the entries flag as a boolean from the server (Bugbot 4933247118)', () => {
  // PreviewShell is a client module and spreads the same contestRenderers: no env there, so the
  // flag arrives through ContestEntriesFlagProvider (template.tsx), like the KvK flag.
  const preview = (open: boolean | undefined) => {
    const { entriesOpen: _fromBlock, ...cmsBlock } = block
    const node = contestRenderers['contestEntry'](cmsBlock, 'nl')
    return open === undefined ? (
      <>{node}</>
    ) : (
      <ContestEntriesFlagProvider open={open}>{node}</ContestEntriesFlagProvider>
    )
  }

  it('server value true: the preview dialog is open for entries (the wizard, not the closed view)', () => {
    hydrate(preview(true))
    openDialog()
    expect(screen.getByRole('heading', { name: 'Wat is je e-mailadres?' })).toBeTruthy()
    expect(screen.queryByTestId('contest-closed')).toBeNull()
  })

  it.each([
    ['server value false', false],
    ['no provider (unset)', undefined],
  ])('%s: the preview dialog shows the closed view, no fields', (_name, open) => {
    hydrate(preview(open))
    openDialog()
    expect(screen.getByTestId('contest-closed').getAttribute('data-gate')).toBe('soon')
    expect(document.getElementById('contest-email')).toBeNull()
  })

  it('the client ignores process.env: the env says true, there is no provider, it stays closed', () => {
    vi.stubEnv('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', 'true')
    hydrate(preview(undefined))
    openDialog()
    expect(screen.getByTestId('contest-closed')).toBeTruthy()
    vi.unstubAllEnvs()
  })

  it('wiring: the renderer reads no env, template.tsx hands the boolean down, PreviewShell uses the shared renderers', () => {
    const renderers = readFileSync('src/components/contest/renderers.tsx', 'utf8')
    expect(renderers).not.toMatch(/contestWoerden|process\.env|contestEntriesOpen/)
    const template = readFileSync('src/app/(frontend)/[locale]/template.tsx', 'utf8')
    expect(template).toContain('<ContestEntriesFlagProvider open={contestEntriesOpen()}>')
    expect(readFileSync('src/components/PreviewShell.tsx', 'utf8')).toContain('...contestRenderers')
    expect(readFileSync('src/components/contest/ContestEntriesFlag.tsx', 'utf8')).not.toMatch(
      /process\.env|NEXT_PUBLIC/,
    )
  })
})

describe('ContestEntryForm (wizard #182 on the #183 backend)', () => {
  it('stays closed on the page, then walks e-mail, KvK, and the website with two unticked boxes', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(document.getElementById('contest-email')).toBeNull()
    expect(document.body.textContent).not.toContain('Wat is je e-mailadres?')

    openDialog()
    expect(screen.getByRole('heading', { name: 'Wat is je e-mailadres?' })).toBeTruthy()
    expect(document.getElementById('contest-email')?.getAttribute('placeholder')).toBe(
      'naam@jouwbedrijf.nl',
    )
    expect(document.getElementById('contest-kvkNummer')).toBeNull()

    fill('contest-email', 'ada@bakkerij.nl')
    next()
    const kvk = document.getElementById('contest-kvkNummer')
    expect(kvk?.getAttribute('inputmode')).toBe('numeric')
    expect(kvk?.getAttribute('placeholder')).toBe('12345678')
    expect(document.body.textContent).toContain(P + ' 8 cijfers')

    fill('contest-kvkNummer', '12345678')
    next()
    expect(screen.getByRole('heading', { name: 'Bijna klaar.' })).toBeTruthy()
    expect(document.getElementById('contest-website')?.getAttribute('placeholder')).toBe(
      'https://www.jouwbedrijf.nl',
    )
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(2)
    expect(boxes.map((box) => box.id)).toEqual(['contest-terms', 'contest-publicityAcknowledged'])
    for (const box of boxes) expect(box.getAttribute('aria-checked')).toBe('false')

    const submit = screen.getByRole('button', { name: P + ' doe mee' })
    const line = screen.getByTestId('contest-privacy-line')
    expect(submit.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(line.textContent).toBe(P + ' privacy, lees de privacy-link.')
    expect(document.body.textContent).toContain(P + ' weigeren')
    expect(screen.getByTestId('contest-share-button').textContent).toBe(P + ' deel de link')
    expect(document.querySelector('textarea')).toBeNull()
    expect(document.querySelector('input[type="tel"]')).toBeNull()
    // Business name and contact name are not asked (#183, Yaron 00:08).
    expect(
      document.querySelector('[name="bedrijfsnaam"], [name="contactNaam"], [name="getoond"]'),
    ).toBeNull()
  })

  it('box texts are the CMS copy (owners only), never a hard-coded "gemachtigd" text', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    const text = document.body.textContent
    expect(text).toContain(P + ' akkoord met de voorwaarden-link.')
    expect(text).toContain(P + ' winnaar genoemd, zie publiciteit-link.')
    expect(text).not.toMatch(/gemachtigd|authorised/i)
  })

  it('renders the Turnstile widget (action actie-inzending) on the last step and sends its token as cf-turnstile-response', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    expect(screen.queryByTestId('turnstile-widget')).toBeNull()
    fill('contest-email', 'ada@bakkerij.nl')
    next()
    fill('contest-kvkNummer', '12345678')
    next()
    expect(screen.getByTestId('turnstile-widget').getAttribute('data-action')).toBe(
      'actie-inzending',
    )
    act(() => {
      turnstile.props?.onToken('tok-1')
    })
    finishLastStep()
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    const [, init] = fetchMock.mock.calls[0]
    expect((init.headers as Record<string, string>)['cf-turnstile-response']).toBe('tok-1')
    expect(init.body as string).not.toContain('tok-1')
  })

  it('never renders editorial markers from the CMS (Lawyer A9)', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    expect(document.body.innerHTML).not.toMatch(/<!--\s*13 Dec|Lawyer/)
  })

  it('puts the box links inline at {link} (terms page) and the privacy-line link on the privacy page', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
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

  it('the EN wizard links to the EN terms and privacy pages', () => {
    hydrate(<ContestEntryForm {...block} locale="en" />)
    toLastStep('en')
    expect(screen.getByRole('link', { name: 'voorwaarden-link' }).getAttribute('href')).toBe(
      '/en/contest/terms',
    )
    expect(screen.getByRole('link', { name: 'privacy-link' }).getAttribute('href')).toBe(
      '/en/contest/privacy',
    )
  })

  it('Volgende checks only the step: the CMS error shows at the field, linked with aria-describedby', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    next()
    expect(screen.getByTestId('contest-email-error').textContent).toBe(P + ' vul je e-mail in')
    expect(document.getElementById('contest-email')?.getAttribute('aria-describedby')).toContain(
      'contest-email-error',
    )
    expect(screen.getByRole('alert').textContent).toBe(P + ' ontbreekt')
    fill('contest-email', 'geen-mail')
    next()
    expect(screen.getByTestId('contest-email-error').textContent).toBe(P + ' e-mail klopt niet')
    fill('contest-email', 'ada@bakkerij.nl')
    next()
    fill('contest-kvkNummer', '1234567')
    next()
    expect(screen.getByTestId('contest-kvkNummer-error').textContent).toBe(P + ' KvK is 8 cijfers')
  })

  it('a server 422 on an earlier field sends the wizard back to that step with the CMS error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              ok: false,
              error: 'validation',
              fields: ['email'],
              errors: { email: 'emailInvalid' },
            }),
            { status: 422 },
          ),
        ),
      ),
    )
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    finishLastStep()
    await waitFor(() => {
      expect(screen.getByTestId('contest-email-error').textContent).toBe(P + ' e-mail klopt niet')
    })
    expect(screen.getByRole('heading', { name: 'Wat is je e-mailadres?' })).toBeTruthy()
  })

  it('after a 422 step-back, the stale generic alert is gone once the visitor fixes the field and moves on (Code Review 6317338509)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              ok: false,
              error: 'validation',
              fields: ['kvkNummer'],
              errors: { kvkNummer: 'kvkFormat' },
            }),
            { status: 422 },
          ),
        ),
      ),
    )
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    finishLastStep()
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Wat is je KvK-nummer?' })).toBeTruthy()
    })
    expect(screen.getByTestId('contest-kvkNummer-error').textContent).toBe(P + ' KvK is 8 cijfers')
    fill('contest-kvkNummer', '87654321')
    next()
    expect(screen.getByRole('heading', { name: 'Bijna klaar.' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(document.body.textContent).not.toContain(P + ' ontbreekt')
  })

  it('"Tip een bedrijf" only shares the plain page link: no query, no hash, nothing posted', async () => {
    window.history.replaceState(null, '', '/nl/prijsvraag?ref=abc#inzending')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const writeText = vi.fn((_text: string) => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    fireEvent.click(screen.getByTestId('contest-share-button'))
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(window.location.origin + '/nl/prijsvraag')
    })
    expect(fetchMock).not.toHaveBeenCalled()
    window.history.replaceState(null, '', '/')
  })

  it('is modal: the page behind is inert, Tab wraps inside, Escape closes and focus returns to the opener', () => {
    const opener = document.createElement('button')
    opener.textContent = 'Doe mee (page)'
    document.body.appendChild(opener)
    const container = hydrate(<ContestEntryForm {...block} locale="nl" />)
    opener.focus()
    openDialog()
    const dialog = screen.getByTestId('contest-wizard')
    expect(opener.hasAttribute('inert')).toBe(true)
    expect(container.hasAttribute('inert')).toBe(true)
    expect(dialog.closest('[inert]')).toBeNull()
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>('button, input:not([tabindex="-1"])'),
    )
    const last = focusables.at(-1)
    const first = focusables.at(0)
    last?.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('contest-wizard')).toBeNull()
    expect(opener.hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('the close control is the first element in the dialog (sticky in the scroll box, never scrolled away)', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    const dialog = screen.getByTestId('contest-wizard')
    expect(dialog.firstElementChild?.getAttribute('aria-label')).toBe('Sluiten')
  })

  it('before 12 Jan the wizard is already open (Yaron 13 Dec 01:49), no opening text', () => {
    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'))
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    expect(screen.queryByTestId('contest-notYetOpen')).toBeNull()
    expect(screen.getByTestId('contest-form')).toBeTruthy()
    expect(document.body.textContent).not.toContain(P + ' opent op [datum uit CMS]')
  })

  describe('entries not open (the entries flag is off or unset, the server passes entriesOpen false or nothing; Lawyer K4)', () => {
    const closedBlocks = [
      ['flag off', { ...block, entriesOpen: false }],
      ['flag unset', (({ entriesOpen: _omit, ...rest }) => rest)(block)],
    ] as const

    it.each(closedBlocks)(
      '%s: the dialog shows messages.notYetOpen and the terms link, no fields, no fetch, no share button',
      (_name, closed) => {
        const fetchMock = vi.fn()
        vi.stubGlobal('fetch', fetchMock)
        hydrate(<ContestEntryForm {...(closed as unknown as ContestEntryBlock)} locale="nl" />)
        openDialog()
        const view = screen.getByTestId('contest-closed')
        expect(view.textContent).toContain(P + ' opent op [datum uit CMS]')
        expect(view.textContent).not.toContain(P + ' gesloten')
        expect(view.querySelector('a')?.getAttribute('href')).toContain('actievoorwaarden')
        expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
          'Inschrijven kan nu niet',
        )
        expect(screen.queryByTestId('contest-form')).toBeNull()
        expect(document.querySelectorAll('input, textarea')).toHaveLength(0)
        expect(screen.queryByText(P + ' deel de link')).toBeNull()
        expect(screen.queryByText(P + ' tip een bedrijf')).toBeNull()
        expect(fetchMock).not.toHaveBeenCalled()
      },
    )

    it('the EN dialog says the same, with the EN heading', () => {
      hydrate(
        <ContestEntryForm
          {...({ ...block, entriesOpen: false } as unknown as ContestEntryBlock)}
          locale="en"
        />,
      )
      openDialog()
      expect(screen.getByTestId('contest-closed')).toBeTruthy()
      expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
        "Entries aren't open right now",
      )
      expect(screen.queryByTestId('contest-form')).toBeNull()
    })

    it('the page itself renders nothing, closed or open: the form lives in the dialog only', () => {
      const closed = hydrate(
        <ContestEntryForm {...({ ...block, entriesOpen: false } as typeof block)} locale="nl" />,
      )
      expect(closed.innerHTML).toBe('')
      const open = hydrate(<ContestEntryForm {...block} locale="nl" />)
      expect(open.innerHTML).toBe('')
    })

    it('the hero button turns to "Closed" on the visitor clock after the close, whatever the server rendered (Bugbot on #193)', () => {
      vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z'))
      const labels = { open: 'Doe mee', soon: 'Opent binnenkort', closed: 'Gesloten' }
      for (const entriesOpen of [false, true]) {
        document.body.innerHTML = ''
        const container = hydrate(
          <ContestEnterButton entriesOpen={entriesOpen} labels={labels} serverClosed={false} />,
        )
        expect(container.textContent).toBe('Gesloten')
      }
      vi.setSystemTime(new Date('2027-02-01T10:00:00.000Z'))
      document.body.innerHTML = ''
      expect(
        hydrate(<ContestEnterButton entriesOpen={false} labels={labels} serverClosed={false} />)
          .textContent,
      ).toBe('Opent binnenkort')
    })

    it('the window close wins: after 12 Apr 17:00 even with the flag on the dialog shows messages.closed', () => {
      vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z'))
      hydrate(<ContestEntryForm {...block} locale="nl" />)
      openDialog()
      expect(screen.getByTestId('contest-closed').textContent).toContain(P + ' gesloten')
    })
  })

  it('after the window: the dialog shows the CMS closed text', () => {
    vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z'))
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    expect(screen.getByTestId('contest-closed').textContent).toContain(P + ' gesloten')
    expect(screen.queryByTestId('contest-form')).toBeNull()
    // The closed state gets its own heading, not the step-3 "Bijna klaar." (Code Review 6317338509).
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Inschrijven kan nu niet')
    expect(screen.queryByRole('heading', { name: 'Bijna klaar.' })).toBeNull()
  })

  it("after the window: the EN dialog is headed 'Entries aren't open right now', not 'Almost there.'", () => {
    vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z'))
    hydrate(<ContestEntryForm {...block} locale="en" />)
    openDialog()
    expect(screen.getByTestId('contest-closed')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      "Entries aren't open right now",
    )
    expect(screen.queryByRole('heading', { name: 'Almost there.' })).toBeNull()
  })

  it('does not post until the website and both boxes are done', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    fireEvent.click(screen.getByRole('button', { name: P + ' doe mee' }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(P + ' ontbreekt')
    expect(screen.getByTestId('contest-terms-error').textContent).toBe(
      P + ' vink de voorwaarden aan',
    )
    expect(screen.getByTestId('contest-publicityAcknowledged-error').textContent).toBe(
      P + ' vink vakje 2 aan',
    )
  })

  it('posts the #183 body with the locale and shows the done screen', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="en" />)
    toLastStep('en')
    finishLastStep()
    await waitFor(() => {
      expect(screen.getByText("You're all set.")).toBeTruthy()
    })
    expect(screen.getByText(P + ' kijk in uw e-mail')).toBeTruthy()
    expect(screen.getByTestId('contest-no-mail').textContent).toBe(
      P + ' geen mail? contact@rinsly.com',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/actie-inzending')
    expect(JSON.parse(init.body as string)).toEqual({
      email: 'ada@bakkerij.nl',
      kvkNummer: '1234 5678',
      website: 'bakkerij.nl',
      terms: true,
      publicityAcknowledged: true,
      homepage: '',
      locale: 'en',
    })
  })

  it('shows no "no mail" line when the CMS field is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))),
    )
    const empty = {
      ...block,
      messages: {
        ...block.messages,
        verifySent: { title: P + ' kijk in uw e-mail', text: P + ' we stuurden een link' },
      },
    } as unknown as ContestEntryBlock
    hydrate(<ContestEntryForm {...empty} locale="nl" />)
    toLastStep('nl')
    finishLastStep()
    await waitFor(() => {
      expect(screen.getByText('Je bent klaar.')).toBeTruthy()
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
    toLastStep('nl')
    finishLastStep()
    await waitFor(() => {
      expect(screen.getByText(P + ' gesloten')).toBeTruthy()
    })
    // Same gate when entries are switched off (404 'closed') while the window is open:
    // a heading that fits both states (Security B2 / Bugbot).
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Inschrijven kan nu niet')
  })

  it('EN: when the server says the entries are closed (switched off), the heading is "Entries aren\'t open right now"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ ok: false, error: 'closed' }), { status: 404 }),
        ),
      ),
    )
    hydrate(<ContestEntryForm {...block} locale="en" />)
    toLastStep('en')
    finishLastStep()
    await waitFor(() => {
      expect(screen.getByTestId('contest-closed')).toBeTruthy()
    })
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      "Entries aren't open right now",
    )
  })

  it('no second POST while the first is in flight: Terug is disabled, and going back and forward keeps the submitting guard (Security B1 / Bugbot)', async () => {
    let release: (r: Response) => void = () => {}
    const fetchMock = vi.fn(
      (_url: string, _init: RequestInit) =>
        new Promise<Response>((resolve) => {
          release = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    finishLastStep()
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    const back = screen.getByRole('button', { name: 'Terug' })
    expect(back.hasAttribute('disabled')).toBe(true)
    fireEvent.click(back)
    expect(screen.getByRole('heading', { name: 'Bijna klaar.' })).toBeTruthy()

    // Defence in depth: even if Terug were enabled, Terug + Volgende must not clear 'submitting'.
    // React drops clicks on a button whose `disabled` prop is set, so call its handler directly.
    const propsKey = Object.keys(back).find((k) => k.startsWith('__reactProps'))
    if (!propsKey) throw new Error('no react props on Terug')
    act(() => {
      ;(back as unknown as Record<string, { onClick: () => void }>)[propsKey].onClick()
    })
    fireEvent.click(back)
    expect(screen.getByRole('heading', { name: 'Wat is je KvK-nummer?' })).toBeTruthy()
    const nextButton = screen.getByRole('button', { name: 'Volgende' })
    expect(nextButton.hasAttribute('disabled')).toBe(true)
    // Volgende is the form's submit button; Enter in a field submits the form even when it is disabled.
    fireEvent.submit(screen.getByTestId('contest-form'))
    expect(screen.getByRole('heading', { name: 'Bijna klaar.' })).toBeTruthy()
    // Still 'submitting': the final button shows '…' and stays disabled.
    const submit = document.querySelector('.contest-wizard-form button[type=submit]')
    expect(submit?.textContent).toBe('…')
    expect(submit?.hasAttribute('disabled')).toBe(true)
    fireEvent.submit(screen.getByTestId('contest-form'))
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    release(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    await waitFor(() => {
      expect(screen.getByText('Je bent klaar.')).toBeTruthy()
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('closing the wizard restores the page scroll instantly, despite html { scroll-behavior: smooth } (Bugbot #185)', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    Object.defineProperty(window, 'scrollY', { value: 840, configurable: true })
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    expect(screen.getByTestId('contest-wizard')).toBeTruthy()
    scrollTo.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }))
    expect(screen.queryByTestId('contest-wizard')).toBeNull()
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 840, behavior: 'instant' })
  })

  it('closing the wizard returns focus to the opener without scrolling it into view (Bugbot #185)', () => {
    const opener = document.createElement('button')
    opener.textContent = 'Doe mee (page)'
    document.body.appendChild(opener)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    opener.focus()
    const focus = vi.spyOn(opener, 'focus')
    openDialog()
    fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }))
    expect(document.activeElement).toBe(opener)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })
})
