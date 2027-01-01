import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { OUTBOUND_TIMEOUT_MS, installCacheTimeout, wrapEnvOutbound, wrapFetch } from '@/lib/outboundTimeout'

let logs: Record<string, unknown>[] = []

beforeEach(() => {
  vi.useFakeTimers()
  logs = []
  vi.spyOn(console, 'log').mockImplementation((line: unknown) => {
    logs.push(JSON.parse(String(line)) as Record<string, unknown>)
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('outbound timeout', () => {
  it('aborts a hanging fetch with a TimeoutError and logs it', async () => {
    const hanging = ((_input: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'))
        })
      })) as typeof fetch
    const f = wrapFetch(hanging, 1000)
    const settled = f('https://cdn.rinsly.com/logo.png?token=secret').then(
      () => 'resolved',
      (error: unknown) => error,
    )
    await vi.advanceTimersByTimeAsync(1000)
    const error = await settled
    expect(error).toBeInstanceOf(DOMException)
    const fired = logs.filter((l) => l['kind'] === 'outbound-timeout')
    expect(fired).toHaveLength(1)
    expect(fired[0]).toMatchObject({ call: 'fetch', target: 'cdn.rinsly.com/logo.png', timeoutMs: 1000 })
    expect(JSON.stringify(logs)).not.toContain('secret')
  })

  it('passes a fast fetch through unchanged', async () => {
    const ok = (() => Promise.resolve(new Response('ok'))) as typeof fetch
    const res = await wrapFetch(ok)('https://cdn.rinsly.com/a.webp')
    expect(await res.text()).toBe('ok')
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toHaveLength(0)
  })

  it('keeps a caller abort as the caller abort', async () => {
    const hanging = ((_input: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'))
        })
      })) as typeof fetch
    const controller = new AbortController()
    const settled = wrapFetch(hanging, 1000)('https://cdn.rinsly.com/a.webp', { signal: controller.signal }).then(
      () => 'resolved',
      (error: unknown) => error,
    )
    controller.abort()
    await settled
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toHaveLength(0)
  })

  it('times out a hanging R2 read and never touches R2 writes', async () => {
    let puts = 0
    const bucket = {
      get: () => new Promise(() => undefined),
      head: () => Promise.resolve(null),
      list: () => Promise.resolve({ objects: [] }),
      put: () => {
        puts += 1
        return new Promise(() => undefined)
      },
      delete: () => Promise.resolve(),
    }
    const env = wrapEnvOutbound({ R2: bucket, D1: { prepare: () => undefined } }, 1000)
    const read = env.R2.get().then(
      () => 'resolved',
      (error: unknown) => error,
    )
    void env.R2.put()
    await vi.advanceTimersByTimeAsync(1000)
    expect(await read).toBeInstanceOf(DOMException)
    expect(puts).toBe(1)
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toHaveLength(1)
    expect(typeof env.D1.prepare).toBe('function')
  })

  it('uses a 5 s default outbound timeout', () => {
    expect(OUTBOUND_TIMEOUT_MS).toBe(5000)
  })

  it('aborts a hanging service-binding fetch and logs it', async () => {
    let seen: AbortSignal | undefined
    const binding = {
      fetch: (_input: unknown, init?: RequestInit) => {
        seen = init?.signal ?? undefined
        return new Promise(() => undefined)
      },
    }
    const env = wrapEnvOutbound({ ASSETS: binding }, 1000)
    const settled = env.ASSETS.fetch('https://accp.rinsly.com/logo.svg').then(
      () => 'resolved',
      (error: unknown) => error,
    )
    await vi.advanceTimersByTimeAsync(1000)
    expect(await settled).toBeInstanceOf(DOMException)
    expect(seen?.aborted).toBe(true)
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toMatchObject([{ call: 'binding-fetch' }])
  })

  it('times out a hanging cache match and leaves cache writes alone', async () => {
    let puts = 0
    const cache = {
      match: () => new Promise(() => undefined),
      put: () => {
        puts += 1
        return new Promise(() => undefined)
      },
    }
    const storage = {
      open: () => Promise.resolve(cache),
      default: cache,
    }
    Object.defineProperty(globalThis, 'caches', { value: storage, configurable: true })
    installCacheTimeout(1000)
    const opened = await (storage.open as (name: string) => Promise<typeof cache>)('incremental-cache')
    const read = (opened.match as (key: string) => Promise<unknown>)('https://accp.rinsly.com/nl').then(
      () => 'resolved',
      (error: unknown) => error,
    )
    void (opened.put as (key: string, value: Response) => Promise<unknown>)('https://accp.rinsly.com/nl', new Response('x'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(await read).toBeInstanceOf(DOMException)
    expect(puts).toBe(1)
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toMatchObject([{ call: 'cache-read' }])
  })
})

describe('outbound body and caller deadlines', () => {
  it('aborts a fetch whose body stalls after the headers', async () => {
    const hangingBody = (() =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start() {
              return undefined
            },
          }),
        ),
      )) as typeof fetch
    const res = await wrapFetch(hangingBody, 1000)('https://cdn.rinsly.com/media/photo.jpg')
    const body = res.body
    if (!body) throw new Error('missing body')
    const reader = body.getReader()
    const settled = reader.read().then(
      () => 'resolved',
      (error: unknown) => error,
    )
    await vi.advanceTimersByTimeAsync(1000)
    expect(await settled).toBeInstanceOf(DOMException)
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toHaveLength(1)
  })

  it('leaves a fetch that already has a caller signal on that signal', async () => {
    let seen: AbortSignal | undefined
    const slow = ((_input: unknown, init?: RequestInit) => {
      seen = init?.signal ?? undefined
      return new Promise<Response>(() => undefined)
    }) as typeof fetch
    const controller = new AbortController()
    void wrapFetch(slow, 1000)('https://www.googleapis.com/pagespeedonline/v5/runPagespeed', {
      signal: controller.signal,
    })
    await vi.advanceTimersByTimeAsync(5000)
    expect(seen).toBe(controller.signal)
    expect(controller.signal.aborted).toBe(false)
    expect(logs.filter((l) => l['kind'] === 'outbound-timeout')).toHaveLength(0)
  })
})
