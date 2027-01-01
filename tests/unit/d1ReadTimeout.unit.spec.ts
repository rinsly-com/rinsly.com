import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { D1ReadTimeoutError, isReadOnlySql, withD1ReadTimeout, wrapEnvD1 } from '@/lib/d1ReadTimeout'
import { D1_READ_TIMEOUT_MS } from '@/lib/requestTiming'

type Call = { method: string; sql?: string }

type Stmt = {
  bind: (...args: unknown[]) => Stmt
  all: () => Promise<unknown>
  raw: () => Promise<unknown>
  first: () => Promise<unknown>
  run: () => Promise<unknown>
}

type Db = {
  prepare: (sql: string) => Stmt
  batch: (stmts: Stmt[]) => Promise<unknown>
  exec: (sql: string) => Promise<unknown>
}

function fakeBinding(behaviour: (method: string, sql: string) => Promise<unknown>) {
  const calls: Call[] = []
  const statement = (sql: string): object => ({
    sql,
    bind: () => statement(sql),
    all: () => {
      calls.push({ method: 'all', sql })
      return behaviour('all', sql)
    },
    raw: () => {
      calls.push({ method: 'raw', sql })
      return behaviour('raw', sql)
    },
    first: () => {
      calls.push({ method: 'first', sql })
      return behaviour('first', sql)
    },
    run: () => {
      calls.push({ method: 'run', sql })
      return behaviour('run', sql)
    },
  })
  const binding = {
    prepare: (sql: string) => statement(sql),
    batch: (stmts: { sql: string }[]) => {
      calls.push({ method: 'batch', sql: stmts.map((s) => s.sql).join('; ') })
      return behaviour('batch', stmts.map((s) => s.sql).join('; '))
    },
    exec: (sql: string) => {
      calls.push({ method: 'exec', sql })
      return behaviour('exec', sql)
    },
    withSession: () => binding,
  }
  return { binding, calls }
}

const hang = () => new Promise<unknown>(() => undefined)

let logs: string[] = []

beforeEach(() => {
  vi.useFakeTimers()
  logs = []
  vi.spyOn(console, 'log').mockImplementation((line: unknown) => {
    logs.push(String(line))
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('D1 read timeout', () => {
  it('times out a hanging read and retries it once', async () => {
    let n = 0
    const { binding, calls } = fakeBinding(() => {
      n += 1
      return n === 1 ? hang() : Promise.resolve({ results: [{ id: 1 }] })
    })
    const db = withD1ReadTimeout(binding) as unknown as Db
    const result = db.prepare('SELECT id FROM pages WHERE slug = ?').bind('home').all()
    await vi.advanceTimersByTimeAsync(D1_READ_TIMEOUT_MS)
    await expect(result).resolves.toEqual({ results: [{ id: 1 }] })
    expect(calls.filter((c) => c.method === 'all')).toHaveLength(2)
    const timeouts = logs.map((l) => JSON.parse(l) as Record<string, unknown>).filter((l) => l['kind'] === 'd1-read-timeout')
    expect(timeouts).toHaveLength(1)
    expect(timeouts[0]).toMatchObject({ attempt: 1, retry: true, timeoutMs: D1_READ_TIMEOUT_MS })
  })

  it('surfaces an error when the retry also hangs', async () => {
    const { binding, calls } = fakeBinding(hang)
    const db = withD1ReadTimeout(binding) as unknown as Db
    const result = db.prepare('select id from pages').all()
    const settled = result.then(
      () => 'resolved',
      (error: unknown) => error,
    )
    await vi.advanceTimersByTimeAsync(D1_READ_TIMEOUT_MS * 2)
    const error = await settled
    expect(error).toBeInstanceOf(D1ReadTimeoutError)
    expect(calls).toHaveLength(2)
  })

  it('does not retry a read that fails with an error', async () => {
    const { binding, calls } = fakeBinding(() => {
      throw new Error('boom')
    })
    const db = withD1ReadTimeout(binding) as unknown as Db
    await expect(db.prepare('SELECT 1').raw()).rejects.toThrow('boom')
    expect(calls).toHaveLength(1)
  })

  it('never times out or retries a hanging write', async () => {
    const { binding, calls } = fakeBinding(hang)
    const db = withD1ReadTimeout(binding) as unknown as Db
    let settled = false
    void db.prepare('INSERT INTO pages (slug) VALUES (?)').bind('x').run().then(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(D1_READ_TIMEOUT_MS * 4)
    expect(settled).toBe(false)
    expect(calls).toHaveLength(1)
  })

  it('never retries a write that fails', async () => {
    const { binding, calls } = fakeBinding(() => {
      throw new Error('write failed')
    })
    const db = withD1ReadTimeout(binding) as unknown as Db
    await expect(db.prepare('UPDATE pages SET slug = ?').bind('x').run()).rejects.toThrow('write failed')
    expect(calls).toHaveLength(1)
  })

  it('passes exec through without a timeout', async () => {
    const { binding, calls } = fakeBinding(hang)
    const db = withD1ReadTimeout(binding) as unknown as Db
    void db.exec('SELECT 1')
    await vi.advanceTimersByTimeAsync(D1_READ_TIMEOUT_MS * 3)
    expect(calls).toHaveLength(1)
  })

  it('retries a read-only batch once and leaves a batch with a write alone', async () => {
    let reads = 0
    const read = fakeBinding(() => {
      reads += 1
      return reads === 1 ? hang() : Promise.resolve([])
    })
    const readDb = withD1ReadTimeout(read.binding) as unknown as Db
    const pending = readDb.batch([readDb.prepare('SELECT 1'), readDb.prepare('SELECT 2')])
    await vi.advanceTimersByTimeAsync(D1_READ_TIMEOUT_MS)
    await expect(pending).resolves.toEqual([])
    expect(read.calls.filter((c) => c.method === 'batch')).toHaveLength(2)

    const write = fakeBinding(hang)
    const writeDb = withD1ReadTimeout(write.binding) as unknown as Db
    void writeDb.batch([writeDb.prepare('SELECT 1'), writeDb.prepare('DELETE FROM pages')])
    await vi.advanceTimersByTimeAsync(D1_READ_TIMEOUT_MS * 3)
    expect(write.calls.filter((c) => c.method === 'batch')).toHaveLength(1)
  })

  it('wraps the D1 binding of the Worker env and leaves other bindings alone', () => {
    const { binding } = fakeBinding(() => Promise.resolve([]))
    const assets = { fetch: () => undefined }
    const env = wrapEnvD1({ D1: binding, ASSETS: assets })
    expect(env.D1).not.toBe(binding)
    expect(env.ASSETS).toBe(assets)
    const wrapped = env.D1
    expect(withD1ReadTimeout(wrapped)).toBe(wrapped)
  })

  it('classifies reads conservatively', () => {
    expect(isReadOnlySql('SELECT * FROM pages')).toBe(true)
    expect(isReadOnlySql('  with x as (select 1) select * from x')).toBe(true)
    expect(isReadOnlySql("SELECT 'insert' FROM pages")).toBe(true)
    expect(isReadOnlySql('WITH x AS (DELETE FROM pages RETURNING id) SELECT * FROM x')).toBe(false)
    expect(isReadOnlySql('INSERT INTO pages DEFAULT VALUES')).toBe(false)
    expect(isReadOnlySql('PRAGMA optimize')).toBe(false)
    expect(isReadOnlySql('BEGIN')).toBe(false)
    expect(isReadOnlySql("SELECT 'unterminated")).toBe(false)
  })
})
