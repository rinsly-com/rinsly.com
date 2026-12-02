import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  CONTEST_STATIC_PUBLIC_PATHS,
  CONTEST_STATIC_ROUTE_DIRS,
  contestPageFlagOn,
  contestStaticExcludeDirs,
} from '../../scripts/contestStaticExclude.mjs'

const root = join(import.meta.dirname, '../..')

describe('contest static export (prod out/) stays empty while the page flag is off', () => {
  it('covers every public contest URL and both route folders', () => {
    expect(CONTEST_STATIC_PUBLIC_PATHS).toEqual([
      '/nl/prijsvraag',
      '/nl/prijsvraag/actievoorwaarden',
      '/nl/prijsvraag/privacy',
      '/nl/prijsvraag/bevestigen',
      '/en/contest',
      '/en/contest/terms',
      '/en/contest/privacy',
      '/en/contest/confirm',
    ])
    expect(CONTEST_STATIC_ROUTE_DIRS).toEqual([
      'src/app/(frontend)/[locale]/prijsvraag',
      'src/app/(frontend)/[locale]/contest',
    ])
    for (const dir of CONTEST_STATIC_ROUTE_DIRS) {
      expect(readFileSync(join(root, dir, 'page.tsx'), 'utf8').length).toBeGreaterThan(0)
    }
    expect(readFileSync(join(root, 'src/app/(frontend)/[locale]/prijsvraag/bevestigen/page.tsx'), 'utf8').length).toBeGreaterThan(0)
    expect(readFileSync(join(root, 'src/app/(frontend)/[locale]/contest/confirm/page.tsx'), 'utf8').length).toBeGreaterThan(0)
  })

  it('flag off (unset, empty, or a non-yes value): both folders are stashed, so no contest HTML can be emitted even if the CMS docs exist', () => {
    for (const env of [{}, { RINSLY_FLAG_CONTEST_WOERDEN_PAGE: '' }, { RINSLY_FLAG_CONTEST_WOERDEN_PAGE: '0' }, { RINSLY_FLAG_CONTEST_WOERDEN_PAGE: 'false' }]) {
      expect(contestPageFlagOn(env), String(env.RINSLY_FLAG_CONTEST_WOERDEN_PAGE)).toBe(false)
      const dirs = contestStaticExcludeDirs(env)
      expect(dirs.map((d) => d.live)).toEqual(CONTEST_STATIC_ROUTE_DIRS)
      expect(new Set(dirs.map((d) => d.stashed)).size).toBe(dirs.length)
    }
  })

  it('flag on (1 / true / yes): nothing is stashed, so the routes stay in the export', () => {
    for (const value of ['1', 'true', 'YES']) {
      const env = { RINSLY_FLAG_CONTEST_WOERDEN_PAGE: value }
      expect(contestPageFlagOn(env), value).toBe(true)
      expect(contestStaticExcludeDirs(env)).toEqual([])
    }
  })

  it('build-static.mjs stashes those folders (and deploy-prod.yml does not turn the flag on)', () => {
    const build = readFileSync(join(root, 'scripts/build-static.mjs'), 'utf8')
    expect(build).toContain("import { contestStaticExcludeDirs } from './contestStaticExclude.mjs'")
    expect(build).toContain('...contestStaticExcludeDirs()')
    const prod = readFileSync(join(root, '.github/workflows/deploy-prod.yml'), 'utf8')
    expect(prod).not.toMatch(/RINSLY_FLAG_CONTEST_WOERDEN_PAGE/)
    expect(prod).not.toMatch(/CONTEST_WOERDEN/)
  })
})
