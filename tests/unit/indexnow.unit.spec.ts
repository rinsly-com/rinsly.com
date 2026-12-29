import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import {
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  indexNowUrls,
  submitIndexNow,
} from '../../scripts/indexnow.mjs'

function page(robots: string, canonical: string): string {
  return `<!doctype html><html><head><meta name="robots" content="${robots}"/><link rel="canonical" href="${canonical}"/></head><body></body></html>`
}

function fixture(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'indexnow-'))
  mkdirSync(path.join(dir, 'nl'), { recursive: true })
  mkdirSync(path.join(dir, 'en'), { recursive: true })
  mkdirSync(path.join(dir, 'nl', 'prijsvraag'), { recursive: true })
  writeFileSync(path.join(dir, 'nl.html'), page('index, follow', 'https://rinsly.com/nl'))
  writeFileSync(path.join(dir, 'en.html'), page('index, follow', 'https://rinsly.com/en'))
  writeFileSync(
    path.join(dir, 'nl', 'prijsvraag', 'index.html'),
    page('noindex, nofollow', 'https://rinsly.com/nl/prijsvraag'),
  )
  writeFileSync(path.join(dir, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`)
  writeFileSync(
    path.join(dir, 'sitemap.xml'),
    [
      '<urlset>',
      '<url><loc>https://rinsly.com/nl</loc></url>',
      '<url><loc>https://rinsly.com/en</loc></url>',
      '<url><loc>https://rinsly.com/nl/prijsvraag</loc></url>',
      '<url><loc>https://accp.rinsly.com/nl</loc></url>',
      '<url><loc>https://rinsly.com/nl/contact?plan=care</loc></url>',
      '</urlset>',
    ].join(''),
  )
  return dir
}

describe('IndexNow URL selection', () => {
  it('keeps indexable canonical prod URLs and drops noindex, staging and query URLs', () => {
    expect(indexNowUrls(fixture())).toEqual(['https://rinsly.com/nl', 'https://rinsly.com/en'])
  })
})

describe('IndexNow submission', () => {
  it('posts the selected URLs through the injected fetch and does not use the network', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response(null, { status: 200 })))
    const result = await submitIndexNow({
      outDir: fixture(),
      fetchImpl,
      log: { log: () => {}, warn: () => {} },
    })
    expect(result.ok).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const calls = fetchImpl.mock.calls as unknown as [string, { body?: string }][]
    const call = calls[0]
    expect(call[0]).toBe(INDEXNOW_ENDPOINT)
    const init = call[1]
    const body = JSON.parse(String(init.body)) as { host: string; key: string; urlList: string[] }
    expect(body.host).toBe('rinsly.com')
    expect(body.key).toBe(INDEXNOW_KEY)
    expect(body.urlList).toEqual(['https://rinsly.com/nl', 'https://rinsly.com/en'])
  })

  it('returns failure without throwing when the submission fails', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new Error('network down')))
    await expect(
      submitIndexNow({
        outDir: fixture(),
        fetchImpl,
        log: { log: () => {}, warn: () => {} },
      }),
    ).resolves.toMatchObject({ ok: false })
  })
})
