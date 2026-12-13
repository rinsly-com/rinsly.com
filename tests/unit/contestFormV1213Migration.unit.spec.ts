import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CONTEST_V1213_BACKUP_ENV,
  CONTEST_V1213_COUNT_SQL,
  CONTEST_V1213_DROPPED_ENTRY_COLUMNS,
  assertContestV1213BackupConfirmed,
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
