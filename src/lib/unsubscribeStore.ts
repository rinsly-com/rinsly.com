/**
 * Persistence for a marketing opt-out. Production uses `D1UnsubscribeStore`
 * against `marketing_optouts` (see docs/marketing-unsubscribe.md).
 * {@link UnavailableUnsubscribeStore} remains for tests and as a stand-in
 * when the adapter cannot open D1.
 */
import type { UnsubscribeLocale } from './unsubscribeToken'

export type OptOutSource = 'one-click' | 'confirm'

export type OptOutRecord = {
  emailHash: string
  optedOutAt: string
  source: OptOutSource
  locale: UnsubscribeLocale
  tokenVersion: 1
}

export type StoreResult = 'created' | 'exists' | 'unavailable'

export interface UnsubscribeStore {
  record(row: OptOutRecord): Promise<StoreResult>
}

/** In-memory store for tests. Idempotent on emailHash. */
export class MemoryUnsubscribeStore implements UnsubscribeStore {
  readonly rows: OptOutRecord[] = []

  record(row: OptOutRecord): Promise<StoreResult> {
    if (this.rows.some((existing) => existing.emailHash === row.emailHash)) {
      return Promise.resolve('exists')
    }
    this.rows.push(row)
    return Promise.resolve('created')
  }
}

/** Production stand-in until the D1 table is approved and migrated. */
export class UnavailableUnsubscribeStore implements UnsubscribeStore {
  record(_row: OptOutRecord): Promise<StoreResult> {
    return Promise.resolve('unavailable')
  }
}
