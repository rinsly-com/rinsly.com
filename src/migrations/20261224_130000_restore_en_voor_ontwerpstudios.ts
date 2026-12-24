import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runRestoreEnVoorOntwerpstudios } from '../lib/contentRefactor/restoreEnVoorOntwerpstudios'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261224_120000's).
 * Restores EN /voor-ontwerpstudios, which 20261224_120000 skipped on accp because the stored EN
 * layout is empty and the page only renders Dutch through Payload's NL fallback. Guards and the
 * draft check: restoreEnVoorOntwerpstudios.ts.
 *
 * down() is a deliberate no-op: a rollback must not put the empty EN layout back.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runRestoreEnVoorOntwerpstudios({ payload, req })
}

/** Nothing to undo automatically: restore from the version history or the D1 restore point. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
