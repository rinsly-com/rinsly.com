// @vitest-environment node
// Migration 20261213_020000_remove_eyebrows: blank the eyebrows (Yaron, 13 Dec 2026 01:11), drafts only.
// Runs on a copy of the published accp pages of 13 Dec 2026 (anonymous read), through the same fake
// Payload as the other guarded page migrations.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { EditLog, sameValue, type Obj } from '../../src/lib/contentRefactor/edit'
import {
  EYEBROW_FIELDS,
  EYEBROW_PLANS,
  TITLE_SWAPS,
  removeEyebrows,
  runEyebrowRemoval,
} from '../../src/lib/contentRefactor/eyebrowRemoval'
import type { PageDoc } from '../../src/lib/contentRefactor/pages'
import { down } from '../../src/migrations/20261213_020000_remove_eyebrows'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type Header = { eyebrow?: string | null; title?: string | null }
type Block = { id: string; header?: Header; doors?: { id: string }[] }
/** The layout block with this id; throws when the fixture does not have it. */
function blockOf(page: { layout: unknown[] }, id: string): Block {
  const found = (page.layout as Block[]).find((b) => b.id === id)
  if (!found) throw new Error(`no block ${id}`)
  return found
}
type Snap = { id: number; slug: string; layout: Any[]; meta: Obj }
const load = (locale: string): Snap[] =>
  JSON.parse(readFileSync(`tests/unit/fixtures/eyebrows/accp-pages-2026-12-13-${locale}.json`, 'utf8')) as Snap[]
const SNAP = { nl: load('nl'), en: load('en') }
const doc = (slug: string, locale: 'nl' | 'en'): PageDoc => {
  const page = SNAP[locale].find((p) => p.slug === slug)
  if (!page) throw new Error(`no ${slug} in the fixture`)
  return JSON.parse(JSON.stringify({ layout: page.layout, meta: page.meta })) as PageDoc
}
const pageOf = (pages: FakePage[], slug: string): FakePage => {
  const page = pages.find((p) => p.slug === slug)
  if (!page) throw new Error(`no page ${slug}`)
  return page
}
const fakePages = (): FakePage[] =>
  SNAP.nl.map((nl) => {
    const en = SNAP.en.find((p) => p.slug === nl.slug)
    return {
      id: nl.id,
      slug: nl.slug,
      published: {
        nl: { layout: nl.layout, meta: nl.meta },
        en: { layout: en?.layout ?? [], meta: en?.meta ?? {} },
      },
      draft: {},
    }
  })

/** Value at a field path: block id, then keys; an array is followed by a row id. */
function valueAt(page: PageDoc, block: string, path: string[]): unknown {
  let current: Any | undefined = (page.layout as Any[]).find((b) => b.id === block)
  for (let i = 0; current && i < path.length; i++) {
    const next: unknown = current[path[i]]
    if (Array.isArray(next) && i < path.length - 1) {
      i += 1
      current = next.find((r: Any) => r.id === path[i]) as Any | undefined
    } else if (i === path.length - 1) {
      return next
    } else {
      current = next as Any | undefined
    }
  }
  return undefined
}

/** Every leaf path whose value differs between two documents. */
function diffPaths(a: unknown, b: unknown, at = ''): string[] {
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.flatMap((item, i) => diffPaths(item, b[i], `${at}[${i}]`))
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...keys].flatMap((k) => diffPaths((a as Any)[k], (b as Any)[k], `${at}.${k}`))
  }
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [at]
}

const PAGES = [...new Set(EYEBROW_FIELDS.map((f) => f.slug))]
const LOCALES = ['nl', 'en'] as const
const runPlan = (slug: string, locale: 'nl' | 'en', base: PageDoc) => {
  const plan = EYEBROW_PLANS.find((p) => p.slug === slug && p.locale === locale)
  if (!plan) throw new Error(`no plan for ${slug}.${locale}`)
  const log = new EditLog()
  return { out: plan.edit(base, 'up', log), log }
}

describe('eyebrow removal: what is on the list', () => {
  it('64 fields, 32 per language, on the 7 pages that are not legal, prijsvraag or already endpoint-writable', () => {
    expect(EYEBROW_FIELDS).toHaveLength(64)
    for (const locale of LOCALES) expect(EYEBROW_FIELDS.filter((f) => f.locale === locale)).toHaveLength(32)
    expect(PAGES.sort()).toEqual(['contact', 'home', 'over', 'partnerprogramma', 'platform', 'prijzen', 'website'])
    expect(PAGES).not.toContain('privacy')
    expect(PAGES).not.toContain('voorwaarden')
    expect(PAGES).not.toContain('prijsvraag')
    expect(PAGES).not.toContain('website-laten-maken-woerden')
    expect(new Set(EYEBROW_FIELDS.map((f) => `${f.slug}.${f.locale}.${f.block}.${f.path.join('.')}`)).size).toBe(64)
  })

  it('every field exists on the 13 Dec accp snapshot and holds exactly the text the plan names', () => {
    for (const f of EYEBROW_FIELDS) {
      expect(valueAt(doc(f.slug, f.locale), f.block, f.path), `${f.slug}.${f.locale} ${f.path.join('.')}`).toBe(f.was)
    }
    for (const s of TITLE_SWAPS) {
      expect(valueAt(doc(s.slug, s.locale), s.block, s.path)).toBe(s.from)
    }
  })

  it('the prijsvraag hero eyebrow, the legal eyebrows and the 14 endpoint-writable ones are not on the list', () => {
    const keep: [string, 'nl' | 'en', string][] = [
      ['prijsvraag', 'nl', 'Een prijsvraag van Rinsly uit Woerden.'],
      ['prijsvraag', 'en', 'A contest by Rinsly from Woerden.'],
      ['prijzen', 'nl', 'Pakketten en limieten'],
      ['prijzen', 'en', 'Plans and limits'],
      ['over', 'nl', 'Gegevens'],
      ['over', 'en', 'Details'],
      ['website-laten-maken-woerden', 'nl', 'Vanuit Woerden'],
      ['privacy', 'nl', 'Juridisch'],
      ['voorwaarden', 'en', 'Legal'],
    ]
    for (const [slug, locale, text] of keep) {
      expect(EYEBROW_FIELDS.some((f) => f.slug === slug && f.locale === locale && f.was === text)).toBe(false)
      expect(JSON.stringify(doc(slug, locale))).toContain(text)
    }
  })
})

describe('eyebrow removal: the edit', () => {
  it('blanks exactly the listed fields (and the two FAQ headings) and changes nothing else, on every page and locale', () => {
    let applied = 0
    for (const slug of PAGES) {
      for (const locale of LOCALES) {
        const base = doc(slug, locale)
        const { out, log } = runPlan(slug, locale, base)
        expect(log.conflicts, `${slug}.${locale}`).toEqual([])
        applied += log.applied.length
        const expected = EYEBROW_FIELDS.filter((f) => f.slug === slug && f.locale === locale).length
        const titles = TITLE_SWAPS.filter((s) => s.slug === slug && s.locale === locale).length
        expect(log.applied).toHaveLength(expected + titles)
        expect(diffPaths(base, out), `${slug}.${locale}`).toHaveLength(expected + titles)
        for (const f of EYEBROW_FIELDS.filter((x) => x.slug === slug && x.locale === locale)) {
          expect(valueAt(out, f.block, f.path)).toBe('')
        }
      }
    }
    expect(applied).toBe(66)
  })

  it('/partnerprogramma FAQ heading becomes "Veelgestelde vragen" / "FAQ" (its eyebrow was the only FAQ cue)', () => {
    const nl = runPlan('partnerprogramma', 'nl', doc('partnerprogramma', 'nl')).out
    const en = runPlan('partnerprogramma', 'en', doc('partnerprogramma', 'en')).out
    const header = (d: PageDoc, id: string) => blockOf(d, id).header
    expect(header(nl, '6b087147bb5dd40a0f68aff6')).toMatchObject({ eyebrow: '', title: 'Veelgestelde vragen' })
    expect(header(en, '6b08714bbb5dd40a0f68b030')).toMatchObject({ eyebrow: '', title: 'FAQ' })
  })

  it('is idempotent: a second run applies nothing and finds no conflict', () => {
    for (const slug of PAGES) {
      for (const locale of LOCALES) {
        const first = runPlan(slug, locale, doc(slug, locale)).out
        const again = runPlan(slug, locale, first)
        expect(again.log.conflicts).toEqual([])
        expect(again.log.applied).toEqual([])
        expect(sameValue(first, again.out)).toBe(true)
      }
    }
  })

  it('a field that is already empty or null is done, with no conflict', () => {
    const base = doc('platform', 'nl')
    const hero = blockOf(base, '6b087159bb5dd40a0f68b032')
    expect(hero.header).toBeDefined()
    if (hero.header) hero.header.eyebrow = null
    const { out, log } = runPlan('platform', 'nl', base)
    expect(log.conflicts).toEqual([])
    expect(log.applied).toHaveLength(4)
    expect(valueAt(out, '6b087159bb5dd40a0f68b032', ['header', 'eyebrow'])).toBeNull()
  })

  it('a block or row that is gone is skipped, not a conflict', () => {
    const base = doc('home', 'nl')
    const doors = blockOf(base, 'v5-20261127-nl-home-doors')
    doors.doors = (doors.doors ?? []).filter((d) => d.id !== 'v5-20261127-nl-home-door-1')
    base.layout = (base.layout as Any[]).filter((b) => b.id !== 'v5-20261127-nl-home-steps')
    const { log } = runPlan('home', 'nl', base)
    expect(log.conflicts).toEqual([])
    expect(log.applied).toHaveLength(3) // hero eyebrow + the two door-2 lines
  })

  it('a field reworded since the snapshot is a conflict: the page is not touched by the runner', () => {
    const base = doc('website', 'en')
    const hero = blockOf(base, '6b087175bb5dd40a0f68b0c8')
    if (hero.header) hero.header.eyebrow = 'Something Marketing wrote on 13 Dec'
    const log = new EditLog()
    removeEyebrows(base, 'up', log, EYEBROW_FIELDS.filter((f) => f.slug === 'website' && f.locale === 'en'))
    expect(log.conflicts).toHaveLength(1)
    expect(log.conflicts[0]).toContain('expected')
    expect(log.conflicts[0]).toContain('Something Marketing wrote')
  })

  it('down does nothing', () => {
    const base = doc('home', 'nl')
    const log = new EditLog()
    const out = removeEyebrows(base, 'down', log, EYEBROW_FIELDS)
    expect(log.applied).toEqual([])
    expect(sameValue(out, base)).toBe(true)
    return expect(down({} as never)).resolves.toBeUndefined()
  })
})

describe('eyebrow removal: the runner (drafts only)', () => {
  it('writes one draft per page + locale, never touches the published version, leaves other pages alone', async () => {
    const pages = fakePages()
    const published = JSON.stringify(pages.map((p) => p.published))
    const { payload, update } = pagesFakePayload(pages)
    const report = await runEyebrowRemoval({ payload })
    expect(report.skipped).toEqual([])
    expect(report.written).toHaveLength(14)
    expect(update).toHaveBeenCalledTimes(14)
    for (const [call] of update.mock.calls) {
      expect((call as Any).draft).toBe(true)
      expect(((call as Any).data as { _status?: string })._status).toBe('draft')
      expect((call as Any).collection).toBe('pages')
    }
    expect(JSON.stringify(pages.map((p) => p.published))).toBe(published)
    const written = new Set(pages.filter((p) => Object.keys(p.draft).length).map((p) => p.slug))
    expect([...written].sort()).toEqual(PAGES.sort())
    for (const slug of ['privacy', 'voorwaarden', 'prijsvraag', 'website-laten-maken-woerden']) {
      expect(pages.find((p) => p.slug === slug)?.draft).toEqual({})
    }
  })

  it('a second run on the result writes nothing', async () => {
    const pages = fakePages()
    const { payload, update } = pagesFakePayload(pages)
    await runEyebrowRemoval({ payload })
    update.mockClear()
    const again = await runEyebrowRemoval({ payload })
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(14)
    expect(update).not.toHaveBeenCalled()
  })

  it('composes with an existing draft: a draft that already changed other text keeps that change', async () => {
    const pages = fakePages()
    const prijzen = pageOf(pages, 'prijzen')
    const draft = JSON.parse(JSON.stringify(prijzen.published.nl)) as { layout: unknown[]; meta: Obj }
    const faq = blockOf(draft, '6b087164bb5dd40a0f68b089')
    if (faq.header) faq.header.title = 'Veelgestelde vragen over prijs'
    prijzen.draft.nl = draft
    const { payload } = pagesFakePayload(pages)
    await runEyebrowRemoval({ payload })
    const after = blockOf(prijzen.draft.nl, '6b087164bb5dd40a0f68b089')
    expect(after.header?.title).toBe('Veelgestelde vragen over prijs')
    expect(after.header?.eyebrow).toBe('')
  })

  it('skips a page + locale with a warning when a field was reworded, and still does the others', async () => {
    const pages = fakePages()
    const over = pageOf(pages, 'over')
    const hero = blockOf(over.published.nl, '6b087189bb5dd40a0f68b0f1')
    if (hero.header) hero.header.eyebrow = 'Korte lijnen, harde cijfers!'
    const { payload } = pagesFakePayload(pages)
    const report = await runEyebrowRemoval({ payload })
    expect(report.skipped).toHaveLength(1)
    expect(report.skipped[0]).toContain('over.nl')
    expect(report.written).toHaveLength(13)
    expect(over.draft.nl).toBeUndefined()
    expect(over.draft.en).toBeDefined()
  })

  it('an empty database (no pages) is a quiet no-op', async () => {
    const { payload, update } = pagesFakePayload([])
    const report = await runEyebrowRemoval({ payload })
    expect(report.written).toEqual([])
    expect(report.skipped).toHaveLength(14)
    expect(update).not.toHaveBeenCalled()
  })
})

describe('eyebrow removal: registration', () => {
  it('is registered last in index.ts and its snapshot is the unchanged schema', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    // Later migrations may follow (20261215_*): this one stays in its place in the filename order.
    expect(names).toContain('20261213_020000_remove_eyebrows')
    expect([...names].sort()).toEqual(names)
    const snap = readFileSync('src/migrations/20261213_020000_remove_eyebrows.json', 'utf8')
    const previousName = names[names.indexOf('20261213_020000_remove_eyebrows') - 1]
    if (!previousName) throw new Error('no migration before this one')
    // The snapshot must be the schema of the migration just before this one in index.ts, whichever that is
    // after #183 and #180 merge in (compare against the entry before this one, not a hard-coded name).
    const prev = readFileSync(`src/migrations/${previousName}.json`, 'utf8')
    expect(snap).toBe(prev)
  })
})
