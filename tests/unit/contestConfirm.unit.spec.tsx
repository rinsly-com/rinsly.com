// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-confusing-void-expression, @typescript-eslint/no-base-to-string -- test file */

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act, type ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'

import type { ContestVerifyPageCopy } from '@/lib/contestVerify'

const copy: ContestVerifyPageCopy = {
  details: { company: 'Bedrijf', website: 'Website', name: 'Contactpersoon' },
  confirm: { title: 'Bevestig', text: 'Klik op de knop', confirmLabel: 'Bevestig mijn inzending' },
  verified: { title: 'Bevestigd', text: 'Dank u' },
  expired: { title: 'Niet geldig', text: 'Verlopen of al gebruikt' },
}

const roots: Root[] = []
async function load(apiUrl: string) {
  vi.resetModules()
  vi.stubEnv('NEXT_PUBLIC_API_URL', apiUrl)
  return (await import('@/components/contest/ContestConfirm')).ContestConfirm
}
function hydrate(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  container.innerHTML = renderToString(ui) // what the static export ships: no hash known
  let root!: Root
  act(() => {
    root = hydrateRoot(container, ui)
  })
  roots.push(root)
  return container
}

afterEach(() => {
  for (const root of roots) root.unmount()
  roots.length = 0
  document.body.innerHTML = ''
  window.location.hash = ''
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const DETAILS = { company: 'Bakkerij Voorbeeld', website: 'https://www.bakkerij-voorbeeld.nl', name: 'Echte Eigenaar' }
const reply = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

/** fetch stub: the details lookup answers `details`, the confirm POST answers `verify`. */
function api(details: unknown = { ok: true, result: 'ok', entry: DETAILS }, verify: unknown = { ok: true, result: 'ok' }) {
  return vi.fn((url: string) => reply(url.endsWith('/details') ? details : verify))
}
const calls = (fetchMock: ReturnType<typeof api>) =>
  fetchMock.mock.calls.map((call) => call as unknown as [string, RequestInit])

describe('ContestConfirm (static-export confirm page, Security F1 / L-2 / M-4)', () => {
  it('pre-renders the confirm copy without any token (what the static build ships)', async () => {
    const ContestConfirm = await load('')
    const html = renderToString(<ContestConfirm copy={copy} />)
    expect(html).toContain('Bevestig')
    expect(html).not.toContain('token')
    expect(html).not.toContain('Bakkerij')
  })

  it('M-4: looks the claim up with the token, shows company, website and name BEFORE the button works', async () => {
    window.location.hash = '#token=abc123'
    const fetchMock = api()
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    const details = await screen.findByTestId('contest-confirm-details')
    expect(details.textContent).toContain('Bakkerij Voorbeeld')
    expect(details.textContent).toContain('https://www.bakkerij-voorbeeld.nl')
    expect(details.textContent).toContain('Echte Eigenaar')
    expect(details.textContent).toContain('Contactpersoon')
    // Only the lookup ran; nothing was confirmed yet.
    expect(calls(fetchMock).map(([url]) => url)).toEqual(['/api/actie-inzending/details'])
    const [, init] = calls(fetchMock)[0]
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ token: 'abc123' })
  })

  it('M-4: the confirm button is disabled until the details have loaded', async () => {
    window.location.hash = '#token=abc123'
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        await gate
        return new Response(JSON.stringify({ ok: true, result: 'ok', entry: DETAILS }), { status: 200 })
      }),
    )
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Bevestig mijn inzending' })
    expect(button.disabled).toBe(true)
    expect(screen.queryByTestId('contest-confirm-details')).toBeNull()
    release()
    await screen.findByTestId('contest-confirm-details')
    await waitFor(() => expect(button.disabled).toBe(false))
  })

  it('M-4: entry data is rendered as text, never as markup', async () => {
    window.location.hash = '#token=abc123'
    vi.stubGlobal(
      'fetch',
      api({ ok: true, result: 'ok', entry: { ...DETAILS, company: '<img src=x onerror=alert(1)>' } }),
    )
    const ContestConfirm = await load('')
    const container = hydrate(<ContestConfirm copy={copy} />)
    await screen.findByTestId('contest-confirm-details')
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('reads the token from the #token= fragment and POSTs it after the lookup (same origin on accp)', async () => {
    window.location.hash = '#token=abc123'
    const fetchMock = api()
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    await screen.findByTestId('contest-confirm-details')
    const button = screen.getByRole('button', { name: 'Bevestig mijn inzending' })
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(button)
    await waitFor(() => expect(screen.getByText('Bevestigd')).toBeTruthy())
    const [url, init] = calls(fetchMock)[1]
    expect(url).toBe('/api/actie-inzending/bevestigen')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ token: 'abc123' })
    // The token never goes into a query string.
    for (const [u] of calls(fetchMock)) expect(u).not.toContain('abc123')
  })

  it('posts to the accp API origin (NEXT_PUBLIC_API_URL) on the static rinsly.com build', async () => {
    window.location.hash = '#token=zzz'
    const fetchMock = api()
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('https://accp.rinsly.com/')
    hydrate(<ContestConfirm copy={copy} />)
    await screen.findByTestId('contest-confirm-details')
    const button = screen.getByRole('button', { name: 'Bevestig mijn inzending' })
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(button)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(calls(fetchMock).map(([url]) => url)).toEqual([
      'https://accp.rinsly.com/api/actie-inzending/details',
      'https://accp.rinsly.com/api/actie-inzending/bevestigen',
    ])
  })

  it('shows the invalid copy when the link has no token, and never calls the API', async () => {
    window.location.hash = ''
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
    expect(screen.queryByRole('button')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the invalid copy at once when the lookup says invalid (no details, no button), and when it fails', async () => {
    window.location.hash = '#token=old'
    vi.stubGlobal('fetch', api({ ok: true, result: 'invalid' }))
    let ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
    expect(screen.queryByTestId('contest-confirm-details')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    document.body.innerHTML = ''

    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
  })

  it('shows the invalid copy when the confirm POST answers invalid', async () => {
    window.location.hash = '#token=raced'
    vi.stubGlobal('fetch', api(undefined, { ok: true, result: 'invalid' }))
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    await screen.findByTestId('contest-confirm-details')
    const button = screen.getByRole('button', { name: 'Bevestig mijn inzending' })
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(button)
    await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
  })
})
