import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runEyebrowRemoval } from '../lib/contentRefactor/eyebrowRemoval'

/**
 * Content-only migration (no schema change). Yaron, 13 Dec 2026: "remove most eyebrows". Blanks the
 * small labels above headings (and the step/door labels) on home, partnerprogramma, platform,
 * prijzen, website, over and contact, NL and EN, and turns the two partnerprogramma FAQ headings
 * into "Veelgestelde vragen" / "FAQ". Drafts only, never publishes. Reads the latest draft first,
 * is idempotent, and skips a page with a warning when a field was reworded since the 13 Dec accp
 * snapshot. See src/lib/contentRefactor/eyebrowRemoval.ts.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runEyebrowRemoval({ payload, req })
}

/** Nothing to undo automatically: discard the drafts in the CMS. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
