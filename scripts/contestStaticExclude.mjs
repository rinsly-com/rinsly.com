/**
 * Contest routes in the production static export (scripts/build-static.mjs).
 *
 * While RINSLY_FLAG_CONTEST_WOERDEN_PAGE is off (the default for a build that does
 * not set it; deploy-prod.yml sets it since the 13 Dec 2026 go-live), the two
 * route folders are stashed so Next does not emit any contest HTML under out/,
 * even when the CMS already has the docs.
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
 * before any rename and before the backup is removed, so a later conflict
 * cannot leave earlier names already moved (Bugbot #145).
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
  const planned = names.map((name) => {
    const live = liveOf.get(name)
    return { name, live, from: path.join(backupDir, name), to: path.join(root, live) }
  })
  const conflicts = planned.filter((entry) => existsSync(entry.to))
  if (conflicts.length > 0) {
    throw new Error(
      `static backup: ${conflicts.map((entry) => `${entry.name} would overwrite ${entry.live}`).join(', ')} (backup left in place)`,
    )
  }
  const restored = []
  for (const entry of planned) {
    mkdirSync(path.dirname(entry.to), { recursive: true })
    renameSync(entry.from, entry.to)
    restored.push(entry.live)
  }
  rmSync(backupDir, { recursive: true, force: true })
  return restored
}

/** Real public contest paths, plus the wrong-locale siblings the generic [slug] route must not emit either. */
export const CONTEST_STATIC_GUARD_PATHS = [
  ...CONTEST_STATIC_PUBLIC_PATHS,
  '/en/prijsvraag',
  '/nl/contest',
]

const CONTEST_OUT_PREFIXES = ['nl/prijsvraag', 'en/contest', 'en/prijsvraag', 'nl/contest']
const CONTEST_OUT_EXTENSIONS = ['.html', '.txt', '.rsc']

/**
 * Decode %-encoded sequences in sitemap or path text, then lowercase.
 * Invalid sequences are left as-is.
 * @param {string} text
 */
export function decodeSitemapText(text) {
  const decoded = String(text).replace(/(?:%[0-9A-Fa-f]{2})+/g, (seq) => {
    try {
      return decodeURIComponent(seq)
    } catch {
      return seq
    }
  })
  return decoded.toLowerCase()
}

/**
 * A locale-prefixed path is a contest leak when the first slug is `prijsvraag`
 * or `contest`, or a sibling `prijsvraag-*` / `contest-*`. `/en/contestant`
 * and `/en/contests` are not matches.
 * @param {string} rel posix or OS-relative path, with or without a leading slash
 */
export function isContestOutRel(rel) {
  const norm = rel.split(path.sep).join('/').replace(/^\/+/, '')
  const decoded = decodeSitemapText(norm)
  const parts = decoded.split('/').filter(Boolean)
  if (parts.length < 2) return false
  if (parts[0] !== 'nl' && parts[0] !== 'en') return false
  const base = parts[1].replace(/\.(html|txt|rsc)$/, '')
  return base === 'prijsvraag' || base === 'contest' || base.startsWith('prijsvraag-') || base.startsWith('contest-')
}

/**
 * True when a sitemap (or other text) mentions `pub` as a full path segment,
 * so `/en/contest` matches `/en/contest` and `/en/contest/terms` but not
 * `/en/contestant` or `/en/contests`. Case and %-encoding are ignored.
 * @param {string} text
 * @param {string} pub
 */
export function sitemapMentionsPath(text, pub) {
  const haystack = decodeSitemapText(text)
  const needle = decodeSitemapText(pub)
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`${escaped}(?![A-Za-z0-9._~-])`).test(haystack)
}

/**
 * Paths under out/ (files or sitemap entries) that are contest routes.
 * Walk is case-insensitive, includes .txt/.rsc and prijsvraag- and contest- siblings
 * siblings, and reads every sitemap*.xml.
 * @param {string} outDir
 * @returns {string[]}
 */
export function contestPathsInOut(outDir) {
  const hits = []
  if (!existsSync(outDir)) return hits

  const walk = (rel) => {
    const abs = path.join(outDir, rel)
    if (!existsSync(abs)) return
    if (isContestOutRel(rel)) hits.push('/' + rel.split(path.sep).join('/'))
    if (statSync(abs).isDirectory()) {
      for (const name of readdirSync(abs)) walk(path.join(rel, name))
    }
  }

  for (const name of readdirSync(outDir)) {
    walk(name)
  }

  // Direct prefix files (nl/prijsvraag.html / .txt / .rsc) in case a walk
  // of a differently-cased folder missed a sibling file next to a directory.
  for (const prefix of CONTEST_OUT_PREFIXES) {
    for (const ext of CONTEST_OUT_EXTENSIONS) {
      if (existsSync(path.join(outDir, `${prefix}${ext}`))) {
        const hit = `/${prefix}${ext}`
        if (!hits.includes(hit)) hits.push(hit)
      }
    }
  }

  const sitemapFiles = readdirSync(outDir).filter((name) => /^sitemap.*\.xml$/i.test(name))
  for (const name of sitemapFiles) {
    const text = readFileSync(path.join(outDir, name), 'utf8')
    const label = name.toLowerCase() === 'sitemap.xml' ? 'sitemap' : name
    for (const pub of CONTEST_STATIC_GUARD_PATHS) {
      if (sitemapMentionsPath(text, pub)) hits.push(`${label}:${pub}`)
    }
    // Sibling slugs (prijsvraag-*, contest-*) that are not already a guard path.
    const decoded = decodeSitemapText(text)
    const sibling = decoded.matchAll(/\/(?:nl|en)\/(?:prijsvraag|contest)-[A-Za-z0-9._~-]*/g)
    for (const match of sibling) {
      const pub = match[0]
      const hit = `${label}:${pub}`
      if (!hits.includes(hit)) hits.push(hit)
    }
  }
  return hits
}

export function assertNoContestStaticOutput(outDir, env) {
  const resolved = env ?? process.env
  if (contestPageFlagOn(resolved)) return
  const hits = contestPathsInOut(outDir)
  if (hits.length > 0) {
    throw new Error(
      `static export leaked contest paths while RINSLY_FLAG_CONTEST_WOERDEN_PAGE is off: ${hits.join(', ')}`,
    )
  }
}
