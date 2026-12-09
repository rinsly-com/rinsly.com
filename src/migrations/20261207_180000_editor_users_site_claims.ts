import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * site-core 0.30.0 users claims: nullable `users.tenant` and hasMany
 * `editorSites` in `users_texts`. The engine names this
 * `20261111_editor_users_site_claims`. It is dated after this site's
 * existing chain so databases that already applied `20261202` run it once.
 * Hand-written. Do not replace with `payload migrate:create`: that diff
 * also rewrites `payload_locked_documents_rels`.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`users\` ADD \`tenant\` text;`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`users_texts\` (
	\`id\` integer PRIMARY KEY NOT NULL,
	\`order\` integer NOT NULL,
	\`parent_id\` integer NOT NULL,
	\`path\` text NOT NULL,
	\`text\` text,
	FOREIGN KEY (\`parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
);`)
  await db.run(
    sql`CREATE INDEX IF NOT EXISTS \`users_texts_order_parent\` ON \`users_texts\` (\`order\`,\`parent_id\`);`,
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX IF EXISTS \`users_texts_order_parent\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`users_texts\`;`)
  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`tenant\`;`)
}
