/**
 * Follow-up to 20261224_120000_phase1_legal_g5_and_contact_phone, which skipped EN
 * /voor-ontwerpstudios on accp. That migration compared the stored EN page, read with
 * fallbackLocale: false, with a "damaged accp state" taken from an API read that used the default
 * fallback. The stored EN layout is empty (null): Payload's fallback renders the NL layout on
 * /en/voor-ontwerpstudios, so the fallback read showed the NL layout and the stored read shows
 * nothing. The empty EN layout is therefore the state this restore accepts, next to the states the
 * earlier migration knew.
 */
import type { Payload, PayloadRequest } from 'payload'

import { type Json, type Obj, sameValue } from './edit'
import { pageIds } from './run'
import data from './phase1LegalG5Data.json'

const SLUG = 'voor-ontwerpstudios'
const LOCALE = 'en'

type RestoreDoc = Obj & { title?: string | null; layout: unknown; meta: unknown }
type RestoreEntry = { slug: string; locale: string; before: RestoreDoc; damaged: RestoreDoc; restored: RestoreDoc }
type G5Entry = { id: string; blockId: string; field: string; from: unknown; to: unknown }

const ENTRY = (data.restore as unknown as RestoreEntry[]).find(
  (r) => r.slug === SLUG && r.locale === LOCALE,
) as RestoreEntry
const G5_EN = (data.g5 as unknown as G5Entry[]).find((g) => g.id === 'G5-ontwerpstudios-en') as G5Entry

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const content = (d: { title?: unknown; layout: unknown; meta: unknown }) => ({ title: d.title ?? null, layout: d.layout ?? null, meta: d.meta })

/** The restored EN page: the 12:01 CET pre-batch EN snapshot with its EN Phase 1 writes and the EN G5 footnote. */
export function restoredEnVoorOntwerpstudios(): RestoreDoc {
  const target = clone(ENTRY.restored)
  const note = (target.layout as unknown[]).filter(isObj).find((b) => b['id'] === G5_EN.blockId)
  if (!note) throw new Error('EN /voor-ontwerpstudios note block missing from restore data')
  if (sameValue(note[G5_EN.field], G5_EN.from)) note[G5_EN.field] = clone(G5_EN.to) as Json
  return target
}

/** Any NL /voor-ontwerpstudios layout, whatever NL Phase 1 or G5 writes it already carries. */
function isDutchLayout(layout: unknown): boolean {
  if (!Array.isArray(layout) || layout.length === 0) return false
  return layout.every(
    (block) => isObj(block) && typeof block['id'] === 'string' && block['id'].startsWith('v1-20261212-nl-ontwerpstudios-'),
  )
}

const isEmptyLayout = (layout: unknown) => layout === null || layout === undefined || (Array.isArray(layout) && layout.length === 0)

export type RestoreDecision = 'done' | 'restore' | 'skip'

/**
 * 'restore' for the untouched pre-batch EN page, and, while title and meta are still the EN ones,
 * for an EN page holding a Dutch NL layout and for the empty stored EN layout on accp. Anything else is a hand edit.
 */
export function decideRestore(current: { title?: unknown; layout: unknown; meta: unknown }): RestoreDecision {
  const target = restoredEnVoorOntwerpstudios()
  if (sameValue(content(current), content(target))) return 'done'
  if (sameValue(content(current), content(ENTRY.restored))) return 'restore'
  if (sameValue(content(current), content(ENTRY.before))) return 'restore'
  if (sameValue(content(current), content(ENTRY.damaged))) return 'restore'

  const englishFields =
    sameValue(current.title ?? null, ENTRY.before.title ?? null) && sameValue(current.meta, ENTRY.before.meta)
  if (!englishFields) return 'skip'
  if (isEmptyLayout(current.layout)) return 'restore'
  if (isDutchLayout(current.layout)) return 'restore'
  return 'skip'
}

export type RestoreReport = { written: string[]; unchanged: string[]; skipped: string[] }

type RawPage = Obj

const VOLATILE_KEYS = new Set(['updatedAt', 'createdAt', '_status'])

function comparable(raw: RawPage): Obj {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !VOLATILE_KEYS.has(key)))
}

export async function runRestoreEnVoorOntwerpstudios({
  payload,
  req,
}: {
  payload: Payload
  req?: PayloadRequest
}): Promise<RestoreReport> {
  const report: RestoreReport = { written: [], unchanged: [], skipped: [] }
  const where = `${SLUG}.${LOCALE}`
  const { idBySlug } = await pageIds(payload, req)
  const id = idBySlug.get(SLUG)
  if (id === undefined) {
    report.skipped.push(`${where}: page not found`)
  } else {
    const read = async (draft: boolean) =>
      (await payload.findByID({
        collection: 'pages',
        id,
        locale: LOCALE,
        fallbackLocale: false,
        depth: 0,
        draft,
        req,
      })) as unknown as RawPage
    const published = await read(false)
    const latest = await read(true)
    if (!sameValue(comparable(published), comparable(latest))) {
      report.skipped.push(`${where}: latest draft differs from the published version, not publishing it`)
    } else {
      const decision = decideRestore(published as RestoreDoc)
      if (decision === 'skip') {
        report.skipped.push(`${where}: neither a known restorable state nor the restored page`)
      } else if (decision === 'done') {
        report.unchanged.push(where)
      } else {
        const target = restoredEnVoorOntwerpstudios()
        await payload.update({
          collection: 'pages',
          id,
          locale: LOCALE,
          depth: 0,
          draft: false,
          publishAllLocales: false,
          publishSpecificLocale: LOCALE,
          req,
          data: {
            layout: target.layout,
            meta: target.meta,
            title: target.title,
            _status: 'published',
          } as never,
        })
        report.written.push(where)
      }
    }
  }
  for (const line of report.written) payload.logger.info(`[restore-en-voor-ontwerpstudios] published ${line}`)
  for (const line of report.unchanged) payload.logger.info(`[restore-en-voor-ontwerpstudios] unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[restore-en-voor-ontwerpstudios] SKIPPED ${line}`)
  return report
}
