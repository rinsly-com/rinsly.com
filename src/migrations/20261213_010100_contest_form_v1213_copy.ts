import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runContestFormV1213 } from '../lib/contentRefactor/contestFormV1213'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261213_010000's). Contest
 * entry form v1213 (form spec 13 Dec 2026, Lawyer GO 13 Dec): writes the new contestEntry block
 * copy (labels, placeholders, boxes, privacy line, errors, "Doe mee", "Tip een bedrijf") from
 * src/lib/contestFormCopy.ts into a new DRAFT of the landing page (prijsvraag), NL and EN, with
 * the guarded runner in src/lib/contentRefactor/contestFormV1213.ts. A field that already holds a
 * different text is never overwritten. Never publishes. down() clears what up() wrote unless the
 * published page already holds it.
 *
 * DO NOT PUBLISH the drafts: publishing comes with the contest go-live and needs Yaron's OK.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runContestFormV1213({ payload, req, direction: 'up' })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runContestFormV1213({ payload, req, direction: 'down' })
}
