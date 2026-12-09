import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runContestC1v3Je } from '../lib/contentRefactor/contestC1v3Je'

/**
 * Content-only migration (no schema change). Contest C1 v3 je-redo (9 Dec 2026): the NL contest
 * copy switches from formal u/uw to informal je/jouw, following Marketeer's list
 * C1-v3-je-redo.md and Lawyer's GO of 17:33. Runs after 20261209_150000_contest_c1_v3 and starts
 * from the text that migration writes. Writes new drafts of prijsvraag,
 * prijsvraag-actievoorwaarden and prijsvraag-privacy (NL je-redo, plus the prize-sentence change
 * in NL and EN, plus the buy-out-paragraph and signing-segment changes in the NL and EN terms,
 * Yaron 9 Dec 2026 21:58)
 * with the guarded
 * swaps in src/lib/contentRefactor/contestC1v3Je.ts. A page that was edited since is skipped and
 * logged, never overwritten. Never publishes. down() skips a page whose published version
 * already holds the migrated text.
 *
 * DO NOT PUBLISH the drafts: drafts only; publishing needs Yaron's OK.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runContestC1v3Je({ payload, req, direction: 'up' })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runContestC1v3Je({ payload, req, direction: 'down' })
}
