#!/usr/bin/env node
/**
 * Fail the static build when sitemap.xml lists a URL that is not an indexable
 * canonical page: missing HTML, a noindex robots meta tag, a query string, or
 * a host other than https://rinsly.com.
 *
 * Run by scripts/build-static.mjs after the export is written.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ORIGIN = 'https://rinsly.com'

function htmlFileFor(outDir, pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/') return path.join(outDir, 'index.html')
  const rel = clean.replace(/^\//, '')
  const candidates = [path.join(outDir, rel, 'index.html'), path.join(outDir, `${rel}.html`)]
  return candidates.find((file) => existsSync(file)) ?? null
}

function robotsNoindex(html) {
  const tags = html.match(/<meta\s+[^>]*name=["']robots["'][^>]*>/gi) ?? []
  return tags.some((tag) => /noindex/i.test(tag))
}

export function sitemapIndexabilityProblems(outDir) {
  const sitemapPath = path.join(outDir, 'sitemap.xml')
  if (!existsSync(sitemapPath)) return ['sitemap.xml is missing from the static export']
  const xml = readFileSync(sitemapPath, 'utf8')
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
  const problems = []
  if (locs.length === 0) problems.push('sitemap.xml lists no URLs')
  for (const loc of locs) {
    let url
    try {
      url = new URL(loc)
    } catch {
      problems.push(`${loc}: not a URL`)
      continue
    }
    if (url.origin !== ORIGIN) problems.push(`${loc}: not a ${ORIGIN} URL`)
    if (url.search || url.hash) problems.push(`${loc}: query or hash URL`)
    const file = htmlFileFor(outDir, url.pathname)
    if (!file) {
      problems.push(`${loc}: no HTML file in the export`)
      continue
    }
    const html = readFileSync(file, 'utf8')
    if (robotsNoindex(html)) problems.push(`${loc}: page is noindex`)
    const canonical = html.match(/<link\s+[^>]*rel=["']canonical["'][^>]*>/i)?.[0]
    const href = canonical?.match(/href=["']([^"']+)["']/i)?.[1]
    if (href && href !== loc) problems.push(`${loc}: canonical is ${href}`)
  }
  return problems
}

const invoked = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
if (invoked) {
  const outDir = path.resolve(process.argv[2] ?? 'out')
  const problems = sitemapIndexabilityProblems(outDir)
  if (problems.length) {
    console.error('sitemap indexability check failed:')
    for (const problem of problems) console.error(`  - ${problem}`)
    process.exit(1)
  }
  console.log(`✔ sitemap lists only indexable canonical URLs (${outDir})`)
}
