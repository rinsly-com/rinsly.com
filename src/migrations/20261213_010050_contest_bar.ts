import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * `contestBar` page block: a 2000s strip that links to the prijsvraag.
 * Additive only: the published table and its version table. No content rows.
 * Not applied to remote D1 here. Apply it through the normal site deploy path.
 */

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`pages_blocks_contest_bar\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`eyebrow\` text,
  	\`title\` text,
  	\`button_label\` text,
  	\`anchor\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`pages_blocks_contest_bar_order_idx\` ON \`pages_blocks_contest_bar\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_contest_bar_parent_id_idx\` ON \`pages_blocks_contest_bar\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_contest_bar_path_idx\` ON \`pages_blocks_contest_bar\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_contest_bar_locale_idx\` ON \`pages_blocks_contest_bar\` (\`_locale\`);`,
  )
  await db.run(sql`CREATE TABLE \`_pages_v_blocks_contest_bar\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`eyebrow\` text,
  	\`title\` text,
  	\`button_label\` text,
  	\`anchor\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_contest_bar_order_idx\` ON \`_pages_v_blocks_contest_bar\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_contest_bar_parent_id_idx\` ON \`_pages_v_blocks_contest_bar\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_contest_bar_path_idx\` ON \`_pages_v_blocks_contest_bar\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_contest_bar_locale_idx\` ON \`_pages_v_blocks_contest_bar\` (\`_locale\`);`,
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`_pages_v_blocks_contest_bar\`;`)
  await db.run(sql`DROP TABLE \`pages_blocks_contest_bar\`;`)
}
