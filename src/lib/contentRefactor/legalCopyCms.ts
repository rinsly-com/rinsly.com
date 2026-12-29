/**
 * Legal follow-ups and copy corrections of 29 Dec 2026, as one content-only migration.
 * Yaron chose one content-only migration PR for all rinsly.com legal and copy CMS edits,
 * reviewed by QC (Commander card t2103s9511, 29 Dec 2026 21:56). The content endpoint is not used.
 *
 * Data: legalCopyCmsData.json.
 * - Legal edits 1-10 of legal/PATCH-PLAN (voorwaarden, privacy, platform). Legal edits 11-20 are
 *   the niche fields where the copy corrections win, so they are not included.
 * - All 132 copy edits of copy/PATCH-PLAN (items 1-14 and 23-29).
 *
 * Addressing: every field is found by its block id and, inside arrays, by row ids. No numeric
 * indexes. Legal text-node edits (voorwaarden, privacy) find the one text node whose text is the
 * planned current text, or the planned new text.
 *
 * Guards, per field:
 * - current value equals the planned current text: replace it.
 * - current value equals the planned new text: done.
 * - field, block or row not found: skipped and logged (a fresh seed can lack accp ids).
 * - anything else: conflict. Only that field is skipped and logged; the other fields of the
 *   page-locale are still written. The edits are independent text replacements, so one hand edit
 *   should not hold back the approved edits next to it.
 * Rich text: the field's block texts (paragraphs or list items) joined by newlines are compared.
 * A replacement writes each planned line into the single text node of the matching block, so
 * lists, links and formatting stay as they are. A field whose blocks do not each hold exactly one
 * plain text node is a conflict.
 *
 * Date lines ("Laatst bijgewerkt" / "Last updated") on voorwaarden and privacy: when the line is
 * still the planned current text (24 december 2026 / 24 December 2026), it gets the
 * Europe/Amsterdam date on which the migration runs, "D month YYYY". Any other date line counts as
 * done, so a rerun on a later day does not rewrite the date. A line that is not a date line is a
 * conflict.
 *
 * A page-locale whose latest draft differs from its published version holds unpublished edits;
 * publishing it would publish those too, so it is skipped and logged.
 */
import type { Payload, PayloadRequest } from 'payload'

import { type Json, type Obj, sameValue } from './edit'
import type { Locale, PageDoc } from './pages'
import { pageIds } from './run'
import data from './legalCopyCmsData.json'

export type CmsEdit = {
  id: string
  slug: string
  locale: Locale
  blockId: string
  path: string[]
  kind: 'plain' | 'rich' | 'node' | 'date'
  from: string
  to: string
}

export const LEGAL_COPY_EDITS = data as unknown as CmsEdit[]

const LOCALES: readonly Locale[] = ['nl', 'en']

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Resolve a path of keys and row ids. */
function resolve(root: unknown, path: string[]): unknown {
  let cur: unknown = root
  for (const seg of path) {
    if (Array.isArray(cur)) {
      cur = cur.find((row) => isObj(row) && row['id'] === seg)
    } else if (isObj(cur)) {
      cur = cur[seg]
    } else {
      return undefined
    }
    if (cur === undefined) return undefined
  }
  return cur
}

type Holder = { get: () => unknown; set: (value: Json) => void }

/** Holder of the value at path, so a replacement keeps its place. */
function holder(root: Obj, path: string[]): Holder | undefined {
  if (path.length === 0) return undefined
  const parent = resolve(root, path.slice(0, -1))
  const last = path[path.length - 1]
  if (Array.isArray(parent)) {
    const row: unknown = parent.find((r) => isObj(r) && r['id'] === last)
    return isObj(row) ? { get: () => row, set: () => undefined } : undefined
  }
  if (!isObj(parent) || !(last in parent)) return undefined
  return {
    get: () => parent[last],
    set: (value) => {
      parent[last] = value
    },
  }
}

const BLOCK_TYPES = new Set(['paragraph', 'listitem', 'heading', 'quote'])

/** Block-level nodes that carry text, in document order. */
function textBlocks(node: unknown, out: Obj[] = []): Obj[] {
  if (!isObj(node)) return out
  if (typeof node['type'] === 'string' && BLOCK_TYPES.has(node['type'])) {
    out.push(node)
    return out
  }
  if (isObj(node['root'])) textBlocks(node['root'], out)
  const children = node['children']
  if (Array.isArray(children)) for (const child of children) textBlocks(child, out)
  return out
}

function textNodes(node: unknown, out: Obj[] = []): Obj[] {
  if (!isObj(node)) return out
  if (node['type'] === 'text') out.push(node)
  if (isObj(node['root'])) textNodes(node['root'], out)
  const children = node['children']
  if (Array.isArray(children)) for (const child of children) textNodes(child, out)
  return out
}

/** The single plain text node of a block, or undefined when the block is shaped differently. */
function singlePlainText(block: Obj): Obj | undefined {
  const children = block['children']
  if (!Array.isArray(children) || children.length !== 1) return undefined
  const only = children[0]
  if (!isObj(only) || only['type'] !== 'text') return undefined
  return only
}

function richText(value: unknown): string | undefined {
  if (!isObj(value)) return undefined
  const blocks = textBlocks(value)
  return blocks.map((b) => textNodes(b).map((t) => (typeof t['text'] === 'string' ? t['text'] : '')).join('')).join('\n')
}

export type FieldOutcome = 'applied' | 'done' | 'absent' | 'conflict'

export type FieldResult = { id: string; outcome: FieldOutcome; detail?: string }

const NL_MONTHS = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december',
]
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** Calendar date in Europe/Amsterdam for an instant. */
export function amsterdamYmd(now: Date): { day: number; month: number; year: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).formatToParts(now)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { day: get('day'), month: get('month'), year: get('year') }
}

export function dateLine(locale: Locale, now: Date): string {
  const { day, month, year } = amsterdamYmd(now)
  return locale === 'nl'
    ? `Laatst bijgewerkt: ${day} ${NL_MONTHS[month - 1]} ${year}.`
    : `Last updated: ${day} ${EN_MONTHS[month - 1]} ${year}.`
}

function isDateLine(locale: Locale, text: string): boolean {
  const months = locale === 'nl' ? NL_MONTHS : EN_MONTHS
  const prefix = locale === 'nl' ? 'Laatst bijgewerkt: ' : 'Last updated: '
  if (!text.startsWith(prefix) || !text.endsWith('.')) return false
  const rest = text.slice(prefix.length, -1)
  const m = /^(\d{1,2}) (\S+) (\d{4})$/.exec(rest)
  return m !== null && months.includes(m[2]) && Number(m[1]) >= 1 && Number(m[1]) <= 31
}

function findBlock(doc: PageDoc, blockId: string): Obj | undefined {
  return doc.layout.find((b): b is Obj => isObj(b) && b['id'] === blockId)
}

function applyPlain(target: Holder, edit: CmsEdit): FieldResult {
  const current = target.get()
  if (current === edit.to) return { id: edit.id, outcome: 'done' }
  if (current === edit.from) {
    target.set(edit.to)
    return { id: edit.id, outcome: 'applied' }
  }
  return { id: edit.id, outcome: 'conflict', detail: 'current text is neither the planned current text nor the planned new text' }
}

function applyRich(target: Holder, edit: CmsEdit): FieldResult {
  const value = target.get()
  const current = richText(value)
  if (current === undefined) return { id: edit.id, outcome: 'conflict', detail: 'rich text is missing' }
  if (current === edit.to) return { id: edit.id, outcome: 'done' }
  if (current !== edit.from) {
    return { id: edit.id, outcome: 'conflict', detail: 'current text is neither the planned current text nor the planned new text' }
  }
  const blocks = textBlocks(value)
  const lines = edit.to.split('\n')
  const nodes = blocks.map(singlePlainText)
  if (blocks.length !== lines.length || nodes.some((n) => n === undefined)) {
    return { id: edit.id, outcome: 'conflict', detail: 'rich text structure differs from the plan' }
  }
  nodes.forEach((node, i) => {
    if (node) node['text'] = lines[i]
  })
  return { id: edit.id, outcome: 'applied' }
}

function applyNode(field: unknown, edit: CmsEdit, now: Date): FieldResult {
  const nodes = textNodes(field)
  if (edit.kind === 'date') {
    const fromHits = nodes.filter((n) => n['text'] === edit.from)
    if (fromHits.length === 1) {
      fromHits[0]['text'] = dateLine(edit.locale, now)
      return { id: edit.id, outcome: 'applied' }
    }
    if (fromHits.length > 1) return { id: edit.id, outcome: 'conflict', detail: 'date line found more than once' }
    const dated = nodes.filter((n) => typeof n['text'] === 'string' && isDateLine(edit.locale, n['text']))
    if (dated.length === 1) return { id: edit.id, outcome: 'done', detail: 'date line already set' }
    return { id: edit.id, outcome: dated.length ? 'conflict' : 'absent', detail: 'date line not found' }
  }
  const fromHits = nodes.filter((n) => n['text'] === edit.from)
  const toHits = nodes.filter((n) => n['text'] === edit.to)
  if (fromHits.length === 1 && toHits.length === 0) {
    fromHits[0]['text'] = edit.to
    return { id: edit.id, outcome: 'applied' }
  }
  if (fromHits.length === 0 && toHits.length === 1) return { id: edit.id, outcome: 'done' }
  if (fromHits.length === 0 && toHits.length === 0) {
    return { id: edit.id, outcome: 'conflict', detail: 'neither the planned current text nor the planned new text is present' }
  }
  return { id: edit.id, outcome: 'conflict', detail: 'planned text found more than once' }
}

export function applyEdit(doc: PageDoc, edit: CmsEdit, now: Date): FieldResult {
  const block = findBlock(doc, edit.blockId)
  if (!block) return { id: edit.id, outcome: 'absent', detail: `block ${edit.blockId} not found` }
  const target = holder(block, edit.path)
  if (!target || target.get() === undefined || target.get() === null) {
    return { id: edit.id, outcome: 'absent', detail: `field ${edit.path.join('.')} not found` }
  }
  if (edit.kind === 'plain') return applyPlain(target, edit)
  if (edit.kind === 'rich') return applyRich(target, edit)
  return applyNode(target.get(), edit, now)
}

export type LegalCopyEdit = {
  doc: PageDoc
  changed: boolean
  results: FieldResult[]
}

export function editLegalCopyPage(slug: string, locale: Locale, doc: PageDoc, now: Date): LegalCopyEdit {
  const next = clone(doc)
  const results = LEGAL_COPY_EDITS.filter((e) => e.slug === slug && e.locale === locale).map((e) =>
    applyEdit(next, e, now),
  )
  const changed = results.some((r) => r.outcome === 'applied')
  return { doc: changed ? next : clone(doc), changed, results }
}

export const LEGAL_COPY_SLUGS: readonly string[] = [...new Set(LEGAL_COPY_EDITS.map((e) => e.slug))]

export type LegalCopyReport = {
  written: string[]
  unchanged: string[]
  skipped: string[]
  conflicts: string[]
  absent: string[]
}

type RawPage = Obj & { layout?: Json[]; meta?: Obj }

const VOLATILE_KEYS = new Set(['updatedAt', 'createdAt', '_status'])

function comparable(raw: RawPage): Obj {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !VOLATILE_KEYS.has(key)))
}

export async function runLegalCopyCms({
  payload,
  req,
  now = new Date(),
}: {
  payload: Payload
  req?: PayloadRequest
  now?: Date
}): Promise<LegalCopyReport> {
  const report: LegalCopyReport = { written: [], unchanged: [], skipped: [], conflicts: [], absent: [] }
  const { idBySlug } = await pageIds(payload, req)
  const writes: { where: string; write: () => Promise<unknown> }[] = []

  for (const slug of LEGAL_COPY_SLUGS) {
    const id = idBySlug.get(slug)
    for (const locale of LOCALES) {
      const where = `${slug}.${locale}`
      if (id === undefined) {
        report.skipped.push(`${where}: page not found`)
        continue
      }
      const read = async (draft: boolean) =>
        (await payload.findByID({
          collection: 'pages',
          id,
          locale,
          fallbackLocale: false,
          depth: 0,
          draft,
          req,
        })) as unknown as RawPage
      const published = await read(false)
      const latest = await read(true)
      if (!sameValue(comparable(published), comparable(latest))) {
        report.skipped.push(`${where}: latest draft differs from the published version, not publishing it`)
        continue
      }
      const edit = editLegalCopyPage(
        slug,
        locale,
        { layout: published.layout ?? [], meta: published.meta ?? {} },
        now,
      )
      for (const r of edit.results) {
        if (r.outcome === 'conflict') report.conflicts.push(`${where} ${r.id}: ${r.detail ?? 'conflict'}`)
        if (r.outcome === 'absent') report.absent.push(`${where} ${r.id}: ${r.detail ?? 'absent'}`)
      }
      if (!edit.changed) {
        report.unchanged.push(where)
        continue
      }
      writes.push({
        where,
        write: () =>
          payload.update({
            collection: 'pages',
            id,
            locale,
            depth: 0,
            draft: false,
            publishAllLocales: false,
            publishSpecificLocale: locale,
            req,
            data: {
              layout: edit.doc.layout,
              meta: edit.doc.meta,
              _status: 'published',
            } as never,
          }),
      })
    }
  }

  for (const { where, write } of writes) {
    await write()
    report.written.push(where)
    payload.logger.info(`[legal-copy-cms] published ${where}`)
  }
  for (const line of report.unchanged) payload.logger.info(`[legal-copy-cms] unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[legal-copy-cms] SKIPPED ${line}`)
  for (const line of report.conflicts) payload.logger.warn(`[legal-copy-cms] CONFLICT ${line}`)
  for (const line of report.absent) payload.logger.warn(`[legal-copy-cms] ABSENT ${line}`)
  return report
}
