/**
 * Contest routes in the production static export (scripts/build-static.mjs).
 *
 * While RINSLY_FLAG_CONTEST_WOERDEN_PAGE is off (the default; deploy-prod.yml
 * does not set it), the two route folders are stashed so Next does not emit
 * any contest HTML under out/, even when the CMS already has the docs.
 * Turn the flag on at build time to include them.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs'
import path from 'node:path'

export const CONTEST_STATIC_ROUTE_DIRS = [
  'src/app/(frontend)/[locale]/prijsvraag',
  'src/app/(frontend)/[locale]/contest',
]

/** Public URLs those folders would emit. None of these may appear under out/ while the flag is off. */
export const CONTEST_STATIC_PUBLIC_PATHS = [
  '/nl/prijsvraag',
  '/nl/prijsvraag/actievoorwaarden',
  '/nl/prijsvraag/privacy',
  '/nl/prijsvraag/bevestigen',
  '/en/contest',
  '/en/contest/terms',
  '/en/contest/privacy',
  '/en/contest/confirm',
]

/**
 * Same rule as parseFlag in src/lib/siteFlags.ts: `1`, `true` or `yes` is on.
 * @param {Record<string, string | undefined>} [env]
 */
export function contestPageFlagOn(env = process.env) {
  const value = (env.RINSLY_FLAG_CONTEST_WOERDEN_PAGE ?? '').trim().toLowerCase()
  return value === '1' || value === 'true' || value === 'yes'
}

/**
 * Extra EXCLUDED entries for build-static.mjs. Empty when the page flag is on
 * (those folders stay in the tree and are exported). Restore still uses
 * {@link STATIC_STASH_ENTRIES}, which always includes them.
 * @param {Record<string, string | undefined>} [env]
 */
export function contestStaticExcludeDirs(env = process.env) {
  if (contestPageFlagOn(env)) return []
  return STATIC_STASH_ENTRIES.filter((entry) => CONTEST_STATIC_ROUTE_DIRS.includes(entry.live))
}

/**
 * Every folder/file this script may stash. Used by restore even when the
 * current flag is on, so a leftover backup from a killed flag-off run is not
 * deleted with the contest dirs still inside it (Security #143 M).
 */
export const STATIC_STASH_ENTRIES = [
  { live: 'src/app/(payload)', stashed: 'app__payload' },
  { live: 'src/app/(frontend)/check/[token]', stashed: 'app__frontend_check_token' },
  { live: 'src/app/(frontend)/[locale]/afmelden', stashed: 'app__frontend_locale_afmelden' },
  { live: 'src/middleware.ts', stashed: 'src__middleware' },
  { live: 'src/app/(frontend)/[locale]/prijsvraag', stashed: 'app__frontend_locale_prijsvraag' },
  { live: 'src/app/(frontend)/[locale]/contest', stashed: 'app__frontend_locale_contest' },
]

/**
 * Put every leftover stash back, then delete the backup. The current exclude
 * list is ignored. Unknown names, or a live path that already exists, abort
 * before the backup is removed.
 *
 * @param {string} root
 * @param {string} backupDir
 * @returns {string[]} live paths that were restored
 */
export function restoreStaticBackup(root, backupDir) {
  if (!existsSync(backupDir)) return []
  const names = readdirSync(backupDir)
  const liveOf = new Map(STATIC_STASH_ENTRIES.map((entry) => [entry.stashed, entry.live]))
  const unknown = names.filter((name) => !liveOf.has(name))
  if (unknown.length > 0) {
    throw new Error(`static backup has unknown entries (left in place): ${unknown.join(', ')}`)
  }
  const restored = []
  for (const name of names) {
    const live = liveOf.get(name)
    const from = path.join(backupDir, name)
    const to = path.join(root, live)
    if (existsSync(to)) {
      throw new Error(`static backup: ${name} would overwrite ${live} (backup left in place)`)
    }
    mkdirSync(path.dirname(to), { recursive: true })
    renameSync(from, to)
    restored.push(live)
  }
  rmSync(backupDir, { recursive: true, force: true })
  return restored
}

const CONTEST_OUT_PREFIXES = ['nl/prijsvraag', 'en/contest']

/**
 * Paths under out/ (files or sitemap entries) that are contest routes.
 * @param {string} outDir
 * @returns {string[]}
 */
export function contestPathsInOut(outDir) {
  const hits = []
  const walk = (rel) => {
    const abs = path.join(outDir, rel)
    if (!existsSync(abs)) return
    hits.push('/' + rel.split(path.sep).join('/'))
    if (statSync(abs).isDirectory()) {
      for (const name of readdirSync(abs)) walk(path.join(rel, name))
    }
  }
  for (const prefix of CONTEST_OUT_PREFIXES) {
    walk(prefix)
    if (existsSync(path.join(outDir, `${prefix}.html`))) hits.push(`/${prefix}.html`)
  }
  const sitemap = path.join(outDir, 'sitemap.xml')
  if (existsSync(sitemap)) {
    const text = readFileSync(sitemap, 'utf8')
    for (const pub of CONTEST_STATIC_PUBLIC_PATHS) {
      if (text.includes(pub)) hits.push(`sitemap:${pub}`)
    }
  }
  return hits
}

/**
 * Fail a flag-off static build if out/ leaked a contest path (Security #143 L).
 * @param {string} outDir
 * @param {Record<string, string | undefined>} [env]
 */
export function assertNoContestStaticOutput(outDir, env = process.env) {
  if (contestPageFlagOn(env)) return
  const hits = contestPathsInOut(outDir)
  if (hits.length > 0) {
    throw new Error(
      `static export leaked contest paths while RINSLY_FLAG_CONTEST_WOERDEN_PAGE is off: ${hits.join(', ')}`,
    )
  }
}
