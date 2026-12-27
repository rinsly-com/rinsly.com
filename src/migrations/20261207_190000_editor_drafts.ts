import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * site-core editor drafts (0.27 `editor_versions`) and Save hardening
 * (0.29 `editor_rate_limits`, `editor_draft_audit`). Opt-in tables: they
 * exist only because `siteConfig.aiEditor` is on. Hand-written from
 * `EDITOR_DRAFT_MIGRATION_UP` and `EDITOR_SAVE_HARDENING_MIGRATION_UP`.
 * Do not replace with `payload migrate:create`.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`editor_schema_migrations\` (
    \`id\` integer PRIMARY KEY NOT NULL,
    \`name\` text NOT NULL,
    \`batch\` integer NOT NULL,
    \`created_at\` text NOT NULL
  )`)
  await db.run(
    sql`CREATE UNIQUE INDEX IF NOT EXISTS \`editor_schema_migrations_name_idx\` ON \`editor_schema_migrations\` (\`name\`)`,
  )
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`editor_versions\` (
    \`id\` integer PRIMARY KEY NOT NULL,
    \`site_id\` text NOT NULL,
    \`change_set_id\` text NOT NULL,
    \`summary\` text NOT NULL,
    \`doc_collection\` text NOT NULL,
    \`parent_id\` text NOT NULL,
    \`payload_version_id\` text NOT NULL,
    \`locale\` text NOT NULL,
    \`snapshot\` text NOT NULL,
    \`reverted_from_id\` text,
    \`updated_at\` text NOT NULL,
    \`created_at\` text NOT NULL
  )`)
  await db.run(
    sql`CREATE INDEX IF NOT EXISTS \`editor_versions_site_doc_idx\` ON \`editor_versions\` (\`site_id\`, \`doc_collection\`, \`parent_id\`)`,
  )
  await db.run(
    sql`CREATE INDEX IF NOT EXISTS \`editor_versions_change_set_idx\` ON \`editor_versions\` (\`change_set_id\`)`,
  )
  await db.run(
    sql`CREATE UNIQUE INDEX IF NOT EXISTS \`editor_versions_payload_version_idx\` ON \`editor_versions\` (\`site_id\`, \`doc_collection\`, \`payload_version_id\`)`,
  )
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`editor_rate_limits\` (
    \`site_id\` text NOT NULL,
    \`kind\` text NOT NULL,
    \`scope\` text NOT NULL,
    \`user_id\` text NOT NULL,
    \`session_hash\` text NOT NULL,
    \`window_start\` integer NOT NULL,
    \`hits\` integer NOT NULL,
    PRIMARY KEY (\`site_id\`, \`kind\`, \`scope\`, \`user_id\`, \`session_hash\`, \`window_start\`)
  )`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`editor_draft_audit\` (
    \`id\` integer PRIMARY KEY NOT NULL,
    \`created_at\` text NOT NULL,
    \`action\` text NOT NULL,
    \`outcome\` text NOT NULL,
    \`reason\` text NOT NULL,
    \`user_id\` text NOT NULL,
    \`site_id\` text NOT NULL,
    \`tenant\` text NOT NULL,
    \`collection\` text NOT NULL,
    \`doc_id\` text NOT NULL,
    \`tool\` text NOT NULL,
    \`field_path\` text NOT NULL,
    \`locale\` text NOT NULL,
    \`version_id\` text NOT NULL,
    \`change_set_id\` text NOT NULL
  )`)
  await db.run(
    sql`CREATE INDEX IF NOT EXISTS \`editor_draft_audit_created_idx\` ON \`editor_draft_audit\` (\`created_at\`)`,
  )
}

const GUARDED_EDITOR_TABLES = ['editor_versions', 'editor_draft_audit'] as const

export function editorDraftsDownRefusedMessage(counts: Record<string, number>): string {
  const parts = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([table, n]) => table + '=' + String(n))
  return (
    'Refusing to roll back editor_drafts: rows still exist (' +
    parts.join(', ') +
    '). Export the editor version history and the save audit log first. ' +
    'down() would erase the snapshots behind editor revert and the record of who saved what.'
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  const counts: Record<string, number> = {}
  for (const table of GUARDED_EDITOR_TABLES) {
    const present = (await db.all(
      sql.raw("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = '" + table + "'"),
    )) as Array<{ n?: number | string | null }>
    if (Number(present[0]?.n ?? 0) === 0) {
      counts[table] = 0
      continue
    }
    const rows = (await db.all(sql.raw('SELECT COUNT(*) AS n FROM ' + table))) as Array<{
      n?: number | string | null
    }>
    counts[table] = Number(rows[0]?.n ?? 0)
  }
  if (Object.values(counts).some((n) => n > 0)) {
    throw new Error(editorDraftsDownRefusedMessage(counts))
  }
  await db.run(sql`DROP TABLE IF EXISTS \`editor_draft_audit\``)
  await db.run(sql`DROP TABLE IF EXISTS \`editor_rate_limits\``)
  await db.run(sql`DROP TABLE IF EXISTS \`editor_versions\``)
  await db.run(sql`DROP TABLE IF EXISTS \`editor_schema_migrations\``)
}
