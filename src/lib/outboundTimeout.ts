import { SLOW_STEP_MS, currentTiming, logTiming, popStep, pushStep } from './requestTiming'

/**
 * Outbound calls on the render path (media and CDN fetches, Turnstile, R2
 * reads, service bindings, the asset server) get a deadline, so a stalled
 * subrequest fails within seconds instead of holding the request open.
 * Nothing is retried here: a fetch can be a write.
 */
export const OUTBOUND_TIMEOUT_MS = 5000

const WRAPPED = Symbol.for('rinsly.com/outbound-timeout')

const R2_READS = new Set(['get', 'head', 'list'])
const KV_READS = new Set(['get', 'getWithMetadata', 'list'])

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}

function timeoutReason(): DOMException {
  return new DOMException('Outbound call timed out', 'TimeoutError')
}

function logFired(kind: string, target: string, timeoutMs: number, ms: number): void {
  const timing = currentTiming()
  logTiming({ kind: 'outbound-timeout', rid: timing?.rid ?? null, path: timing?.path ?? null, call: kind, target, timeoutMs, ms })
}

function logSlow(kind: string, target: string, ms: number): void {
  if (ms < SLOW_STEP_MS) return
  const timing = currentTiming()
  logTiming({ kind: 'slow-step', rid: timing?.rid ?? null, path: timing?.path ?? null, step: kind, target, ms })
}

function fetchTarget(input: unknown): string {
  try {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : isObject(input) && 'url' in input ? (input as Request).url : ''
    const url = new URL(raw)
    return url.host + url.pathname
  } catch {
    return 'unknown'
  }
}

function callerSignal(init?: RequestInit): AbortSignal | undefined {
  return init?.signal ?? undefined
}

async function readOrAbort(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal: AbortSignal,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  if (signal.aborted) {
    await reader.cancel('outbound timeout').catch(() => undefined)
    throw timeoutReason()
  }
  let onAbort: (() => void) | undefined
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => {
      void reader.cancel('outbound timeout').catch(() => undefined)
      reject(timeoutReason())
    }
    signal.addEventListener('abort', onAbort)
  })
  try {
    return await Promise.race([reader.read(), aborted])
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort)
  }
}

function watchBody(
  response: Response,
  deadline: AbortController,
  timer: ReturnType<typeof setTimeout>,
  timeoutMs: number,
  onTimeout: () => void,
  onDone: () => void,
): Response {
  if (!response.body) {
    clearTimeout(timer)
    onDone()
    return response
  }
  const reader = response.body.getReader()
  clearTimeout(timer)
  let idle: ReturnType<typeof setTimeout> | undefined
  let startedReading = false
  const arm = () => {
    if (idle) clearTimeout(idle)
    idle = setTimeout(() => {
      deadline.abort(timeoutReason())
      if (!startedReading) {
        void reader.cancel('outbound timeout').catch(() => undefined)
        onTimeout()
        onDone()
      }
    }, timeoutMs)
  }
  const stop = () => {
    if (idle) clearTimeout(idle)
  }
  arm()
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      startedReading = true
      arm()
      try {
        const chunk = await readOrAbort(reader, deadline.signal)
        stop()
        if (deadline.signal.aborted) throw timeoutReason()
        if (chunk.done) {
          onDone()
          controller.close()
          return
        }
        controller.enqueue(chunk.value)
      } catch (error) {
        stop()
        if (deadline.signal.aborted) onTimeout()
        onDone()
        controller.error(error)
      }
    },
    cancel(reason) {
      stop()
      onDone()
      return reader.cancel(reason)
    },
  })
  return new Response(body, response)
}

export function wrapFetch(original: typeof fetch, timeoutMs = OUTBOUND_TIMEOUT_MS): typeof fetch {
  const wrapped = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const timing = currentTiming()
    const stepEntry = pushStep(timing, 'outbound-fetch')
    const started = Date.now()
    const target = fetchTarget(input)
    const caller = callerSignal(init)
    const finishStep = () => {
      logSlow('outbound-fetch', target, Date.now() - started)
      popStep(timing, stepEntry)
    }
    if (caller) {
      try {
        return await original(input, init)
      } finally {
        finishStep()
      }
    }
    const deadline = new AbortController()
    const timer = setTimeout(() => {
      deadline.abort(timeoutReason())
    }, timeoutMs)
    let logged = false
    const logOnce = () => {
      if (logged) return
      logged = true
      logFired('fetch', target, timeoutMs, Date.now() - started)
    }
    try {
      const requestSignal = typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined
      const signal = requestSignal ? AbortSignal.any([requestSignal, deadline.signal]) : deadline.signal
      const response = await original(input, { ...init, signal })
      return watchBody(response, deadline, timer, timeoutMs, logOnce, finishStep)
    } catch (error) {
      clearTimeout(timer)
      if (deadline.signal.aborted) logOnce()
      finishStep()
      throw error
    }
  }) as typeof fetch
  return wrapped
}

let fetchInstalled = false

export function installFetchTimeout(timeoutMs = OUTBOUND_TIMEOUT_MS): void {
  if (fetchInstalled) return
  fetchInstalled = true
  globalThis.fetch = wrapFetch(globalThis.fetch.bind(globalThis), timeoutMs)
}

async function withDeadline<T>(kind: string, target: string, timeoutMs: number, run: () => Promise<T>): Promise<T> {
  const timing = currentTiming()
  const stepEntry = pushStep(timing, kind)
  const started = Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      logFired(kind, target, timeoutMs, Date.now() - started)
      reject(timeoutReason())
    }, timeoutMs)
  })
  const attempt = Promise.resolve().then(run)
  attempt.catch(() => {
    return undefined
  })
  try {
    return await Promise.race([attempt, deadline])
  } finally {
    if (timer) clearTimeout(timer)
    logSlow(kind, target, Date.now() - started)
    popStep(timing, stepEntry)
  }
}

function withFetchSignal(args: unknown[], signal: AbortSignal): unknown[] {
  const [input, init] = args
  if (init && typeof init === 'object') {
    const existing = (init as RequestInit).signal
    const merged = existing ? AbortSignal.any([existing, signal]) : signal
    return [input, { ...(init as RequestInit), signal: merged }, ...args.slice(2)]
  }
  if (typeof Request !== 'undefined' && input instanceof Request) {
    return [new Request(input, { signal: AbortSignal.any([input.signal, signal]) }), ...args.slice(1)]
  }
  return [input, { signal }, ...args.slice(1)]
}

function wrapBinding(binding: object, kind: 'r2' | 'kv' | 'fetcher', timeoutMs: number): object {
  if (Reflect.get(binding, WRAPPED) === true) return binding
  const reads = kind === 'r2' ? R2_READS : kind === 'kv' ? KV_READS : new Set(['fetch'])
  return new Proxy(binding, {
    get(target, prop, receiver) {
      if (prop === WRAPPED) return true
      const value: unknown = Reflect.get(target, prop, receiver)
      if (typeof value !== 'function') return value
      if (typeof prop === 'string' && reads.has(prop)) {
        return (...args: unknown[]) => {
          const call = kind === 'fetcher' ? 'binding-fetch' : `${kind}-read`
          if (kind !== 'fetcher') {
            return withDeadline(call, prop, timeoutMs, () =>
              Promise.resolve(Reflect.apply(value as (...a: unknown[]) => unknown, target, args)),
            )
          }
          const started = Date.now()
          const timing = currentTiming()
          const stepEntry = pushStep(timing, call)
          const targetName = fetchTarget(args[0])
          const finishStep = () => {
            logSlow(call, targetName, Date.now() - started)
            popStep(timing, stepEntry)
          }
          const init = args[1] && typeof args[1] === 'object' ? (args[1] as RequestInit) : undefined
          const caller = callerSignal(init)
          if (caller) {
            return Promise.resolve(Reflect.apply(value as (...a: unknown[]) => unknown, target, args)).finally(finishStep)
          }
          const deadline = new AbortController()
          const timer = setTimeout(() => {
            deadline.abort(timeoutReason())
          }, timeoutMs)
          let logged = false
          const logOnce = () => {
            if (logged) return
            logged = true
            logFired(call, targetName, timeoutMs, Date.now() - started)
          }
          const run = Promise.resolve(
            Reflect.apply(value as (...a: unknown[]) => unknown, target, withFetchSignal(args, deadline.signal)),
          )
          run.catch(() => undefined)
          const aborted = new Promise<never>((_, reject) => {
            deadline.signal.addEventListener('abort', () => {
              reject(timeoutReason())
            })
          })
          return Promise.race([run, aborted]).then(
            (result) => {
              if (result instanceof Response) {
                return watchBody(result, deadline, timer, timeoutMs, logOnce, finishStep)
              }
              clearTimeout(timer)
              finishStep()
              return result
            },
            (error: unknown) => {
              clearTimeout(timer)
              if (deadline.signal.aborted) logOnce()
              finishStep()
              throw error
            },
          )
        }
      }
      return (...args: unknown[]) => Reflect.apply(value as (...a: unknown[]) => unknown, target, args)
    },
  })
}

function classify(value: object): 'r2' | 'kv' | 'fetcher' | null {
  const has = (name: string) => typeof Reflect.get(value, name) === 'function'
  if (has('put') && has('get') && has('head') && has('list')) return 'r2'
  if (has('get') && has('put') && has('list') && !has('head')) return 'kv'
  if (has('fetch') && !has('prepare')) return 'fetcher'
  return null
}

export function wrapEnvOutbound<E extends object>(env: E, timeoutMs = OUTBOUND_TIMEOUT_MS): E {
  return new Proxy(env, {
    get(target, prop, receiver) {
      const value: unknown = Reflect.get(target, prop, receiver)
      if (!isObject(value) || prop === 'D1') return value
      const kind = classify(value)
      return kind ? wrapBinding(value, kind, timeoutMs) : value
    },
  })
}

let cacheInstalled = false

function wrapCache(cache: object, timeoutMs: number): object {
  if (Reflect.get(cache, WRAPPED) === true) return cache
  return new Proxy(cache, {
    get(target, prop, receiver) {
      if (prop === WRAPPED) return true
      const value: unknown = Reflect.get(target, prop, receiver)
      if (typeof value !== 'function') return value
      if (prop === 'match') {
        return (...args: unknown[]) =>
          withDeadline('cache-read', 'match', timeoutMs, () =>
            Promise.resolve(Reflect.apply(value as (...a: unknown[]) => unknown, target, args)),
          )
      }
      return (...args: unknown[]) => Reflect.apply(value as (...a: unknown[]) => unknown, target, args)
    },
  })
}

export function installCacheTimeout(timeoutMs = OUTBOUND_TIMEOUT_MS): void {
  if (cacheInstalled) return
  const storage = (globalThis as { caches?: CacheStorage }).caches
  if (!storage || typeof storage.open !== 'function') return
  cacheInstalled = true
  const open = storage.open.bind(storage)
  storage.open = async (name: string) => wrapCache(await open(name), timeoutMs) as Cache
  const current = (storage as unknown as { default?: Cache }).default
  if (current && typeof current.match === 'function') {
    try {
      ;(storage as unknown as { default: Cache }).default = wrapCache(current, timeoutMs) as Cache
    } catch {
      // caches.default can be read-only; caches.open still covers named caches.
    }
  }
}
