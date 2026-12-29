import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runCopyFaqRows } from '../lib/contentRefactor/copyFaqRows'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261224_130000's).
 * Copy corrections of 29 Dec 2026: appends FAQ rows 15, 16 and 20 to the homepage FAQ and
 * rows 17, 18 and 19 to the pricing FAQ (NL + EN), and removes the "Alles uit Growth" /
 * "Everything in Growth" bullet from the Op maat / Custom card. Guards and the draft check:
 * copyFaqRows.ts.
 *
 * Merge only on publication day: the next Deploy ACCP runs this against the accp CMS.
 *
 * down() is a deliberate no-op: a rollback must not remove the approved rows or restore the bullet.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runCopyFaqRows({ payload, req })
}

/** Nothing to undo automatically: restore from the version history or the D1 restore point. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
