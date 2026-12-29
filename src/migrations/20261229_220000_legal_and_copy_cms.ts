import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runLegalCopyCms } from '../lib/contentRefactor/legalCopyCms'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261229_170000's).
 * Legal follow-ups 1-10 and all 132 copy corrections of 29 Dec 2026, published directly.
 * Guards, conflict handling, date lines and the draft check: legalCopyCms.ts.
 *
 * Merge only on publication day: the next Deploy ACCP runs this against the accp CMS.
 *
 * down() is a deliberate no-op: a rollback must not put the outdated legal and marketing texts back.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runLegalCopyCms({ payload, req })
}

/** Nothing to undo automatically: restore from the version history or the D1 restore point. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
