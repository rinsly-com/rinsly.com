import { describe, expect, it, vi } from 'vitest'

import {
  D1UnsubscribeStore,
  INSERT_OPT_OUT_SQL,
  type D1RunResult,
  type D1Statement,
  type UnsubscribeD1,
} from '../../src/lib/unsubscribeD1Store'
import type { OptOutRecord } from '../../src/lib/unsubscribeStore'

const ROW: OptOutRecord = {
  emailHash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  optedOutAt: '2026-12-01T16:00:00.000Z',
  source: 'one-click',
  locale: 'nl',
  tokenVersion: 1,
}

type D1OptOutRow = {
  email_hash: string
  opted_out_at: string
  source: string
  locale: string | null
  token_version: number
}

class MemoryD1 implements NonNullable<UnsubscribeD1> {
  readonly rows = new Map<string, D1OptOutRow>()
  throwOnRun = false
  lastSql = ''
  pending: unknown[] = []

  prepare(query: string): D1Statement {
    this.lastSql = query
    const statement: D1Statement = {
      bind: (...values: unknown[]) => {
        this.pending = values
        return statement
      },
      run: (): Promise<D1RunResult> => {
        if (this.throwOnRun) return Promise.reject(new Error('d1 failed'))
        const [emailHash, optedOutAt, source, locale, tokenVersion] = this.pending
        const hash = String(emailHash)
        if (this.rows.has(hash)) return Promise.resolve({ meta: { changes: 0 } })
        this.rows.set(hash, {
          email_hash: hash,
          opted_out_at: String(optedOutAt),
          source: String(source),
          locale: (locale as string | null) ?? null,
          token_version: Number(tokenVersion),
        })
        return Promise.resolve({ meta: { changes: 1 } })
      },
    }
    return statement
  }
}

describe('D1UnsubscribeStore', () => {
  it('inserts a hashed opt-out and is idempotent on email_hash', async () => {
    const db = new MemoryD1()
    const store = new D1UnsubscribeStore(db)
    expect(await store.record(ROW)).toBe('created')
    expect(
      await store.record({ ...ROW, source: 'confirm', optedOutAt: '2026-12-01T17:00:00.000Z' }),
    ).toBe('exists')
    expect(db.rows.size).toBe(1)
    expect(db.rows.get(ROW.emailHash)).toEqual({
      email_hash: ROW.emailHash,
      opted_out_at: ROW.optedOutAt,
      source: 'one-click',
      locale: 'nl',
      token_version: 1,
    })
    expect(INSERT_OPT_OUT_SQL).toContain('marketing_optouts')
    expect(INSERT_OPT_OUT_SQL).toContain('ON CONFLICT(`email_hash`) DO NOTHING')
    expect(db.lastSql).toBe(INSERT_OPT_OUT_SQL)
  })

  it('fails closed when D1 is missing or the write throws', async () => {
    expect(await new D1UnsubscribeStore(undefined).record(ROW)).toBe('unavailable')
    expect(await new D1UnsubscribeStore(null).record(ROW)).toBe('unavailable')
    const db = new MemoryD1()
    db.throwOnRun = true
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await new D1UnsubscribeStore(db).record(ROW)).toBe('unavailable')
    expect(logged).toHaveBeenCalledWith(
      expect.stringMatching(/^\[unsubscribe\] opt-out write failed: /),
    )
    expect(logged.mock.calls.join(' ')).not.toContain(ROW.emailHash)
    logged.mockRestore()
  })
})
