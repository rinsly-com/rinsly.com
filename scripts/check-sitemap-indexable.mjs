#!/usr/bin/env node
/**
 * Fail the static build when sitemap.xml lists a URL that is not an indexable
 * canonical page: missing HTML, a noindex robots meta tag, a query string, or
 * a host other than https://rinsly.com.
 *
 * Run by scripts/build-static.mjs after the export is written.
 */
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { inspectSitemap, PRODUCTION_ORIGIN, readSitemapLocations } from './sitemap-indexability.mjs'

/** @param {import('./sitemap-indexability.mjs').SitemapProblem} problem */
function describeProblem(problem) {
  switch (problem.kind) {
    case 'invalid-url':
      return 'not a URL'
    case 'foreign-origin':
      return 'not a ' + PRODUCTION_ORIGIN + ' URL'
    case 'query-or-hash':
      return 'query or hash URL'
    case 'missing-html':
      return 'no HTML file in the export'
    case 'noindex':
      return 'page is noindex'
    case 'canonical':
      return 'canonical is ' + problem.href
    default: {
      const exhaustive = /** @type {never} */ (problem)
      throw new Error('Unknown sitemap problem: ' + String(exhaustive))
    }
  }
}

/** @param {string} outDir */
export function sitemapIndexabilityProblems(outDir) {
  const locations = readSitemapLocations(outDir)
  if (locations === null) return ['sitemap.xml is missing from the static export']
  const problems = []
  if (locations.length === 0) problems.push('sitemap.xml lists no URLs')
  for (const entry of inspectSitemap(outDir, locations, { collectAllProblems: true })) {
    for (const problem of entry.problems) {
      problems.push(entry.loc + ': ' + describeProblem(problem))
    }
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
