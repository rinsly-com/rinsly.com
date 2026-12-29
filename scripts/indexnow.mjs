/**
 * IndexNow submission after a successful production static deploy.
 *
 * The key is public: it is hosted at https://rinsly.com/<key>.txt.
 * Only indexable canonical https://rinsly.com URLs from the built sitemap
 * are submitted. Staging hosts, noindex pages and query URLs are left out.
 * A failed submission is logged and does not fail the deploy.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const INDEXNOW_KEY = '022265b21d05bd2ba0bbfb4ef3c28e78'
export const INDEXNOW_HOST = 'rinsly.com'
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'
export const INDEXNOW_KEY_LOCATION = `https://rinsly.com/${INDEXNOW_KEY}.txt`

function htmlFileFor(outDir, pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/') return path.join(outDir, 'index.html')
  const rel = clean.replace(/^\//, '')
  for (const file of [path.join(outDir, rel, 'index.html'), path.join(outDir, `${rel}.html`)]) {
    if (existsSync(file)) return file
  }
  return null
}

function isNoindex(html) {
  const tags = html.match(/<meta\s+[^>]*name=["']robots["'][^>]*>/gi) ?? []
  return tags.some((tag) => /noindex/i.test(tag))
}

function canonicalHref(html) {
  const tag = html.match(/<link\s+[^>]*rel=["']canonical["'][^>]*>/i)?.[0]
  return tag?.match(/href=["']([^"']+)["']/i)?.[1] ?? null
}

/** Indexable canonical production URLs from out/sitemap.xml. */
export function indexNowUrls(outDir) {
  const sitemapPath = path.join(outDir, 'sitemap.xml')
  if (!existsSync(sitemapPath)) return []
  const xml = readFileSync(sitemapPath, 'utf8')
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim())
  const urls = []
  for (const loc of locs) {
    let url
    try {
      url = new URL(loc)
    } catch {
      continue
    }
    if (url.protocol !== 'https:' || url.hostname !== INDEXNOW_HOST) continue
    if (url.search || url.hash) continue
    const file = htmlFileFor(outDir, url.pathname)
    if (!file) continue
    const html = readFileSync(file, 'utf8')
    if (isNoindex(html)) continue
    const canonical = canonicalHref(html)
    if (canonical && canonical !== loc) continue
    urls.push(loc)
  }
  return urls
}

export function indexNowKeyFilePresent(outDir) {
  const file = path.join(outDir, `${INDEXNOW_KEY}.txt`)
  if (!existsSync(file)) return false
  return readFileSync(file, 'utf8').trim() === INDEXNOW_KEY
}

/**
 * POST the URL list. Never throws: the caller is a finished deploy.
 * `fetchImpl` is injected by tests so no real IndexNow request is sent.
 */
export async function submitIndexNow(options) {
  const outDir = options.outDir
  const fetchImpl = options.fetchImpl ?? fetch
  const log = options.log ?? console
  try {
    if (!indexNowKeyFilePresent(outDir)) {
      log.warn('indexnow: key file missing from the static export; skipped')
      return { ok: false, skipped: true, urls: [] }
    }
    const urls = indexNowUrls(outDir)
    if (urls.length === 0) {
      log.warn('indexnow: no indexable canonical URLs; skipped')
      return { ok: false, skipped: true, urls }
    }
    const response = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: INDEXNOW_HOST,
        key: INDEXNOW_KEY,
        keyLocation: INDEXNOW_KEY_LOCATION,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) {
      log.warn(`indexnow: submission failed with HTTP ${response.status}`)
      return { ok: false, skipped: false, urls, status: response.status }
    }
    log.log(`indexnow: submitted ${urls.length} URLs`)
    return { ok: true, skipped: false, urls, status: response.status }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    log.warn(`indexnow: submission failed: ${message}`)
    return { ok: false, skipped: false, urls: [] }
  }
}
