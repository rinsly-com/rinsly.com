import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { describe, expect, it } from 'vitest'

const MIGRATIONS = join(process.cwd(), 'src/migrations')

/** Payload migrations wrap SQL in sql`...` and escape backticks as \`. */
function sqlStatements(src: string): string[] {
  const statements: string[] = []
  const token = 'sql`'
  let index = 0
  while (index < src.length) {
    const start = src.indexOf(token, index)
    if (start === -1) break
    let cursor = start + token.length
    let sql = ''
    while (cursor < src.length) {
      if (src[cursor] === '\\' && src[cursor + 1] === '`') {
        sql += '`'
        cursor += 2
        continue
      }
      if (src[cursor] === '`') break
      sql += src[cursor]
      cursor += 1
    }
    statements.push(sql)
    index = cursor + 1
  }
  return statements
}

function migration() {
  const files = readdirSync(MIGRATIONS).filter((n) => n.endsWith('_contest_woerden.ts'))
  expect(files).toHaveLength(1)
  const ts = files[0]
  const src = readFileSync(join(MIGRATIONS, ts), 'utf8')
  const downAt = src.indexOf('export async function down')
  return {
    ts,
    up: sqlStatements(src.slice(0, downAt)),
    down: sqlStatements(src.slice(downAt)),
    index: readFileSync(join(MIGRATIONS, 'index.ts'), 'utf8'),
    snap: readFileSync(join(MIGRATIONS, ts.replace(/\.ts$/, '.json')), 'utf8'),
  }
}

function sqlToString(query: unknown): string {
  if (typeof query === 'string') return query
  const q = query as { getSQL?: () => unknown; queryChunks?: unknown[] }
  if (typeof q.getSQL === 'function') {
    const inner = q.getSQL()
    if (inner !== query) return sqlToString(inner)
  }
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

type MigrationModule = { down: (args: { db: ReturnType<typeof migrateDb> }) => Promise<void> }

function migrateDb(db: DatabaseSync) {
  return {
    all(query: unknown) {
      const row = db.prepare(sqlToString(query)).get() as { n?: number } | undefined
      return Promise.resolve(row ? [row] : [])
    },
    run(query: unknown) {
      db.exec(sqlToString(query))
      return Promise.resolve({ rows: [] })
    },
  }
}

const LOCKED_RELS_COLUMNS = [
  'users_id',
  'media_id',
  'pages_id',
  'offertes_id',
  'check_aanvragen_id',
  'check_runs_id',
  'partner_aanvragen_id',
  'content_audit_id',
  'content_replay_id',
]

function applyUp() {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE `pages` (`id` INTEGER PRIMARY KEY)')
  db.exec('CREATE TABLE `_pages_v` (`id` INTEGER PRIMARY KEY)')
  db.exec(
    'CREATE TABLE `payload_locked_documents_rels` (`id` INTEGER PRIMARY KEY, `order` INTEGER, `parent_id` INTEGER NOT NULL, `path` TEXT NOT NULL, ' +
      LOCKED_RELS_COLUMNS.map((c) => '`' + c + '` INTEGER').join(', ') +
      ')',
  )
  db.exec(
    "INSERT INTO `payload_locked_documents_rels` (`id`, `parent_id`, `path`, `pages_id`) VALUES (1, 1, 'doc', 7)",
  )
  for (const statement of migration().up) db.exec(statement)
  return db
}

const tableCount = (db: DatabaseSync, name: string) =>
  db
    .prepare('SELECT COUNT(*) AS n FROM sqlite_master WHERE type = ? AND name = ?')
    .get('table', name)

describe('contest_woerden migration (static)', () => {
  it('up() is additive only: CREATE TABLE/INDEX and ADD columns, no rewrite, update or delete', () => {
    const { up } = migration()
    for (const statement of up) {
      expect(statement.trim()).toMatch(
        /^(CREATE TABLE|CREATE (UNIQUE )?INDEX|ALTER TABLE `payload_locked_documents_rels` ADD)/,
      )
    }
    const joined = up.join('\n')
    const withoutFkActions = joined.replace(/ON (DELETE|UPDATE) (cascade|set null|no action)/gi, '')
    expect(withoutFkActions).not.toMatch(/\b(DROP|DELETE|UPDATE|INSERT)\b/)
    expect(joined).not.toContain('__new_')
    expect(joined).toMatch(/CREATE TABLE `actie_inzendingen`/)
    expect(joined).toMatch(/CREATE TABLE `pages_blocks_contest`/)
    expect(joined).toMatch(/CREATE TABLE `_pages_blocks_contest_v`/)
    expect(joined).toMatch(
      /CREATE UNIQUE INDEX `actie_kvkNummer_email_idx` ON `actie_inzendingen` \(`actie`,`kvk_nummer`,`email`\)/,
    )
    const snap = JSON.parse(migration().snap) as {
      tables: {
        actie_inzendingen: {
          indexes: { actie_kvkNummer_email_idx: { isUnique: boolean } }
        }
      }
    }
    expect(
      snap.tables.actie_inzendingen.indexes.actie_kvkNummer_email_idx.isUnique,
    ).toBe(true)
    // No phone, role, newsletter or publicity column; no nominee table.
    expect(joined).not.toMatch(
      /telefoon|phone|rol`|nieuwsbrief|newsletter|publiciteit|nominee|genomineerd/i,
    )
  })

  it('stores the three consent timestamps and the terms version', () => {
    const joined = migration().up.join('\n')
    for (const column of ['bevoegd_at', 'voorwaarden_at', 'privacy_at', 'terms_version']) {
      expect(joined).toMatch(new RegExp('`' + column + '` text NOT NULL'))
    }
  })

  it('is registered in filename order in index.ts with a snapshot', () => {
    const { ts, index, snap } = migration()
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    const name = ts.replace(/\.ts$/, '')
    const at = names.indexOf(name)
    expect(at).toBeGreaterThan(0)
    expect(names.filter((n) => n === name)).toHaveLength(1)
    // Filename order: every earlier migration sorts before it, every later one after it.
    expect(names.slice(0, at).every((n) => n < name)).toBe(true)
    expect(names.slice(at + 1).every((n) => n > name)).toBe(true)
    expect(JSON.parse(snap)).toHaveProperty('tables.actie_inzendingen')
  })
})

describe('contest_woerden migration on real SQLite', () => {
  it('applies up, keeps existing lock rows, and down() refuses while an entry exists', async () => {
    const mod = (await import(
      '../../src/migrations/' + migration().ts.replace(/\.ts$/, '')
    )) as MigrationModule
    const db = applyUp()
    expect(
      db
        .prepare('SELECT `pages_id`, `actie_inzendingen_id` FROM `payload_locked_documents_rels`')
        .get(),
    ).toEqual({
      pages_id: 7,
      actie_inzendingen_id: null,
    })
    db.exec(
      'INSERT INTO `actie_inzendingen` (`actie`, `bedrijfsnaam`, `kvk_nummer`, `website`, `contact_naam`, `email`, `bevoegd_at`, `voorwaarden_at`, `privacy_at`, `terms_version`) ' +
        "VALUES ('ouderwetste-website-woerden', 'B', '12345678', 'https://b.nl/', 'N', 'n@b.nl', 'x', 'x', 'x', 'v')",
    )
    await expect(mod.down({ db: migrateDb(db) })).rejects.toThrow(
      /Refusing to roll back contest_woerden: rows still exist \(actie_inzendingen=1\)/,
    )
    expect(tableCount(db, 'actie_inzendingen')).toEqual({ n: 1 })

    db.exec('DELETE FROM `actie_inzendingen`')
    await mod.down({ db: migrateDb(db) })
    expect(tableCount(db, 'actie_inzendingen')).toEqual({ n: 0 })
    expect(tableCount(db, 'pages_blocks_contest')).toEqual({ n: 0 })
    expect(db.prepare('SELECT `pages_id` FROM `payload_locked_documents_rels`').get()).toEqual({
      pages_id: 7,
    })
  })

  it('down() also refuses while a contest block row exists', async () => {
    const mod = (await import(
      '../../src/migrations/' + migration().ts.replace(/\.ts$/, '')
    )) as MigrationModule
    const db = applyUp()
    db.exec('INSERT INTO `_pages_v` (`id`) VALUES (1)')
    const columns = db.prepare('PRAGMA table_info(`_pages_blocks_contest_v`)').all() as Array<{
      name: string
      notnull: number
    }>
    const required = columns.filter((c) => c.notnull === 1 && c.name !== 'id')
    db.exec(
      'INSERT INTO `_pages_blocks_contest_v` (' +
        required.map((c) => '`' + c.name + '`').join(', ') +
        ') VALUES (' +
        required
          .map((c) => (c.name === '_parent_id' || c.name === '_order' ? '1' : "'x'"))
          .join(', ') +
        ')',
    )
    await expect(mod.down({ db: migrateDb(db) })).rejects.toThrow(/_pages_blocks_contest_v=1/)
  })

  it('rejects a second row with the same actie and kvk_nummer (UNIQUE index)', () => {
    const db = applyUp()
    const row =
      "INSERT INTO `actie_inzendingen` (`actie`, `bedrijfsnaam`, `kvk_nummer`, `website`, `contact_naam`, `email`, `bevoegd_at`, `voorwaarden_at`, `privacy_at`, `terms_version`) VALUES ('ouderwetste-website-woerden', 'B', '12345678', 'https://b.nl/', 'N', 'n@b.nl', 'x', 'x', 'x', 'v')"
    db.exec(row)
    expect(() => {
      db.exec(row)
    }).toThrow(/UNIQUE/i)
    db.exec(row.replace("'12345678'", "'87654321'"))
  })
})
