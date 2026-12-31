// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-confusing-void-expression, @typescript-eslint/no-base-to-string, @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion -- test file */

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act, type ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'

import type { ContestVerifyPageCopy } from '@/lib/contestVerify'

const copy: ContestVerifyPageCopy = {
  details: { kvk: 'Bedrijf', website: 'Website' },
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

const DETAILS = { kvk: 'Bakkerij Voorbeeld', website: 'https://www.bakkerij-voorbeeld.nl' }
const reply = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

/** fetch stub: the details lookup answers `details`, the confirm POST answers `verify`. */
function api(details: unknown = { ok: true, result: 'ok', entry: DETAILS }, verify: unknown = { ok: true, result: 'ok' }) {
  return vi.fn((url: string) => reply(url.endsWith('/details') ? details : verify))
}
const calls = (fetchMock: { mock: { calls: unknown[][] } }) =>
  fetchMock.mock.calls.map((call) => call as unknown as [string, RequestInit])

describe('ContestConfirm (static-export confirm page, Security F1 / L-2 / M-4)', () => {
  it('pre-renders the confirm copy without any token (what the static build ships)', async () => {
    const ContestConfirm = await load('')
    const html = renderToString(<ContestConfirm copy={copy} />)
    expect(html).toContain('Bevestig')
    expect(html).not.toContain('token')
    expect(html).not.toContain('Bakkerij')
  })

  it('M-4: looks the claim up with the token, shows KvK number and website BEFORE the button works', async () => {
    window.location.hash = '#token=abc123'
    const fetchMock = api()
    vi.stubGlobal('fetch', fetchMock)
    const ContestConfirm = await load('')
    hydrate(<ContestConfirm copy={copy} />)
    const details = await screen.findByTestId('contest-confirm-details')
    expect(details.textContent).toContain('Bakkerij Voorbeeld')
    expect(details.textContent).toContain('https://www.bakkerij-voorbeeld.nl')
    expect(details.textContent).not.toContain('Contactpersoon')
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
      api({ ok: true, result: 'ok', entry: { ...DETAILS, kvk: '<img src=x onerror=alert(1)>' } }),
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

  describe('temporary rate limits', () => {
    const response = (body: unknown, status = 200) =>
      Promise.resolve(new Response(JSON.stringify(body), { status }))
    const limited = () => response({ ok: false, error: 'rate_limited' }, 429)

    it('keeps the confirm view when the details lookup returns 429', async () => {
      window.location.hash = '#token=abc123'
      const fetchMock = vi.fn(() => limited())
      vi.stubGlobal('fetch', fetchMock)
      const ContestConfirm = await load('')
      hydrate(<ContestConfirm copy={copy} />)
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
      await act(async () => {
        await fetchMock.mock.results[0]!.value
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(screen.getByTestId('contest-confirm-confirm')).toBeTruthy()
      expect(screen.queryByText('Niet geldig')).toBeNull()
      expect(screen.queryByTestId('contest-confirm-details')).toBeNull()
      const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Bevestig mijn inzending' })
      expect(button.disabled).toBe(true)
      expect(calls(fetchMock).map(([url]) => url)).toEqual(['/api/actie-inzending/details'])
    })

    describe('details retry', () => {
      afterEach(() => {
        vi.useRealTimers()
      })

      const advance = async (ms: number) => {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(ms)
        })
      }
      const changeHash = async (hash: string) => {
        await act(async () => {
          window.location.hash = hash
          window.dispatchEvent(new HashChangeEvent('hashchange'))
          await vi.advanceTimersByTimeAsync(0)
        })
      }
      const button = () =>
        screen.getByRole<HTMLButtonElement>('button', { name: 'Bevestig mijn inzending' })
      const requestedTokens = (fetchMock: { mock: { calls: unknown[][] } }) =>
        calls(fetchMock).map(([url, init]) => [
          url,
          (JSON.parse(String(init.body)) as { token: string }).token,
        ])

      async function start(fetchMock: unknown) {
        window.location.hash = '#token=abc123'
        vi.stubGlobal('fetch', fetchMock)
        const ContestConfirm = await load('')
        vi.useFakeTimers()
        hydrate(<ContestConfirm copy={copy} />)
        await advance(0)
      }

      it.each([3, 7])(
        'retries a rate-limited details lookup and confirms after retry %i succeeds',
        async (successAt) => {
          let lookups = 0
          const fetchMock = vi.fn((url: string) => {
            if (!url.endsWith('/details')) return response({ ok: true, result: 'ok' })
            lookups += 1
            return lookups <= successAt
              ? limited()
              : response({ ok: true, result: 'ok', entry: DETAILS })
          })
          await start(fetchMock)
          for (let retry = 1; retry <= successAt; retry += 1) {
            expect(screen.getByTestId('contest-confirm-confirm')).toBeTruthy()
            expect(screen.queryByText('Niet geldig')).toBeNull()
            expect(button().disabled).toBe(true)
            await advance(9_999)
            expect(fetchMock).toHaveBeenCalledTimes(retry)
            await advance(1)
            expect(fetchMock).toHaveBeenCalledTimes(retry + 1)
          }
          expect(screen.getByTestId('contest-confirm-details').textContent).toContain(
            'Bakkerij Voorbeeld',
          )
          expect(button().disabled).toBe(false)
          await advance(120_000)
          expect(fetchMock).toHaveBeenCalledTimes(successAt + 1)
          expect(calls(fetchMock).every(([url]) => url === '/api/actie-inzending/details')).toBe(
            true,
          )
          fireEvent.click(button())
          await advance(0)
          expect(screen.getByTestId('contest-confirm-ok')).toBeTruthy()
        },
      )

      it('stops after a bounded number of retries without showing invalid, and a new token starts again', async () => {
        let nextLookups = 0
        const fetchMock = vi.fn((_url: string, init: RequestInit) => {
          const token = (JSON.parse(String(init.body)) as { token: string }).token
          if (token === 'next') nextLookups += 1
          if (token === 'next' && nextLookups > 4) {
            return response({
              ok: true,
              result: 'ok',
              entry: { kvk: 'Tweede BV', website: DETAILS.website },
            })
          }
          return limited()
        })
        await start(fetchMock)
        await advance(70_000)
        expect(fetchMock).toHaveBeenCalledTimes(8)
        expect(screen.getByTestId('contest-confirm-confirm')).toBeTruthy()
        expect(screen.queryByText('Niet geldig')).toBeNull()
        expect(button().disabled).toBe(true)
        await advance(300_000)
        expect(fetchMock).toHaveBeenCalledTimes(8)
        expect(screen.queryByText('Niet geldig')).toBeNull()

        await changeHash('#token=next')
        await advance(40_000)
        expect(screen.getByText('Tweede BV')).toBeTruthy()
        expect(button().disabled).toBe(false)
        expect(requestedTokens(fetchMock).slice(8)).toEqual(
          Array.from({ length: 5 }, () => ['/api/actie-inzending/details', 'next']),
        )
      })

      it.each(['unmount', 'token change', 'token removal'])(
        'stops a pending details retry on %s',
        async (action) => {
          const fetchMock = vi.fn((_url: string, init: RequestInit) => {
            const token = (JSON.parse(String(init.body)) as { token: string }).token
            return token === 'next'
              ? response({
                  ok: true,
                  result: 'ok',
                  entry: { kvk: 'Tweede BV', website: DETAILS.website },
                })
              : limited()
          })
          await start(fetchMock)
          expect(fetchMock).toHaveBeenCalledTimes(1)
          if (action === 'unmount') {
            act(() => roots.pop()!.unmount())
          } else {
            await changeHash(action === 'token change' ? '#token=next' : '#')
          }
          const before = fetchMock.mock.calls.length
          await advance(120_000)
          expect(fetchMock).toHaveBeenCalledTimes(before)
          expect(requestedTokens(fetchMock)).toEqual(
            action === 'token change'
              ? [
                  ['/api/actie-inzending/details', 'abc123'],
                  ['/api/actie-inzending/details', 'next'],
                ]
              : [['/api/actie-inzending/details', 'abc123']],
          )
          if (action === 'token change') expect(screen.getByText('Tweede BV')).toBeTruthy()
        },
      )

      it.each(['unmount', 'token change'])(
        'does not schedule a retry when an in-flight lookup returns 429 after %s',
        async (action) => {
          let release!: () => void
          const gate = new Promise<void>((resolve) => {
            release = resolve
          })
          const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
            const token = (JSON.parse(String(init.body)) as { token: string }).token
            if (token === 'next') {
              return response({
                ok: true,
                result: 'ok',
                entry: { kvk: 'Tweede BV', website: DETAILS.website },
              })
            }
            await gate
            return limited()
          })
          await start(fetchMock)
          if (action === 'unmount') act(() => roots.pop()!.unmount())
          else await changeHash('#token=next')
          await act(async () => {
            release()
            await gate
          })
          const before = fetchMock.mock.calls.length
          await advance(120_000)
          expect(fetchMock).toHaveBeenCalledTimes(before)
          if (action === 'token change') expect(screen.getByText('Tweede BV')).toBeTruthy()
        },
      )
    })

    it('keeps the confirm view and allows a retry when confirming returns 429', async () => {
      window.location.hash = '#token=abc123'
      let confirmations = 0
      const fetchMock = vi.fn((url: string) => {
        if (url.endsWith('/details')) return response({ ok: true, result: 'ok', entry: DETAILS })
        confirmations += 1
        return confirmations === 1 ? limited() : response({ ok: true, result: 'ok' })
      })
      vi.stubGlobal('fetch', fetchMock)
      const ContestConfirm = await load('')
      hydrate(<ContestConfirm copy={copy} />)
      await screen.findByTestId('contest-confirm-details')
      const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Bevestig mijn inzending' })
      await waitFor(() => expect(button.disabled).toBe(false))
      await act(async () => {
        fireEvent.click(button)
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(screen.getByTestId('contest-confirm-confirm')).toBeTruthy()
      expect(screen.queryByText('Niet geldig')).toBeNull()
      expect(screen.getByTestId('contest-confirm-details').textContent).toContain('Bakkerij Voorbeeld')
      await waitFor(() => expect(button.disabled).toBe(false))
      fireEvent.click(button)
      await screen.findByTestId('contest-confirm-ok')
      expect(
        calls(fetchMock)
          .slice(1)
          .map(([url, init]) => [url, init.body]),
      ).toEqual([
        ['/api/actie-inzending/bevestigen', JSON.stringify({ token: 'abc123' })],
        ['/api/actie-inzending/bevestigen', JSON.stringify({ token: 'abc123' })],
      ])
    })

    it.each(['details', 'bevestigen'])('still shows the invalid copy when %s returns another HTTP error', async (endpoint) => {
      window.location.hash = '#token=abc123'
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) =>
          url.endsWith('/' + endpoint)
            ? response({ ok: false, error: 'misconfigured' }, 503)
            : response({ ok: true, result: 'ok', entry: DETAILS }),
        ),
      )
      const ContestConfirm = await load('')
      hydrate(<ContestConfirm copy={copy} />)
      if (endpoint === 'bevestigen') {
        await screen.findByTestId('contest-confirm-details')
        const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Bevestig mijn inzending' })
        await waitFor(() => expect(button.disabled).toBe(false))
        fireEvent.click(button)
      }
      await screen.findByTestId('contest-confirm-invalid')
    })
  })

  describe('round 6 (Bugbot): state is per token, also on hashchange', () => {
    const DETAILS_B = { kvk: 'Tweede BV', website: 'https://tweede.nl' }
    /** details/verify answered per token, so the two links can be told apart. */
    function perToken(outcomes: Record<string, { details: unknown; verify: unknown }>) {
      return vi.fn((url: string, init: RequestInit) => {
        const token = (JSON.parse(String(init.body)) as { token: string }).token
        const out = outcomes[token]!
        return reply(url.endsWith('/details') ? out.details : out.verify)
      })
    }
    const goTo = async (hash: string) => {
      await act(async () => {
        window.location.hash = hash
        await Promise.resolve()
      })
    }

    it('after a confirmed link, a later token starts from a clean confirm view and can be confirmed on its own', async () => {
      window.location.hash = '#token=first'
      const fetchMock = perToken({
        first: { details: { ok: true, result: 'ok', entry: DETAILS }, verify: { ok: true, result: 'ok' } },
        second: { details: { ok: true, result: 'ok', entry: DETAILS_B }, verify: { ok: true, result: 'ok' } },
      })
      vi.stubGlobal('fetch', fetchMock)
      const ContestConfirm = await load('')
      hydrate(<ContestConfirm copy={copy} />)
      await screen.findByTestId('contest-confirm-details')
      const button = screen.getByRole('button', { name: 'Bevestig mijn inzending' })
      await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
      fireEvent.click(button)
      await waitFor(() => expect(screen.getByText('Bevestigd')).toBeTruthy())

      await goTo('#token=second')
      // Not stuck on 'Bevestigd': the second link gets its own lookup and its own details.
      const details = await screen.findByText('Tweede BV')
      expect(details).toBeTruthy()
      expect(screen.queryByText('Bevestigd')).toBeNull()
      expect(screen.queryByText('Bakkerij Voorbeeld')).toBeNull()
      const second = screen.getByRole('button', { name: 'Bevestig mijn inzending' })
      await waitFor(() => expect((second as HTMLButtonElement).disabled).toBe(false))
      fireEvent.click(second)
      await waitFor(() => expect(screen.getByText('Bevestigd')).toBeTruthy())
      const posted = calls(fetchMock).map(([url, init]) => [url, (JSON.parse(String(init.body)) as { token: string }).token])
      expect(posted).toEqual([
        ['/api/actie-inzending/details', 'first'],
        ['/api/actie-inzending/bevestigen', 'first'],
        ['/api/actie-inzending/details', 'second'],
        ['/api/actie-inzending/bevestigen', 'second'],
      ])
    })

    it('an invalid first link does not make a valid later link look invalid', async () => {
      window.location.hash = '#token=dead'
      vi.stubGlobal(
        'fetch',
        perToken({
          dead: { details: { ok: true, result: 'invalid' }, verify: { ok: true, result: 'invalid' } },
          live: { details: { ok: true, result: 'ok', entry: DETAILS }, verify: { ok: true, result: 'ok' } },
        }),
      )
      const ContestConfirm = await load('')
      hydrate(<ContestConfirm copy={copy} />)
      await waitFor(() => expect(screen.getByText('Niet geldig')).toBeTruthy())
      await goTo('#token=live')
      await screen.findByTestId('contest-confirm-details')
      expect(screen.queryByText('Niet geldig')).toBeNull()
    })

    it('a slow answer for the old token is dropped once the fragment changed', async () => {
      window.location.hash = '#token=slow'
      let release!: () => void
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
        const token = (JSON.parse(String(init.body)) as { token: string }).token
        if (token === 'slow') await gate
        return new Response(
          JSON.stringify(
            url.endsWith('/details')
              ? { ok: true, result: 'ok', entry: token === 'slow' ? DETAILS : DETAILS_B }
              : { ok: true, result: 'ok' },
          ),
          { status: 200 },
        )
      })
      vi.stubGlobal('fetch', fetchMock)
      const ContestConfirm = await load('')
      hydrate(<ContestConfirm copy={copy} />)
      await goTo('#token=fast')
      await screen.findByText('Tweede BV')
      await act(async () => {
        release()
        await gate
      })
      // The old token's details arrived late and must not replace the new ones.
      expect(screen.queryByText('Bakkerij Voorbeeld')).toBeNull()
      expect(screen.getByText('Tweede BV')).toBeTruthy()
    })
  })
})
