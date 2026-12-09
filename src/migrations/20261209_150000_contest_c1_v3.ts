import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runContestC1v3 } from '../lib/contentRefactor/contestC1v3'

/**
 * Content-only migration (no schema change). Contest C1 v3 (Yaron, 9 Dec 2026; Lawyer final GO
 * 16:05; Marketeer's final spec, section 9): three winners, the first contract year of Care
 * free under a 36-month agreement, the prize value, a 30% participant discount, and the SEO
 * descriptions. Runs after 20261209_130000_contest_prize_care and starts from its Care text.
 * Writes new drafts of prijsvraag, prijsvraag-actievoorwaarden and prijsvraag-privacy (NL + EN)
 * with the guarded edits in src/lib/contentRefactor/contestC1v3.ts. A page that was edited
 * since is skipped and logged, never overwritten. Never publishes. down() skips a page whose
 * published version already holds the migrated text.
 *
 * DO NOT PUBLISH the drafts until [datum publicatie] / [publication date] is filled in and
 * Yaron has OK'd it (the only placeholder left in public text).
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runContestC1v3({ payload, req, direction: 'up' })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runContestC1v3({ payload, req, direction: 'down' })
}
