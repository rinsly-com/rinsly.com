/**
 * Phase 1 consistency audit content rollout (24 Dec 2026), published directly (Commander, 24 Dec
 * 12:00 CET, Option B: Yaron approved the rollout of Lawyer's finalized texts). Data:
 * phase1LegalG5Data.json, taken from marketing/phase1-cms-batch-2026-12-24.json.
 *
 * - G9: /voorwaarden and /privacy (NL + EN) get Lawyer's finalized rich text body
 *   (legal/cms-rollout-2026-12-24). The body is replaced only when it is a known earlier text (the
 *   live 29 Oct / 26 Nov 2026 text, or the 1 Dec 2026 seed text); any other body is a hand edit and
 *   is skipped and logged.
 * - G5: the buyout footnotes on the four niche pages and kantoren FAQ 3 (NL + EN) move to the capped
 *   pro-rata exit amount of Art. 9(3). Exact old text only; already new counts as done.
 * - SM-C08: the hidden phone item (+31 6 24118912) is removed from the /contact contact block.
 *
 * A page + locale whose latest draft differs from its published version holds unpublished edits;
 * publishing it would publish those too, so it is skipped and logged. down() does not exist on
 * purpose: a rollback must not put the outdated legal texts or the phone number back.
 */
import type { Payload, PayloadRequest } from 'payload'

import { type Json, type Obj, sameValue } from './edit'
import type { Locale, PageDoc } from './pages'

/** layout + meta, plus the localized title that a whole-page restore also writes back. */
type RestoreDoc = PageDoc & { title?: string | null }
import { pageIds } from './run'
import data from './phase1LegalG5Data.json'

const LOCALES: readonly Locale[] = ['nl', 'en']
const PHONE_DIGITS = '24118912'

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

type RestoreEntry = {
  slug: string
  locale: Locale
  writes: string[]
  before: RestoreDoc
  damaged: RestoreDoc
  restored: RestoreDoc
}
const RESTORE = data.restore as unknown as RestoreEntry[]

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

type Outcome = 'applied' | 'done' | 'absent' | 'conflict'

function blocksOfType(doc: PageDoc, blockType: string): Obj[] {
  return (doc.layout as unknown[]).filter(
    (block): block is Obj => isObj(block) && block['blockType'] === blockType,
  )
}

function editLegal(doc: PageDoc, entry: LegalEntry, notes: string[]): Outcome {
  const blocks = blocksOfType(doc, 'richText')
  const block =
    blocks.find((b) => b['id'] === entry.blockId) ?? (blocks.length === 1 ? blocks[0] : undefined)
  if (!block) {
    notes.push('richText block not found')
    return 'absent'
  }
  const current = block[entry.field]
  if (sameValue(current, entry.next)) return 'done'
  if (!entry.knownEarlier.some((known) => sameValue(current, known))) {
    notes.push('legal body is neither a known earlier text nor the finalized text')
    return 'conflict'
  }
  block[entry.field] = clone(entry.next)
  return 'applied'
}

function g5Container(doc: PageDoc, entry: G5Entry): Obj | undefined {
  const blocks = (doc.layout as unknown[]).filter(isObj)
  const block = blocks.find((b) => b['id'] === entry.blockId)
  if (!block) return undefined
  if (entry.itemId === undefined) return block
  const items = Array.isArray(block['items']) ? block['items'].filter(isObj) : []
  return items.find((item) => item['id'] === entry.itemId)
}

function editG5(doc: PageDoc, entry: G5Entry, notes: string[]): Outcome {
  const container = g5Container(doc, entry)
  if (!container) {
    notes.push(`${entry.id}: block or item not found`)
    return 'absent'
  }
  const current = container[entry.field]
  if (sameValue(current, entry.to)) return 'done'
  if (!sameValue(current, entry.from)) {
    notes.push(`${entry.id}: holds neither the old nor the new text`)
    return 'conflict'
  }
  container[entry.field] = clone(entry.to)
  return 'applied'
}

const digitsOf = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\D/g, '') : ''

export function isPhoneItem(item: unknown): boolean {
  return isObj(item) && (item['kind'] === 'phone' || digitsOf(item['value']).includes(PHONE_DIGITS))
}

function editContactPhone(doc: PageDoc, notes: string[]): Outcome {
  const blocks = blocksOfType(doc, 'contact')
  if (blocks.length === 0) {
    notes.push('contact block not found')
    return 'absent'
  }
  let removed = 0
  for (const block of blocks) {
    if (!Array.isArray(block['items'])) continue
    const kept = block['items'].filter((item) => !isPhoneItem(item))
    removed += block['items'].length - kept.length
    block['items'] = kept
  }
  return removed > 0 ? 'applied' : 'done'
}

/**
 * Race damage on accp (24 Dec 2026, two concurrent content runs): NL /prijzen lost 4 of its 6
 * blocks and EN /voor-ontwerpstudios got the NL layout. Both are replaced by the 12:01 CET pre-batch
 * snapshot with that page's Phase 1 writes applied. Only the two known states (damaged accp, or the
 * untouched pre-batch snapshot, e.g. prod) are replaced; the restored page, with or without the G5
 * footnote that runs after this, is done; anything else is a hand edit and is skipped.
 */
function editRestore(doc: RestoreDoc, entry: RestoreEntry, notes: string[]): Outcome {
  const content = (d: RestoreDoc) => ({ title: d.title ?? null, layout: d.layout, meta: d.meta })
  const current = content(doc)
  if (sameValue(current, content(entry.restored))) return 'done'
  const g5Applied = clone(entry.restored)
  const g5Notes: string[] = []
  for (const g5 of G5.filter((e) => e.slug === entry.slug && e.locale === entry.locale)) {
    editG5(g5Applied, g5, g5Notes)
  }
  if (sameValue(current, content(g5Applied))) return 'done'
  if (!sameValue(current, content(entry.before)) && !sameValue(current, content(entry.damaged))) {
    notes.push(
      `neither the pre-batch snapshot, the damaged accp state nor the restored page`,
    )
    return 'conflict'
  }
  const restored = clone(entry.restored)
  doc.layout = restored.layout
  doc.meta = restored.meta
  doc.title = restored.title
  return 'applied'
}

export type PageEdit = { changed: boolean; conflicts: string[]; notes: string[] }

/** Pure edit of one page + locale. Any conflict leaves the document unchanged. */
export function editPhase1Page(
  slug: string,
  locale: Locale,
  doc: RestoreDoc,
): { doc: RestoreDoc; edit: PageEdit } {
  const next = clone(doc)
  const outcomes: Outcome[] = []
  const notes: string[] = []
  const restore = RESTORE.find((r) => r.slug === slug && r.locale === locale)
  if (restore) outcomes.push(editRestore(next, restore, notes))
  if (Object.hasOwn(LEGAL, slug)) outcomes.push(editLegal(next, LEGAL[slug][locale], notes))
  for (const entry of G5.filter((e) => e.slug === slug && e.locale === locale)) {
    outcomes.push(editG5(next, entry, notes))
  }
  if (slug === 'contact') outcomes.push(editContactPhone(next, notes))
  const conflicts = outcomes.includes('conflict') ? notes : []
  const changed = conflicts.length === 0 && outcomes.includes('applied')
  return { doc: changed ? next : clone(doc), edit: { changed, conflicts, notes } }
}

export const PHASE1_SLUGS: readonly string[] = [
  ...new Set([
    ...Object.keys(LEGAL),
    ...G5.map((e) => e.slug),
    'contact',
    ...RESTORE.map((r) => r.slug),
  ]),
]

export type Phase1Report = { written: string[]; unchanged: string[]; skipped: string[] }

type RawPage = Obj & { layout?: Json[]; meta?: Obj }

const VOLATILE_KEYS = new Set(['updatedAt', 'createdAt', '_status'])

/** Every stored field of the page in this locale, so an unpublished edit to e.g. the title counts. */
function comparable(raw: RawPage): Obj {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !VOLATILE_KEYS.has(key)))
}

export async function runPhase1LegalG5({
  payload,
  req,
}: {
  payload: Payload
  req?: PayloadRequest
}): Promise<Phase1Report> {
  const report: Phase1Report = { written: [], unchanged: [], skipped: [] }
  const { idBySlug } = await pageIds(payload, req)
  const writes: { where: string; write: () => Promise<unknown> }[] = []

  for (const slug of PHASE1_SLUGS) {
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
      const content = (raw: RawPage): RestoreDoc => ({
        layout: raw.layout ?? [],
        meta: raw.meta ?? {},
        title: (raw['title'] ?? null) as string | null,
      })
      if (!sameValue(comparable(published), comparable(latest))) {
        report.skipped.push(
          `${where}: latest draft differs from the published version, not publishing it`,
        )
        continue
      }
      const { doc, edit } = editPhase1Page(slug, locale, content(published))
      if (edit.conflicts.length) {
        report.skipped.push(`${where}: ${edit.conflicts.join('; ')}`)
        continue
      }
      if (!edit.changed) {
        report.unchanged.push(edit.notes.length ? `${where}: ${edit.notes.join('; ')}` : where)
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
            // _status is document-level: without these a published update publishes every locale,
            // including one this runner skipped (see publish.ts).
            publishAllLocales: false,
            publishSpecificLocale: locale,
            req,
            data: {
              layout: doc.layout,
              meta: doc.meta,
              ...(doc.title === undefined ? {} : { title: doc.title }),
              _status: 'published',
            } as never,
          }),
      })
    }
  }

  for (const { where, write } of writes) {
    await write()
    report.written.push(where)
    payload.logger.info(`[phase1-legal-g5] published ${where}`)
  }
  for (const line of report.unchanged) payload.logger.info(`[phase1-legal-g5] unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[phase1-legal-g5] SKIPPED ${line}`)
  return report
}
