import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  MAX_BODY_BYTES,
  fetchPublicFollowingRedirects,
  composeFindings,
  deriveGrades,
  probeSite,
  readBodyCapped,
} from '@/lib/siteCheck'

type Tracked = { res: Response; cancelled: () => boolean }

function trackedResponse(chunks: Uint8Array[], init: ResponseInit = {}): Tracked {
  let cancelled = false
  let i = 0
  const body = new ReadableStream<Uint8Array>({
    pull(ctl) {
      if (i < chunks.length) ctl.enqueue(chunks[i++])
      else ctl.close()
    },
    cancel() {
      cancelled = true
    },
  })
  return { res: new Response(body, init), cancelled: () => cancelled }
}

const redirect = (location: string, status = 302) =>
  trackedResponse([new TextEncoder().encode('moved')], { status, headers: { location } })

function mockFetch(routes: Record<string, () => Response>) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      calls.push(input)
      expect(init?.redirect).toBe('manual')
      const route = routes[input] as (() => Response) | undefined
      if (!route) return Promise.reject(new Error(`unexpected fetch ${input}`))
      return Promise.resolve(route())
    }),
  )
  return calls
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readBodyCapped', () => {
  it('reads a small body completely', async () => {
    const { res } = trackedResponse([new TextEncoder().encode('<title>Hi</title>')])
    expect(await readBodyCapped(res)).toBe('<title>Hi</title>')
  })

  it('stops at 256 KB and cancels the stream', async () => {
    const chunk = new Uint8Array(100 * 1024).fill(97)
    const t = trackedResponse([chunk, chunk, chunk, chunk, chunk])
    const text = await readBodyCapped(t.res)
    expect(text.length).toBe(MAX_BODY_BYTES)
    expect(t.cancelled()).toBe(true)
  })

  it('returns an empty string without a body', async () => {
    expect(await readBodyCapped(new Response(null, { status: 200 }))).toBe('')
  })
})

describe('fetchPublicFollowingRedirects', () => {
  it('follows absolute and relative public redirects and cancels hop bodies', async () => {
    const hop1 = redirect('https://www.example.nl/start')
    const hop2 = redirect('/home', 301)
    const calls = mockFetch({
      'https://example.nl/': () => hop1.res,
      'https://www.example.nl/start': () => hop2.res,
      'https://www.example.nl/home': () => new Response('ok', { status: 200 }),
    })
    const { res, url } = await fetchPublicFollowingRedirects('https://example.nl/', 1000)
    expect(res.status).toBe(200)
    expect(url).toBe('https://www.example.nl/home')
    expect(calls).toHaveLength(3)
    expect(hop1.cancelled()).toBe(true)
    expect(hop2.cancelled()).toBe(true)
  })

  it('rejects more than 5 redirects', async () => {
    const routes: Record<string, () => Response> = {}
    for (let n = 0; n <= 6; n++) routes[`https://example.nl/${n}`] = () => redirect(`/${n + 1}`).res
    const calls = mockFetch(routes)
    await expect(fetchPublicFollowingRedirects('https://example.nl/0', 1000)).rejects.toThrow(
      'too many redirects',
    )
    expect(calls).toHaveLength(6)
  })

  it.each([
    'http://localhost/admin',
    'http://127.0.0.1/',
    'http://10.0.0.5/',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]/',
    'ftp://example.nl/',
    'https://example.nl:8443/',
  ])('refuses to follow a redirect to %s without fetching it', async (location) => {
    const calls = mockFetch({ 'https://example.nl/': () => redirect(location).res })
    await expect(fetchPublicFollowingRedirects('https://example.nl/', 1000)).rejects.toThrow(
      'redirect to non-public target',
    )
    expect(calls).toEqual(['https://example.nl/'])
  })
})

describe('fetchPublicFollowingRedirects edge targets', () => {
  it('follows a public redirect whose path holds characters user input may not', async () => {
    const calls = mockFetch({
      'https://example.nl/': () => redirect("/o'brien?q=`x`").res,
      "https://example.nl/o'brien?q=`x`": () => new Response('ok', { status: 200 }),
    })
    const { url } = await fetchPublicFollowingRedirects('https://example.nl/', 1000)
    expect(url).toBe("https://example.nl/o'brien?q=`x`")
    expect(calls).toHaveLength(2)
  })

  it('follows a redirect to a fully qualified trailing-dot host', async () => {
    mockFetch({
      'https://example.nl/': () => redirect('https://www.example.nl./').res,
      'https://www.example.nl./': () => new Response('ok', { status: 200 }),
    })
    const { url } = await fetchPublicFollowingRedirects('https://example.nl/', 1000)
    expect(url).toBe('https://www.example.nl./')
  })

  it('still refuses a trailing-dot private host', async () => {
    mockFetch({ 'https://example.nl/': () => redirect('http://localhost./').res })
    await expect(fetchPublicFollowingRedirects('https://example.nl/', 1000)).rejects.toThrow(
      'redirect to non-public target',
    )
  })

  it('applies one deadline to the whole redirect chain', async () => {
    vi.useFakeTimers()
    const signals: AbortSignal[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: string, init?: RequestInit) => {
        if (init?.signal) signals.push(init.signal)
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'))
          })
          setTimeout(() => {
            resolve(redirect(`/${signals.length}`).res)
          }, 400)
        })
      }),
    )
    const pending = fetchPublicFollowingRedirects('https://example.nl/', 1000)
    const assertion = expect(pending).rejects.toThrow('aborted')
    await vi.advanceTimersByTimeAsync(1100)
    await assertion
    expect(signals).toHaveLength(3)
    expect(new Set(signals).size).toBe(1)
    vi.useRealTimers()
  })
})

describe('body read deadline', () => {
  it('stops a slow-drip body under 256 KB at the deadline, keeps what arrived and cancels the stream', async () => {
    vi.useFakeTimers()
    try {
      let cancelled = false
      let ticker: ReturnType<typeof setInterval> | undefined
      const body = new ReadableStream<Uint8Array>({
        start(ctl) {
          ticker = setInterval(() => {
            ctl.enqueue(new TextEncoder().encode('a'))
          }, 500)
        },
        cancel() {
          cancelled = true
          clearInterval(ticker)
        },
      })
      mockFetch({ 'https://example.nl/': () => new Response(body, { status: 200 }) })
      const { res, signal, release } = await fetchPublicFollowingRedirects(
        'https://example.nl/',
        2000,
      )
      const reading = readBodyCapped(res, { signal })
      await vi.advanceTimersByTimeAsync(2100)
      expect(await reading).toBe('aaaa')
      release()
      expect(cancelled).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('release clears the deadline so no timer is left behind', async () => {
    vi.useFakeTimers()
    try {
      mockFetch({ 'https://example.nl/': () => new Response('ok', { status: 200 }) })
      const { release } = await fetchPublicFollowingRedirects('https://example.nl/', 2000)
      expect(vi.getTimerCount()).toBe(1)
      release()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('probeSite', () => {
  it('caps the homepage read, cancels the http probe body and confirms the upgrade', async () => {
    const first = new Uint8Array(100 * 1024).fill(97)
    first.set(new TextEncoder().encode('<html lang="nl"><title>Kapsalon</title>'))
    const filler = new Uint8Array(100 * 1024).fill(97)
    const home = trackedResponse([first, filler, filler, filler], {
      status: 200,
      headers: { 'strict-transport-security': 'max-age=1' },
    })
    const httpHop = redirect('https://example.nl/')
    const httpFinal = trackedResponse([new TextEncoder().encode('home')], { status: 200 })
    let homeHits = 0
    mockFetch({
      'https://example.nl/': () => (homeHits++ === 0 ? home.res : httpFinal.res),
      'http://example.nl/': () => httpHop.res,
    })
    const probe = await probeSite(new URL('https://example.nl/'))
    expect(probe.reachable).toBe(true)
    expect(probe.finalUrl).toBe('https://example.nl/')
    expect(probe.headers.hsts).toBe(true)
    expect(probe.html.title).toBe('Kapsalon')
    expect(home.cancelled()).toBe(true)
    expect(httpHop.cancelled()).toBe(true)
    expect(httpFinal.cancelled()).toBe(true)
    expect(probe.httpRedirectConfirmed).toBe(true)
    expect(probe.httpNotUpgraded).toBe(false)
  })

  it('treats a redirect to a private host as unreachable', async () => {
    const calls = mockFetch({ 'https://example.nl/': () => redirect('http://192.168.1.1/').res })
    const probe = await probeSite(new URL('https://example.nl/'))
    expect(probe.reachable).toBe(false)
    expect(calls).toEqual(['https://example.nl/'])
  })

  it('flags an unreadable homepage body and grades no html findings from it', async () => {
    const broken = new Response(
      new ReadableStream<Uint8Array>({
        start(ctl) {
          ctl.error(new Error('stream reset'))
        },
      }),
      { status: 200 },
    )
    let hits = 0
    mockFetch({
      'https://example.nl/': () => (hits++ === 0 ? broken : new Response('ok', { status: 200 })),
      'http://example.nl/': () => redirect('https://example.nl/').res,
    })
    const probe = await probeSite(new URL('https://example.nl/'))
    expect(probe.reachable).toBe(true)
    expect(probe.htmlIncomplete).toBe(true)
    const findings = composeFindings(probe, null).join(' ')
    expect(findings).not.toMatch(/geen mobiele weergave|geen meta-omschrijving|geen titel/)
    expect(deriveGrades(probe, null)).toEqual(deriveGrades(withAllTags(probe), null))
  })

  it('treats a homepage body cut off by the deadline as incomplete, not as missing tags', async () => {
    vi.useFakeTimers()
    try {
      let ticker: ReturnType<typeof setInterval> | undefined
      let cancelled = false
      const slow = new Response(
        new ReadableStream<Uint8Array>({
          start(ctl) {
            ctl.enqueue(new TextEncoder().encode('<html><body>© 2019 '))
            ticker = setInterval(() => {
              ctl.enqueue(new TextEncoder().encode(' '))
            }, 1000)
          },
          cancel() {
            cancelled = true
            clearInterval(ticker)
          },
        }),
        { status: 200 },
      )
      let hits = 0
      mockFetch({
        'https://example.nl/': () => (hits++ === 0 ? slow : new Response('ok', { status: 200 })),
        'http://example.nl/': () => redirect('https://example.nl/').res,
      })
      const pending = probeSite(new URL('https://example.nl/'))
      await vi.advanceTimersByTimeAsync(21_000)
      const probe = await pending
      expect(cancelled).toBe(true)
      expect(probe.htmlIncomplete).toBe(true)
      expect(probe.html.copyrightYear).toBe(2019)
      const findings = composeFindings(probe, null, new Date('2026-12-22')).join(' ')
      expect(findings).not.toMatch(
        /geen mobiele weergave|geen meta-omschrijving|geen titel|copyrightjaar/,
      )
      const now = new Date('2026-12-22')
      expect(deriveGrades(probe, null, now)).toEqual(
        deriveGrades(
          { ...withAllTags(probe), html: { ...withAllTags(probe).html, copyrightYear: undefined } },
          null,
          now,
        ),
      )
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('composeFindings with incomplete html', () => {
  it('says the html was not fully observed instead of claiming a clean site', async () => {
    mockFetch({
      'https://example.nl/': () =>
        new Response('ok', {
          status: 200,
          headers: {
            'strict-transport-security': 'max-age=1',
            'content-security-policy': "default-src 'self'",
          },
        }),
      'http://example.nl/': () => redirect('https://example.nl/').res,
    })
    const probe = await probeSite(new URL('https://example.nl/'))
    const findings = composeFindings({ ...probe, htmlIncomplete: true }, null).join(' ')
    expect(findings).toMatch(/laadde niet volledig/)
    expect(findings).not.toMatch(/technische basis staat er goed bij/)
  })

  it('only names the tags that did not arrive', () => {
    const probe = {
      reachable: true,
      httpNotUpgraded: false,
      htmlIncomplete: true,
      headers: { hsts: true, csp: true, xfo: true, nosniff: true, referrerPolicy: true },
      html: {
        title: 'Kapsalon',
        viewport: true,
        metaDescription: false,
        lang: true,
        wordpress: false,
      },
    }
    const findings = composeFindings(probe, null).join(' ')
    expect(findings).toMatch(/dus meta-omschrijving konden we niet beoordelen/)
    expect(findings).not.toMatch(/titel|mobiele weergave/)
  })

  it('never gives a clean verdict when every graded tag arrived but the body was cut off', () => {
    const probe = {
      reachable: true,
      httpNotUpgraded: false,
      htmlIncomplete: true,
      headers: { hsts: true, csp: true, xfo: true, nosniff: true, referrerPolicy: true },
      html: {
        title: 'Kapsalon',
        viewport: true,
        metaDescription: true,
        lang: true,
        wordpress: false,
      },
    }
    const findings = composeFindings(probe, null).join(' ')
    expect(findings).toMatch(/niet alles op de pagina kon worden beoordeeld/)
    expect(findings).not.toMatch(/technische basis staat er goed bij/)
  })
})

function withAllTags(probe: Awaited<ReturnType<typeof probeSite>>) {
  return {
    ...probe,
    htmlIncomplete: false,
    html: { ...probe.html, title: 'Kapsalon', viewport: true, metaDescription: true, lang: true },
  }
}
