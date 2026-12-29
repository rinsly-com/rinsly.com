// @vitest-environment node
/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-base-to-string, @typescript-eslint/no-unnecessary-condition -- test file */
// The four niche landing pages: migration 20261213_001000_niche_landing_pages creates them as
// drafts with fixed row ids, and scripts/content-allowlist-ids.mjs pins their plain-text leaves
// from the same id scheme (the published pages API cannot show a draft).
import { readFileSync } from 'node:fs'
import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import { contentAllowlist } from '@/contentAllowlist'
import { type Json, plainText } from '../../src/lib/contentRefactor/edit'
import {
  NICHE_LOCALES,
  NICHE_PAGES,
  buildNichePage,
  nicheId,
  nicheLinkSlugs,
  runNichePages,
} from '../../src/lib/contentRefactor/nichePages'
import type { Locale } from '../../src/lib/contentRefactor/pages'
import { PLACEHOLDER_NOINDEX_SLUGS, slugsForSitemapFromPages } from '../../src/lib/sitemapSlugs'
import { down } from '../../src/migrations/20261213_001000_niche_landing_pages'
import {
  NICHE_PAGES as GEN_PAGES,
  NICHE_SHAPE,
  collectNichePins,
  nicheRowId,
} from '../../scripts/content-allowlist-ids.mjs'

type Any = Record<string, any>
const ID_RE = /^(?=.{1,64}$)v\d+-\d{8}-(?:nl|en)(?:-[a-z0-9]+)+$/

/** Every string leaf of a value with its dotted path, row ids instead of indexes. */
function leaves(value: unknown, path: string[] = [], out = new Map<string, string>()) {
  if (Array.isArray(value)) {
    for (const item of value) leaves(item, [...path, String((item as Any).id)], out)
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key === 'id') continue
      leaves(item, [...path, key], out)
    }
  } else if (typeof value === 'string') {
    out.set(path.join('.'), value)
  }
  return out
}

/** Plain-text leaves a marketer edits: no structure keys, no links, no rich text. */
const STRUCTURE = new Set(['blockType', 'variant', 'type', 'url', 'page', 'anchor'])
function textLeaves(layout: Json[]) {
  const out = new Map<string, string>()
  for (const [path, value] of leaves(layout, ['layout'])) {
    const parts = path.split('.')
    if (STRUCTURE.has(parts[parts.length - 1] ?? '')) continue
    if (parts.includes('body')) continue
    out.set(path, value)
  }
  return out
}

describe('niche pages: what the migration builds', () => {
  it('four pages, NL and EN, hero → services (5) → note → accordion (4) → cta, noindex', () => {
    expect(NICHE_PAGES.map((p) => p.slug)).toEqual([
      'website-voor-cultuur',
      'website-voor-praktijken',
      'website-voor-kantoren',
      'voor-ontwerpstudios',
    ])
    for (const def of NICHE_PAGES) {
      for (const l of NICHE_LOCALES) {
        const page = buildNichePage(def, l)
        const layout = page.layout as Any[]
        expect(layout.map((b) => b.blockType)).toEqual([
          'hero',
          'services',
          'note',
          'accordion',
          'cta',
        ])
        expect(layout[0].buttons).toHaveLength(2)
        expect(layout[1].cards).toHaveLength(5)
        expect(layout[3].items).toHaveLength(4)
        expect(page.meta.noindex).toBe(true)
        expect(String(page.meta.title).length).toBeLessThanOrEqual(60)
        expect(String(page.meta.description).length).toBeLessThanOrEqual(155)
        expect(layout[0].buttons[0]).toMatchObject({
          type: 'internal',
          page: '@contact',
          variant: 'primary',
        })
        expect(layout[4].button).toMatchObject({ type: 'internal', page: '@contact' })
      }
    }
  })

  it('secondary hero buttons: /prijzen (cultuur, praktijken), /check (kantoren), /partnerprogramma (studios)', () => {
    const second = (key: string) =>
      (
        buildNichePage(
          NICHE_PAGES.find((p) => p.key === key)!,
          'nl',
        ).layout[0] as Any
      ).buttons[1]
    expect(second('cultuur')).toMatchObject({ type: 'internal', page: '@prijzen' })
    expect(second('praktijken')).toMatchObject({ type: 'internal', page: '@prijzen' })
    expect(second('kantoren')).toMatchObject({ type: 'external', url: '/check', newTab: false })
    expect(second('ontwerpstudios')).toMatchObject({ type: 'internal', page: '@partnerprogramma' })
    expect(nicheLinkSlugs()).toEqual(['contact', 'partnerprogramma', 'prijzen'])
  })

  it('every block and row id is fixed, readable, unique, and in its own locale', () => {
    const seen = new Set<string>()
    for (const def of NICHE_PAGES) {
      for (const l of NICHE_LOCALES) {
        const ids = [
          ...JSON.stringify(buildNichePage(def, l).layout).matchAll(/"id":"([^"]+)"/g),
        ].map((m) => m[1])
        expect(ids).toHaveLength(5 + 2 + 5 + 4)
        for (const id of ids) {
          expect(id).toMatch(ID_RE)
          expect(id.startsWith(`v1-20261212-${l}-${def.key}-`)).toBe(true)
          expect(seen.has(id), id).toBe(false)
          seen.add(id)
        }
      }
    }
  })

  it('FAQ answers are one rich-text paragraph each, word for word from the copy', () => {
    for (const def of NICHE_PAGES) {
      for (const l of NICHE_LOCALES) {
        const items = (buildNichePage(def, l).layout[3] as Any).items as Any[]
        items.forEach((item, i) => {
          expect(item.body.root.children).toHaveLength(1)
          expect(plainText(item.body)).toBe(def.copy[l].faq[i].a)
        })
      }
    }
  })

  it('footnotes carry the approved 29 Dec 2026 buyout wording', () => {
    const clientNl =
      '¹ Stop je binnen de 36 maanden (gerekend vanaf de startdatum in je offerte), dan betaal je een uitstapbedrag: de bouwwaarde uit je offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de abonnementsvergoedingen voor die resterende maanden (artikel 9 lid 3 van de algemene voorwaarden). We dragen de website en de code die we speciaal voor jou maakten aan je over zodra je alle openstaande facturen en het uitstapbedrag hebt betaald. Je gegevens krijg je altijd mee. Zie de algemene voorwaarden en je offerte.'
    const clientEn =
      '¹ If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the subscription fees for those remaining months (article 9(3) of the general terms). We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and the exit amount. You always receive your data. See the general terms and your quote.'
    for (const key of ['cultuur', 'praktijken', 'kantoren'] as const) {
      const def = NICHE_PAGES.find((p) => p.key === key)!
      expect(def.copy.nl.note, key).toBe(clientNl)
      expect(def.copy.en.note, key).toBe(clientEn)
    }
    const studios = NICHE_PAGES.find((p) => p.key === 'ontwerpstudios')!
    expect(studios.copy.nl.note).toBe(
      '¹ Stopt de klant binnen de 36 maanden (gerekend vanaf de startdatum in de offerte), dan betaalt de klant een uitstapbedrag: de bouwwaarde uit de offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de abonnementsvergoedingen voor die resterende maanden (artikel 9 lid 3 van de algemene voorwaarden). We dragen de website en de code die we speciaal voor de klant maakten over zodra de klant alle openstaande facturen en het uitstapbedrag heeft betaald. De gegevens krijgt de klant altijd mee. Zie de algemene voorwaarden en de offerte.',
    )
    expect(studios.copy.en.note).toBe(
      '¹ If the client stops within the 36 months (counted from the start date in the quote), the client pays an exit amount: the build value in the quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the subscription fees for those remaining months (article 9(3) of the general terms). We transfer the website and the code we made specifically for the client once the client has paid all outstanding invoices and the exit amount. The client always receives the data. See the general terms and the quote.',
    )
  })

  it('kantoren FAQ 3 carries the approved 29 Dec 2026 cancellation wording', () => {
    const def = NICHE_PAGES.find((p) => p.key === 'kantoren')!
    expect(def.copy.nl.faq[2].a).toBe(
      'Dat hangt af van je route. Kies je geen bouwkosten bij 36 maanden hosting, dan geldt een minimumlooptijd van 36 maanden; stop je eerder, dan betaal je een uitstapbedrag. Je betaalt een deel van de bouwwaarde uit je offerte, naar verhouding van de maanden die nog over zijn, en nooit meer dan de hosting voor die maanden (zie ¹). Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd. Je gegevens krijg je altijd mee. De website en de code die we speciaal voor jou maakten, dragen we aan je over zodra je alle openstaande facturen en een eventueel uitstapbedrag hebt betaald. Algemene onderdelen van Rinsly mag je daarna blijven gebruiken voor je website. Zie de algemene voorwaarden en je offerte.',
    )
    expect(def.copy.en.faq[2].a).toBe(
      'That depends on your route. If you choose no build fee on 36 months of hosting, a minimum term of 36 months applies; if you stop earlier, you pay an exit amount. You pay part of the build value in your quote, in proportion to the months remaining, and never more than the hosting for those months (see ¹). If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year. You always receive your data. We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and any exit amount. You can then keep using Rinsly’s general components for your website. See the general terms and your quote.',
    )
  })

  it('NL client copy uses je, never u/uw', () => {
    for (const def of NICHE_PAGES) {
      for (const value of leaves(def.copy.nl).values())
        expect(value, def.key).not.toMatch(/\b[Uu]w?\b/)
    }
  })

  it('seeds all 16 eyebrow fields empty (hero and CTA, 4 pages, NL and EN)', () => {
    let count = 0
    for (const def of NICHE_PAGES) {
      for (const l of NICHE_LOCALES) {
        const layout = buildNichePage(def, l).layout as Any[]
        expect(layout[0].header.eyebrow).toBe('')
        expect(layout[4].eyebrow).toBe('')
        count += 2
        // The copy itself keeps its eyebrow text; it is just not seeded.
        expect(def.copy[l].eyebrow.trim()).not.toBe('')
      }
    }
    expect(count).toBe(16)
    const pinned = (collectNichePins() as { path: string }[]).map((p) => p.path)
    expect(pinned.filter((p) => p.endsWith('.eyebrow'))).toHaveLength(16)
  })

  it('keeps each page out of the sitemap even if its noindex flag is ever lost', () => {
    for (const def of NICHE_PAGES) expect(PLACEHOLDER_NOINDEX_SLUGS.has(def.slug)).toBe(true)
    const slugs = slugsForSitemapFromPages(
      NICHE_PAGES.map((p) => ({ slug: p.slug, meta: { noindex: false } })),
    )
    expect(slugs).toEqual(['home'])
  })
})

describe('niche pages: allowlist pins (scripts/content-allowlist-ids.mjs)', () => {
  it('the generator and the migration use the same pages and id scheme', () => {
    expect(GEN_PAGES).toEqual(NICHE_PAGES.map((p) => ({ key: p.key, slug: p.slug })))
    expect(NICHE_SHAPE).toEqual({ buttons: 2, cards: 5, faq: 4 })
    for (const l of NICHE_LOCALES)
      expect(nicheRowId(l, 'kantoren', 'faq-3')).toBe(nicheId(l, 'kantoren', 'faq-3'))
  })

  it('pins exactly the plain-text leaves of every page and locale (24 each, 192 in all), no rich text', () => {
    const pins = (collectNichePins() as { path: string; comment: string }[]).map((p) => p.path)
    expect(pins).toHaveLength(192)
    expect(new Set(pins).size).toBe(192)
    const expected: string[] = []
    for (const def of NICHE_PAGES) {
      for (const l of NICHE_LOCALES) {
        const text = textLeaves(buildNichePage(def, l).layout)
        // Eyebrows are seeded empty (Yaron, 13 Dec 2026); every other leaf holds copy.
        for (const [path, value] of text)
          if (!path.endsWith('.eyebrow')) expect(value.trim(), path).not.toBe('')
        expect(text.size).toBe(24)
        expected.push(...text.keys())
      }
    }
    expect([...pins].sort()).toEqual([...expected].sort())
    expect(pins.some((p) => /\.(body|content)$/.test(p) || p.includes('.body.'))).toBe(false)
  })

  it('every pin is in the committed allowlist, in its own locale', () => {
    const allow = contentAllowlist.collections.pages as readonly string[]
    const text = readFileSync('src/contentAllowlist.ts', 'utf8')
    for (const pin of collectNichePins() as { path: string; comment: string }[]) {
      expect(allow).toContain(pin.path)
      const l = pin.comment.split(' ')[0] as Locale
      expect(pin.path.split('.')[1]?.startsWith(`v1-20261212-${l}-`)).toBe(true)
      expect(text).toContain(`'${pin.path}', // ${pin.comment}`)
    }
  })
})

type Doc = Any
type FakePage = {
  id: number
  slug: string
  status: 'draft' | 'published'
  draft: Record<string, Doc>
  published: Record<string, Doc>
}

function fake(pages: FakePage[]) {
  let next = 100
  const create = vi.fn(({ locale, data, draft }: { locale: string; data: Doc; draft: boolean }) => {
    const id = next++
    pages.push({
      id,
      slug: data.slug,
      status: data._status,
      draft: { [locale]: structuredClone(data) },
      published: {},
    })
    expect(draft).toBe(true)
    return Promise.resolve({ id })
  })
  const update = vi.fn(
    ({ id, locale, data, draft }: { id: number; locale: string; data: Doc; draft: boolean }) => {
      expect(draft).toBe(true)
      const page = pages.find((p) => p.id === id)!
      page.draft[locale] = structuredClone(data)
      return Promise.resolve({ id })
    },
  )
  const payload = {
    collections: { pages: { config: { flattenedFields: [{ name: 'slug' }, { name: 'layout' }] } } },
    find: vi.fn(() => Promise.resolve({ docs: pages.map((p) => ({ id: p.id, slug: p.slug })) })),
    findByID: vi.fn(({ id, locale, draft }: { id: number; locale: string; draft: boolean }) => {
      const page = pages.find((p) => p.id === id)!
      const doc = (draft ? page.draft[locale] : undefined) ?? page.published[locale] ?? {}
      return Promise.resolve({ ...structuredClone(doc), _status: page.status })
    }),
    create,
    update,
    logger: { info: vi.fn(), warn: vi.fn() },
  } as unknown as Payload
  return { payload, create, update }
}

const linkTargets = (): FakePage[] =>
  ['contact', 'prijzen', 'partnerprogramma'].map((slug, i) => ({
    id: i + 1,
    slug,
    status: 'published',
    draft: {},
    published: { nl: { layout: [] }, en: { layout: [] } },
  }))

describe('migration 20261213_001000_niche_landing_pages (fake Payload)', () => {
  it('creates the four pages as nl+en drafts with noindex and real page ids, publishing nothing', async () => {
    const pages = linkTargets()
    const { payload, create, update } = fake(pages)
    const report = await runNichePages({ payload })
    expect(report.created).toHaveLength(4)
    expect(report.skipped).toEqual([])
    expect(create).toHaveBeenCalledTimes(4)
    expect(update).toHaveBeenCalledTimes(4)
    for (const call of [...create.mock.calls, ...update.mock.calls]) {
      const arg = call[0] as { draft: boolean; data: Doc }
      expect(arg.draft).toBe(true)
      expect(arg.data._status).toBe('draft')
      expect(arg.data.meta.noindex).toBe(true)
      expect(JSON.stringify(arg.data)).not.toContain('"@')
    }
    const studios = pages.find((p) => p.slug === 'voor-ontwerpstudios')!
    expect(studios.draft.nl.layout[0].buttons.map((b: Doc) => b.page)).toEqual([1, 3])
    expect(studios.draft.en.layout[4].button.page).toBe(1)
    expect(studios.draft.en.title).toBe('For design studios')
  })

  it('a second run writes nothing and reports the pages unchanged', async () => {
    const pages = linkTargets()
    const { payload } = fake(pages)
    await runNichePages({ payload })
    const again = fake(pages)
    const report = await runNichePages({ payload: again.payload })
    expect(report.unchanged).toHaveLength(4)
    expect(again.create).not.toHaveBeenCalled()
    expect(again.update).not.toHaveBeenCalled()
  })

  it('never touches an existing page with the slug (edited or published)', async () => {
    const pages = linkTargets()
    pages.push({
      id: 50,
      slug: 'website-voor-kantoren',
      status: 'published',
      draft: {},
      published: { nl: { layout: [] }, en: { layout: [] } },
    })
    const { payload, create, update } = fake(pages)
    const report = await runNichePages({ payload })
    expect(report.created).toHaveLength(3)
    expect(report.skipped).toEqual([
      'website-voor-kantoren: page already exists (published), not overwriting',
    ])
    expect(update.mock.calls.some((c) => (c[0] as { id: number }).id === 50)).toBe(false)
    expect(
      create.mock.calls.some((c) => (c[0] as { data: Doc }).data.slug === 'website-voor-kantoren'),
    ).toBe(false)
  })

  it('creates nothing on a fresh database without the link targets', async () => {
    const { payload, create, update } = fake([])
    const report = await runNichePages({ payload })
    expect(report.created).toEqual([])
    expect(report.skipped).toHaveLength(4)
    expect(create).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  it('down() does nothing', async () => {
    await expect(down({} as never)).resolves.toBeUndefined()
  })

  it('is registered in filename order in index.ts, with the unchanged schema snapshot', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    const at = names.indexOf('20261213_001000_niche_landing_pages')
    expect(at).toBeGreaterThan(0)
    expect(names.filter((n) => n === '20261213_001000_niche_landing_pages')).toHaveLength(1)
    // Filename order: every earlier migration sorts before it, every later one after it.
    expect(names.slice(0, at).every((n) => n < '20261213_001000_niche_landing_pages')).toBe(true)
    expect(names.slice(at + 1).every((n) => n > '20261213_001000_niche_landing_pages')).toBe(true)
    expect(readFileSync('src/migrations/20261213_001000_niche_landing_pages.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261212_190000_pricelist_v2_redraft.json', 'utf8'),
    )
  })
})
