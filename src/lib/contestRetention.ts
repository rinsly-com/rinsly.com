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
 * (the announcement date is not decided yet; the entry window is, see CONTEST_WINDOW) or before the cutoff. Winners are always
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
