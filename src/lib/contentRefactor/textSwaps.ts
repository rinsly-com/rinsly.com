/**
 * Guarded text swaps and a draft-only runner for small content migrations
 * (pricelist v2 and the contest prize, 9 Dec 2026).
 *
 * A swap names an exact `from` string, its replacement `to`, and how many
 * times `from` must occur in the whole page document (plain text fields and
 * Lexical text nodes; ids, block types, urls and other structural keys are
 * never touched). Up applies a swap only when `from` occurs exactly `count`
 * times and `to` does not occur; a page that already holds `to` exactly
 * `count` times counts as done. Anything else is a conflict and the whole
 * page + locale is skipped, so a page is never half-migrated and an edit
 * made after the snapshot is never overwritten. Down is the same with
 * `from` and `to` exchanged.
 *
 * The runner mirrors homeExitFaq.ts / run.ts:
 *  - Drafts only. Nothing is published (PUBLISH_PAGES stays false).
 *  - Only the slugs in the plan are read or written.
 *  - Every write is computed before the first write.
 *  - Down does not revert a page whose published version already holds the migrated text.
 */
import type { Payload, PayloadRequest } from 'payload'

import { EditLog, type Json, type Obj, sameValue } from './edit'
import type { Locale, PageDoc } from './pages'
import { fromSlugRefs, toSlugRefs } from './refs'
import { pageIds } from './run'

export type Swap = { from: string; to: string; count: number }
export type Direction = 'up' | 'down'

/** Keys whose string values are structure, not copy. */
const STRUCTURAL_KEYS = new Set([
  'id',
  'blockType',
  'blockName',
  'type',
  'url',
  'slug',
  'anchor',
  'kind',
  'variant',
  'layout',
  'page',
  'format',
  'mode',
  'direction',
  'style',
  'textStyle',
  'version',
  'icon',
])

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function eachText(value: Json, visit: (text: string) => string | undefined): Json {
  if (typeof value === 'string') return visit(value) ?? value
  if (Array.isArray(value)) return value.map((item) => eachText(item, visit))
  if (isObj(value)) {
    const out: Obj = {}
    for (const [key, item] of Object.entries(value)) {
      out[key] = STRUCTURAL_KEYS.has(key) && typeof item === 'string' ? item : eachText(item, visit)
    }
    return out
  }
  return value
}

const occurrences = (text: string, needle: string): number =>
  needle === '' ? 0 : text.split(needle).length - 1

/** How often `needle` occurs in the copy of a page document. */
export function countText(doc: PageDoc, needle: string): number {
  let total = 0
  eachText(doc, (text) => {
    total += occurrences(text, needle)
    return undefined
  })
  return total
}

/** Apply swaps to a clone of `doc`. Conflicts are logged; the caller skips the page when there is any. */
export function applySwaps(
  doc: PageDoc,
  swaps: readonly Swap[],
  direction: Direction,
  log: EditLog,
  where: string,
): PageDoc {
  let current = JSON.parse(JSON.stringify(doc)) as PageDoc
  for (const swap of swaps) {
    const from = direction === 'up' ? swap.from : swap.to
    const to = direction === 'up' ? swap.to : swap.from
    const label = `${where} "${from.slice(0, 48)}"`
    const found = countText(current, from)
    const done = countText(current, to)
    if (found === 0 && done === swap.count) continue
    if (found !== swap.count || done !== 0) {
      log.conflict(
        label,
        `expected ${swap.count}× old and 0× new, found ${found}× old and ${done}× new`,
      )
      continue
    }
    current = eachText(current, (text) =>
      text.includes(from) ? text.split(from).join(to) : undefined,
    ) as unknown as PageDoc
    log.apply(label)
  }
  return current
}

export type PagePlan = {
  slug: string
  locale: Locale
  /** Pure edit of the page document; must log every change and every conflict. */
  edit: (doc: PageDoc, direction: Direction, log: EditLog) => PageDoc
  /**
   * Optional, used only by the published check on down(). Default: the published page holds the
   * migrated text when running `edit(published, 'up')` changes nothing and finds no conflict. A plan
   * whose swaps can be hand-edited one by one can judge differently (see contestC1v3Je.ts).
   * Checked first when a plan sets it.
   */
  publishedHoldsMigrated?: (published: PageDoc) => boolean
  /**
   * Optional replay of the up() edit used only by the published check on down(). Use it when one
   * guarded edit should not decide migrated-ness on its own (a later hand edit of that one text
   * must not read as "not migrated"). Prijzen leaves the outside-work answer out of the replay.
   * Used when the plan sets no `publishedHoldsMigrated`. Defaults to `edit(doc, 'up', log)`.
   */
  publishedProbe?: (doc: PageDoc, log: EditLog) => PageDoc
}

export type GuardedReport = { written: string[]; unchanged: string[]; skipped: string[] }

type RunArgs = {
  payload: Payload
  req?: PayloadRequest
  direction: Direction
  tag: string
  plans: readonly PagePlan[]
}

const asPage = (raw: Obj, slugById: Map<number, string>): PageDoc =>
  toSlugRefs(
    { layout: (raw.layout ?? []) as PageDoc['layout'], meta: (raw.meta ?? {}) as Obj },
    slugById,
  )

export async function runGuardedPageEdits({
  payload,
  req,
  direction,
  tag,
  plans,
}: RunArgs): Promise<GuardedReport> {
  const report: GuardedReport = { written: [], unchanged: [], skipped: [] }
  const { idBySlug, slugById } = await pageIds(payload, req)
  const writes: { where: string; write: () => Promise<unknown> }[] = []
  for (const plan of plans) {
    const where = `${plan.slug}.${plan.locale}`
    const id = idBySlug.get(plan.slug)
    if (id === undefined) {
      report.skipped.push(`${where}: page not found`)
      continue
    }
    const read = async (draft: boolean) =>
      asPage(
        (await payload.findByID({
          collection: 'pages',
          id,
          locale: plan.locale,
          fallbackLocale: false,
          depth: 0,
          draft,
          req,
        })) as unknown as Obj,
        slugById,
      )
    const current = await read(true)
    const log = new EditLog()
    const target = plan.edit(current, direction, log)
    if (log.conflicts.length) {
      report.skipped.push(`${where}: ${log.conflicts.join('; ')}`)
      continue
    }
    if (log.applied.length === 0 || sameValue(current, target)) {
      report.unchanged.push(where)
      continue
    }
    if (direction === 'down') {
      // Skip down whenever the published page already holds the migrated text, not only when
      // published == latest draft: a draft edited after publishing would otherwise get the old
      // text written back (Security F1 / Bugbot on #158). The published page holds the migrated
      // text when running the edit forward on it changes nothing and finds no conflict.
      const published = await read(false)
      // Published check, in this order: the plan's own publishedHoldsMigrated, else the plan's
      // publishedProbe replay of up(), else the default replay of up().
      let publishedHoldsMigrated: boolean
      if (plan.publishedHoldsMigrated) {
        publishedHoldsMigrated = plan.publishedHoldsMigrated(published)
      } else {
        const publishedLog = new EditLog()
        const publishedUp = plan.publishedProbe
          ? plan.publishedProbe(published, publishedLog)
          : plan.edit(published, 'up', publishedLog)
        publishedHoldsMigrated =
          publishedLog.conflicts.length === 0 &&
          (publishedLog.applied.length === 0 || sameValue(published, publishedUp))
      }
      if (publishedHoldsMigrated) {
        report.skipped.push(
          `${where}: the published page already holds the migrated text, not reverting (restore by hand from the version history)`,
        )
        continue
      }
    }
    const data = { ...fromSlugRefs(target, idBySlug), _status: 'draft' }
    writes.push({
      where: `${where} (draft)`,
      write: () =>
        payload.update({
          collection: 'pages',
          id,
          locale: plan.locale,
          depth: 0,
          draft: true,
          req,
          data: data as never,
        }),
    })
  }
  for (const { where, write } of writes) {
    await write()
    report.written.push(where)
    payload.logger.info(`[${tag} ${direction}] wrote ${where}`)
  }
  for (const line of report.unchanged)
    payload.logger.info(`[${tag} ${direction}] unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[${tag} ${direction}] SKIPPED ${line}`)
  return report
}
