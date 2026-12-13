// @vitest-environment jsdom

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act, type ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'

import type { ContestEntryBlock } from '@/payload-types'
import { ContestEntryForm } from '@/components/contest/ContestEntryForm'
import { CONTEST_ENTRY_EVENT } from '@/components/contest/contestEntryOpen'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Turnstile: () => null,
  turnstileHeaders: () => ({}),
  Section: ({ children }: { children?: React.ReactNode }) => <section>{children}</section>,
  SectionHeading: ({ header }: { header: { title?: string } }) => <h2>{header.title}</h2>,
}))

const P = '[PLACEHOLDER]'
const block = {
  blockType: 'contestEntry',
  title: `${P} titel`,
  labels: {
    bedrijfsnaam: `${P} bedrijfsnaam`,
    kvkNummer: `${P} kvk`,
    website: `${P} website`,
    contactNaam: `${P} naam`,
    email: `${P} email`,
    motivatie: `${P} motivatie`,
  },
  boxes: {
    bevoegd: `${P} vakje 1`,
    voorwaarden: `${P} akkoord met de {link}.`,
    voorwaardenLinkLabel: 'voorwaarden-link',
    privacy: `${P} vakje 3`,
    privacyLinkLabel: 'privacy-link',
  },
  privacyNotice: `${P} privacymelding`,
  declineNote: `${P} weigeren`,
  submitLabel: `${P} verzenden`,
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
  share: { title: `${P} aanraden`, text: `${P} deel`, copyLabel: `${P} kopieer` },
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

const openDialog = () => {
  act(() => {
    window.dispatchEvent(new Event(CONTEST_ENTRY_EVENT))
  })
}

const toLastStep = (locale: 'nl' | 'en') => {
  openDialog()
  fill('contest-email', 'ada@bakkerij.nl')
  fireEvent.click(screen.getByRole('button', { name: locale === 'en' ? 'Next' : 'Volgende' }))
  fill('contest-kvkNummer', '12345678')
  fireEvent.click(screen.getByRole('button', { name: locale === 'en' ? 'Next' : 'Volgende' }))
}

describe('ContestEntryForm', () => {
  it('stays closed on the page, then walks email, KvK, and the website with two unticked boxes', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    expect(document.getElementById('contest-email')).toBeNull()
    expect(document.body.textContent).not.toContain('Wat is je e-mailadres?')

    openDialog()
    expect(document.getElementById('contest-email')?.getAttribute('placeholder')).toBe('naam@jouwbedrijf.nl')
    expect(document.getElementById('contest-kvkNummer')).toBeNull()

    fill('contest-email', 'ada@bakkerij.nl')
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))
    const kvk = document.getElementById('contest-kvkNummer')
    expect(kvk?.getAttribute('inputmode')).toBe('numeric')
    expect(kvk?.getAttribute('placeholder')).toBe('12345678')

    fill('contest-kvkNummer', '12345678')
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))
    expect(screen.getByRole('heading', { name: 'Bijna klaar.' })).toBeTruthy()
    expect(document.getElementById('contest-website')?.getAttribute('placeholder')).toBe('jouwbedrijf.nl')
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(2)
    for (const box of boxes) expect(box.getAttribute('aria-checked')).toBe('false')

    const submit = screen.getByRole('button', { name: 'Doe mee' })
    const notice = screen.getByTestId('contest-privacy-notice')
    expect(submit.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(document.body.textContent).toContain(`${P} weigeren`)
    expect(screen.getByRole('button', { name: 'Tip een bedrijf' })).toBeTruthy()
    expect(document.querySelector('textarea')).toBeNull()
    expect(document.querySelector('input[type="tel"]')).toBeNull()
  })

  it('puts the terms link inline at {link} and the privacy link on the privacy page', () => {
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    expect(screen.getByRole('link', { name: 'voorwaarden-link' }).getAttribute('href')).toBe(
      '/nl/prijsvraag/actievoorwaarden',
    )
    expect(screen.getByRole('link', { name: 'privacy-link' }).getAttribute('href')).toBe(
      '/nl/prijsvraag/privacy',
    )
  })

  it('the EN form links to the EN terms and privacy pages', () => {
    hydrate(<ContestEntryForm {...block} locale="en" />)
    toLastStep('en')
    expect(screen.getByRole('link', { name: 'voorwaarden-link' }).getAttribute('href')).toBe(
      '/en/contest/terms',
    )
    expect(screen.getByRole('link', { name: 'privacy-link' }).getAttribute('href')).toBe(
      '/en/contest/privacy',
    )
  })

  it('before the open date: opening the dialog shows the wizard', () => {
    vi.setSystemTime(new Date('2027-01-12T07:59:59.000Z'))
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    expect(screen.queryByTestId('contest-notYetOpen')).toBeNull()
    expect(screen.getByTestId('contest-form')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Volgende' }).hasAttribute('disabled')).toBe(false)
  })

  it('after the window: the dialog shows the CMS closed text', () => {
    vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z'))
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    openDialog()
    expect(screen.getByTestId('contest-closed').textContent).toContain(`${P} gesloten`)
    expect(screen.queryByTestId('contest-form')).toBeNull()
  })

  it('does not post until the website and both boxes are done', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="nl" />)
    toLastStep('nl')
    fireEvent.click(screen.getByRole('button', { name: 'Doe mee' }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(`${P} ontbreekt`)
  })

  it('posts the entry with the locale and shows the done screen', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    hydrate(<ContestEntryForm {...block} locale="en" />)
    toLastStep('en')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
    await waitFor(() => {
      expect(screen.getByText("You're all set.")).toBeTruthy()
    })
    expect(screen.getByText(`${P} kijk in uw e-mail`)).toBeTruthy()
    expect(screen.getByTestId('contest-no-mail').textContent).toBe(`${P} geen mail? contact@rinsly.com`)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/actie-inzending')
    expect(JSON.parse(init.body as string)).toMatchObject({
      email: 'ada@bakkerij.nl',
      kvkNummer: '12345678',
      website: 'bakkerij.nl',
      bedrijfsnaam: '',
      contactNaam: '',
      bevoegd: true,
      voorwaarden: true,
      privacy: true,
      getoond: true,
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
    toLastStep('nl')
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Doe mee' }))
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
    fill('contest-website', 'bakkerij.nl')
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Doe mee' }))
    await waitFor(() => {
      expect(screen.getByText(`${P} gesloten`)).toBeTruthy()
    })
  })
})
