/**
 * D1 adapter for marketing opt-outs. Writes hashed identity only.
 * Missing bindings or a query failure fail closed (`unavailable`).
 */
import { logCaught } from './logCaught'
import type { OptOutRecord, StoreResult, UnsubscribeStore } from './unsubscribeStore'

export const INSERT_OPT_OUT_SQL =
  'INSERT INTO `marketing_optouts` (`email_hash`, `opted_out_at`, `source`, `locale`, `token_version`) VALUES (?, ?, ?, ?, ?) ON CONFLICT(`email_hash`) DO NOTHING'

export type D1RunResult = { meta: { changes: number } }

export type D1Statement = {
  bind: (...values: unknown[]) => D1Statement
  run: () => Promise<D1RunResult>
}

export type UnsubscribeD1 = { prepare: (query: string) => D1Statement } | null | undefined

export class D1UnsubscribeStore implements UnsubscribeStore {
  constructor(private readonly db: UnsubscribeD1) {}

  async record(row: OptOutRecord): Promise<StoreResult> {
    if (!this.db) return 'unavailable'
    try {
      const result = await this.db
        .prepare(INSERT_OPT_OUT_SQL)
        .bind(row.emailHash, row.optedOutAt, row.source, row.locale, row.tokenVersion)
        .run()
      return result.meta.changes === 0 ? 'exists' : 'created'
    } catch (err) {
      logCaught('[unsubscribe] opt-out write failed', err)
      return 'unavailable'
    }
  }
}
