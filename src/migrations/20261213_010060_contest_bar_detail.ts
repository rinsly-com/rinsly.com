import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * Line under the contest bar title. Additive column on the published table
 * and its version table. Not applied to remote D1 here.
 */

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_contest_bar\` ADD \`detail\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_contest_bar\` ADD \`detail\` text;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_contest_bar\` DROP COLUMN \`detail\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_contest_bar\` DROP COLUMN \`detail\`;`)
}
