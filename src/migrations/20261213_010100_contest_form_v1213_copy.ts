import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runContestFormV1213 } from '../lib/contentRefactor/contestFormV1213'
import { runContestPrivacyAlign } from '../lib/contentRefactor/contestPrivacyAlign'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261213_010000's). Contest
 * entry form v1213 (form spec 13 Dec 2026, Lawyer GO 13 Dec): writes the new contestEntry block
 * copy (labels, placeholders, boxes, privacy line, errors, "Doe mee", "Tip een bedrijf") from
 * src/lib/contestFormCopy.ts into a new DRAFT of the landing page (prijsvraag), NL and EN, with
 * the guarded runner in src/lib/contentRefactor/contestFormV1213.ts. A field that already holds a
 * different text is never overwritten. Never publishes. down() clears what up() wrote unless the
 * published page already holds it.
 *
 * Step 2 (Lawyer privacy-align-2026-12-13.md, Yaron 13 Dec 01:49 "Accept signups right away"):
 * runContestPrivacyAlign writes guarded swaps into new DRAFTS of prijsvraag-privacy (data
 * categories, purpose, basis, retention, rights), prijsvraag-actievoorwaarden (personal-data
 * paragraph, "Inzendingen open: vanaf de publicatie van de pagina van deze prijsvraag") and
 * prijsvraag (start date line, notYetOpen text), NL and EN. Idempotent, never publishes, a page
 * with a conflict is skipped and logged. Its down() is a deliberate no-op: a schema rollback must
 * not write the outdated privacy text back.
 *
 * DO NOT PUBLISH the drafts: publishing comes with the contest go-live and needs Yaron's OK.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runContestFormV1213({ payload, req, direction: 'up' })
  await runContestPrivacyAlign({ payload, req })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runContestFormV1213({ payload, req, direction: 'down' })
  // contest-privacy-align: no-op on down (see above).
}
