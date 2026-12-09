import { CONTEST_WINDOW } from './contestSlugs'
import { contestVerifyExpiresAt } from './contestVerify'
import { CONTEST_WOERDEN_RETENTION_MONTHS } from './contestWoerden'

/**
 * D7 retention (Yaron 1 Dec 2026, 19:00: "D7: yes" = 3 months after the
 * announcement for non-winning entries). Pure selection logic; the runner is
 * scripts/contest-retention.ts (dry-run by default, local bindings only).
 */

export type RetentionRow = {
  id: number | string
  winner?: boolean | null
  createdAt?: string | null
  verifiedAt?: string | null
  verifyExpiresAt?: string | null
  verifyTokenHash?: string | null
  mailCapped?: boolean | null
}

function rowVerifyExpiry(row: RetentionRow): Date | null {
  if (row.verifyExpiresAt) {
    const date = new Date(row.verifyExpiresAt)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (row.createdAt) {
    const created = new Date(row.createdAt)
    return Number.isNaN(created.getTime()) ? null : contestVerifyExpiresAt(created)
  }
  return null
}

/**
 * Unverified rows whose confirm window has ended (7 days or the entry close).
 * Except `mailCapped` rows (stored without a mail, Security L-1): the jury may
 * still confirm those by hand, so they are due only from the entry close, the
 * same rule as `expiredPendingWhere` in contestPurge.ts.
 */
export function planExpiredUnverified(
  rows: readonly RetentionRow[],
  now: Date,
): { ids: Array<number | string> } {
  return {
    ids: rows
      .filter((row) => !row.verifiedAt)
      .filter((row) => !row.mailCapped || Boolean(row.verifyTokenHash) || now.getTime() >= new Date(CONTEST_WINDOW.closesAt).getTime())
      .filter((row) => {
        const expiry = rowVerifyExpiry(row)
        return Boolean(expiry && now.getTime() >= expiry.getTime())
      })
      .map((row) => row.id),
  }
}

/** Verified rows whose mailed token may be dropped after expiry. */
export function planExpiredVerifyHashes(
  rows: readonly RetentionRow[],
  now: Date,
): { ids: Array<number | string> } {
  return {
    ids: rows
      .filter((row) => Boolean(row.verifiedAt && row.verifyTokenHash))
      .filter((row) => {
        const expiry = rowVerifyExpiry(row)
        return Boolean(expiry && now.getTime() >= expiry.getTime())
      })
      .map((row) => row.id),
  }
}

/** D1 bound-parameter budget is 100; stay well under it when `id in (...)`. */
export const CONTEST_RETENTION_DELETE_CHUNK = 50

export function chunkIds<T>(ids: readonly T[], size = CONTEST_RETENTION_DELETE_CHUNK): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < ids.length; i += size) chunks.push([...ids.slice(i, i + size)])
  return chunks
}

/** `announcedAt` + `months` calendar months, in UTC. */
export function retentionCutoff(
  announcedAt: Date,
  months = CONTEST_WOERDEN_RETENTION_MONTHS,
): Date {
  const cutoff = new Date(announcedAt.getTime())
  const day = cutoff.getUTCDate()
  cutoff.setUTCDate(1)
  cutoff.setUTCMonth(cutoff.getUTCMonth() + months)
  const lastDay = new Date(
    Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0),
  ).getUTCDate()
  cutoff.setUTCDate(Math.min(day, lastDay))
  return cutoff
}

export type RetentionPlan =
  | { due: false; reason: 'no_announcement' | 'not_yet'; cutoff?: string; ids: [] }
  | { due: true; cutoff: string; ids: Array<number | string>; keptWinners: number }

/**
 * Which rows may be deleted now. Nothing is due without an announcement date
 * or before the cutoff. The announcement date is CONTEST_ANNOUNCED_AT
 * (2027-05-07, firm); the cutoff is then 2027-08-07. Winners are always
 * kept (their data moves under the prize agreement).
 */
export function planContestRetention(
  rows: readonly RetentionRow[],
  announcedAt: Date | null,
  now: Date,
  months = CONTEST_WOERDEN_RETENTION_MONTHS,
): RetentionPlan {
  if (!announcedAt || Number.isNaN(announcedAt.getTime())) {
    return { due: false, reason: 'no_announcement', ids: [] }
  }
  const cutoff = retentionCutoff(announcedAt, months)
  if (now.getTime() < cutoff.getTime()) {
    return { due: false, reason: 'not_yet', cutoff: cutoff.toISOString(), ids: [] }
  }
  const winners = rows.filter((row) => row.winner === true)
  return {
    due: true,
    cutoff: cutoff.toISOString(),
    ids: rows.filter((row) => row.winner !== true).map((row) => row.id),
    keptWinners: winners.length,
  }
}

/** Parses CONTEST_WOERDEN_ANNOUNCED_AT (ISO date or date-time). Empty or invalid → null. */
export function parseAnnouncedAt(raw: string | undefined): Date | null {
  const value = (raw ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2}))?$/.test(value)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}
