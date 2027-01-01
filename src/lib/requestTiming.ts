import { AsyncLocalStorage } from 'node:async_hooks'

export const D1_READ_TIMEOUT_MS = 3000
export const SLOW_STEP_MS = 1000
export const STALL_WATCHDOG_MS = 5000

export type RequestTiming = {
  rid: string
  path: string
  startedAt: number
  cold: boolean
  step: string
  stepSince: number
  activeSteps: { step: string; since: number }[]
  firstD1At: number | null
  d1Reads: number
  d1ReadMs: number
  d1MaxMs: number
  d1Writes: number
  d1Timeouts: number
  headersAt: number | null
  status: number | null
  finished: boolean
  watchdog: ReturnType<typeof setTimeout> | null
}

const storage = new AsyncLocalStorage<RequestTiming>()

let isolateRequests = 0

export function currentTiming(): RequestTiming | undefined {
  return storage.getStore()
}

export function runWithTiming<T>(timing: RequestTiming, fn: () => T): T {
  return storage.run(timing, fn)
}

export function newRequestTiming(rid: string, path: string): RequestTiming {
  isolateRequests += 1
  const now = Date.now()
  return {
    rid,
    path,
    startedAt: now,
    cold: isolateRequests === 1,
    step: 'handler',
    stepSince: now,
    activeSteps: [],
    firstD1At: null,
    d1Reads: 0,
    d1ReadMs: 0,
    d1MaxMs: 0,
    d1Writes: 0,
    d1Timeouts: 0,
    headersAt: null,
    status: null,
    finished: false,
    watchdog: null,
  }
}

export function logTiming(fields: Record<string, unknown>): void {
  console.log(JSON.stringify({ evt: 'accp-timing', ...fields }))
}

function refreshStep(timing: RequestTiming): void {
  const current = timing.activeSteps.at(-1)
  if (!current) {
    timing.step = 'handler'
    return
  }
  timing.step = current.step
  timing.stepSince = current.since
}

export function setStep(timing: RequestTiming | undefined, step: string): void {
  if (!timing) return
  timing.activeSteps = []
  timing.step = step
  timing.stepSince = Date.now()
}

export function pushStep(timing: RequestTiming | undefined, step: string): { step: string; since: number } | null {
  if (!timing) return null
  const entry = { step, since: Date.now() }
  timing.activeSteps.push(entry)
  refreshStep(timing)
  return entry
}

export function popStep(timing: RequestTiming | undefined, entry: { step: string; since: number } | null): void {
  if (!timing || !entry) return
  const index = timing.activeSteps.lastIndexOf(entry)
  if (index < 0) return
  timing.activeSteps.splice(index, 1)
  refreshStep(timing)
}

export function startWatchdog(timing: RequestTiming): void {
  timing.watchdog = setTimeout(() => {
    if (timing.finished) return
    const now = Date.now()
    logTiming({
      kind: 'stall',
      rid: timing.rid,
      path: timing.path,
      cold: timing.cold,
      step: timing.step,
      stepMs: now - timing.stepSince,
      elapsedMs: now - timing.startedAt,
      d1Reads: timing.d1Reads,
      headersSent: timing.headersAt !== null,
    })
  }, STALL_WATCHDOG_MS)
}

export function finishRequest(timing: RequestTiming, streamEnd: 'end' | 'cancel' | 'no-body' | 'handler-error' | 'stream-timeout'): void {
  if (timing.finished) return
  timing.finished = true
  if (timing.watchdog) clearTimeout(timing.watchdog)
  const now = Date.now()
  logTiming({
    kind: 'summary',
    rid: timing.rid,
    path: timing.path,
    status: timing.status,
    cold: timing.cold,
    totalMs: now - timing.startedAt,
    beforeFirstD1Ms: timing.firstD1At === null ? null : timing.firstD1At - timing.startedAt,
    headersMs: timing.headersAt === null ? null : timing.headersAt - timing.startedAt,
    d1Reads: timing.d1Reads,
    d1ReadMs: Math.round(timing.d1ReadMs),
    d1MaxMs: Math.round(timing.d1MaxMs),
    d1Writes: timing.d1Writes,
    d1Timeouts: timing.d1Timeouts,
    streamEnd,
  })
}
