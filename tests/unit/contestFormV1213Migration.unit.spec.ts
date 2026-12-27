import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CONTEST_V1213_BACKUP_ENV,
  CONTEST_V1213_COUNT_SQL,
  CONTEST_V1213_DROPPED_ENTRY_COLUMNS,
  assertContestV1213BackupConfirmed,
  CONTEST_V1213_DOWN_COUNT_SQL,
  CONTEST_V1213_DOWN_DROPPED_ENTRY_COLUMNS,
  down,
  up,
} from '../../src/migrations/20261213_010000_contest_form_v1213'

const source = readFileSync(join(__dirname, '../../src/migrations/20261213_010000_contest_form_v1213.ts'), 'utf8')
const upSource = source.slice(source.indexOf('export async function up'), source.indexOf('export async function down'))

function dropped(table: string): string[] {
  const re = new RegExp('ALTER TABLE \\W+' + table + '\\W+ DROP COLUMN \\W+([a-z_]+)', 'g')
  return [...upSource.matchAll(re)].map((m) => m[1])
}

const CMS_COPY = [
  'labels_bedrijfsnaam',
  'labels_contact_naam',
  'labels_motivatie',
  'labels_motivatie_hint',
  'boxes_bevoegd',
  'boxes_voorwaarden',
  'boxes_voorwaarden_link_label',
  'boxes_privacy',
  'boxes_privacy_link_label',
  'privacy_notice',
]

describe('migration 20261213_010000_contest_form_v1213: dropped columns (Security F3, mutants m14/m15)', () => {
  it('drops exactly these 6 columns from actie_inzendingen (3 entrant fields + 3 old consent timestamps)', () => {
    expect(dropped('actie_inzendingen')).toEqual([
      'bedrijfsnaam',
      'contact_naam',
      'motivatie',
      'bevoegd_at',
      'voorwaarden_at',
      'privacy_at',
    ])
  })

  it('drops exactly the 10 CMS copy columns from pages_blocks_contest and from _pages_blocks_contest_v', () => {
    expect(dropped('pages_blocks_contest')).toEqual(CMS_COPY)
    expect(dropped('_pages_blocks_contest_v')).toEqual(CMS_COPY)
  })

  it('the guard counts non-empty values in exactly the dropped entry columns (Code Review 4901753079)', () => {
    expect([...CONTEST_V1213_DROPPED_ENTRY_COLUMNS]).toEqual(dropped('actie_inzendingen'))
    for (const col of CONTEST_V1213_DROPPED_ENTRY_COLUMNS)
      expect(CONTEST_V1213_COUNT_SQL).toContain("COALESCE(" + col + ", '') <> ''")
    expect(CONTEST_V1213_COUNT_SQL).toMatch(/^SELECT COUNT\(\*\) AS total, COALESCE\(SUM\(CASE WHEN /)
  })

  it('drops nothing else: 26 DROP COLUMN in up(), no DROP TABLE, DELETE or UPDATE', () => {
    expect(upSource.match(/DROP COLUMN/g)?.length).toBe(26)
    expect(upSource).not.toMatch(/DROP TABLE|DELETE FROM|UPDATE /)
    for (const keep of ['email', 'kvk_nummer', 'website', 'verified_at', 'ip_hash'])
      expect(dropped('actie_inzendingen')).not.toContain(keep)
  })
})

describe('migration 20261213_010000_contest_form_v1213: backup guard (Security F3)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('names the env var Fleet sets', () => {
    expect(CONTEST_V1213_BACKUP_ENV).toBe('RINSLY_CONTEST_V1213_BACKUP_CONFIRMED')
  })

  it('passes on an empty table, throws with rows, passes with rows only when the backup is confirmed', () => {
    expect(() => {
      assertContestV1213BackupConfirmed(0, {})
    }).not.toThrow()
    expect(() => {
      assertContestV1213BackupConfirmed(1, {})
    }).toThrow(/RINSLY_CONTEST_V1213_BACKUP_CONFIRMED=1/)
    expect(() => {
      assertContestV1213BackupConfirmed(3, { [CONTEST_V1213_BACKUP_ENV]: 'yes' })
    }).toThrow()
    expect(() => {
      assertContestV1213BackupConfirmed(3, { [CONTEST_V1213_BACKUP_ENV]: '1' })
    }).not.toThrow()
  })

  function fakeDb(n: number) {
    const run = vi.fn(() => Promise.resolve(undefined))
    const all = vi.fn(() => Promise.resolve([{ n, total: n + 3 }]))
    const args = { db: { run, all }, payload: { logger: { info: vi.fn() } } } as unknown as Parameters<typeof up>[0]
    return { run, args }
  }

  it('up() on a table with rows and no confirmation throws before running a single statement', async () => {
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, '')
    const { run, args } = fakeDb(2)
    await expect(up(args)).rejects.toThrow(/Nothing was changed/)
    expect(run).not.toHaveBeenCalled()
  })

  it('up() runs every statement when no row has 2 Dec data, and on a table with rows once the backup is confirmed', async () => {
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, '')
    const empty = fakeDb(0)
    await up(empty.args)
    const statements = empty.run.mock.calls.length
    expect(statements).toBeGreaterThan(26)
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, '1')
    const confirmed = fakeDb(2)
    await up(confirmed.args)
    expect(confirmed.run).toHaveBeenCalledTimes(statements)
  })
})

type DownArgs = Parameters<typeof down>[0]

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

const V1213_BLOCK_COLUMNS = [
  'labels_email_placeholder',
  'labels_kvk_nummer_placeholder',
  'labels_kvk_nummer_helper',
  'labels_website_placeholder',
  'boxes_terms',
  'boxes_terms_link_label',
  'boxes_publicity',
  'boxes_publicity_link_label',
  'privacy_line',
  'privacy_line_link_label',
  'errors_email_required',
  'errors_email_invalid',
  'errors_kvk_required',
  'errors_kvk_format',
  'errors_website_required',
  'errors_website_invalid',
  'errors_terms_required',
  'errors_publicity_required',
  'share_button_label',
  'share_share_text',
]

function schemaAfterUp() {
  const db = new DatabaseSync(':memory:')
  const blockColumns = V1213_BLOCK_COLUMNS.map((c) => ', `' + c + '` text').join('')
  db.exec('CREATE TABLE `pages_blocks_contest` (`id` integer PRIMARY KEY' + blockColumns + ')')
  db.exec('CREATE TABLE `_pages_blocks_contest_v` (`id` integer PRIMARY KEY' + blockColumns + ')')
  db.exec(
    'CREATE TABLE `actie_inzendingen` (`id` integer PRIMARY KEY, `terms_accepted` integer DEFAULT false, ' +
      '`terms_accepted_at` text, `publicity_acknowledged` integer DEFAULT false, ' +
      '`publicity_acknowledged_at` text, `publicity_text_version` text)',
  )
  return db
}

function sqliteDb(db: DatabaseSync) {
  const statements: string[] = []
  const adapter = {
    all(query: unknown) {
      statements.push(sqlToString(query))
      return Promise.resolve(db.prepare(sqlToString(query)).all())
    },
    run(query: unknown) {
      statements.push(sqlToString(query))
      db.exec(sqlToString(query))
      return Promise.resolve({ rows: [] })
    },
  }
  const args = { db: adapter, payload: { logger: { info: vi.fn() } } } as unknown as DownArgs
  return { statements, args }
}

const entryColumns = (db: DatabaseSync) =>
  (db.prepare('PRAGMA table_info(`actie_inzendingen`)').all() as Array<{ name: string }>).map((c) => c.name)

describe('migration 20261213_010000_contest_form_v1213: down() backup guard (QC F-7VB2VG)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('pins the 5 consent and publicity columns down() drops', () => {
    expect([...CONTEST_V1213_DOWN_DROPPED_ENTRY_COLUMNS]).toEqual([
      'terms_accepted',
      'terms_accepted_at',
      'publicity_acknowledged',
      'publicity_acknowledged_at',
      'publicity_text_version',
    ])
    const downSource = source.slice(source.indexOf('export async function down'))
    for (const column of CONTEST_V1213_DOWN_DROPPED_ENTRY_COLUMNS) {
      expect(downSource).toContain('DROP COLUMN \\`' + column + '\\`')
      expect(CONTEST_V1213_DOWN_COUNT_SQL).toContain(column)
    }
  })

  it.each([
    ['terms_accepted', '1'],
    ['terms_accepted_at', "'2026-12-13T10:00:00.000Z'"],
    ['publicity_acknowledged', '1'],
    ['publicity_acknowledged_at', "'2026-12-13T10:00:00.000Z'"],
    ['publicity_text_version', "'publicity-2026-12-13'"],
  ])('throws before any ALTER TABLE when a row holds %s and the backup is not confirmed', async (column, value) => {
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, '')
    const db = schemaAfterUp()
    db.exec('INSERT INTO `actie_inzendingen` (`id`, `' + column + '`) VALUES (1, ' + value + ')')
    const { statements, args } = sqliteDb(db)
    await expect(down(args)).rejects.toThrow(
      /1 row\(s\).*RINSLY_CONTEST_V1213_BACKUP_CONFIRMED=1.*This migration changed nothing/,
    )
    expect(statements.filter((s) => /ALTER TABLE/i.test(s))).toEqual([])
    expect(entryColumns(db)).toEqual(expect.arrayContaining([...CONTEST_V1213_DOWN_DROPPED_ENTRY_COLUMNS]))
  })

  it('proceeds on an empty table and on rows that only carry the checkbox defaults', async () => {
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, '')
    const empty = schemaAfterUp()
    await down(sqliteDb(empty).args)
    for (const column of CONTEST_V1213_DOWN_DROPPED_ENTRY_COLUMNS) {
      expect(entryColumns(empty)).not.toContain(column)
    }
    expect(entryColumns(empty)).toContain('voorwaarden_at')

    const defaults = schemaAfterUp()
    defaults.exec('INSERT INTO `actie_inzendingen` (`id`) VALUES (1)')
    defaults.exec("INSERT INTO `actie_inzendingen` (`id`, `terms_accepted_at`) VALUES (2, '')")
    await down(sqliteDb(defaults).args)
    expect(entryColumns(defaults)).not.toContain('terms_accepted')
  })

  it('proceeds with consent data only when the backup is confirmed', async () => {
    const db = schemaAfterUp()
    db.exec(
      "INSERT INTO `actie_inzendingen` (`id`, `terms_accepted`, `terms_accepted_at`) VALUES (1, 1, '2026-12-13T10:00:00.000Z')",
    )
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, 'yes')
    await expect(down(sqliteDb(db).args)).rejects.toThrow(/This migration changed nothing/)
    vi.stubEnv(CONTEST_V1213_BACKUP_ENV, '1')
    await down(sqliteDb(db).args)
    expect(entryColumns(db)).not.toContain('terms_accepted_at')
  })
})
