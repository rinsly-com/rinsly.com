// @vitest-environment node
// Migration 20261212_190000_pricelist_v2_redraft: re-creates the pricelist v2 drafts that were
// discarded on 12 Dec 2026. Runs against the 9 Dec accp snapshot (tests/unit/fixtures/pricelist-v2)
// through the same fake Payload as the original migration's tests.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import {
  runPricelistV2Content,
  runPricelistV2Redraft,
} from '../../src/lib/contentRefactor/pricelistV2Content'
import { down } from '../../src/migrations/20261212_190000_pricelist_v2_redraft'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijzen', 'platform', 'website'] as const
const LOCALES: Locale[] = ['nl', 'en']
type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const raw = (slug: string, l: Locale) =>
  JSON.parse(
    readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8'),
  ) as PageDoc & { id: number }
const doc = (slug: string, l: Locale): PageDoc => ({ layout: raw(slug, l).layout, meta: raw(slug, l).meta })
const plans = (d: PageDoc, l: Locale) =>
  ((d.layout as Any[]).find((b) => b.id === `v5-20261127-${l}-prijzen-plans`) as Any).plans as Any[]

/** Published = the 9 Dec snapshot; the draft is gone (no draft in any locale). */
const draftsGone = (): FakePage[] =>
  SLUGS.map((slug) => ({
    id: raw(slug, 'nl').id,
    slug,
    published: { nl: doc(slug, 'nl'), en: doc(slug, 'en') },
    draft: {},
  }))

describe('migration 20261212_190000_pricelist_v2_redraft (fake Payload)', () => {
  it('draft gone everywhere: writes six drafts, only as drafts, published stays as it was', async () => {
    const state = draftsGone()
    const { payload, update } = pagesFakePayload(state)
    const report = await runPricelistV2Redraft({ payload })
    expect(report.skipped).toEqual([])
    expect(report.written).toHaveLength(6)
    for (const call of update.mock.calls) {
      const arg = call[0] as unknown as { draft: boolean; data: { _status: string } }
      expect(arg.draft).toBe(true)
      expect(arg.data._status).toBe('draft')
    }
    for (const l of LOCALES) {
      expect(sameValue(state[0].published[l], doc('prijzen', l))).toBe(true)
      const features = plans(state[0].draft[l] as unknown as PageDoc, l).map((p) => (p.features as unknown[]).length)
      expect(features).toEqual([7, 6, 6, 3]) // 9/6/7/3 minus the three removed rows
    }
  })

  it('gives the same drafts as the original migration did on the 9 Dec snapshot', async () => {
    const a = draftsGone()
    const b = draftsGone()
    await runPricelistV2Redraft({ payload: pagesFakePayload(a).payload })
    await runPricelistV2Content({ payload: pagesFakePayload(b).payload, direction: 'up' })
    expect(sameValue(a.map((p) => p.draft), b.map((p) => p.draft))).toBe(true)
  })

  it('drafts that still match are left alone (nothing written), and a second run writes nothing', async () => {
    const state = draftsGone()
    const { payload } = pagesFakePayload(state)
    await runPricelistV2Redraft({ payload })
    const before = structuredClone(state.map((p) => p.draft))
    const again = await runPricelistV2Redraft({ payload })
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(6)
    expect(sameValue(state.map((p) => p.draft), before)).toBe(true)
  })

  it('only the pages whose drafts are gone are written (platform and website drafts survive)', async () => {
    const state = draftsGone()
    await runPricelistV2Content({ payload: pagesFakePayload(state).payload, direction: 'up' })
    state[0].draft = {} // /prijzen draft discarded, /platform and /website drafts kept
    const { payload } = pagesFakePayload(state)
    const report = await runPricelistV2Redraft({ payload })
    expect(report.written.sort()).toEqual(['prijzen.en (draft)', 'prijzen.nl (draft)'])
    expect(report.unchanged.sort()).toEqual(['platform.en', 'platform.nl', 'website.en', 'website.nl'])
  })

  it('builds on the current published /prijzen (endpoint edits kept, rows already gone are fine) and does not revert them', async () => {
    const state = draftsGone()
    for (const l of LOCALES) {
      const published = state[0].published[l] as unknown as PageDoc
      const cards = plans(published, l)
      cards[0].title = 'One-pager' // endpoint: v2 names and prices
      cards[0].price = '€29'
      cards[1].price = '€59'
      cards[3].price = '' // Op maat already without a price
      cards[3].period = ''
      cards[0].features = (cards[0].features as Any[]).filter((f) => !String(f.id).endsWith('-f8')) // one removed row already gone
      published.meta = { ...published.meta, title: `SEO ${l}` }
    }
    const { payload } = pagesFakePayload(state)
    const report = await runPricelistV2Redraft({ payload })
    expect(report.skipped).toEqual([])
    expect(report.written).toContain('prijzen.nl (draft)')
    for (const l of LOCALES) {
      const draft = state[0].draft[l] as unknown as PageDoc
      const cards = plans(draft, l)
      expect(cards[0].title).toBe('One-pager')
      expect(cards[0].price).toBe('€29')
      expect(cards[1].price).toBe('€59')
      expect(cards[3].price).toBe('')
      expect((cards[0].features as Any[]).map((f) => f.id as string)).not.toContain(`v5-20261127-${l}-prijzen-plan-1-f9`)
      expect(draft.meta.title).toBe(`SEO ${l}`)
    }
  })

  it('a /prijzen value that is neither the old nor the new text skips that locale and writes nothing for it', async () => {
    const state = draftsGone()
    const published = state[0].published.nl as unknown as PageDoc
    plans(published, 'nl')[3].price = 'vanaf €549' // someone changed Op maat to something else
    const { payload } = pagesFakePayload(state)
    const report = await runPricelistV2Redraft({ payload })
    expect(report.skipped.some((x) => x.startsWith('prijzen.nl'))).toBe(true)
    expect(report.written).not.toContain('prijzen.nl (draft)')
    expect(state[0].draft.nl).toBeUndefined()
  })

  it('down() does nothing', async () => {
    await expect(down({} as never)).resolves.toBeUndefined()
  })

  it('is registered directly after the 9 Dec c1v3_je migration, with the current schema snapshot', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names.indexOf('20261212_190000_pricelist_v2_redraft')).toBe(
      names.indexOf('20261209_173000_contest_c1v3_je') + 1,
    )
    expect(readFileSync('src/migrations/20261212_190000_pricelist_v2_redraft.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261209_173000_contest_c1v3_je.json', 'utf8'),
    )
  })
})
