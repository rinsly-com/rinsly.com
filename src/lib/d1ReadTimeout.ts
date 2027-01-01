import {
  D1_READ_TIMEOUT_MS,
  SLOW_STEP_MS,
  currentTiming,
  logTiming,
  setStep,
} from './requestTiming'

/**
 * A stalled D1 read on accp held requests open until the client gave up
 * (1 Jan 2027). Reads get one timeout and one retry. Writes, DDL, transaction
 * control and anything that cannot be classified as a read pass through
 * untouched, so a timed-out attempt can never repeat a write. The abandoned
 * attempt is a read, so letting it finish later changes nothing.
 */

const WRAPPED = Symbol.for('rinsly.com/d1-read-timeout')

const READ_START = new Set(['select', 'explain', 'with'])

const WRITE_WORDS = new Set([
  'insert',
  'update',
  'delete',
  'replace',
  'returning',
  'create',
  'drop',
  'alter',
  'begin',
  'commit',
  'rollback',
  'savepoint',
  'release',
  'attach',
  'detach',
  'reindex',
  'vacuum',
  'analyze',
  'pragma',
])

const STATEMENT_METHODS = new Set(['all', 'raw', 'first', 'run'])

export class D1ReadTimeoutError extends Error {
  readonly code = 'RINSLY_D1_READ_TIMEOUT'
  constructor(ms: number) {
    super(`D1 read timed out after ${ms} ms on both attempts`)
    this.name = 'D1ReadTimeoutError'
  }
}

type StatementMeta = { raw: object; sql: string }
const statements = new WeakMap<object, StatementMeta>()

export function isReadOnlySql(sql: string): boolean {
  const parsed = tokenizeSql(sql)
  if (!parsed.ok) return false
  const first = parsed.words[0]
  if (!READ_START.has(first)) return false
  return !parsed.words.some((word) => WRITE_WORDS.has(word))
}

function tokenizeSql(sql: string): { ok: boolean; words: string[] } {
  const words: string[] = []
  let i = 0
  while (i < sql.length) {
    const c = sql.charAt(i)
    if (/\s/.test(c)) {
      i += 1
      continue
    }
    if (c === '-' && sql.charAt(i + 1) === '-') {
      i += 2
      while (i < sql.length && sql.charAt(i) !== '\n') i += 1
      continue
    }
    if (c === '/' && sql.charAt(i + 1) === '*') {
      const end = sql.indexOf('*/', i + 2)
      if (end < 0) return { ok: false, words }
      i = end + 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const closed = skipQuoted(sql, i, c)
      if (closed < 0) return { ok: false, words }
      i = closed
      continue
    }
    if (c === '[') {
      const closed = sql.indexOf(']', i + 1)
      if (closed < 0) return { ok: false, words }
      i = closed + 1
      continue
    }
    if (/[A-Za-z_]/.test(c)) {
      const start = i
      i += 1
      while (i < sql.length && /[A-Za-z0-9_$]/.test(sql.charAt(i))) i += 1
      words.push(sql.slice(start, i).toLowerCase())
      continue
    }
    i += 1
  }
  return { ok: true, words }
}

function skipQuoted(sql: string, start: number, quote: string): number {
  let i = start + 1
  while (i < sql.length) {
    if (sql.charAt(i) === quote) {
      if (sql.charAt(i + 1) === quote) {
        i += 2
        continue
      }
      return i + 1
    }
    i += 1
  }
  return -1
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}

function invoke(target: object, prop: string, args: unknown[]): unknown {
  const fn: unknown = Reflect.get(target, prop)
  if (typeof fn !== 'function') throw new TypeError(`D1 ${prop} is not a function`)
  return Reflect.apply(fn as (...a: unknown[]) => unknown, target, args)
}

function forward(target: object, prop: string | symbol, receiver: unknown): unknown {
  const value: unknown = Reflect.get(target, prop, receiver)
  if (typeof value !== 'function') return value
  return (...args: unknown[]) => Reflect.apply(value as (...a: unknown[]) => unknown, target, args)
}

export function withD1ReadTimeout<T extends object>(binding: T, timeoutMs = D1_READ_TIMEOUT_MS): T {
  if (Reflect.get(binding, WRAPPED) === true) return binding
  return wrapDatabase(binding, timeoutMs) as T
}

export function wrapEnvD1<E extends object>(env: E, timeoutMs = D1_READ_TIMEOUT_MS): E {
  return new Proxy(env, {
    get(target, prop, receiver) {
      const value: unknown = Reflect.get(target, prop, receiver)
      if (prop === 'D1' && isObject(value)) return withD1ReadTimeout(value, timeoutMs)
      return value
    },
  })
}

function wrapDatabase(db: object, timeoutMs: number): object {
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop === WRAPPED) return true
      if (prop === 'prepare') {
        return (sql: string) => {
          const statement = invoke(target, 'prepare', [sql])
          if (!isObject(statement)) throw new TypeError('D1 prepare did not return a statement')
          return wrapStatement(statement, sql, timeoutMs)
        }
      }
      if (prop === 'batch') {
        return (input: unknown) => {
          if (!Array.isArray(input)) return invoke(target, 'batch', [input])
          const raw = input.map((statement: unknown) =>
            isObject(statement) ? (statements.get(statement)?.raw ?? statement) : statement,
          )
          const readOnly =
            input.length > 0 &&
            input.every((statement: unknown) => {
              if (!isObject(statement)) return false
              const sql = statements.get(statement)?.sql
              return sql !== undefined && isReadOnlySql(sql)
            })
          const run = () => invoke(target, 'batch', [raw])
          return timed(readOnly ? 'd1-read' : 'd1-write', 'batch', readOnly, run, timeoutMs)
        }
      }
      if (prop === 'withSession') {
        const original: unknown = Reflect.get(target, 'withSession', receiver)
        if (typeof original !== 'function') return original
        return (...args: unknown[]) => {
          const session = Reflect.apply(original as (...a: unknown[]) => unknown, target, args)
          if (!isObject(session)) throw new TypeError('D1 withSession did not return a session')
          return withD1ReadTimeout(session, timeoutMs)
        }
      }
      return forward(target, prop, receiver)
    },
  })
}

function wrapStatement(raw: object, sql: string, timeoutMs: number): object {
  const wrapped: object = new Proxy(raw, {
    get(target, prop, receiver) {
      if (prop === 'bind') {
        return (...args: unknown[]) => {
          const bound = invoke(target, 'bind', args)
          if (!isObject(bound)) throw new TypeError('D1 bind did not return a statement')
          return wrapStatement(bound, sql, timeoutMs)
        }
      }
      if (typeof prop === 'string' && STATEMENT_METHODS.has(prop)) {
        const method = prop
        return (...args: unknown[]) => {
          const readOnly = isReadOnlySql(sql)
          const run = () => invoke(target, method, args)
          return timed(readOnly ? 'd1-read' : 'd1-write', method, readOnly, run, timeoutMs)
        }
      }
      return forward(target, prop, receiver)
    },
  })
  statements.set(wrapped, { raw, sql })
  return wrapped
}

async function timed(
  kind: 'd1-read' | 'd1-write',
  method: string,
  readOnly: boolean,
  run: () => unknown,
  timeoutMs: number,
): Promise<unknown> {
  const timing = currentTiming()
  const previousStep = timing?.step
  if (timing && timing.firstD1At === null) timing.firstD1At = Date.now()
  setStep(timing, kind)
  const started = Date.now()
  try {
    if (!readOnly) {
      if (timing) timing.d1Writes += 1
      return await run()
    }
    return await readWithTimeout(run, method, timeoutMs)
  } finally {
    const ms = Date.now() - started
    if (timing && readOnly) {
      timing.d1Reads += 1
      timing.d1ReadMs += ms
      timing.d1MaxMs = Math.max(timing.d1MaxMs, ms)
    }
    if (timing && ms >= SLOW_STEP_MS) {
      logTiming({ kind: 'slow-step', rid: timing.rid, path: timing.path, step: kind, method, ms })
    }
    setStep(timing, previousStep === kind || previousStep === undefined ? 'handler' : previousStep)
  }
}

async function readWithTimeout(run: () => unknown, method: string, timeoutMs: number): Promise<unknown> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await raceTimeout(run, timeoutMs)
    } catch (error) {
      if (!(error instanceof AttemptTimeout)) throw error
      const timing = currentTiming()
      if (timing) timing.d1Timeouts += 1
      logTiming({
        kind: 'd1-read-timeout',
        rid: timing?.rid ?? null,
        path: timing?.path ?? null,
        method,
        attempt,
        timeoutMs,
        retry: attempt === 1,
      })
      if (attempt === 2) throw new D1ReadTimeoutError(timeoutMs)
    }
  }
  throw new D1ReadTimeoutError(timeoutMs)
}

class AttemptTimeout extends Error {}

function raceTimeout(run: () => unknown, timeoutMs: number): Promise<unknown> {
  const attempt = Promise.resolve().then(run)
  attempt.catch(() => {
    return undefined
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new AttemptTimeout())
    }, timeoutMs)
  })
  return Promise.race([attempt, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
}
