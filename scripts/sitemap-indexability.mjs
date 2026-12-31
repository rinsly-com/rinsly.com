import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const PRODUCTION_ORIGIN = 'https://rinsly.com'

/**
 * @typedef {{ kind: 'invalid-url' | 'foreign-origin' | 'query-or-hash' | 'missing-html' | 'noindex' }
 *   | { kind: 'canonical', href: string }} SitemapProblem
 */

/** @param {string} outDir @param {string} pathname */
function htmlFileFor(outDir, pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/') return path.join(outDir, 'index.html')
  const rel = clean.replace(/^\//, '')
  for (const file of [path.join(outDir, rel, 'index.html'), path.join(outDir, rel + '.html')]) {
    if (existsSync(file)) return file
  }
  return null
}

/** @param {string} html */
function isNoindex(html) {
  const tags = html.match(/<meta\s+[^>]*name=["']robots["'][^>]*>/gi) ?? []
  return tags.some((tag) => /noindex/i.test(tag))
}

/** @param {string} html */
function canonicalHref(html) {
  const tag = html.match(/<link\s+[^>]*rel=["']canonical["'][^>]*>/i)?.[0]
  return tag?.match(/href=["']([^"']+)["']/i)?.[1] ?? null
}

/** @param {string} outDir @returns {string[] | null} */
export function readSitemapLocations(outDir) {
  const sitemapPath = path.join(outDir, 'sitemap.xml')
  if (!existsSync(sitemapPath)) return null
  const xml = readFileSync(sitemapPath, 'utf8')
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim())
}

/**
 * Classifies sitemap entries lazily, reading a page only when the caller needs it.
 * @param {string} outDir
 * @param {string[]} locations
 * @param {{ allowCustomPort?: boolean, collectAllProblems?: boolean }} [options]
 * @returns {Generator<{ loc: string, problems: SitemapProblem[] }>}
 */
export function* inspectSitemap(outDir, locations, options = {}) {
  const { allowCustomPort = false, collectAllProblems = false } = options
  const productionHost = new URL(PRODUCTION_ORIGIN).hostname
  for (const loc of locations) {
    let url
    try {
      url = new URL(loc)
    } catch {
      yield { loc, problems: [{ kind: 'invalid-url' }] }
      continue
    }

    /** @type {SitemapProblem[]} */
    const problems = []
    // IndexNow has historically accepted explicit ports on the production host;
    // the build check requires the exact production origin.
    const production = allowCustomPort
      ? url.protocol === 'https:' && url.hostname === productionHost
      : url.origin === PRODUCTION_ORIGIN
    if (!production) problems.push({ kind: 'foreign-origin' })
    if (url.search || url.hash) problems.push({ kind: 'query-or-hash' })
    if (problems.length && !collectAllProblems) {
      yield { loc, problems }
      continue
    }

    const file = htmlFileFor(outDir, url.pathname)
    if (!file) {
      problems.push({ kind: 'missing-html' })
      yield { loc, problems }
      continue
    }
    const html = readFileSync(file, 'utf8')
    if (isNoindex(html)) problems.push({ kind: 'noindex' })
    const canonical = canonicalHref(html)
    if (canonical && canonical !== loc) problems.push({ kind: 'canonical', href: canonical })
    yield { loc, problems }
  }
}
