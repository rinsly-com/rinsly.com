/**
 * Phase 1 content rollout migration 20261224_120000 (24 Dec 2026): Lawyer's finalized /voorwaarden
 * and /privacy (G9, with the 2A edit dropping the /contact opt-out reference), the G5 buyout
 * footnotes, and the hidden /contact phone item (SM-C08), all published. Start state: the accp
 * pages fixture of 13 Dec 2026; its rich text bodies are stored as "<rich text omitted>", so the
 * legal bodies and kantoren FAQ 3 start from the manifest's expected live values instead.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'

import { type Json, type Obj, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import {
  PHASE1_SLUGS,
  editPhase1Page,
  isPhoneItem,
  runPhase1LegalG5,
} from '../../src/lib/contentRefactor/phase1LegalG5'
import data from '../../src/lib/contentRefactor/phase1LegalG5Data.json'
import { down, up } from '../../src/migrations/20261224_120000_phase1_legal_g5_and_contact_phone'

const LOCALES: Locale[] = ['nl', 'en']
const NAME = '20261224_120000_phase1_legal_g5_and_contact_phone'
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

type LegalEntry = { blockId: string; field: string; next: Json; knownEarlier: Json[] }
type G5Entry = {
  id: string
  slug: string
  locale: Locale
  blockId: string
  itemId?: string
  field: string
  from: Json
  to: Json
}
const LEGAL = data.legal as unknown as Record<string, Record<Locale, LegalEntry>>
const G5 = data.g5 as unknown as G5Entry[]

type RawPage = { id: number; slug: string; title?: string; layout: Json[]; meta: Obj }
const fixture = (l: Locale) =>
  (JSON.parse(readFileSync(`tests/unit/fixtures/accp-pages-${l}.json`, 'utf8')) as { docs: RawPage[] })
    .docs

function blockById(doc: PageDoc, id: string): Obj {
  const block = (doc.layout as unknown[]).filter(isObj).find((b) => b['id'] === id)
  if (!block) throw new Error(`no block ${id}`)
  return block
}

function g5Value(doc: PageDoc, e: G5Entry): unknown {
  const block = blockById(doc, e.blockId)
  if (e.itemId === undefined) return block[e.field]
  const items = (block['items'] as unknown[]).filter(isObj)
  return items.find((i) => i['id'] === e.itemId)?.[e.field]
}

function setG5(doc: PageDoc, e: G5Entry, value: Json): void {
  const block = blockById(doc, e.blockId)
  if (e.itemId === undefined) {
    block[e.field] = clone(value)
    return
  }
  const item = (block['items'] as unknown[]).filter(isObj).find((i) => i['id'] === e.itemId)
  if (!item) throw new Error(`no item ${e.itemId}`)
  item[e.field] = clone(value)
}

/** Fixture page with the omitted rich text bodies restored to their live 13 Dec values. */
function startDoc(slug: string, l: Locale): PageDoc {
  const page = fixture(l).find((p) => p.slug === slug)
  if (!page) throw new Error(`no fixture page ${slug}`)
  const doc = clone({
    title: page.title ?? slug,
    slug,
    layout: page.layout,
    meta: page.meta,
  }) as PageDoc
  if (Object.hasOwn(LEGAL, slug)) {
    const legal = LEGAL[slug][l]
    blockById(doc, legal.blockId)[legal.field] = clone(legal.knownEarlier[0])
  }
  for (const e of G5.filter((g) => g.slug === slug && g.locale === l && g.itemId !== undefined)) {
    setG5(doc, e, e.from)
  }
  return doc
}

const textOf = (value: unknown): string => {
  const out: string[] = []
  const walk = (n: unknown) => {
    if (Array.isArray(n)) n.forEach(walk)
    else if (isObj(n)) {
      if (typeof n['text'] === 'string') out.push(n['text'])
      Object.values(n).forEach(walk)
      if (typeof n['type'] === 'string' && ['paragraph', 'heading', 'listitem'].includes(n['type']))
        out.push('\n')
    }
  }
  walk(value)
  return out.join('')
}

type Store = {
  id: number
  slug: string
  published: Partial<Record<Locale, PageDoc>>
  draft: Partial<Record<Locale, PageDoc>>
}

function store(omit: string[] = []): Store[] {
  const pages = new Map<string, Store>()
  for (const l of LOCALES) {
    for (const p of fixture(l)) {
      if (omit.includes(p.slug)) continue
      const s = pages.get(p.slug) ?? { id: p.id, slug: p.slug, published: {}, draft: {} }
      s.published[l] = startDoc(p.slug, l)
      s.draft[l] = startDoc(p.slug, l)
      pages.set(p.slug, s)
    }
  }
  return [...pages.values()]
}

function fakePayload(pages: Store[]) {
  const update = vi.fn(
    (args: {
      id: number
      locale: Locale
      draft: boolean
      data: PageDoc & { _status?: string }
      publishAllLocales?: boolean
      publishSpecificLocale?: string
    }) => {
      const { id, locale, draft, data } = args
      const page = pages.find((p) => p.id === id)
      if (!page) throw new Error(`no page ${id}`)
      statuses.push({
        slug: page.slug,
        locale,
        draft,
        status: data._status,
        publishAllLocales: args.publishAllLocales,
        publishSpecificLocale: args.publishSpecificLocale,
      })
      const doc = clone({ layout: data.layout, meta: data.meta })
      page.draft[locale] = doc
      if (!draft && data._status === 'published') page.published[locale] = clone(doc)
      return Promise.resolve({ id })
    },
  )
  const statuses: {
    slug: string
    locale: Locale
    draft: boolean
    status?: string
    publishAllLocales?: boolean
    publishSpecificLocale?: string
  }[] = []
  const payload = {
    collections: { pages: { config: { flattenedFields: [{ name: 'slug' }, { name: 'layout' }] } } },
    find: vi.fn(() => Promise.resolve({ docs: pages.map((p) => ({ id: p.id, slug: p.slug })) })),
    findByID: vi.fn(({ id, locale, draft }: { id: number; locale: Locale; draft: boolean }) => {
      const page = pages.find((p) => p.id === id)
      if (!page) throw new Error(`no page ${id}`)
      const stored = (draft ? page.draft[locale] : page.published[locale]) ?? {}
      return Promise.resolve(
        clone({ id: page.id, _status: draft ? 'draft' : 'published', updatedAt: draft ? 'b' : 'a', ...stored }),
      )
    }),
    update,
    logger: { info: vi.fn(), warn: vi.fn() },
  } as unknown as Payload
  return { payload, update, statuses }
}

const pageOf = (pages: Store[], slug: string) => {
  const p = pages.find((s) => s.slug === slug)
  if (!p) throw new Error(slug)
  return p
}
const published = (pages: Store[], slug: string, l: Locale): PageDoc => {
  const doc = pageOf(pages, slug).published[l]
  if (!doc) throw new Error(`${slug}.${l}`)
  return doc
}

describe('G9 legal pages', () => {
  for (const slug of ['voorwaarden', 'privacy']) {
    for (const l of LOCALES) {
      it(`${slug}.${l}: replaces the live body with Lawyer's finalized text`, () => {
        const entry = LEGAL[slug][l]
        const { doc, edit } = editPhase1Page(slug, l, startDoc(slug, l))
        expect(edit).toMatchObject({ changed: true, conflicts: [] })
        expect(blockById(doc, entry.blockId)[entry.field]).toEqual(entry.next)
      })

      it(`${slug}.${l}: also replaces the 1 Dec 2026 seed body, and is idempotent`, () => {
        const entry = LEGAL[slug][l]
        const seeded = startDoc(slug, l)
        blockById(seeded, entry.blockId)[entry.field] = clone(entry.knownEarlier[1])
        const first = editPhase1Page(slug, l, seeded)
        expect(first.edit.changed).toBe(true)
        expect(blockById(first.doc, entry.blockId)[entry.field]).toEqual(entry.next)
        const second = editPhase1Page(slug, l, first.doc)
        expect(second.edit.changed).toBe(false)
        expect(second.doc).toEqual(first.doc)
      })

      it(`${slug}.${l}: leaves a hand-edited body alone and reports a conflict`, () => {
        const entry = LEGAL[slug][l]
        const edited = startDoc(slug, l)
        blockById(edited, entry.blockId)[entry.field] = {
          root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Hand edit' }] }] },
        }
        const { doc, edit } = editPhase1Page(slug, l, edited)
        expect(edit.changed).toBe(false)
        expect(edit.conflicts).toHaveLength(1)
        expect(doc).toEqual(edited)
      })

      it(`${slug}.${l}: is safe when the richText block is absent`, () => {
        const doc = startDoc(slug, l)
        doc.layout = []
        const result = editPhase1Page(slug, l, doc)
        expect(result.edit).toMatchObject({ changed: false, conflicts: [] })
      })
    }
  }

  it('/voorwaarden carries bare Rinsly, the 1-year yearly term, the Art. 9(3) exit formula, L-16 and L-17', () => {
    const nl = textOf(LEGAL['voorwaarden']['nl'].next)
    const en = textOf(LEGAL['voorwaarden']['en'].next)
    expect(nl).toContain('Rinsly: Rinsly, Kazernestraat 6')
    expect(nl).not.toContain('eenmanszaak')
    expect(nl).toContain('met jaarlijkse facturatie worden aangegaan voor één jaar')
    expect(nl).toContain('bouwwaarde uit de offerte × het aantal resterende maanden')
    expect(nl).toContain('https://trust.rinsly.com/dpa/nl')
    expect(nl).toContain('Rechtbank Midden-Nederland')
    expect(en).toContain('billed yearly are entered into for one year')
    expect(en).toContain('https://trust.rinsly.com/dpa/en')
    expect(en).toContain('District Court of Midden-Nederland')
  })

  it('/privacy has no phone number and no /contact opt-out form reference (2A)', () => {
    for (const l of LOCALES) {
      const text = textOf(LEGAL['privacy'][l].next)
      expect(text).not.toMatch(/24118912/)
      expect(text).not.toMatch(/rinsly\.com\/(nl|en)\/contact/)
      expect(text).toContain('contact@rinsly.com')
    }
    expect(textOf(LEGAL['privacy']['nl'].next)).toContain(
      'naar contact@rinsly.com of antwoord op ons bericht.',
    )
    expect(textOf(LEGAL['privacy']['en'].next)).toContain(
      'to contact@rinsly.com or reply to our message.',
    )
  })
})

describe('G5 niche buyout footnotes', () => {
  it('covers all 10 entries: 4 niche footnotes + kantoren FAQ 3, NL and EN', () => {
    expect(G5.map((e) => e.id).sort()).toEqual(
      [
        'G5-cultuur-en',
        'G5-cultuur-nl',
        'G5-kantoren-en',
        'G5-kantoren-faq3-en',
        'G5-kantoren-faq3-nl',
        'G5-kantoren-nl',
        'G5-ontwerpstudios-en',
        'G5-ontwerpstudios-nl',
        'G5-praktijken-en',
        'G5-praktijken-nl',
      ],
    )
  })

  for (const e of G5) {
    it(`${e.id}: swaps the exact old text, then is idempotent`, () => {
      const start = startDoc(e.slug, e.locale)
      expect(sameValue(g5Value(start, e), e.from)).toBe(true)
      const first = editPhase1Page(e.slug, e.locale, start)
      expect(first.edit.conflicts).toEqual([])
      expect(g5Value(first.doc, e)).toEqual(e.to)
      const second = editPhase1Page(e.slug, e.locale, first.doc)
      expect(second.edit.changed).toBe(false)
      expect(second.doc).toEqual(first.doc)
    })

    it(`${e.id}: is safe when the block or item is absent`, () => {
      const doc = startDoc(e.slug, e.locale)
      if (e.itemId === undefined) {
        doc.layout = (doc.layout as unknown[]).filter(
          (b) => !isObj(b) || b['id'] !== e.blockId,
        ) as Json[]
      } else {
        const block = blockById(doc, e.blockId)
        block['items'] = (block['items'] as Json[]).filter((i) => !isObj(i) || i['id'] !== e.itemId)
      }
      const before = clone(doc)
      const result = editPhase1Page(e.slug, e.locale, doc)
      expect(result.edit.conflicts).toEqual([])
      expect(result.edit.notes).toContain(`${e.id}: block or item not found`)
      // Other G5 entries on the same page (kantoren) still migrate; nothing else moves.
      for (const other of G5.filter(
        (g) => g.slug === e.slug && g.locale === e.locale && g.id !== e.id,
      )) {
        expect(g5Value(result.doc, other)).toEqual(other.to)
        setG5(before, other, other.to)
      }
      expect(result.doc).toEqual(before)
    })

    it(`${e.id}: leaves an unexpected text alone and reports a conflict`, () => {
      const doc = startDoc(e.slug, e.locale)
      setG5(doc, e, typeof e.from === 'string' ? 'Hand edit' : { root: { type: 'root', children: [] } })
      const result = editPhase1Page(e.slug, e.locale, doc)
      expect(result.edit.changed).toBe(false)
      expect(result.edit.conflicts).toHaveLength(1)
      expect(result.doc).toEqual(doc)
    })
  }

  it('cites Art. 9 lid 3 / article 9(3) in the new footnotes', () => {
    for (const e of G5.filter((g) => g.itemId === undefined)) {
      expect(e.to).toContain(e.locale === 'nl' ? 'artikel 9 lid 3' : 'article 9(3)')
    }
  })
})

describe('SM-C08 hidden /contact phone item', () => {
  const items = (doc: PageDoc) =>
    (doc.layout as unknown[])
      .filter(isObj)
      .filter((b) => b['blockType'] === 'contact')
      .flatMap((b) => (Array.isArray(b['items']) ? b['items'] : []))

  for (const l of LOCALES) {
    it(`contact.${l}: removes the phone item, keeps the other items, idempotent`, () => {
      const start = startDoc('contact', l)
      expect(items(start).some(isPhoneItem)).toBe(true)
      const others = items(start).filter((i) => !isPhoneItem(i))
      const first = editPhase1Page('contact', l, start)
      expect(first.edit.changed).toBe(true)
      expect(items(first.doc).some(isPhoneItem)).toBe(false)
      expect(JSON.stringify(first.doc)).not.toContain('24118912')
      expect(items(first.doc)).toEqual(others)
      const second = editPhase1Page('contact', l, first.doc)
      expect(second.edit.changed).toBe(false)
      expect(second.doc).toEqual(first.doc)
    })
  }

  it('also removes a phone item whose id differs, by kind or by number', () => {
    expect(isPhoneItem({ id: 'other', kind: 'phone', value: 'x' })).toBe(true)
    expect(isPhoneItem({ id: 'other', kind: 'text', value: '+31 6 24118912' })).toBe(true)
    expect(isPhoneItem({ id: 'other', kind: 'text', value: '0031 (0)6 24118912' })).toBe(true)
    expect(isPhoneItem({ id: 'other', kind: 'email', value: 'contact@rinsly.com' })).toBe(false)
  })

  it('is safe when the contact block is absent', () => {
    const doc = startDoc('contact', 'nl')
    doc.layout = []
    expect(editPhase1Page('contact', 'nl', doc).edit.changed).toBe(false)
  })
})

describe(`migration ${NAME}`, () => {
  it('publishes every target page + locale, and a second run writes nothing', async () => {
    const pages = store()
    const { payload, update, statuses } = fakePayload(pages)
    const first = await runPhase1LegalG5({ payload })
    expect(first.skipped).toEqual([])
    expect(first.written.sort()).toEqual(
      PHASE1_SLUGS.flatMap((s) => LOCALES.map((l) => `${s}.${l}`)).sort(),
    )
    expect(update).toHaveBeenCalledTimes(14)
    expect(
      statuses.every(
        (s) =>
          s.status === 'published' &&
          !s.draft &&
          s.publishAllLocales === false &&
          s.publishSpecificLocale === s.locale,
      ),
    ).toBe(true)
    for (const l of LOCALES) {
      for (const slug of ['voorwaarden', 'privacy']) {
        const entry = LEGAL[slug][l]
        expect(blockById(published(pages, slug, l), entry.blockId)[entry.field]).toEqual(entry.next)
      }
      for (const e of G5.filter((g) => g.locale === l)) {
        expect(g5Value(published(pages, e.slug, l), e)).toEqual(e.to)
      }
      expect(JSON.stringify(published(pages, 'contact', l))).not.toContain('24118912')
      expect(pageOf(pages, 'contact').draft[l]).toEqual(published(pages, 'contact', l))
    }
    update.mockClear()
    const second = await runPhase1LegalG5({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(second.written).toEqual([])
    expect(second.unchanged).toHaveLength(14)
  })

  it('skips a missing page without failing', async () => {
    const pages = store(['privacy'])
    const { payload } = fakePayload(pages)
    const report = await runPhase1LegalG5({ payload })
    expect(report.skipped).toEqual(['privacy.nl: page not found', 'privacy.en: page not found'])
    expect(report.written).toHaveLength(12)
  })

  it('does not publish a page + locale whose latest draft differs from the published version', async () => {
    const pages = store()
    const contact = pageOf(pages, 'contact')
    const draft = clone(contact.draft['nl']) as PageDoc
    draft.layout = [...draft.layout, { id: 'wip', blockType: 'richText' }]
    contact.draft['nl'] = draft
    const { payload } = fakePayload(pages)
    const report = await runPhase1LegalG5({ payload })
    expect(report.skipped).toEqual([
      'contact.nl: latest draft differs from the published version, not publishing it',
    ])
    expect(contact.draft['nl']).toEqual(draft)
    expect(JSON.stringify(published(pages, 'contact', 'nl'))).toContain('24118912')
    expect(report.written).toContain('contact.en')
  })

  it('does not publish a page + locale whose latest draft only changes the title', async () => {
    const pages = store()
    const privacy = pageOf(pages, 'privacy')
    privacy.draft['en'] = { ...clone(privacy.draft['en']), title: 'Draft title' } as PageDoc
    const { payload } = fakePayload(pages)
    const report = await runPhase1LegalG5({ payload })
    expect(report.skipped).toEqual([
      'privacy.en: latest draft differs from the published version, not publishing it',
    ])
    expect(report.written).toContain('privacy.nl')
  })

  it('up() runs the published rollout; down() is a no-op that never writes a page', async () => {
    const pages = store()
    const { payload, update } = fakePayload(pages)
    await up({ payload, req: undefined } as never)
    expect(update).toHaveBeenCalledTimes(14)
    const after = clone(pages)
    update.mockClear()
    await down({ payload, req: undefined } as never)
    expect(update).not.toHaveBeenCalled()
    expect(pages).toEqual(after)
  })

  it('is registered last, in filename order, with a snapshot copied from the previous migration', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names).toEqual([...names].sort())
    expect(names.at(-1)).toBe(NAME)
    expect(index).toContain(`from './${NAME}'`)
    expect(readFileSync(`src/migrations/${NAME}.json`, 'utf8')).toBe(
      readFileSync('src/migrations/20261215_170000_contest_golive_copy.json', 'utf8'),
    )
  })

})
