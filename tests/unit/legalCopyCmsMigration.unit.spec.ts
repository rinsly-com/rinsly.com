/**
 * Content-only migration 20261229_220000: legal follow-ups 1-10 and all 132 copy corrections.
 * Start state: the published accp pages backed up on 29 Dec 2026 15:04 CET
 * (tests/unit/fixtures/legal-copy-cms). The older accp-pages fixtures of 13 Dec 2026 predate the
 * 24 Dec 2026 content and store rich text as "<rich text omitted>".
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'

import { type Obj } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import {
  LEGAL_COPY_EDITS,
  LEGAL_COPY_SLUGS,
  dateLine,
  editLegalCopyPage,
  runLegalCopyCms,
} from '../../src/lib/contentRefactor/legalCopyCms'
import { editCopyFaqRows } from '../../src/lib/contentRefactor/copyFaqRows'
import { down, up } from '../../src/migrations/20261229_220000_legal_and_copy_cms'

const LOCALES: Locale[] = ['nl', 'en']
const NAME = '20261229_220000_legal_and_copy_cms'
const RUN = new Date('2026-12-30T10:00:00Z')
const LATER = new Date('2027-01-05T10:00:00Z')
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function fixture(slug: string, locale: Locale): PageDoc {
  const page = JSON.parse(
    readFileSync(`tests/unit/fixtures/legal-copy-cms/${slug}-${locale}.json`, 'utf8'),
  ) as PageDoc
  return clone({ layout: page.layout, meta: page.meta })
}

function resolve(root: unknown, path: string[]): unknown {
  let cur: unknown = root
  for (const seg of path) {
    if (Array.isArray(cur)) cur = cur.find((row) => isObj(row) && row['id'] === seg)
    else if (isObj(cur)) cur = cur[seg]
    else return undefined
    if (cur === undefined) return undefined
  }
  return cur
}

function textNodes(node: unknown, out: Obj[] = []): Obj[] {
  if (!isObj(node)) return out
  if (node['type'] === 'text') out.push(node)
  if (isObj(node['root'])) textNodes(node['root'], out)
  if (Array.isArray(node['children'])) for (const c of node['children']) textNodes(c, out)
  return out
}

const BLOCKS = new Set(['paragraph', 'listitem', 'heading', 'quote'])
function textBlocks(node: unknown, out: Obj[] = []): Obj[] {
  if (!isObj(node)) return out
  if (typeof node['type'] === 'string' && BLOCKS.has(node['type'])) {
    out.push(node)
    return out
  }
  if (isObj(node['root'])) textBlocks(node['root'], out)
  if (Array.isArray(node['children'])) for (const c of node['children']) textBlocks(c, out)
  return out
}

function fieldValue(doc: PageDoc, edit: (typeof LEGAL_COPY_EDITS)[number]): unknown {
  const block = doc.layout.find((b) => isObj(b) && b['id'] === edit.blockId)
  const value = resolve(block, edit.path)
  if (edit.kind === 'plain') return value
  if (edit.kind === 'rich') {
    return textBlocks(value)
      .map((b) => textNodes(b).map((t) => typeof t['text'] === 'string' ? t['text'] : '').join(''))
      .join('\n')
  }
  return textNodes(value).map((t) => typeof t['text'] === 'string' ? t['text'] : '')
}

function structure(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(structure)
  if (!isObj(value)) return typeof value
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    if (k === 'text') continue
    out[k] = structure(v)
  }
  return out
}

describe('legal and copy CMS edits', () => {
  it('contains legal edits 1-10 and all 132 copy field edits', () => {
    expect(LEGAL_COPY_EDITS.filter((e) => e.id.startsWith('legal-')).map((e) => e.id)).toEqual(
      Array.from({ length: 10 }, (_, i) => `legal-${i + 1}`),
    )
    expect(LEGAL_COPY_EDITS.filter((e) => e.id.startsWith('copy-'))).toHaveLength(132)
    expect(LEGAL_COPY_EDITS.filter((e) => e.kind === 'date')).toHaveLength(4)
  })

  for (const locale of LOCALES) {
    for (const slug of LEGAL_COPY_SLUGS) {
      it(`${slug}.${locale}: every field ends at the planned value, structure kept, second pass changes nothing`, () => {
        const before = fixture(slug, locale)
        const edits = LEGAL_COPY_EDITS.filter((e) => e.slug === slug && e.locale === locale)
        const shapes = edits
          .filter((e) => e.kind !== 'plain')
          .map((e) => {
            const block = before.layout.find((b) => isObj(b) && b['id'] === e.blockId)
            return JSON.stringify(structure(resolve(block, e.path)))
          })
        const first = editLegalCopyPage(slug, locale, before, RUN)
        expect(first.results.filter((r) => r.outcome === 'conflict' || r.outcome === 'absent')).toEqual([])
        expect(first.results).toHaveLength(edits.length)
        for (const e of edits) {
          const value = fieldValue(first.doc, e)
          if (e.kind === 'date') expect(value).toContain(dateLine(locale, RUN))
          else if (e.kind === 'node') expect(value).toContain(e.to)
          else expect(value).toBe(e.to)
          if (e.kind === 'node') expect(value).not.toContain(e.from)
        }
        const afterShapes = edits
          .filter((e) => e.kind !== 'plain')
          .map((e) => {
            const block = first.doc.layout.find((b) => isObj(b) && b['id'] === e.blockId)
            return JSON.stringify(structure(resolve(block, e.path)))
          })
        expect(afterShapes).toEqual(shapes)
        const second = editLegalCopyPage(slug, locale, first.doc, LATER)
        expect(second.changed).toBe(false)
        expect(second.doc).toEqual(first.doc)
      })
    }
  }

  it('sets the date lines to the Amsterdam run date and a later rerun keeps that date', () => {
    expect(dateLine('nl', new Date('2026-12-29T23:30:00Z'))).toBe('Laatst bijgewerkt: 30 december 2026.')
    expect(dateLine('en', new Date('2026-12-29T22:30:00Z'))).toBe('Last updated: 29 December 2026.')
    const first = editLegalCopyPage('voorwaarden', 'nl', fixture('voorwaarden', 'nl'), RUN)
    const texts = JSON.stringify(first.doc)
    expect(texts).toContain('Laatst bijgewerkt: 30 december 2026.')
    expect(texts).not.toContain('Laatst bijgewerkt: 24 december 2026.')
    const later = editLegalCopyPage('voorwaarden', 'nl', first.doc, LATER)
    expect(later.changed).toBe(false)
    expect(JSON.stringify(later.doc)).toContain('Laatst bijgewerkt: 30 december 2026.')
  })

  it('skips only a conflicting field and still applies the others on that page', () => {
    const doc = fixture('platform', 'nl')
    const target = LEGAL_COPY_EDITS.find((e) => e.id === 'copy-6' && e.locale === 'nl')
    if (!target) throw new Error('copy-6')
    const block = doc.layout.find((b) => isObj(b) && b['id'] === target.blockId)
    const field = resolve(block, target.path) as Obj
    const node = textNodes(field)[0]
    node['text'] = 'Hand edited'
    const edit = editLegalCopyPage('platform', 'nl', doc, RUN)
    const conflict = edit.results.find((r) => r.id === 'copy-6')
    expect(conflict?.outcome).toBe('conflict')
    expect(edit.changed).toBe(true)
    expect(edit.results.filter((r) => r.outcome === 'applied').length).toBe(edit.results.length - 1)
    const after = fieldValue(edit.doc, target)
    expect(String(after)).toContain('Hand edited')
    const legal = LEGAL_COPY_EDITS.find((e) => e.id === 'legal-9')
    if (!legal) throw new Error('legal-9')
    expect(fieldValue(edit.doc, legal)).toContain(legal.to)
  })

  it('works after #240 added the FAQ rows and removed the Op maat bullet, and leaves those rows alone', () => {
    for (const locale of LOCALES) {
      for (const slug of ['home', 'prijzen']) {
        const withRows = editCopyFaqRows(slug, locale, fixture(slug, locale)).doc
        const edit = editLegalCopyPage(slug, locale, withRows, RUN)
        expect(edit.results.filter((r) => r.outcome === 'conflict' || r.outcome === 'absent')).toEqual([])
        const faq = (doc: PageDoc) =>
          doc.layout.find((b) => isObj(b) && b['anchor'] === 'faq')
        expect(faq(edit.doc)).toEqual(faq(withRows))
        expect(JSON.stringify(edit.doc)).not.toContain('Alles uit Growth')
        expect(JSON.stringify(edit.doc)).not.toContain('Everything in Growth')
      }
    }
  })
})

type Store = {
  id: number
  slug: string
  published: Partial<Record<Locale, PageDoc>>
  draft: Partial<Record<Locale, PageDoc>>
}

function store(): Store[] {
  return LEGAL_COPY_SLUGS.map((slug, i) => {
    const s: Store = { id: i + 1, slug, published: {}, draft: {} }
    for (const locale of LOCALES) {
      const doc = fixture(slug, locale)
      s.published[locale] = doc
      s.draft[locale] = clone(doc)
    }
    return s
  })
}

function fakePayload(pages: Store[]) {
  const statuses: { locale: Locale; publishAllLocales?: boolean; publishSpecificLocale?: string }[] = []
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
        locale: args.locale,
        publishAllLocales: args.publishAllLocales,
        publishSpecificLocale: args.publishSpecificLocale,
      })
      const doc = clone({ layout: args.data.layout, meta: args.data.meta })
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
  const page = pages.find((p) => p.slug === slug)
  if (!page) throw new Error(slug)
  return page
}

describe(`migration ${NAME}`, () => {
  it('writes each touched page-locale once, and a second run writes nothing', async () => {
    const pages = store()
    const { payload, update, statuses } = fakePayload(pages)
    const first = await runLegalCopyCms({ payload, now: RUN })
    expect(first.skipped).toEqual([])
    expect(first.conflicts).toEqual([])
    expect(first.absent).toEqual([])
    const expected = LEGAL_COPY_SLUGS.flatMap((s) => LOCALES.map((l) => `${s}.${l}`)).sort()
    expect(first.written.sort()).toEqual(expected)
    expect(update).toHaveBeenCalledTimes(expected.length)
    expect(statuses.every((s) => s.publishAllLocales === false && s.publishSpecificLocale === s.locale)).toBe(true)
    for (const locale of LOCALES) {
      for (const e of LEGAL_COPY_EDITS.filter((x) => x.locale === locale)) {
        const doc = pageOf(pages, e.slug).published[locale]
        if (!doc) throw new Error(e.slug)
        const value = fieldValue(doc, e)
        if (e.kind === 'date') expect(value).toContain(dateLine(locale, RUN))
        else if (e.kind === 'node') expect(value).toContain(e.to)
        else expect(value).toBe(e.to)
      }
    }
    update.mockClear()
    const second = await runLegalCopyCms({ payload, now: LATER })
    expect(update).not.toHaveBeenCalled()
    expect(second.written).toEqual([])
  })

  it('skips a page-locale whose latest draft differs from the published version', async () => {
    const pages = store()
    const privacy = pageOf(pages, 'privacy')
    const draft = clone(privacy.draft.nl) as PageDoc
    draft.layout = [...draft.layout, { id: 'wip', blockType: 'richText' }]
    privacy.draft.nl = draft
    const before = clone(privacy.published.nl)
    const { payload } = fakePayload(pages)
    const report = await runLegalCopyCms({ payload, now: RUN })
    expect(report.skipped).toEqual([
      'privacy.nl: latest draft differs from the published version, not publishing it',
    ])
    expect(privacy.published.nl).toEqual(before)
    expect(privacy.draft.nl).toEqual(draft)
    expect(report.written).toContain('privacy.en')
  })

  it('writes the other fields of a page-locale when one field conflicts', async () => {
    const pages = store()
    const platform = pageOf(pages, 'platform')
    const doc = platform.published.nl
    if (!doc) throw new Error('platform.nl')
    const target = LEGAL_COPY_EDITS.find((e) => e.id === 'copy-6' && e.locale === 'nl')
    if (!target) throw new Error('copy-6')
    const block = doc.layout.find((b) => isObj(b) && b['id'] === target.blockId)
    textNodes(resolve(block, target.path))[0]['text'] = 'Hand edited'
    platform.draft.nl = clone(doc)
    const { payload } = fakePayload(pages)
    const report = await runLegalCopyCms({ payload, now: RUN })
    expect(report.conflicts).toHaveLength(1)
    expect(report.conflicts[0]).toContain('platform.nl copy-6')
    expect(report.written).toContain('platform.nl')
    const after = platform.published.nl
    if (!after) throw new Error('after')
    expect(String(fieldValue(after, target))).toContain('Hand edited')
    const legal = LEGAL_COPY_EDITS.find((e) => e.id === 'legal-9')
    if (!legal) throw new Error('legal-9')
    expect(fieldValue(after, legal)).toContain(legal.to)
  })

  it('up() runs the rollout; down() writes nothing', async () => {
    const pages = store()
    const { payload, update } = fakePayload(pages)
    await up({ payload, req: undefined } as never)
    expect(update.mock.calls.length).toBeGreaterThan(0)
    const after = clone(pages)
    update.mockClear()
    await down({ payload, req: undefined } as never)
    expect(update).not.toHaveBeenCalled()
    expect(pages).toEqual(after)
  })

  it('is registered after #240 in filename order, with a snapshot copied from #240', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names).toEqual([...names].sort())
    expect(names.indexOf(NAME)).toBe(names.indexOf('20261229_170000_copy_faq_rows_and_op_maat_bullet') + 1)
    expect(readFileSync(`src/migrations/${NAME}.json`, 'utf8')).toBe(
      readFileSync('src/migrations/20261229_170000_copy_faq_rows_and_op_maat_bullet.json', 'utf8'),
    )
  })
})
