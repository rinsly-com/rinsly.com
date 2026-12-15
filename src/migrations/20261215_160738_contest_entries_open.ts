import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * `contestEntry.entriesOpen`: the CMS checkbox that opens the entry form on the contest page
 * (Lawyer closed-state list, 15 Dec 2026, K3/K4; default false, a never-set value counts as
 * closed). Additive only: one nullable integer column with DEFAULT false on the published block
 * table and on its version table. No content rows are written and nothing is dropped.
 *
 * Generated with `payload migrate:create`, then trimmed by hand: the generator also emitted
 * DROP TABLE for the four editor_* tables (the editor schema lives outside the Payload schema
 * snapshot in this environment). That is not part of this change and would be destructive on
 * accp, so it is left out here and in down(). The snapshot (.json) is the previous one plus the
 * two columns.
 *
 * Not applied to remote D1 here. It runs through the normal accp deploy (pnpm run deploy:database).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_contest\` ADD \`entries_open\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`_pages_blocks_contest_v\` ADD \`entries_open\` integer DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_contest\` DROP COLUMN \`entries_open\`;`)
  await db.run(sql`ALTER TABLE \`_pages_blocks_contest_v\` DROP COLUMN \`entries_open\`;`)
}
