/**
 * Content-only migration 20261229_170000: FAQ rows 15-20 and the Op maat bullet removal.
 * Start state: the home and prijzen pages backed up from accp on 29 Dec 2026 before this
 * migration (tests/unit/fixtures/legal-copy-cms); other pages come from the accp pages fixtures.
 * Home FAQ has 1 row, pricing FAQ has 6, and Op maat still lists
 * "Alles uit Growth" / "Everything in Growth".
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'

import { type Obj } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import { editCopyFaqRows, runCopyFaqRows } from '../../src/lib/contentRefactor/copyFaqRows'
import { down, up } from '../../src/migrations/20261229_170000_copy_faq_rows_and_op_maat_bullet'

const LOCALES: Locale[] = ['nl', 'en']
const NAME = '20261229_170000_copy_faq_rows_and_op_maat_bullet'
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

type FixturePage = { id: number; slug: string; layout: PageDoc['layout']; meta?: Obj }

function fixture(locale: Locale): FixturePage[] {
  const pages = (
    JSON.parse(readFileSync(`tests/unit/fixtures/accp-pages-${locale}.json`, 'utf8')) as {
      docs: FixturePage[]
    }
  ).docs
  return pages.map((page) =>
    page.slug === 'home' || page.slug === 'prijzen'
      ? (JSON.parse(
          readFileSync(`tests/unit/fixtures/legal-copy-cms/${page.slug}-${locale}.json`, 'utf8'),
        ) as FixturePage)
      : page,
  )
}

function pageDoc(slug: string, locale: Locale): PageDoc {
  const page = fixture(locale).find((p) => p.slug === slug)
  if (!page) throw new Error(`${slug}.${locale}`)
  return clone({ layout: page.layout, meta: page.meta ?? {} })
}

function faqTitles(doc: PageDoc): string[] {
  const block = doc.layout.find((b) => isObj(b) && b['anchor'] === 'faq')
  if (!isObj(block) || !Array.isArray(block['items'])) return []
  return block['items'].map((item) => (isObj(item) && typeof item['title'] === 'string' ? item['title'] : ''))
}

function bulletTexts(doc: PageDoc, locale: Locale): string[] {
  const id = `v5-20261127-${locale}-prijzen-plan-4-f2`
  const found: string[] = []
  for (const block of doc.layout) {
    if (!isObj(block) || !Array.isArray(block['plans'])) continue
    for (const plan of block['plans']) {
      if (!isObj(plan) || !Array.isArray(plan['features'])) continue
      for (const feature of plan['features']) {
        if (isObj(feature) && feature['id'] === id && typeof feature['text'] === 'string') found.push(feature['text'])
      }
    }
  }
  return found
}

function planFeatureIds(doc: PageDoc): string[] {
  const ids: string[] = []
  for (const block of doc.layout) {
    if (!isObj(block) || !Array.isArray(block['plans'])) continue
    for (const plan of block['plans']) {
      if (!isObj(plan) || !Array.isArray(plan['features'])) continue
      for (const feature of plan['features']) {
        if (isObj(feature) && typeof feature['id'] === 'string') ids.push(feature['id'])
      }
    }
  }
  return ids
}

const HOME_NEW: Record<Locale, string[]> = {
  nl: [
    'Wat kost het om je website te laten bouwen?',
    'Wat krijg je voor de bouwkosten?',
    'Van wie is je website?',
  ],
  en: [
    'What does it cost to have your website built?',
    'What is included in the build?',
    'Who owns your website?',
  ],
}
const PRICING_NEW: Record<Locale, string[]> = {
  nl: [
    'Wat zit er in je hosting?',
    'Hoe lang zit je vast aan je abonnement?',
    'Wat als je eerder stopt met het abonnement van 36 maanden?',
  ],
  en: [
    'What is included in your hosting?',
    'How long is your subscription commitment?',
    'What if you stop your 36-month subscription early?',
  ],
}

describe('copy FAQ rows edit', () => {
  for (const locale of LOCALES) {
    it(`home.${locale}: appends items 15, 16 and 20 after the existing row, then is idempotent`, () => {
      const before = pageDoc('home', locale)
      const first = editCopyFaqRows('home', locale, before)
      expect(first.conflicts).toEqual([])
      expect(first.changed).toBe(true)
      expect(faqTitles(first.doc)).toEqual([...faqTitles(before), ...HOME_NEW[locale]])
      const second = editCopyFaqRows('home', locale, first.doc)
      expect(second.changed).toBe(false)
      expect(second.doc).toEqual(first.doc)
    })

    it(`prijzen.${locale}: appends items 17-19 and removes the Op maat bullet, then is idempotent`, () => {
      const before = pageDoc('prijzen', locale)
      expect(bulletTexts(before, locale)).toHaveLength(1)
      const idsBefore = planFeatureIds(before)
      const first = editCopyFaqRows('prijzen', locale, before)
      expect(first.conflicts).toEqual([])
      expect(first.changed).toBe(true)
      expect(faqTitles(first.doc)).toEqual([...faqTitles(before), ...PRICING_NEW[locale]])
      expect(bulletTexts(first.doc, locale)).toEqual([])
      expect(planFeatureIds(first.doc)).toEqual(
        idsBefore.filter((id) => id !== `v5-20261127-${locale}-prijzen-plan-4-f2`),
      )
      const second = editCopyFaqRows('prijzen', locale, first.doc)
      expect(second.changed).toBe(false)
      expect(second.doc).toEqual(first.doc)
    })

    it(`prijzen.${locale}: does not duplicate rows 17-19 when the seed already has them`, () => {
      const seeded = pageDoc('prijzen', locale)
      const faq = seeded.layout.find((b) => isObj(b) && b['anchor'] === 'faq')
      if (!isObj(faq) || !Array.isArray(faq['items'])) throw new Error('faq')
      for (const title of PRICING_NEW[locale]) faq['items'].push({ title, body: { root: { type: 'root', children: [] } } })
      // Fresh seed already dropped the bullet.
      for (const block of seeded.layout) {
        if (!isObj(block) || !Array.isArray(block['plans'])) continue
        for (const plan of block['plans']) {
          if (!isObj(plan) || !Array.isArray(plan['features'])) continue
          plan['features'] = plan['features'].filter(
            (f) => !(isObj(f) && f['id'] === `v5-20261127-${locale}-prijzen-plan-4-f2`),
          )
        }
      }
      const edit = editCopyFaqRows('prijzen', locale, seeded)
      expect(edit.conflicts).toEqual([])
      expect(edit.changed).toBe(false)
      expect(faqTitles(edit.doc).filter((t) => PRICING_NEW[locale].includes(t))).toEqual(PRICING_NEW[locale])
    })

    it(`prijzen.${locale}: leaves a rewritten Op maat bullet in place and reports a conflict`, () => {
      const doc = pageDoc('prijzen', locale)
      for (const block of doc.layout) {
        if (!isObj(block) || !Array.isArray(block['plans'])) continue
        for (const plan of block['plans']) {
          if (!isObj(plan) || !Array.isArray(plan['features'])) continue
          for (const feature of plan['features']) {
            if (isObj(feature) && feature['id'] === `v5-20261127-${locale}-prijzen-plan-4-f2`) {
              feature['text'] = 'Hand edited'
            }
          }
        }
      }
      const edit = editCopyFaqRows('prijzen', locale, doc)
      expect(edit.changed).toBe(false)
      expect(edit.conflicts.join(' ')).toContain('left in place')
      expect(edit.doc).toEqual(doc)
    })

    it(`home.${locale}: still appends when another field was already changed by the copy corrections`, () => {
      const doc = pageDoc('home', locale)
      const hero = doc.layout.find((b) => isObj(b) && b['blockType'] === 'productHero')
      if (isObj(hero)) hero['title'] = 'Copy correction already applied'
      const edit = editCopyFaqRows('home', locale, doc)
      expect(edit.changed).toBe(true)
      expect(faqTitles(edit.doc).slice(-3)).toEqual(HOME_NEW[locale])
      const heroAfter = edit.doc.layout.find((b) => isObj(b) && b['blockType'] === 'productHero')
      expect(isObj(heroAfter) && heroAfter['title']).toBe('Copy correction already applied')
    })
  }

  it('does not add homepage rows when the homepage has no FAQ block', () => {
    const doc = pageDoc('home', 'nl')
    doc.layout = doc.layout.filter((b) => !(isObj(b) && b['anchor'] === 'faq'))
    const edit = editCopyFaqRows('home', 'nl', doc)
    expect(edit.changed).toBe(false)
    expect(edit.conflicts).toEqual([])
    expect(edit.notes.join(' ')).toContain('no FAQ block')
  })
})

type Store = {
  id: number
  slug: string
  published: Partial<Record<Locale, PageDoc & { title?: string }>>
  draft: Partial<Record<Locale, PageDoc & { title?: string }>>
}

function store(omit: string[] = []): Store[] {
  const pages = new Map<string, Store>()
  for (const locale of LOCALES) {
    for (const page of fixture(locale)) {
      if (omit.includes(page.slug)) continue
      const stored = pages.get(page.slug) ?? { id: page.id, slug: page.slug, published: {}, draft: {} }
      const doc = clone({ layout: page.layout, meta: page.meta ?? {}, title: page.slug })
      stored.published[locale] = doc
      stored.draft[locale] = clone(doc)
      pages.set(page.slug, stored)
    }
  }
  return [...pages.values()]
}

function fakePayload(pages: Store[]) {
  const statuses: { slug: string; locale: Locale; publishAllLocales?: boolean; publishSpecificLocale?: string }[] = []
  const update = vi.fn(
    (args: {
      id: number
      locale: Locale
      draft: boolean
      data: PageDoc & { _status?: string }
      publishAllLocales?: boolean
      publishSpecificLocale?: string
    }) => {
      const page = pages.find((p) => p.id === args.id)
      if (!page) throw new Error(`no page ${args.id}`)
      statuses.push({
        slug: page.slug,
        locale: args.locale,
        publishAllLocales: args.publishAllLocales,
        publishSpecificLocale: args.publishSpecificLocale,
      })
      const doc = clone({ layout: args.data.layout, meta: args.data.meta, title: page.published[args.locale]?.title })
      page.draft[args.locale] = doc
      if (!args.draft && args.data._status === 'published') page.published[args.locale] = clone(doc)
      return Promise.resolve({ id: args.id })
    },
  )
  const payload = {
    collections: { pages: { config: { flattenedFields: [{ name: 'slug' }, { name: 'layout' }] } } },
    find: vi.fn(() => Promise.resolve({ docs: pages.map((p) => ({ id: p.id, slug: p.slug })) })),
    findByID: vi.fn(({ id, locale, draft }: { id: number; locale: Locale; draft: boolean }) => {
      const page = pages.find((p) => p.id === id)
      if (!page) throw new Error(`no page ${id}`)
      const stored = (draft ? page.draft[locale] : page.published[locale]) ?? {}
      return Promise.resolve(clone({ id: page.id, _status: draft ? 'draft' : 'published', updatedAt: draft ? 'b' : 'a', ...stored }))
    }),
    update,
    logger: { info: vi.fn(), warn: vi.fn() },
  } as unknown as Payload
  return { payload, update, statuses }
}

const pageOf = (pages: Store[], slug: string) => {
  const page = pages.find((p) => p.slug === slug)
  if (!page) throw new Error(slug)
  return page
}

describe(`migration ${NAME}`, () => {
  it('publishes home and prijzen in both locales, and a second run writes nothing', async () => {
    const pages = store()
    const { payload, update, statuses } = fakePayload(pages)
    const first = await runCopyFaqRows({ payload })
    expect(first.skipped).toEqual([])
    expect(first.written.sort()).toEqual(['home.en', 'home.nl', 'prijzen.en', 'prijzen.nl'])
    expect(update).toHaveBeenCalledTimes(4)
    expect(statuses.every((s) => s.publishAllLocales === false && s.publishSpecificLocale === s.locale)).toBe(true)
    for (const locale of LOCALES) {
      const home = pageOf(pages, 'home').published[locale]
      const prijzen = pageOf(pages, 'prijzen').published[locale]
      if (!home || !prijzen) throw new Error(locale)
      expect(faqTitles(home).slice(-3)).toEqual(HOME_NEW[locale])
      expect(faqTitles(prijzen).slice(-3)).toEqual(PRICING_NEW[locale])
      expect(bulletTexts(prijzen, locale)).toEqual([])
    }
    update.mockClear()
    const second = await runCopyFaqRows({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(second.written).toEqual([])
  })

  it('skips a page + locale whose latest draft differs from the published version', async () => {
    const pages = store()
    const home = pageOf(pages, 'home')
    const draft = clone(home.draft.nl) as PageDoc
    draft.layout = [...draft.layout, { id: 'wip', blockType: 'richText' }]
    home.draft.nl = draft
    const { payload } = fakePayload(pages)
    const report = await runCopyFaqRows({ payload })
    expect(report.skipped).toEqual([
      'home.nl: latest draft differs from the published version, not publishing it',
    ])
    expect(report.written).toContain('home.en')
    expect(home.draft.nl).toEqual(draft)
  })

  it('does not touch other pages', async () => {
    const pages = store()
    const before = clone(pageOf(pages, 'contact').published)
    const { payload } = fakePayload(pages)
    await runCopyFaqRows({ payload })
    expect(pageOf(pages, 'contact').published).toEqual(before)
  })

  it('up() runs the rollout; down() writes nothing', async () => {
    const pages = store()
    const { payload, update } = fakePayload(pages)
    await up({ payload, req: undefined } as never)
    expect(update).toHaveBeenCalledTimes(4)
    const after = clone(pages)
    update.mockClear()
    await down({ payload, req: undefined } as never)
    expect(update).not.toHaveBeenCalled()
    expect(pages).toEqual(after)
  })

  it('is registered in filename order, with a snapshot copied from the previous migration', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names).toEqual([...names].sort())
    expect(names).toContain(NAME)
    expect(readFileSync(`src/migrations/${NAME}.json`, 'utf8')).toBe(
      readFileSync('src/migrations/20261224_130000_restore_en_voor_ontwerpstudios.json', 'utf8'),
    )
  })
})
