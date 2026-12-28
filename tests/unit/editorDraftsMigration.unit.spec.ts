import { DatabaseSync } from 'node:sqlite'

import { describe, expect, it } from 'vitest'

import { down, editorDraftsDownRefusedMessage, up } from '../../src/migrations/20261207_190000_editor_drafts'

function sqlToString(query: unknown): string {
  if (typeof query === 'string') return query
  const q = query as { queryChunks?: unknown[] }
  if (Array.isArray(q.queryChunks)) {
    return q.queryChunks
      .map((chunk) => {
        if (typeof chunk === 'string') return chunk
        if (chunk && typeof chunk === 'object' && 'value' in chunk) {
          const value: unknown = chunk.value
          return Array.isArray(value) ? value.join('') : String(value)
        }
        return sqlToString(chunk)
      })
      .join('')
  }
  throw new Error('cannot stringify query')
}

type DownArgs = Parameters<typeof down>[0]

function sqliteDb(db: DatabaseSync) {
  const ran: string[] = []
  const adapter = {
    all(query: unknown) {
      return Promise.resolve(db.prepare(sqlToString(query)).all())
    },
    run(query: unknown) {
      ran.push(sqlToString(query))
      db.exec(sqlToString(query))
      return Promise.resolve({ rows: [] })
    },
  }
  return { ran, args: { db: adapter } as unknown as DownArgs }
}

async function schemaAfterUp() {
  const db = new DatabaseSync(':memory:')
  await up(sqliteDb(db).args)
  return db
}

const editorTables = (db: DatabaseSync) =>
  (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'editor_%' ORDER BY name")
      .all() as Array<{ name: string }>
  ).map((r) => r.name)

const VERSION_ROW =
  'INSERT INTO `editor_versions` (`site_id`, `change_set_id`, `summary`, `doc_collection`, `parent_id`, ' +
  "`payload_version_id`, `locale`, `snapshot`, `updated_at`, `created_at`) VALUES ('s', 'c', 'x', 'pages', '1', 'v', 'nl', '{}', 't', 't')"

const AUDIT_ROW =
  'INSERT INTO `editor_draft_audit` (`created_at`, `action`, `outcome`, `reason`, `user_id`, `site_id`, `tenant`, ' +
  '`collection`, `doc_id`, `tool`, `field_path`, `locale`, `version_id`, `change_set_id`) ' +
  "VALUES ('t', 'save', 'ok', '', 'u', 's', 't', 'pages', '1', 'editor', 'title', 'nl', 'v', 'c')"

describe('migration 20261207_190000_editor_drafts: down() row guard (QC F-ZHWAA2)', () => {
  it('names the tables in the refusal message', () => {
    expect(editorDraftsDownRefusedMessage({ editor_versions: 2, editor_draft_audit: 0 })).toMatch(
      /rows still exist \(editor_versions=2\)/,
    )
  })

  it('throws before any DROP TABLE when editor_versions has rows', async () => {
    const db = await schemaAfterUp()
    db.exec(VERSION_ROW)
    const { ran, args } = sqliteDb(db)
    await expect(down(args)).rejects.toThrow(
      /Refusing to roll back editor_drafts: rows still exist \(editor_versions=1\)/,
    )
    expect(ran).toEqual([])
    expect(editorTables(db)).toHaveLength(4)
  })

  it('throws before any DROP TABLE when editor_draft_audit has rows', async () => {
    const db = await schemaAfterUp()
    db.exec(AUDIT_ROW)
    const { ran, args } = sqliteDb(db)
    await expect(down(args)).rejects.toThrow(/editor_draft_audit=1/)
    expect(ran).toEqual([])
    expect(editorTables(db)).toHaveLength(4)
  })

  it('drops all four tables when the guarded tables are empty, even with rate-limit rows', async () => {
    const db = await schemaAfterUp()
    db.exec("INSERT INTO `editor_rate_limits` VALUES ('s', 'k', 'sc', 'u', 'h', 1, 1)")
    db.exec("INSERT INTO `editor_schema_migrations` (`name`, `batch`, `created_at`) VALUES ('m', 1, 't')")
    await down(sqliteDb(db).args)
    expect(editorTables(db)).toEqual([])
  })

  it('succeeds when the editor tables are absent', async () => {
    const db = new DatabaseSync(':memory:')
    await expect(down(sqliteDb(db).args)).resolves.toBeUndefined()
  })

  it('succeeds when only one guarded table exists and is empty', async () => {
    const db = await schemaAfterUp()
    db.exec('DROP TABLE `editor_draft_audit`')
    await down(sqliteDb(db).args)
    expect(editorTables(db)).toEqual([])
  })
})
