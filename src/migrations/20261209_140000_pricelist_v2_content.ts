import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runPricelistV2Content } from '../lib/contentRefactor/pricelistV2Content'

/**
 * Content-only migration (no schema change). Pricelist v2 (Yaron, 9 Dec 2026):
 * the parts the content endpoint cannot write (row removals, Op maat without a
 * price, rich-text FAQ answers, Lawyer's staging and ticket-support lines) on
 * prijzen, platform and website, NL + EN. Also the two /prijzen FAQ answer
 * sentences (Marketeer 9 Dec 13:26, Lawyer GO 9 Dec 13:27). See
 * src/lib/contentRefactor/pricelistV2Content.ts. Drafts only, never publishes;
 * a page edited since the 9 Dec snapshot is skipped and logged.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runPricelistV2Content({ payload, req, direction: 'up' })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runPricelistV2Content({ payload, req, direction: 'down' })
}
