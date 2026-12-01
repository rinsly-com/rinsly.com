import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * marketing_optouts (hash-only DNC) and offertes.consent_version.
 *
 * Yaron approved both on 1 Dec 2026, 17:50 (Europe/Amsterdam). The opt-out
 * table is a raw SQL table (not a Payload collection) so this migration does
 * not rewrite Payload locked-document relation tables. It is registered in
 * the Drizzle schema via `afterSchemaInit` (`src/lib/marketingOptoutsSchema.ts`)
 * so the next `payload migrate:create` does not emit DROP TABLE. Hashed identity
 * only: no email or other PII. Unique on email_hash, so a repeat opt-out is a
 * no-op.
 *
 * consent_version is additive and nullable; existing offerte rows stay NULL.
 * `payload migrate:create` generated the consent_version ALTER; the opt-out
 * table was added to the same file and snapshot. Checked with
 * `pnpm lint:migrations`.
 *
 * This file is not applied to remote D1 in the PR. Yaron merges; people apply
 * it through the normal site deploy path afterwards.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`marketing_optouts\` (
    \`id\` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    \`email_hash\` TEXT NOT NULL,
    \`opted_out_at\` TEXT NOT NULL,
    \`source\` TEXT NOT NULL,
    \`locale\` TEXT,
    \`token_version\` INTEGER NOT NULL DEFAULT 1
  );`)
  await db.run(sql`CREATE UNIQUE INDEX \`marketing_optouts_email_hash_idx\`
    ON \`marketing_optouts\` (\`email_hash\`);`)
  await db.run(sql`ALTER TABLE \`offertes\` ADD \`consent_version\` text;`)
}

export function marketingOptoutsDownRefusedMessage(count: number): string {
  return (
    'Refusing to drop marketing_optouts: ' +
    String(count) +
    ' opt-out row(s) still exist. ' +
    'Export the hashes first and re-import them (or a replacement table) afterwards. ' +
    'down() would erase the record that people objected (AVG art. 21(3)).'
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Count with drizzle sql.raw (not a tagged template) so lint-migrations
  // does not treat the SELECT as an unchecked statement. Do not DROP while
  // rows exist.
  const rows = (await db.all(sql.raw('SELECT COUNT(*) AS n FROM marketing_optouts'))) as Array<{
    n?: number | string | null
  }>
  const count = Number(rows[0]?.n ?? 0)
  if (count > 0) {
    throw new Error(marketingOptoutsDownRefusedMessage(count))
  }
  await db.run(sql`DROP INDEX \`marketing_optouts_email_hash_idx\`;`)
  await db.run(sql`DROP TABLE \`marketing_optouts\`;`)
  await db.run(sql`ALTER TABLE \`offertes\` DROP COLUMN \`consent_version\`;`)
}
