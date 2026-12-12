// @vitest-environment node
// Migration 20261212_235000_prijzen_managed_faq: /prijzen NL FAQ answer "Bij Managed en Growth"
// -> "Bij Growth". Runs on a copy of the published accp page 6 NL (12 Dec 2026, anonymous read) and
// on the 9 Dec snapshot, through the same fake Payload as the other pricelist migration tests.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { EditLog, sameValue } from '../../src/lib/contentRefactor/edit'
import type { PageDoc } from '../../src/lib/contentRefactor/pages'
import {
  FAQ_BLOCK,
  FAQ_CHANGES,
  runPricelistV2Content,
  runPricelistV2Redraft,
} from '../../src/lib/contentRefactor/pricelistV2Content'
import {
  PRIJZEN_MANAGED_FAQ_PLANS,
  editManagedFaq,
  runPrijzenManagedFaq,
} from '../../src/lib/contentRefactor/pricelistManagedFaq'
import { down } from '../../src/migrations/20261212_235000_prijzen_managed_faq'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const FIX = 'tests/unit/fixtures/pricelist-v2'
const load = (file: string): PageDoc & { id: number } =>
  JSON.parse(readFileSync(`${FIX}/${file}`, 'utf8')) as PageDoc & { id: number }
const live = () => load('accp-prijzen-nl-2026-12-12.json')
const strip = (d: PageDoc): PageDoc => ({ layout: d.layout, meta: d.meta })
type Root = { children: { children: Any[] }[] }
type FaqBlock = { id: string; items: { id: string; body: { root: Root } }[] }
const faqBlock = (d: PageDoc) => {
  const found = (d.layout as FaqBlock[]).find((b) => b.id === FAQ_BLOCK.nl)
  if (!found) throw new Error('FAQ block missing in the fixture')
  return found
}
const answerRoot = (d: PageDoc): Root => {
  const item = faqBlock(d).items.find((i) => i.id === FAQ_CHANGES.nl)
  if (!item) throw new Error('FAQ item missing in the fixture')
  return item.body.root
}
const children = (d: PageDoc): Any[] => answerRoot(d).children[0].children
const summary = (d: PageDoc) =>
  children(d).map((n) => `${n.format === 1 ? '*' : ''}${String(n.text)}`)
const run = (d: PageDoc) => {
  const log = new EditLog()
  return { out: editManagedFaq(d, 'up', log), log }
}

const BEFORE_HEAD = ['Bij ', '*Managed', ' en ', '*Growth', ' zit een vast aantal uren per maand']
const AFTER_HEAD = ['Bij ', '*Growth', ' zit een vast aantal uren per maand']

describe('prijzen NL FAQ "inbegrepen wijzigingen": Managed leftover', () => {
  it('the real published page has the separate-nodes shape (before text)', () => {
    const s = summary(live())
    expect(s.slice(0, 4)).toEqual(BEFORE_HEAD.slice(0, 4))
    expect(s[4].startsWith(BEFORE_HEAD[4])).toBe(true)
  })

  it('shape A (separate nodes) on the real page: removes only "Managed" and " en ", keeps Growth bold and every other node', () => {
    const base = strip(live())
    const { out, log } = run(base)
    expect(log.conflicts).toEqual([])
    expect(log.applied).toHaveLength(1)
    const s = summary(out)
    expect(s.slice(0, 2)).toEqual(AFTER_HEAD.slice(0, 2))
    expect(s[2].startsWith(AFTER_HEAD[2])).toBe(true)
    // Exactly the two nodes are gone; the rest is identical, node for node.
    const before = children(base)
    const after = children(out)
    expect(after).toHaveLength(before.length - 2)
    expect(sameValue(after, [before[0], before[3], ...before.slice(4)])).toBe(true)
    expect(after[1]).toMatchObject({ text: 'Growth', format: 1, type: 'text' })
  })

  it('changes nothing else on the page: layout and meta are equal outside that one paragraph', () => {
    const base = strip(live())
    const { out } = run(base)
    const a = structuredClone(base)
    const b = structuredClone(out)
    children(a).splice(1, 2)
    expect(sameValue(a, b)).toBe(true)
    // the first sentence of the answer reads "Bij Growth zit een vast aantal uren"
    expect(
      children(out)
        .map((n) => n.text as string)
        .join('')
        .startsWith('Bij Growth zit een vast aantal uren'),
    ).toBe(true)
  })

  it('shape B (one bold "Managed en Growth" node): becomes the bold Growth node', () => {
    const base = strip(live())
    const c = children(base)
    c.splice(1, 3, { ...c[1], text: 'Managed en Growth' }) // [Bij][**Managed en Growth**][ zit ...]
    expect(summary(base).slice(0, 2)).toEqual(['Bij ', '*Managed en Growth'])
    const { out, log } = run(base)
    expect(log.conflicts).toEqual([])
    expect(summary(out).slice(0, 2)).toEqual(['Bij ', '*Growth'])
    expect(children(out)).toHaveLength(children(base).length)
    expect(children(out)[1]).toMatchObject({ text: 'Growth', format: 1 })
    expect(sameValue(children(out).slice(2), children(base).slice(2))).toBe(true)
  })

  it('is idempotent: a second run on the result applies nothing and finds no conflict', () => {
    for (const shape of ['A', 'B']) {
      const base = strip(live())
      if (shape === 'B') {
        const c = children(base)
        c.splice(1, 3, { ...c[1], text: 'Managed en Growth' })
      }
      const first = run(base).out
      const again = run(first)
      expect(again.log.conflicts, shape).toEqual([])
      expect(again.log.applied, shape).toEqual([])
      expect(sameValue(first, again.out), shape).toBe(true)
    }
  })

  it('no-op: an answer already reading "Bij Growth zit ..." (hand-fixed or the 190000 redraft) is left alone, no warning', () => {
    const base = strip(live())
    children(base).splice(1, 2)
    const { out, log } = run(base)
    expect(log.applied).toEqual([])
    expect(log.conflicts).toEqual([])
    expect(sameValue(out, base)).toBe(true)
  })

  it('skips with a warning when the answer is in an unknown shape or the text is not there', () => {
    const edited = strip(live())
    children(edited)[1].text = 'Starter' // another tier name
    const unknown = run(edited)
    expect(unknown.log.applied).toEqual([])
    expect(unknown.log.conflicts).toHaveLength(1)
    expect(sameValue(unknown.out, edited)).toBe(true)

    const missing = strip(live())
    faqBlock(missing).items = []
    expect(run(missing).log.conflicts).toHaveLength(1)

    const extraParagraph = strip(live())
    const root = answerRoot(extraParagraph)
    root.children.push(structuredClone(root.children[0]))
    expect(run(extraParagraph).log.conflicts).toHaveLength(1)
  })

  it('down is a no-op (plan and migration)', async () => {
    const base = strip(live())
    const log = new EditLog()
    expect(sameValue(editManagedFaq(base, 'down', log), base)).toBe(true)
    expect(log.applied).toEqual([])
    await expect(down({} as never)).resolves.toBeUndefined()
  })
})

const pageState = (nl: PageDoc, draftNl?: PageDoc): FakePage[] => [
  {
    id: 6,
    slug: 'prijzen',
    published: { nl, en: strip(load('accp-prijzen-en.json')) },
    draft: draftNl ? { nl: draftNl } : {},
  },
]

describe('migration 20261212_235000_prijzen_managed_faq (fake Payload)', () => {
  it('plans prijzen NL only', () => {
    expect(PRIJZEN_MANAGED_FAQ_PLANS.map((p) => `${p.slug}.${p.locale}`)).toEqual(['prijzen.nl'])
  })

  it('writes one NL draft, as a draft, never publishes, EN untouched; second run writes nothing', async () => {
    const state = pageState(strip(live()))
    const publishedBefore = structuredClone(state[0].published)
    const { payload, update } = pagesFakePayload(state)
    const report = await runPrijzenManagedFaq({ payload })
    expect(report.written).toEqual(['prijzen.nl (draft)'])
    expect(report.skipped).toEqual([])
    expect(update).toHaveBeenCalledTimes(1)
    const arg = update.mock.calls[0][0] as unknown as {
      draft: boolean
      locale: string
      data: { _status: string }
    }
    expect(arg).toMatchObject({ draft: true, locale: 'nl', data: { _status: 'draft' } })
    expect(sameValue(state[0].published, publishedBefore)).toBe(true)
    expect(state[0].draft.en).toBeUndefined()
    expect(summary(state[0].draft.nl as unknown as PageDoc).slice(0, 2)).toEqual(
      AFTER_HEAD.slice(0, 2),
    )
    expect((await runPrijzenManagedFaq({ payload })).written).toEqual([])
  })

  it('reads the latest draft first: composes with an existing draft and keeps its other edits', async () => {
    const draft = strip(live())
    draft.meta.title = 'Draft SEO title' // an unrelated edit already in the draft
    const state = pageState(strip(live()), draft)
    const { payload } = pagesFakePayload(state)
    const report = await runPrijzenManagedFaq({ payload })
    expect(report.written).toEqual(['prijzen.nl (draft)'])
    const out = state[0].draft.nl as unknown as PageDoc
    expect(out.meta.title).toBe('Draft SEO title')
    expect(summary(out).slice(0, 2)).toEqual(AFTER_HEAD.slice(0, 2))
  })

  it('composes with the #176 redraft: after it, this migration finds the answer already fixed and writes nothing', async () => {
    const state: FakePage[] = [
      ...['prijzen', 'platform', 'website'].map((slug, i) => ({
        id: [6, 5, 7][i],
        slug,
        published: {
          nl: strip(load(`accp-${slug}-nl.json`)),
          en: strip(load(`accp-${slug}-en.json`)),
        },
        draft: {},
      })),
    ]
    const { payload } = pagesFakePayload(state)
    await runPricelistV2Redraft({ payload })
    const report = await runPrijzenManagedFaq({ payload })
    expect(report.written).toEqual([])
    expect(report.skipped).toEqual([])
    expect(report.unchanged).toEqual(['prijzen.nl'])
    // and the 9 Dec original migration gives the same result
    const other = state.map((p) => ({ ...p, draft: {} }))
    await runPricelistV2Content({ payload: pagesFakePayload(other).payload, direction: 'up' })
    expect(
      (await runPrijzenManagedFaq({ payload: pagesFakePayload(other).payload })).written,
    ).toEqual([])
  })

  it('skips a page whose answer is in an unknown shape: warns, writes nothing', async () => {
    const odd = strip(live())
    children(odd)[1].text = 'Starter'
    const state = pageState(odd)
    const { payload, update } = pagesFakePayload(state)
    const report = await runPrijzenManagedFaq({ payload })
    expect(report.written).toEqual([])
    expect(report.skipped).toHaveLength(1)
    expect(update).not.toHaveBeenCalled()
  })

  it('no-op when there is no prijzen page', async () => {
    const { payload, update } = pagesFakePayload([])
    const report = await runPrijzenManagedFaq({ payload })
    expect(report.written).toEqual([])
    expect(report.skipped).toEqual(['prijzen.nl: page not found'])
    expect(update).not.toHaveBeenCalled()
  })

  it('is registered directly after the 12 Dec redraft migration, with the current schema snapshot', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names.indexOf('20261212_235000_prijzen_managed_faq')).toBe(
      names.indexOf('20261212_190000_pricelist_v2_redraft') + 1,
    )
    expect(readFileSync('src/migrations/20261212_235000_prijzen_managed_faq.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261212_190000_pricelist_v2_redraft.json', 'utf8'),
    )
  })
})
