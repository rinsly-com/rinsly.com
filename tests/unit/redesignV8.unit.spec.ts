import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { Block, Field } from 'payload'

import { pageBlocks } from '@rinsly-com/site-core/blocks'
import { diagramBlock } from '@/blocks/Diagram'
import { productBlocks, productHeroBlock } from '@/blocks/product'
import { revenueCalculatorBlock } from '@/blocks/RevenueCalculator'
import { V5 } from '@/lib/contentRefactor/copyV5'
import { V8 } from '@/lib/contentRefactor/copyV8'
import { type Obj, sameValue } from '@/lib/contentRefactor/edit'
import { type Locale, PAGE_SLUGS, type PageDoc, type PageSlug } from '@/lib/contentRefactor/pages'
import { V5_SLUGS, page122, v5Page } from '@/lib/contentRefactor/redesignV5'
import { exitFaqItemId, homeDraft, runHomeExitFaq, withoutExitFaq } from '@/lib/contentRefactor/homeExitFaq'
import { V8_SHOWCASE_FIELDS, V8_SLUGS, buildV8Page, runRedesignV8, v8Page } from '@/lib/contentRefactor/redesignV8'
import { fromSlugRefs } from '@/lib/contentRefactor/refs'

const LOCALES: Locale[] = ['nl', 'en']
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const layout = (doc: PageDoc) => doc.layout as Obj[]
const hero = (slug: (typeof V8_SLUGS)[number], l: Locale) => layout(v8Page(slug, l))[0]
const showcase = (slug: (typeof V8_SLUGS)[number], l: Locale) => hero(slug, l).showcase as Obj
const byType = (doc: PageDoc, type: string) => layout(doc).filter((b) => b.blockType === type)

/** Sources, read from the box at test time when present (CI has no /workspace): a missing file skips the quote check. */
const read = (path: string): string | null => {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}
const CHANGE_TABLE = read('/workspace/redesign-2026-11-27/v6/CHANGE-TABLE.md')

/** minRows/maxRows on array fields in a Payload block config, including nested arrays (e.g. doors.bullets). */
type ArrayLimit = { path: string; minRows?: number; maxRows?: number }
function arrayLimits(fields: Field[] | undefined, prefix = ''): ArrayLimit[] {
  if (!fields) return []
  const out: ArrayLimit[] = []
  for (const field of fields) {
    if (!('type' in field)) continue
    if (field.type === 'array' && 'name' in field) {
      const path = prefix ? `${prefix}.${field.name}` : field.name
      if (field.minRows != null || field.maxRows != null) out.push({ path, minRows: field.minRows, maxRows: field.maxRows })
      if ('fields' in field) out.push(...arrayLimits(field.fields, path))
      continue
    }
    if (field.type === 'group' && 'name' in field && 'fields' in field) {
      out.push(...arrayLimits(field.fields, prefix ? `${prefix}.${field.name}` : field.name))
      continue
    }
    if (field.type === 'tabs' && 'tabs' in field) {
      for (const tab of field.tabs) out.push(...arrayLimits(tab.fields, prefix))
      continue
    }
    if ('fields' in field) out.push(...arrayLimits(field.fields, prefix))
  }
  return out
}

/** Every array at `path` (dot path) under `root`. A missing field is an empty array, so a minRows check still runs. A missing parent object yields no arrays (no instances). */
function arraysAt(root: unknown, path: string): unknown[][] {
  const walk = (value: unknown, parts: string[]): unknown[][] => {
    if (parts.length === 0) return [Array.isArray(value) ? value : value == null ? [] : [value]]
    if (Array.isArray(value)) return value.flatMap((item) => walk(item, parts))
    if (typeof value !== 'object' || value === null) return []
    return walk((value as Record<string, unknown>)[parts[0]], parts.slice(1))
  }
  return walk(root, path.split('.'))
}


describe('redesign v8 drafts: CHANGE-TABLE (v6 first-screen dedupe)', () => {
  it('home: sub and closing CTA text are the new home sub; no €49 in the sub, frame badge or door 2 bullets', () => {
    for (const l of LOCALES) {
      const doc = v8Page('home', l)
      expect(hero('home', l).sub).toBe(V8.home.sub[l])
      expect(byType(doc, 'cta')[0].text).toBe(V8.home.sub[l])
      expect(showcase('home', l).badge).toBe(V8.home.badge[l])
      const door2 = (byType(doc, 'doorCards')[0].doors as Obj[])[1]
      expect((door2.bullets as Obj[]).map((b) => b.text)).toEqual(V8.home.door2Bullets.map((b) => b[l]))
      for (const text of [hero('home', l).sub, showcase('home', l).badge, ...(door2.bullets as Obj[]).map((b) => b.text)]) expect(text).not.toMatch(/€/)
    }
    expect(showcase('home', 'nl').badge).toBe('Bouw · Hosting · Onderhoud')
    expect(showcase('home', 'en').badge).toBe('Build · Hosting · Maintenance')
  })

  it('home: €49 once in the hero (chip) and once in door 2 (price); trust bar item 1 has no price', () => {
    for (const l of LOCALES) {
      const doc = v8Page('home', l)
      expect(hero('home', l).priceChip).toEqual(layout(v5Page('home', l))[0].priceChip)
      expect(JSON.stringify(hero('home', l)).match(/€49/g)).toHaveLength(1)
      const door2 = (byType(doc, 'doorCards')[0].doors as Obj[])[1]
      expect(JSON.stringify(door2).match(/€49/g)).toHaveLength(1)
      const trust = byType(doc, 'trustBar')[0].items as Obj[]
      expect(trust[0].text).toBe(V8.home.trust0[l])
      expect(JSON.stringify(trust)).not.toMatch(/€/)
    }
  })

  it('prijzen: no hero price chip, Managed frame chip unchanged, B2B shared line and P-03 note kept', () => {
    for (const l of LOCALES) {
      const doc = v8Page('prijzen', l)
      const chip = hero('prijzen', l).priceChip as Obj
      expect(chip.amount ?? null).toBeNull()
      expect(chip.suffix ?? null).toBeNull()
      expect(showcase('prijzen', l).badge).toBe(V5.prijzen.badge[l])
      expect(byType(doc, 'pricingCards')[0].sharedLine).toContain(l === 'nl' ? 'Alleen voor zakelijke opdrachtgevers' : 'Business clients only')
      const p03 = layout(page122('prijzen', l)).find((b) => JSON.stringify(b).includes(l === 'nl' ? 'vanaf €2.500' : 'from €2,500'))
      expect(p03).toBeDefined()
      expect(layout(doc)).toContainEqual(p03)
    }
  })

  it('partner: frame chip is the invoice-choice line, 10% only in the hero chip', () => {
    for (const l of LOCALES) {
      expect(showcase('partnerprogramma', l).badge).toBe(V8.partner.badge[l])
      expect(JSON.stringify(hero('partnerprogramma', l)).match(/10%/g)).toHaveLength(1)
    }
    expect(showcase('partnerprogramma', 'nl').badge).toBe('Jij kiest wie de klant factureert.')
  })

  it('every CHANGE-TABLE "New" string used here is quoted verbatim in the table (box only)', () => {
    if (!CHANGE_TABLE) return
    const table = CHANGE_TABLE
    for (const value of [V8.home.sub, V8.home.badge, V8.home.trust0, V8.partner.badge, V8.home.door2Bullets[0]]) {
      expect(table).toContain(value.nl)
      expect(table).toContain(value.en)
    }
  })
})

describe('redesign v8 drafts: frames and the rest', () => {
  it('frame kinds: business + phone on home, Live/Staging on prijzen, studio on partner; caption kept', () => {
    for (const l of LOCALES) {
      expect([showcase('home', l).kind, showcase('prijzen', l).kind, showcase('partnerprogramma', l).kind]).toEqual(['business', 'environments', 'studio'])
      expect(showcase('home', l).showPhone).toBe(true)
      for (const slug of V8_SLUGS) expect(showcase(slug, l).caption).toBe(V5.common.caption[l])
      for (const slug of V8_SLUGS) expect(showcase(slug, l).url).toBe((layout(v5Page(slug, l))[0].showcase as Obj).url)
    }
    expect(showcase('home', 'nl').saveLabel).toBe('Opslaan')
    expect(showcase('home', 'en').saveLabel).toBe('Save')
    expect([showcase('prijzen', 'nl').liveLabel, showcase('prijzen', 'nl').stagingLabel]).toEqual(['Live', 'Staging'])
    expect([showcase('prijzen', 'en').liveLabel, showcase('prijzen', 'en').stagingLabel]).toEqual(['Live', 'Staging'])
  })

  it('EN frame labels are the ones Marketeer confirmed for #132: Save, Live, Staging', () => {
    expect(showcase('home', 'en').saveLabel).toBe('Save')
    expect([showcase('prijzen', 'en').liveLabel, showcase('prijzen', 'en').stagingLabel]).toEqual(['Live', 'Staging'])
    expect([V8.home.saveLabel.en, V8.prijzen.liveLabel.en, V8.prijzen.stagingLabel.en]).toEqual(['Save', 'Live', 'Staging'])
  })

  it('only the listed fields change: v8 minus the edits is the v5 draft', () => {
    for (const slug of V8_SLUGS) {
      for (const l of LOCALES) {
        const v5 = v5Page(slug, l)
        const v8 = v8Page(slug, l)
        expect(v8.meta).toEqual(v5.meta)
        expect(layout(v8).map((b) => b.id)).toEqual(layout(v5).map((b) => b.id))
        const changed = layout(v8).filter((b, i) => !sameValue(b, layout(v5)[i])).map((b) => b.id)
        const expected = { home: ['home-hero', 'home-doors', 'home-trust', 'home-cta'], prijzen: ['prijzen-hero'], partnerprogramma: ['partner-hero'] }[slug]
        expect(changed).toEqual(expected.map((name) => `v5-20261127-${l}-${name}`))
      }
    }
  })

  it("every array in the v8 drafts sits within that block's minRows and maxRows (from the real configs)", () => {
    const configs = new Map(([...pageBlocks, revenueCalculatorBlock, diagramBlock, ...productBlocks] as Block[]).map((block) => [block.slug, block]))
    const limitsOf = (blockType: string) => arrayLimits(configs.get(blockType)?.fields)
    let checked = 0
    for (const slug of V8_SLUGS) {
      for (const l of LOCALES) {
        for (const block of layout(buildV8Page(slug, l, v5Page(slug, l)))) {
          const type = block.blockType as string
          const limits = limitsOf(type)
          // A typo in the draft (or a missing config) would otherwise skip the check.
          expect(configs.has(type), `${slug}.${l} block ${type}`).toBe(true)
          for (const limit of limits) {
            const arrays = arraysAt(block, limit.path)
            for (const rows of arrays) {
              const n = rows.length
              const where = `${slug}.${l} ${type}.${limit.path}`
              if (limit.minRows != null) expect(n, `${where} minRows ${String(limit.minRows)}`).toBeGreaterThanOrEqual(limit.minRows)
              if (limit.maxRows != null) expect(n, `${where} maxRows ${String(limit.maxRows)}`).toBeLessThanOrEqual(limit.maxRows)
              checked += 1
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('the transform refuses a base that is not the v5 draft', () => {
    const base = clone(v5Page('partnerprogramma', 'nl'))
    ;(layout(base)[0].showcase as Obj).badge = 'edited'
    expect(() => buildV8Page('partnerprogramma', 'nl', base)).toThrow(/expected "basis 10%"/)
    expect(() => buildV8Page('home', 'nl', { layout: [], meta: {} })).toThrow(/expected one block/)
  })

  it('the schema has the three frame label fields and the environments kind', () => {
    const group = productHeroBlock.fields.find((f) => 'name' in f && f.name === 'showcase') as { fields: { name?: string; options?: { value: string }[] }[] }
    expect(group.fields.map((f) => f.name)).toEqual(expect.arrayContaining(['saveLabel', 'liveLabel', 'stagingLabel']))
    expect(group.fields.find((f) => f.name === 'kind')?.options?.map((o) => o.value)).toEqual(['business', 'plans', 'studio', 'environments'])
  })

  it('no Cloudflare, no prices outside the v5 set', () => {
    for (const slug of V8_SLUGS) for (const l of LOCALES) {
      const text = JSON.stringify(v8Page(slug, l))
      expect(text).not.toMatch(/cloudflare/i)
      const v5Prices = new Set(JSON.stringify(v5Page(slug, l)).match(/€\s?[\d.,]+/g) ?? [])
      for (const price of text.match(/€\s?[\d.,]+/g) ?? []) expect(v5Prices).toContain(price)
    }
  })
})

/* ── Guards: a fake Payload with drafts and published versions per page-locale ── */
type Row = { draft: Obj; published: Obj }
const REFERENCED = [
  ...new Set(
    [...PAGE_SLUGS.flatMap((slug) => LOCALES.map((l) => page122(slug, l))), ...V5_SLUGS.flatMap((slug) => LOCALES.map((l) => v8Page(slug, l)))]
      .flatMap((page) => JSON.stringify(page).match(/"@[a-z0-9-]+"/g) ?? [])
      .map((ref) => ref.slice(2, -1)),
  ),
].filter((slug) => !(PAGE_SLUGS as readonly string[]).includes(slug))
const SLUG_IDS = Object.fromEntries([...PAGE_SLUGS, ...REFERENCED].map((slug, i) => [slug, i + 1])) as Record<string, number>
const idBySlug = new Map(Object.entries(SLUG_IDS))
const isRedesign = (slug: PageSlug): slug is (typeof V8_SLUGS)[number] => (V8_SLUGS as readonly PageSlug[]).includes(slug)

function fakePayload(start: (slug: PageSlug, l: Locale) => PageDoc) {
  const db = new Map<string, Row>()
  for (const slug of PAGE_SLUGS) for (const l of LOCALES) {
    const doc = fromSlugRefs(clone(start(slug, l)), idBySlug) as unknown as Obj
    db.set(`${String(SLUG_IDS[slug])}.${l}`, { draft: doc, published: { layout: [], meta: { title: 'published' } } })
  }
  const writes: string[] = []
  const sent: Obj[] = []
  const payload = {
    collections: { pages: { config: { flattenedFields: [{ name: 'slug' }] } } },
    logger: { info: () => undefined, warn: () => undefined },
    find: () => Promise.resolve({ docs: Object.keys(SLUG_IDS).map((slug) => ({ id: SLUG_IDS[slug], slug })) }),
    findByID: ({ id, locale, draft }: { id: number; locale: Locale; draft: boolean }) => {
      const row = db.get(`${String(id)}.${locale}`)
      return Promise.resolve(clone(draft ? row?.draft : row?.published))
    },
    update: ({ id, locale, draft, data }: { id: number; locale: Locale; draft: boolean; data: Obj }) => {
      // Drafts only, never a publish.
      expect(draft).toBe(true)
      expect(data._status).toBe('draft')
      const row = db.get(`${String(id)}.${locale}`)
      if (row) row.draft = { layout: clone(data.layout), meta: clone(data.meta) }
      writes.push(`${String(id)}.${locale}`)
      sent.push(clone(data))
      return Promise.resolve(data)
    },
  }
  const draftOf = (slug: string, l: Locale) => db.get(`${String(SLUG_IDS[slug])}.${l}`)
  return { payload: payload as never, writes, sent, draftOf }
}
const v5State = (slug: PageSlug, l: Locale) => (isRedesign(slug) ? v5Page(slug, l) : page122(slug, l))
const v8State = (slug: PageSlug, l: Locale) => (isRedesign(slug) ? v8Page(slug, l) : page122(slug, l))

describe('redesign v8 migration guards', () => {
  it('up from the v5 drafts writes 6 drafts, leaves contact; a second up is a no-op', async () => {
    const fake = fakePayload(v5State)
    const first = await runRedesignV8({ payload: fake.payload, direction: 'up' })
    expect(first.written).toHaveLength(6)
    expect(first.skipped).toEqual([])
    for (const slug of V8_SLUGS) for (const l of LOCALES) expect(sameValue(fake.draftOf(slug, l)?.draft, fromSlugRefs(v8Page(slug, l), idBySlug))).toBe(true)
    expect(fake.writes.some((w) => w.startsWith(`${String(SLUG_IDS.contact)}.`))).toBe(false)
    const second = await runRedesignV8({ payload: fake.payload, direction: 'up' })
    expect(second.written).toEqual([])
    expect(second.unchanged).toHaveLength(6)
  })

  it('up skips a draft a person edited after the v5 migration (and a page still at #122)', async () => {
    const fake = fakePayload((slug, l) => {
      if (slug === 'home' && l === 'en') return { ...v5Page(slug, l), meta: { ...v5Page(slug, l).meta, title: 'edited' } }
      if (slug === 'prijzen' && l === 'nl') return page122(slug, l)
      return v5State(slug, l)
    })
    const report = await runRedesignV8({ payload: fake.payload, direction: 'up' })
    expect(report.written).toHaveLength(4)
    expect(report.skipped.map((s) => s.split(':')[0]).sort()).toEqual(['home.en', 'prijzen.nl'])
    expect(fake.draftOf('home', 'en')?.draft.meta).toMatchObject({ title: 'edited' })
  })

  it('down restores the v5 drafts; skips edited and published v8 drafts; a second down is a no-op', async () => {
    const fake = fakePayload(v8State)
    const homeNl = fake.draftOf('home', 'nl')
    if (homeNl) homeNl.published = clone(homeNl.draft)
    const partnerEn = fake.draftOf('partnerprogramma', 'en')
    if (partnerEn) partnerEn.draft = { ...partnerEn.draft, meta: { title: 'edited' } }
    const report = await runRedesignV8({ payload: fake.payload, direction: 'down' })
    expect(report.written).toHaveLength(4)
    expect(report.skipped.map((s) => s.split(':')[0]).sort()).toEqual(['home.nl', 'partnerprogramma.en'])
    expect(sameValue(fake.draftOf('prijzen', 'nl')?.draft, fromSlugRefs(v5Page('prijzen', 'nl'), idBySlug))).toBe(true)
    // Payload keeps a stored field the update leaves out: down() sends the v8-only frame fields as explicit nulls.
    for (const write of fake.sent) {
      const showcase = (write.layout as Obj[])[0].showcase as Obj
      for (const key of V8_SHOWCASE_FIELDS) expect(showcase).toHaveProperty(key, null)
    }
    const again = await runRedesignV8({ payload: fake.payload, direction: 'down' })
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(4)
  })
})

const faqItems = (doc: PageDoc, l: Locale) => ((layout(doc).find((b) => b.id === `v5-20261127-${l}-home-faq`) as Obj).items as Obj[])

describe('home FAQ A4 removal (Lawyer NO, 1 Dec 2026)', () => {
  it('drops only the A4 item; no exit-amount text is left on home; the rest of the v8 home draft is unchanged', () => {
    for (const l of LOCALES) {
      const before = v8Page('home', l)
      const after = homeDraft(l)
      expect(faqItems(before, l).map((i) => i.id)).toContain(exitFaqItemId(l))
      expect(faqItems(after, l).map((i) => i.id)).toEqual(faqItems(before, l).map((i) => i.id).filter((id) => id !== exitFaqItemId(l)))
      expect(faqItems(after, l)).toHaveLength(1)
      const text = JSON.stringify(after)
      for (const banned of ['uitstapbedrag', 'als dat geldt', 'exit amount', 'if any']) expect(text).not.toContain(banned)
      const strip = (doc: PageDoc) => ({ ...doc, layout: layout(doc).map((b) => (b.id === `v5-20261127-${l}-home-faq` ? { ...b, items: [] } : b)) })
      expect(sameValue(strip(after), strip(before))).toBe(true)
    }
  })

  it('throws when the A4 item is not where v8 left it', () => {
    expect(() => withoutExitFaq(homeDraft('nl'), 'nl')).toThrow(/A4 item not found/)
  })

  it('up writes home NL + EN only, from the v8 drafts; a second up is a no-op; an edited draft is skipped', async () => {
    const fake = fakePayload(v8State)
    const first = await runHomeExitFaq({ payload: fake.payload, direction: 'up' })
    expect(first.written.sort()).toEqual(['home.en (draft)', 'home.nl (draft)'])
    expect(fake.writes.every((w) => w.startsWith(`${String(SLUG_IDS.home)}.`))).toBe(true)
    for (const l of LOCALES) expect(sameValue(fake.draftOf('home', l)?.draft, fromSlugRefs(homeDraft(l), idBySlug))).toBe(true)
    const second = await runHomeExitFaq({ payload: fake.payload, direction: 'up' })
    expect(second.written).toEqual([])
    expect(second.unchanged).toHaveLength(2)

    const edited = fakePayload((slug, l) => (slug === 'home' && l === 'en' ? { ...v8Page(slug, l), meta: { title: 'edited' } } : v8State(slug, l)))
    const report = await runHomeExitFaq({ payload: edited.payload, direction: 'up' })
    expect(report.written).toEqual(['home.nl (draft)'])
    expect(report.skipped.map((s) => s.split(':')[0])).toEqual(['home.en'])
  })

  it('down puts the v8 home drafts back; skips a published draft; a second down is a no-op', async () => {
    const fake = fakePayload((slug, l) => (slug === 'home' ? homeDraft(l) : v8State(slug, l)))
    const homeEn = fake.draftOf('home', 'en')
    if (homeEn) homeEn.published = clone(homeEn.draft)
    const report = await runHomeExitFaq({ payload: fake.payload, direction: 'down' })
    expect(report.written).toEqual(['home.nl (draft)'])
    expect(report.skipped.map((s) => s.split(':')[0])).toEqual(['home.en'])
    expect(sameValue(fake.draftOf('home', 'nl')?.draft, fromSlugRefs(v8Page('home', 'nl'), idBySlug))).toBe(true)
    const again = await runHomeExitFaq({ payload: fake.payload, direction: 'down' })
    expect(again.written).toEqual([])
    expect(again.unchanged).toEqual(['home.nl'])
  })
})
