import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runPrijzenManagedFaq } from '../lib/contentRefactor/pricelistManagedFaq'

/**
 * Content-only migration (no schema change). /prijzen NL, FAQ "Wat valt onder de inbegrepen
 * wijzigingen?": "Bij **Managed** en **Growth** zit ..." becomes "Bij **Growth** zit ...".
 * Drafts only, never publishes. Reads the latest draft first (composes with the draft of
 * 20261212_190000_pricelist_v2_redraft), is idempotent, and skips with a warning when the text
 * is not in a known shape. See src/lib/contentRefactor/pricelistManagedFaq.ts.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runPrijzenManagedFaq({ payload, req })
}

/** Nothing to undo automatically: discard the draft in the CMS. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
