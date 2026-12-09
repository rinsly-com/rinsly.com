import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runContestPrizeCare } from '../lib/contentRefactor/contestPrizeCare'

/**
 * Content-only migration (no schema change). The contest prize becomes 12
 * months of Care (Yaron, 9 Dec 2026; Lawyer wording GO 9 Dec 12:19). Writes
 * new drafts of prijsvraag and prijsvraag-actievoorwaarden (NL + EN) with the
 * guarded swaps in src/lib/contentRefactor/contestPrizeCare.ts. A page that
 * was edited since the 9 Dec snapshot is skipped and logged, never
 * overwritten. Never publishes. down() reverts only unpublished drafts.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runContestPrizeCare({ payload, req, direction: 'up' })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runContestPrizeCare({ payload, req, direction: 'down' })
}
