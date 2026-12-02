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

describe('ContestConfirm (static-export confirm page, Security F1 / L-2)', () => {
  it('pre-renders the confirm copy without any token (what the static build ships)', async () => {
    const ContestConfirm = await load('')
    const html = renderToString(<ContestConfirm copy={copy} />)
    expect(html).toContain('Bevestig')
    expect(html).not.toContain('token')
  })

  it('reads the token from the #token= fragment and POSTs it (same origin on accp)', async () => {
    window.location.hash = '#token=abc123'
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ ok: true, result: 'ok' }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    const button = screen.getByRole('button', { name: 'Bevestig mijn inzending' })
    expect((button as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(button)
    await waitFor(() => expect(screen.getByText('Bevestigd')).toBeTruthy())
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/actie-inzending/bevestigen')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ token: 'abc123' })
    // The token never goes into a query string.
    expect(url).not.toContain('abc123')
  })

  it('posts to the accp API origin (NEXT_PUBLIC_API_URL) on the static rinsly.com build', async () => {
    window.location.hash = '#token=zzz'
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ ok: true, result: 'ok' }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('https://accp.rinsly.com/')
    hydrate(<ContestConfirm copy={copy} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bevestig mijn inzending' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe(
      'https://accp.rinsly.com/api/actie-inzending/bevestigen',
    )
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

  it('shows the invalid copy when the API answers invalid, and when the request fails', async () => {
    window.location.hash = '#token=old'
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ ok: true, result: 'invalid' }), { status: 200 })),
      ),
    )
    let ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bevestig mijn inzending' }))
    await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
    document.body.innerHTML = ''

    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    fireEvent.click(screen.getByRole('button', { name: 'Bevestig mijn inzending' }))
    await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
  })
})
