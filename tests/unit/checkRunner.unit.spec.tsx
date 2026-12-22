// @vitest-environment jsdom

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act, createElement, type ReactElement } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'

import { CheckAanvraagForm } from '@/components/check/CheckAanvraagForm'
import { CheckRunner } from '@/components/check/CheckRunner'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@rinsly-com/site-core/ui', () => ({
  Turnstile: () => null,
  turnstileHeaders: () => ({}),
}))

type FetchMock = ReturnType<typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>>

const TOKEN = 'tok-123'
const roots: Root[] = []
const assign = vi.fn()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

const startOk = () => json({ ok: true, token: TOKEN })
const poll = (state: string, step = 'probe') => json({ ok: true, status: { state, step } })

/** A promise the test settles by hand, to keep a request pending. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

/** Lets a mocked fetch reject like the real one when its signal aborts (run abort or deadline). */
function withAbort(init: RequestInit | undefined, response: Promise<Response>): Promise<Response> {
  const signal = init?.signal
  if (!signal) return response
  return new Promise<Response>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason as Error)
      return
    }
    signal.addEventListener('abort', () => { reject(signal.reason as Error); }, { once: true })
    response.then(resolve, reject)
  })
}

function mount(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  let root!: Root
  act(() => {
    root = createRoot(container)
    root.render(ui)
  })
  roots.push(root)
  return {
    container,
    unmount() {
      act(() => {
        root.unmount()
      })
      roots.splice(roots.indexOf(root), 1)
    },
  }
}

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

/** Advances fake timers inside act and lets the awaited fetches settle. */
async function tick(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

function urlOf(call: [RequestInfo | URL, (RequestInit | undefined)?]): string {
  const input = call[0]
  return typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
}

function statusCalls(fetchMock: FetchMock) {
  return fetchMock.mock.calls.filter((call) => urlOf(call).includes('/api/check-run/status'))
}

async function startCheck() {
  fireEvent.change(screen.getByLabelText('Uw websiteadres'), { target: { value: 'www.example.nl' } })
  const form = document.querySelector('form')
  if (!form) throw new Error('missing form')
  await act(async () => {
    fireEvent.submit(form)
    await Promise.resolve()
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  // Node's AbortSignal.timeout runs on a timer that fake timers do not control.
  // Drive it with a setTimeout so the 10 s deadline follows the fake clock.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
    const controller = new AbortController()
    setTimeout(() => {
      controller.abort(new DOMException('The operation timed out.', 'TimeoutError'))
    }, ms)
    return controller.signal
  })
  assign.mockReset()
  // jsdom cannot navigate; record the redirect instead.
  const realLocation = window.location
  const stubLocation = {
    assign,
    get href() {
      return realLocation.href
    },
  }
  Object.defineProperty(window, 'location', { configurable: true, value: stubLocation })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  for (const root of roots) act(() => { root.unmount(); })
  roots.length = 0
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('CheckRunner poll state machine', () => {
  it('starts the check, polls, and shows the scorecard link and completion callback when done', async () => {
    const fetchMock: FetchMock = vi.fn()
    const onComplete = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    fetchMock.mockResolvedValueOnce(poll('running', 'psi'))
    fetchMock.mockResolvedValueOnce(poll('done', 'compose'))
    vi.stubGlobal('fetch', fetchMock)

    mount(<CheckRunner onComplete={onComplete} />)
    await startCheck()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const startInit = fetchMock.mock.calls[0][1]
    expect(urlOf(fetchMock.mock.calls[0])).toBe('/api/check-run')
    expect(startInit?.method).toBe('POST')
    expect(JSON.parse(startInit?.body as string)).toEqual({ url: 'www.example.nl', bedrijfsnaam: '' })
    expect(screen.getByText(/We testen www\.example\.nl/)).toBeTruthy()

    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(1)
    expect(urlOf(statusCalls(fetchMock)[0])).toBe(`/api/check-run/status?token=${TOKEN}`)
    expect(onComplete).not.toHaveBeenCalled()

    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(2)
    expect(assign).not.toHaveBeenCalled()
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('link', { name: /open volledige scorecard/i }).getAttribute('href')).toBe(`/check/${TOKEN}`)

    await tick(10_000)
    expect(statusCalls(fetchMock)).toHaveLength(2)
  })

  it('clears earlier results through onReset when a new check starts', async () => {
    const fetchMock: FetchMock = vi.fn()
    const onReset = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    vi.stubGlobal('fetch', fetchMock)

    mount(<CheckRunner onReset={onReset} />)
    await startCheck()

    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('keeps waiting while the status is not written yet (404), then finishes', async () => {
    const fetchMock: FetchMock = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    fetchMock.mockResolvedValueOnce(json({ ok: false }, 404))
    fetchMock.mockResolvedValueOnce(poll('done'))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(1)
    expect(screen.getByText(/We testen/)).toBeTruthy()

    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(2)
    expect(screen.getByRole('link', { name: /open volledige scorecard/i }).getAttribute('href')).toBe(`/check/${TOKEN}`)
  })

  it('retries after a status request fails on the network', async () => {
    const fetchMock: FetchMock = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockResolvedValueOnce(poll('done'))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)
    expect(screen.getByText(/We testen/)).toBeTruthy()
    await tick(2500)
    expect(screen.getByRole('link', { name: /open volledige scorecard/i }).getAttribute('href')).toBe(`/check/${TOKEN}`)
  })

  it('shows the rate limit message from the start response', async () => {
    const fetchMock: FetchMock = vi.fn(() => Promise.resolve(json({ ok: false, error: 'rate_limited' }, 429)))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick()

    expect(screen.getByRole('alert').textContent).toMatch(/maximum aantal gratis checks/)
    await tick(10_000)
    expect(statusCalls(fetchMock)).toHaveLength(0)
  })

  it('shows the validation message from the start response', async () => {
    const fetchMock: FetchMock = vi.fn(() => Promise.resolve(json({ ok: false, error: 'validation' }, 400)))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick()

    expect(screen.getByRole('alert').textContent).toMatch(/geen geldig websiteadres/)
  })

  it('shows the fallback message when the start request fails', async () => {
    const fetchMock: FetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick()

    expect(screen.getByRole('alert').textContent).toMatch(/kon niet worden gestart/)
  })

  it('shows an error that points to the manual form when the report fails', async () => {
    const fetchMock: FetchMock = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    fetchMock.mockResolvedValueOnce(poll('error'))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)

    expect(screen.getByRole('alert').textContent).toMatch(/niet volledig beoordelen/)
    expect(assign).not.toHaveBeenCalled()
    await tick(10_000)
    expect(statusCalls(fetchMock)).toHaveLength(1)
  })

  it('stops polling after 150 s and points to the manual form', async () => {
    const fetchMock: FetchMock = vi.fn((input) =>
      Promise.resolve(urlOf([input]).includes('/status') ? poll('running', 'psi') : startOk()),
    )
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(150_000)
    expect(screen.queryByRole('alert')).toBeNull()

    await tick(5_000)
    expect(screen.getByRole('alert').textContent).toMatch(/duurt langer dan verwacht/)
    const polls = statusCalls(fetchMock).length
    await tick(10_000)
    expect(statusCalls(fetchMock)).toHaveLength(polls)
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('CheckRunner leaves nothing running after unmount (F-W54MFX)', () => {
  it('(a) does not start polling or redirect when unmounted during the start request', async () => {
    const start = deferred<Response>()
    const fetchMock: FetchMock = vi.fn((input, init) =>
      withAbort(init, urlOf([input]).includes('/status') ? Promise.resolve(poll('done')) : start.promise),
    )
    vi.stubGlobal('fetch', fetchMock)

    const view = mount(createElement(CheckRunner))
    await startCheck()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    view.unmount()
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)

    start.resolve(startOk())
    await tick(20_000)
    expect(statusCalls(fetchMock)).toHaveLength(0)
    expect(assign).not.toHaveBeenCalled()
  })

  it('(b) does not redirect when unmounted while a status request is pending', async () => {
    const status = deferred<Response>()
    const fetchMock: FetchMock = vi.fn((input, init) =>
      withAbort(init, urlOf([input]).includes('/status') ? status.promise : Promise.resolve(startOk())),
    )
    vi.stubGlobal('fetch', fetchMock)

    const view = mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(1)

    view.unmount()
    expect(statusCalls(fetchMock)[0][1]?.signal?.aborted).toBe(true)

    status.resolve(poll('done'))
    await tick(20_000)
    expect(statusCalls(fetchMock)).toHaveLength(1)
    expect(assign).not.toHaveBeenCalled()
  })

  it('does not poll again when unmounted during the pause between polls', async () => {
    const fetchMock: FetchMock = vi.fn((input) =>
      Promise.resolve(urlOf([input]).includes('/status') ? poll('running') : startOk()),
    )
    vi.stubGlobal('fetch', fetchMock)

    const view = mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(1)

    view.unmount()
    await tick(20_000)
    expect(statusCalls(fetchMock)).toHaveLength(1)
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('CheckRunner keeps polls from overlapping and gives requests a deadline (F-9A1NJQ)', () => {
  it('has at most one status request in flight, even when a poll is slow', async () => {
    const slow = deferred<Response>()
    const fetchMock: FetchMock = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    fetchMock.mockImplementationOnce((_input, init) => withAbort(init, slow.promise))
    fetchMock.mockImplementation((_input, init) => withAbort(init, Promise.resolve(poll('running', 'psi'))))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(1)

    // The first status request is still pending well past the 2.5 s poll interval.
    await tick(5_000)
    expect(statusCalls(fetchMock)).toHaveLength(1)

    slow.resolve(poll('running', 'compose'))
    await tick()
    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(2)
  })

  it('shows the start error that points to the manual form when the start request does not answer within 10 s', async () => {
    const never = deferred<Response>()
    const fetchMock: FetchMock = vi.fn((_input, init) => withAbort(init, never.promise))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(9_000)
    expect(screen.queryByRole('alert')).toBeNull()

    await tick(1_500)
    expect(screen.getByRole('alert').textContent).toMatch(/kon niet worden gestart.*formulier hieronder/)
    expect(statusCalls(fetchMock)).toHaveLength(0)
  })

  it('gives up on a status request after 10 s and polls again', async () => {
    const never = deferred<Response>()
    const fetchMock: FetchMock = vi.fn()
    fetchMock.mockResolvedValueOnce(startOk())
    fetchMock.mockImplementationOnce((_input, init) => withAbort(init, never.promise))
    fetchMock.mockImplementation((_input, init) => withAbort(init, Promise.resolve(poll('done'))))
    vi.stubGlobal('fetch', fetchMock)

    mount(createElement(CheckRunner))
    await startCheck()
    await tick(2500)
    await tick(10_000)
    expect(statusCalls(fetchMock)[0][1]?.signal?.aborted).toBe(true)
    expect(assign).not.toHaveBeenCalled()

    await tick(2500)
    expect(statusCalls(fetchMock)).toHaveLength(2)
    expect(screen.getByRole('link', { name: /open volledige scorecard/i }).getAttribute('href')).toBe(`/check/${TOKEN}`)
  })
})

describe('CheckAanvraagForm error paths', () => {
  function setValue(id: string, value: string) {
    const el = document.getElementById(id)
    if (!(el instanceof HTMLInputElement)) throw new Error(`missing #${id}`)
    fireEvent.change(el, { target: { value } })
  }

  async function submitForm() {
    const form = document.querySelector('form')
    if (!form) throw new Error('missing form')
    await act(async () => {
      fireEvent.submit(form)
      await Promise.resolve()
    })
    await tick()
  }

  it('does not post when the input is incomplete', async () => {
    const fetchMock: FetchMock = vi.fn(() => Promise.resolve(json({ ok: true })))
    vi.stubGlobal('fetch', fetchMock)

    hydrate(createElement(CheckAanvraagForm))
    setValue('check-url', 'www.example.nl')
    setValue('check-naam', 'Ada')
    // no phone number
    await submitForm()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toMatch(/Vul uw websiteadres, naam en telefoonnummer in/)
  })

  it('shows the error paragraph with the mail address when the server answers 422', async () => {
    const fetchMock: FetchMock = vi.fn(() => Promise.resolve(json({ ok: false }, 422)))
    vi.stubGlobal('fetch', fetchMock)

    hydrate(createElement(CheckAanvraagForm))
    setValue('check-url', 'www.example.nl')
    setValue('check-naam', 'Ada')
    setValue('check-telefoon', '0612345678')
    await submitForm()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toMatch(/Er ging iets mis bij het versturen/)
    expect(alert.querySelector('a')?.getAttribute('href')).toBe('mailto:contact@rinsly.com')
  })
})

describe('CheckRunner works without AbortSignal.any and AbortSignal.timeout (Bugbot 4945982619)', () => {
  it('completes a check and shows the scorecard link when those static methods are missing', async () => {
    const anyDesc = Object.getOwnPropertyDescriptor(AbortSignal, 'any')
    const timeoutDesc = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')
    Reflect.deleteProperty(AbortSignal, 'any')
    Reflect.deleteProperty(AbortSignal, 'timeout')
    try {
      expect('any' in AbortSignal).toBe(false)
      expect('timeout' in AbortSignal).toBe(false)

      const fetchMock: FetchMock = vi.fn()
      fetchMock.mockResolvedValueOnce(startOk())
      fetchMock.mockResolvedValueOnce(poll('running', 'psi'))
      fetchMock.mockResolvedValueOnce(poll('done', 'compose'))
      vi.stubGlobal('fetch', fetchMock)

      mount(createElement(CheckRunner))
      await startCheck()
      await tick(2500)
      await tick(2500)

      expect(statusCalls(fetchMock)).toHaveLength(2)
      expect(screen.getByRole('link', { name: /open volledige scorecard/i }).getAttribute('href')).toBe(`/check/${TOKEN}`)
      expect(screen.queryByRole('alert')).toBeNull()
      // The per-request deadline timers were cleared when each request finished.
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      if (anyDesc) Object.defineProperty(AbortSignal, 'any', anyDesc)
      if (timeoutDesc) Object.defineProperty(AbortSignal, 'timeout', timeoutDesc)
    }
  })

  it('still gives a hanging status request a 10 s deadline and polls again without those methods', async () => {
    const anyDesc = Object.getOwnPropertyDescriptor(AbortSignal, 'any')
    const timeoutDesc = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')
    Reflect.deleteProperty(AbortSignal, 'any')
    Reflect.deleteProperty(AbortSignal, 'timeout')
    try {
      const never = deferred<Response>()
      const fetchMock: FetchMock = vi.fn()
      fetchMock.mockResolvedValueOnce(startOk())
      fetchMock.mockImplementationOnce((_input, init) => withAbort(init, never.promise))
      fetchMock.mockImplementation((_input, init) => withAbort(init, Promise.resolve(poll('done'))))
      vi.stubGlobal('fetch', fetchMock)

      mount(createElement(CheckRunner))
      await startCheck()
      await tick(2500)
      await tick(10_000)
      expect(statusCalls(fetchMock)[0][1]?.signal?.aborted).toBe(true)

      await tick(2500)
      expect(statusCalls(fetchMock)).toHaveLength(2)
      expect(screen.getByRole('link', { name: /open volledige scorecard/i }).getAttribute('href')).toBe(`/check/${TOKEN}`)
    } finally {
      if (anyDesc) Object.defineProperty(AbortSignal, 'any', anyDesc)
      if (timeoutDesc) Object.defineProperty(AbortSignal, 'timeout', timeoutDesc)
    }
  })
})
