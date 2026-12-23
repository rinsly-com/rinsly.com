import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  CONTEST_STATIC_GUARD_PATHS,
  CONTEST_STATIC_PUBLIC_PATHS,
  CONTEST_STATIC_ROUTE_DIRS,
  STATIC_STASH_ENTRIES,
  assertNoContestStaticOutput,
  contestPageFlagOn,
  contestPathsInOut,
  contestStaticExcludeDirs,
  restoreStaticBackup,
  sitemapMentionsPath,
} from '../../scripts/contestStaticExclude.mjs'

const root = join(import.meta.dirname, '../..')

/** A literal on-value of the entries flag in a workflow, with parseFlag semantics (trim, any case). */
const ENTRIES_LITERAL_ON =
  /RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED:[ \t]*(['"]?)[ \t]*(true|1|yes)[ \t]*\1[ \t]*(#.*)?$/im

describe('the entries-flag workflow check matches parseFlag semantics', () => {
  it.each([
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: true",
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 'true'",
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: ' true'",
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 'TRUE'",
    'RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: " Yes "',
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 1",
    "  RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: '1' # go",
  ])('catches %s', (line) => {
    expect(ENTRIES_LITERAL_ON.test(line)).toBe(true)
  })

  it.each([
    "          RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: ${{ vars.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED }}",
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 'false'",
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: ''",
    "RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 0",
  ])('allows %s', (line) => {
    expect(ENTRIES_LITERAL_ON.test(line)).toBe(false)
  })
})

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

  it('build-static.mjs stashes those folders (and package.json build:static turns the page flag on for go-live)', () => {
    const build = readFileSync(join(root, 'scripts/build-static.mjs'), 'utf8')
    expect(build).toMatch(/contestStaticExcludeDirs/)
    expect(build).toContain('...contestStaticExcludeDirs()')
    expect(build).toContain('restoreStaticBackup(root, backupDir)')
    expect(build).toContain('assertNoContestStaticOutput')
    const prod = readFileSync(join(root, '.github/workflows/deploy-prod.yml'), 'utf8')
    // The prod static export is built by pnpm run deploy:static, which runs build:static, so the
    // page flag lives on that script line (no .github/workflows edit needed). Take the value that
    // build-static.mjs actually receives and apply the same rule as contestPageFlagOn.
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
    }
    const staticScript = pkg.scripts['build:static'] ?? ''
    const pageFlag = /(?:^|\s)RINSLY_FLAG_CONTEST_WOERDEN_PAGE=(\S*)/.exec(staticScript)?.[1]
    expect(staticScript).toContain('scripts/build-static.mjs')
    expect(contestPageFlagOn({ RINSLY_FLAG_CONTEST_WOERDEN_PAGE: pageFlag }), String(pageFlag)).toBe(true)
    // Entries: one flag. On the prod static export it is a build variable read from the repo
    // Actions variable (unset = closed); it must never be a literal on-value in the workflow.
    // (Yaron adds the `${{ vars.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED }}` line himself, see PR #193.)
    // Same semantics as parseFlag: trimmed, case-insensitive 1 / true / yes, so `' true'` and
    // `TRUE` are caught too. The `${{ vars.… }}` line stays allowed.
    expect(prod).not.toMatch(ENTRIES_LITERAL_ON)
  })
})

describe('restoreStaticBackup: a killed flag-off run must not lose contest folders on the next flag-on run', () => {
  const makeTree = () => {
    const dir = mkdtempSync(join(tmpdir(), 'stash-restore-'))
    const backup = join(dir, '.static-build-backup')
    mkdirSync(backup)
    return { dir, backup, cleanup: () => { rmSync(dir, { recursive: true, force: true }); } }
  }

  it('restores contest dirs from the backup even when the current exclude list would omit them (flag on)', () => {
    // Bugbot Medium: a flag-off build is killed, leaving contest folders only
    // in the backup; the next run has the flag on, so contestStaticExcludeDirs()
    // is empty. restore() must still put them back, then delete the backup.
    expect(contestStaticExcludeDirs({ RINSLY_FLAG_CONTEST_WOERDEN_PAGE: '1' })).toEqual([])

    const { dir, backup, cleanup } = makeTree()
    try {
      mkdirSync(join(backup, 'app__frontend_locale_prijsvraag'), { recursive: true })
      mkdirSync(join(backup, 'app__frontend_locale_contest', 'confirm'), { recursive: true })
      mkdirSync(join(backup, 'app__payload'), { recursive: true })
      writeFileSync(join(backup, 'app__frontend_locale_prijsvraag', 'page.tsx'), '// nl landing\n')
      writeFileSync(join(backup, 'app__frontend_locale_contest', 'confirm', 'page.tsx'), '// en confirm\n')
      writeFileSync(join(backup, 'app__payload', 'layout.tsx'), '// admin\n')

      const restored = restoreStaticBackup(dir, backup)
      expect(restored.sort()).toEqual(
        [
          'src/app/(frontend)/[locale]/contest',
          'src/app/(frontend)/[locale]/prijsvraag',
          'src/app/(payload)',
        ].sort(),
      )
      expect(readFileSync(join(dir, 'src/app/(frontend)/[locale]/prijsvraag/page.tsx'), 'utf8')).toBe('// nl landing\n')
      expect(readFileSync(join(dir, 'src/app/(frontend)/[locale]/contest/confirm/page.tsx'), 'utf8')).toBe('// en confirm\n')
      expect(readFileSync(join(dir, 'src/app/(payload)/layout.tsx'), 'utf8')).toBe('// admin\n')
      expect(existsSync(backup)).toBe(false)
    } finally {
      cleanup()
    }
  })

  it('does not delete the backup when an unknown entry is present', () => {
    const { dir, backup, cleanup } = makeTree()
    try {
      mkdirSync(join(backup, 'app__frontend_locale_prijsvraag'), { recursive: true })
      writeFileSync(join(backup, 'app__frontend_locale_prijsvraag', 'page.tsx'), 'x')
      writeFileSync(join(backup, 'not-a-known-stash'), 'oops')
      expect(() => restoreStaticBackup(dir, backup)).toThrow(/unknown entries/)
      expect(existsSync(join(backup, 'app__frontend_locale_prijsvraag', 'page.tsx'))).toBe(true)
      expect(existsSync(join(dir, 'src/app/(frontend)/[locale]/prijsvraag'))).toBe(false)
    } finally {
      cleanup()
    }
  })

  it('does not delete the backup when a live path already exists', () => {
    const { dir, backup, cleanup } = makeTree()
    try {
      mkdirSync(join(backup, 'app__frontend_locale_contest'), { recursive: true })
      writeFileSync(join(backup, 'app__frontend_locale_contest', 'page.tsx'), 'stashed')
      mkdirSync(join(dir, 'src/app/(frontend)/[locale]/contest'), { recursive: true })
      writeFileSync(join(dir, 'src/app/(frontend)/[locale]/contest', 'page.tsx'), 'live')
      expect(() => restoreStaticBackup(dir, backup)).toThrow(/would overwrite/)
      expect(existsSync(join(backup, 'app__frontend_locale_contest', 'page.tsx'))).toBe(true)
      expect(readFileSync(join(dir, 'src/app/(frontend)/[locale]/contest/page.tsx'), 'utf8')).toBe('live')
    } finally {
      cleanup()
    }
  })

  it('pre-checks every overwrite before any rename, so a later conflict leaves earlier names in the backup', () => {
    // Bugbot #145: the check used to run inside the move loop. If contest
    // moved first and prijsvraag then hit a live path, the backup was already
    // missing contest.
    const { dir, backup, cleanup } = makeTree()
    try {
      mkdirSync(join(backup, 'app__frontend_locale_contest'), { recursive: true })
      mkdirSync(join(backup, 'app__frontend_locale_prijsvraag'), { recursive: true })
      writeFileSync(join(backup, 'app__frontend_locale_contest', 'page.tsx'), 'stashed-contest')
      writeFileSync(join(backup, 'app__frontend_locale_prijsvraag', 'page.tsx'), 'stashed-prijsvraag')
      mkdirSync(join(dir, 'src/app/(frontend)/[locale]/prijsvraag'), { recursive: true })
      writeFileSync(join(dir, 'src/app/(frontend)/[locale]/prijsvraag', 'page.tsx'), 'live-prijsvraag')
      expect(() => restoreStaticBackup(dir, backup)).toThrow(/would overwrite/)
      expect(readFileSync(join(backup, 'app__frontend_locale_contest', 'page.tsx'), 'utf8')).toBe('stashed-contest')
      expect(readFileSync(join(backup, 'app__frontend_locale_prijsvraag', 'page.tsx'), 'utf8')).toBe('stashed-prijsvraag')
      expect(existsSync(join(dir, 'src/app/(frontend)/[locale]/contest'))).toBe(false)
      expect(readFileSync(join(dir, 'src/app/(frontend)/[locale]/prijsvraag/page.tsx'), 'utf8')).toBe('live-prijsvraag')
    } finally {
      cleanup()
    }
  })

  it('the stash map always includes the contest folders (and build-static restores from it, not from the flag-dependent list)', () => {
    expect(STATIC_STASH_ENTRIES.map((e) => e.live)).toEqual(expect.arrayContaining([...CONTEST_STATIC_ROUTE_DIRS]))
    const build = readFileSync(join(root, 'scripts/build-static.mjs'), 'utf8')
    expect(build).toContain('restoreStaticBackup(root, backupDir)')
    expect(build).not.toMatch(/for \(const \{ live, stashed \} of EXCLUDED\) \{[\s\S]*rmSync\(backupDir/)
  })
})

describe('assertNoContestStaticOutput: flag-off builds must not leak contest paths', () => {
  const makeOut = () => {
    const dir = mkdtempSync(join(tmpdir(), 'out-guard-'))
    return { dir, cleanup: () => { rmSync(dir, { recursive: true, force: true }); } }
  }

  it('passes on a clean out/ when the flag is off', () => {
    const { dir, cleanup } = makeOut()
    try {
      writeFileSync(join(dir, 'sitemap.xml'), '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/nl/home</loc></url></urlset>')
      mkdirSync(join(dir, 'nl/home'), { recursive: true })
      writeFileSync(join(dir, 'nl/home/index.html'), '<html></html>')
      expect(contestPathsInOut(dir)).toEqual([])
      expect(() => { assertNoContestStaticOutput(dir, {}); }).not.toThrow()
    } finally {
      cleanup()
    }
  })

  it('fails when out/ has contest HTML or a sitemap entry, including subpaths, while the flag is off', () => {
    const { dir, cleanup } = makeOut()
    try {
      mkdirSync(join(dir, 'nl/prijsvraag/bevestigen'), { recursive: true })
      writeFileSync(join(dir, 'nl/prijsvraag/index.html'), '<html>nl</html>')
      writeFileSync(join(dir, 'nl/prijsvraag/bevestigen/index.html'), '<html>confirm</html>')
      writeFileSync(
        join(dir, 'sitemap.xml'),
        '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/en/contest/terms</loc></url></urlset>',
      )
      const hits = contestPathsInOut(dir)
      expect(hits.some((h) => h === '/nl/prijsvraag' || h.startsWith('/nl/prijsvraag/'))).toBe(true)
      expect(hits).toContain('/nl/prijsvraag/bevestigen')
      expect(hits).toContain('/nl/prijsvraag/bevestigen/index.html')
      expect(hits).toContain('sitemap:/en/contest/terms')
      expect(() => { assertNoContestStaticOutput(dir, {}); }).toThrow(/leaked contest paths/)
      expect(() => { assertNoContestStaticOutput(dir, { RINSLY_FLAG_CONTEST_WOERDEN_PAGE: '1' }); }).not.toThrow()
    } finally {
      cleanup()
    }
  })

  it('does not treat /en/contestant or /en/contests as a contest sitemap path', () => {
    expect(sitemapMentionsPath('https://rinsly.com/en/contest', '/en/contest')).toBe(true)
    expect(sitemapMentionsPath('https://rinsly.com/en/contest/terms', '/en/contest')).toBe(true)
    expect(sitemapMentionsPath('https://rinsly.com/en/contestant', '/en/contest')).toBe(false)
    expect(sitemapMentionsPath('https://rinsly.com/en/contests', '/en/contest')).toBe(false)
    const { dir, cleanup } = makeOut()
    try {
      writeFileSync(
        join(dir, 'sitemap.xml'),
        '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/en/contestant</loc></url><url><loc>https://rinsly.com/en/contests</loc></url></urlset>',
      )
      expect(contestPathsInOut(dir)).toEqual([])
      expect(() => { assertNoContestStaticOutput(dir, {}); }).not.toThrow()
    } finally {
      cleanup()
    }
  })

  it('fails when out/ has the wrong-locale paths /en/prijsvraag or /nl/contest', () => {
    expect(CONTEST_STATIC_GUARD_PATHS).toEqual(expect.arrayContaining(['/en/prijsvraag', '/nl/contest']))
    const { dir, cleanup } = makeOut()
    try {
      mkdirSync(join(dir, 'en/prijsvraag'), { recursive: true })
      writeFileSync(join(dir, 'en/prijsvraag/index.html'), '<html>wrong locale</html>')
      mkdirSync(join(dir, 'nl/contest/terms'), { recursive: true })
      writeFileSync(join(dir, 'nl/contest/terms/index.html'), '<html>wrong locale</html>')
      writeFileSync(
        join(dir, 'sitemap.xml'),
        '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/en/prijsvraag</loc></url></urlset>',
      )
      const hits = contestPathsInOut(dir)
      expect(hits.some((h) => h === '/en/prijsvraag' || h.startsWith('/en/prijsvraag/'))).toBe(true)
      expect(hits.some((h) => h === '/nl/contest' || h.startsWith('/nl/contest/'))).toBe(true)
      expect(hits).toContain('sitemap:/en/prijsvraag')
      expect(() => { assertNoContestStaticOutput(dir, {}); }).toThrow(/leaked contest paths/)
    } finally {
      cleanup()
    }
  })

  it('catches .txt and .rsc outputs, case variants, sibling slugs, encoded sitemap URLs, and sitemap-*.xml', () => {
    const { dir, cleanup } = makeOut()
    try {
      mkdirSync(join(dir, 'en'), { recursive: true })
      writeFileSync(join(dir, 'en/contest.txt'), 'rsc-sibling')
      writeFileSync(join(dir, 'en/contest.rsc'), 'payload')
      mkdirSync(join(dir, 'Nl/Prijsvraag'), { recursive: true })
      writeFileSync(join(dir, 'Nl/Prijsvraag/index.html'), '<html>case</html>')
      mkdirSync(join(dir, 'nl'), { recursive: true })
      writeFileSync(join(dir, 'nl/prijsvraag-actievoorwaarden.html'), '<html>sibling</html>')
      writeFileSync(
        join(dir, 'sitemap-0.xml'),
        '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/nl/prijs%76raag</loc></url><url><loc>https://rinsly.com/en/%63ontest</loc></url></urlset>',
      )
      writeFileSync(
        join(dir, 'sitemap.xml'),
        '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/NL/Prijsvraag</loc></url><url><loc>https://rinsly.com/nl/prijsvraag-privacy</loc></url></urlset>',
      )
      const hits = contestPathsInOut(dir)
      expect(hits).toContain('/en/contest.txt')
      expect(hits).toContain('/en/contest.rsc')
      expect(hits.some((h) => h === '/Nl/Prijsvraag' || h.startsWith('/Nl/Prijsvraag/'))).toBe(true)
      expect(hits).toContain('/nl/prijsvraag-actievoorwaarden.html')
      expect(hits).toContain('sitemap-0.xml:/nl/prijsvraag')
      expect(hits).toContain('sitemap-0.xml:/en/contest')
      expect(hits).toContain('sitemap:/nl/prijsvraag')
      expect(hits.some((h) => h === 'sitemap:/nl/prijsvraag-privacy' || h.endsWith('/nl/prijsvraag-privacy'))).toBe(true)
      expect(() => { assertNoContestStaticOutput(dir, {}); }).toThrow(/leaked contest paths/)
    } finally {
      cleanup()
    }
  })

  it('still does not treat /en/contestant as a sibling slug in a sitemap-*.xml file', () => {
    const { dir, cleanup } = makeOut()
    try {
      writeFileSync(
        join(dir, 'sitemap-1.xml'),
        '<?xml version="1.0"?><urlset><url><loc>https://rinsly.com/en/contestant</loc></url><url><loc>https://rinsly.com/en/contests</loc></url></urlset>',
      )
      expect(contestPathsInOut(dir)).toEqual([])
      expect(() => { assertNoContestStaticOutput(dir, {}); }).not.toThrow()
    } finally {
      cleanup()
    }
  })

})
