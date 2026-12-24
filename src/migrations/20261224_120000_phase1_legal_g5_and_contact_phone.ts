import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runPhase1LegalG5 } from '../lib/contentRefactor/phase1LegalG5'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261215_170000's).
 * Phase 1 consistency audit, 24 Dec 2026: publishes Lawyer's finalized /voorwaarden and /privacy
 * (NL + EN), the G5 capped pro-rata buyout footnotes on the niche pages and kantoren FAQ 3, and
 * removes the hidden phone item from /contact. Guards and the draft check: phase1LegalG5.ts.
 *
 * down() is a deliberate no-op: a rollback must not restore the outdated legal texts, the old
 * buyout wording or the personal phone number.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runPhase1LegalG5({ payload, req })
}

/** Nothing to undo automatically: restore from the version history or the D1 restore point. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
