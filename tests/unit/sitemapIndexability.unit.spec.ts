import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { sitemapIndexabilityProblems } from '../../scripts/check-sitemap-indexable.mjs'
import { indexNowUrls } from '../../scripts/indexnow.mjs'

let dir: string

function sitemap(locs: string[]) {
  writeFileSync(
    path.join(dir, 'sitemap.xml'),
    locs.map((loc) => '<loc> ' + loc + ' </loc>').join(''),
  )
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'sitemap-indexability-'))
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('sitemap indexability', () => {
  it('handles a missing or empty sitemap', () => {
    expect(sitemapIndexabilityProblems(dir)).toEqual([
      'sitemap.xml is missing from the static export',
    ])
    expect(indexNowUrls(dir)).toEqual([])
    sitemap([])
    expect(sitemapIndexabilityProblems(dir)).toEqual(['sitemap.xml lists no URLs'])
    expect(indexNowUrls(dir)).toEqual([])
  })

  it('reads root, directory and flat HTML files and prefers directory indexes', () => {
    writeFileSync(path.join(dir, 'index.html'), '<html></html>')
    mkdirSync(path.join(dir, 'nl'))
    writeFileSync(path.join(dir, 'nl', 'index.html'), '<META NAME="robots" CONTENT="NOINDEX">')
    writeFileSync(path.join(dir, 'nl.html'), '<html></html>')
    writeFileSync(
      path.join(dir, 'flat.html'),
      "<link rel='canonical' href='https://rinsly.com/flat/'/>",
    )
    sitemap([
      'https://rinsly.com/',
      'https://rinsly.com/nl',
      'https://rinsly.com/flat/',
      'https://rinsly.com/',
    ])
    expect(indexNowUrls(dir)).toEqual([
      'https://rinsly.com/',
      'https://rinsly.com/flat/',
      'https://rinsly.com/',
    ])
    expect(sitemapIndexabilityProblems(dir)).toEqual(['https://rinsly.com/nl: page is noindex'])
  })

  it('reports every problem in order and preserves caller-specific origin checks', () => {
    writeFileSync(
      path.join(dir, 'bad.html'),
      "<meta name='robots' content='noindex'><link rel='canonical' href='https://rinsly.com/other'>",
    )
    writeFileSync(path.join(dir, 'good.html'), '<meta name="description" content="noindex">')
    const locs = [
      'not a url',
      'https://accp.rinsly.com/bad?x=1',
      'https://rinsly.com/bad#part',
      'https://rinsly.com/missing?x=1',
      'https://rinsly.com:8443/good',
      'https://rinsly.com/good',
      'http://rinsly.com/good',
    ]
    sitemap(locs)
    expect(indexNowUrls(dir)).toEqual(['https://rinsly.com:8443/good', 'https://rinsly.com/good'])
    expect(sitemapIndexabilityProblems(dir)).toEqual([
      'not a url: not a URL',
      'https://accp.rinsly.com/bad?x=1: not a https://rinsly.com URL',
      'https://accp.rinsly.com/bad?x=1: query or hash URL',
      'https://accp.rinsly.com/bad?x=1: page is noindex',
      'https://accp.rinsly.com/bad?x=1: canonical is https://rinsly.com/other',
      'https://rinsly.com/bad#part: query or hash URL',
      'https://rinsly.com/bad#part: page is noindex',
      'https://rinsly.com/bad#part: canonical is https://rinsly.com/other',
      'https://rinsly.com/missing?x=1: query or hash URL',
      'https://rinsly.com/missing?x=1: no HTML file in the export',
      'https://rinsly.com:8443/good: not a https://rinsly.com URL',
      'http://rinsly.com/good: not a https://rinsly.com URL',
    ])

    const script = fileURLToPath(
      new URL('../../scripts/check-sitemap-indexable.mjs', import.meta.url),
    )
    const failed = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' })
    expect(failed.status).toBe(1)
    expect(failed.stderr).toContain('sitemap indexability check failed:')

    sitemap(['https://rinsly.com/good'])
    const passed = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' })
    expect(passed.status).toBe(0)
  })

  it('skips non-production or query URLs in IndexNow without reading the root file', () => {
    sitemap(['https://accp.rinsly.com/', 'https://rinsly.com/?x=1'])
    expect(indexNowUrls(dir)).toEqual([])
    expect(() => sitemapIndexabilityProblems(dir)).toThrow()
  })
})
