import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { describe, expect, it } from 'vitest'

import { INSERT_OPT_OUT_SQL } from '../../src/lib/unsubscribeD1Store'
import {
  down as marketingOptoutsDown,
  marketingOptoutsDownRefusedMessage,
} from '../../src/migrations/20261201_190000_marketing_optouts'

const MIGRATIONS = join(process.cwd(), 'src/migrations')

type MigrationSnapshot = {
  tables: {
    marketing_optouts?: unknown
    offertes: {
      columns: {
        consent_version?: { name: string; type: string; notNull: boolean }
      }
    }
  }
}

/** Payload migrations wrap SQL in sql`...` and escape backticks as \`. */
function sqlOf(src: string): string {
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
  return statements.join('\n')
}

function marketingMigration() {
  const files = readdirSync(MIGRATIONS).filter(
    (name) => name.endsWith('.ts') && name !== 'index.ts',
  )
  const hits = files.filter((name) =>
    readFileSync(join(MIGRATIONS, name), 'utf8').includes('marketing_optouts'),
  )
  expect(hits).toHaveLength(1)
  const ts = hits[0]
  const src = readFileSync(join(MIGRATIONS, ts), 'utf8')
  const jsonName = ts.replace(/\.ts$/, '.json')
  const snap = readFileSync(join(MIGRATIONS, jsonName), 'utf8')
  const index = readFileSync(join(MIGRATIONS, 'index.ts'), 'utf8')
  return { ts, src, sql: sqlOf(src), jsonName, snap, index }
}

describe('marketing_optouts migration', () => {
  it('creates the hash-only table, unique email_hash index, and offertes.consent_version', () => {
    const { sql, snap } = marketingMigration()
    expect(sql).toMatch(/CREATE TABLE `marketing_optouts`/)
    expect(sql).toMatch(/`email_hash` TEXT NOT NULL/i)
    expect(sql).toMatch(/`opted_out_at` TEXT NOT NULL/i)
    expect(sql).toMatch(/`source` TEXT NOT NULL/i)
    expect(sql).toMatch(/`locale` TEXT/)
    expect(sql).toMatch(/`token_version` INTEGER NOT NULL DEFAULT 1/i)
    expect(sql).toMatch(/CREATE UNIQUE INDEX `marketing_optouts_email_hash_idx`/)
    expect(sql).toMatch(/ON `marketing_optouts` \(`email_hash`\)/)
    expect(sql).toMatch(/ALTER TABLE `offertes` ADD `consent_version` TEXT/i)
    expect(sql).not.toMatch(/\bemail\b(?!_hash)/)
    expect(sql).not.toContain('payload_locked_documents_rels')
    expect(sql).not.toContain('__new_offertes')
    const snapshot = JSON.parse(snap) as MigrationSnapshot
    expect(snapshot.tables.marketing_optouts).toBeTruthy()
    expect(snapshot.tables.offertes.columns.consent_version).toMatchObject({
      name: 'consent_version',
      type: 'text',
      notNull: false,
    })
  })

  it('has a down migration that drops the table and the new column, without rewriting offertes', () => {
    const { src } = marketingMigration()
    const down = sqlOf(src.slice(src.indexOf('export async function down')))
    expect(down).toMatch(/DROP TABLE `marketing_optouts`/)
    expect(down).toMatch(/DROP INDEX `marketing_optouts_email_hash_idx`/)
    expect(down).toMatch(/ALTER TABLE `offertes` DROP COLUMN `consent_version`/)
    expect(down).not.toContain('__new_offertes')
    expect(down).not.toContain('payload_locked_documents_rels')
  })

  it('is registered in src/migrations/index.ts in filename order and has a snapshot', () => {
    const { ts, jsonName, index } = marketingMigration()
    const name = ts.replace(/\.ts$/, '')
    expect(index).toContain(`name: '${name}'`)
    const files = readdirSync(MIGRATIONS)
      .filter((n) => n.endsWith('.ts') && n !== 'index.ts')
      .map((n) => n.replace(/\.ts$/, ''))
      .sort()
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names).toEqual(files)
    expect(files).toContain(name)
    expect(jsonName).toBe(`${name}.json`)
  })
})

function sqlToString(query: unknown): string {
  if (typeof query === 'string') return query
  if (query && typeof query === 'object') {
    const sqlObj = query as { getSQL?: () => unknown; queryChunks?: unknown[] }
    if (typeof sqlObj.getSQL === 'function') {
      const inner = sqlObj.getSQL()
      if (inner !== query) return sqlToString(inner)
    }
    if (Array.isArray(sqlObj.queryChunks)) {
      return sqlObj.queryChunks
        .map((chunk) => {
          if (typeof chunk === 'string') return chunk
          if (chunk && typeof chunk === 'object' && 'value' in chunk) {
            const value = chunk.value
            return Array.isArray(value) ? value.join('') : String(value)
          }
          return sqlToString(chunk)
        })
        .join('')
    }
  }
  throw new Error(`cannot stringify query: ${String(query)}`)
}

function sqliteMigrateDb(db: DatabaseSync) {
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

function columnNames(db: DatabaseSync, table: string): string[] {
  const sql = 'PRAGMA table_info(`' + table + '`)'
  return db
    .prepare(sql)
    .all()
    .map((row) => String((row as { name: unknown }).name))
}

describe('marketing_optouts on real SQLite', () => {
  function applyUp() {
    const { src } = marketingMigration()
    const upSql = sqlOf(src.slice(0, src.indexOf('export async function down')))
    const db = new DatabaseSync(':memory:')
    db.exec('CREATE TABLE `offertes` (`id` INTEGER PRIMARY KEY)')
    db.exec(upSql)
    return db
  }

  it('applies up, inserts twice (second changes 0), and applies down when empty', async () => {
    const db = applyUp()
    const insert = db.prepare(INSERT_OPT_OUT_SQL)
    const first = insert.run(
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      '2026-12-01T16:00:00.000Z',
      'one-click',
      'nl',
      1,
    )
    const second = insert.run(
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      '2026-12-01T17:00:00.000Z',
      'confirm',
      'nl',
      1,
    )
    expect(first.changes).toBe(1)
    expect(second.changes).toBe(0)
    expect(db.prepare('SELECT COUNT(*) AS n FROM `marketing_optouts`').get()).toEqual({ n: 1 })
    expect(db.prepare('SELECT `source` FROM `marketing_optouts`').get()).toEqual({
      source: 'one-click',
    })
    expect(columnNames(db, 'offertes')).toEqual(['id', 'consent_version'])

    await expect(marketingOptoutsDown({ db: sqliteMigrateDb(db) } as never)).rejects.toThrow(
      marketingOptoutsDownRefusedMessage(1),
    )
    expect(db.prepare('SELECT COUNT(*) AS n FROM `marketing_optouts`').get()).toEqual({ n: 1 })
    expect(columnNames(db, 'offertes')).toEqual(['id', 'consent_version'])

    db.exec('DELETE FROM `marketing_optouts`')
    await marketingOptoutsDown({ db: sqliteMigrateDb(db) } as never)
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'marketing_optouts'").get(),
    ).toEqual({ n: 0 })
    expect(columnNames(db, 'offertes')).toEqual(['id'])
  })

  it('throws on down() when the table is not empty, and drops when it is', async () => {
    const empty = applyUp()
    await marketingOptoutsDown({ db: sqliteMigrateDb(empty) } as never)
    expect(
      empty
        .prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'marketing_optouts'")
        .get(),
    ).toEqual({ n: 0 })
    expect(columnNames(empty, 'offertes')).toEqual(['id'])

    const filled = applyUp()
    filled
      .prepare(INSERT_OPT_OUT_SQL)
      .run(
        'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        '2026-12-01T16:00:00.000Z',
        'one-click',
        'en',
        1,
      )
    await expect(marketingOptoutsDown({ db: sqliteMigrateDb(filled) } as never)).rejects.toThrow(
      /Refusing to drop marketing_optouts: 1 opt-out row\(s\).*AVG art\. 21\(3\)/,
    )
    expect(filled.prepare('SELECT COUNT(*) AS n FROM `marketing_optouts`').get()).toEqual({ n: 1 })
  })
})
