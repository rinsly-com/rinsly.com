import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runPricelistV2Redraft } from '../lib/contentRefactor/pricelistV2Content'

/**
 * Content-only migration (no schema change). Re-creates the pricelist v2 drafts of
 * 20261209_140000_pricelist_v2_content that were discarded on 12 Dec 2026 ("revert to
 * published" on /prijzen in the accp CMS): the row removals, Op maat without a price and
 * the FAQ answers on prijzen, plus the staging lines on platform and website (those come
 * back only if their drafts are gone too). Convergent and guarded, drafts only, never
 * publishes; a page whose draft already matches is left alone and a page edited by hand
 * is skipped and logged. See runPricelistV2Redraft in
 * src/lib/contentRefactor/pricelistV2Content.ts.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runPricelistV2Redraft({ payload, req })
}

/**
 * Nothing to undo automatically: the drafts are content, discard them in the CMS
 * ("revert to published") or run the down() of 20261209_140000_pricelist_v2_content.
 */
export async function down(_args: MigrateDownArgs): Promise<void> {}
