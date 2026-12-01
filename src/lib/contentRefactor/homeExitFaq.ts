/**
 * Lawyer NO (1 Dec 2026) on the home FAQ item A4: "Krijg ik mijn gegevens mee
 * als ik stop?" with its answer about the "uitstapbedrag (als dat geldt)" /
 * "exit amount (if any)". Migration 20261201_174500_home_drop_exit_faq removes
 * that one item from the v8 home draft (NL + EN). Everything else in the v8
 * drafts stays as 20261127_225300_redesign_v8_content wrote it.
 *
 * Same safety rules as redesignV8.ts:
 *  - Whole-document compare-and-set per locale. Up writes only when the latest
 *    home draft is exactly the v8 draft; down only when it is exactly the
 *    draft without A4 and that draft was never published.
 *  - Drafts only. Nothing is published. Only home is read or written.
 *  - Every target is computed before the first write.
 */
import type { Payload, PayloadRequest } from 'payload'

import { V5 } from './copyV5'
import { type Obj, sameValue } from './edit'
import type { Locale, PageDoc } from './pages'
import { v5Id } from './redesignV5'
import { type V8Slug, v8Page } from './redesignV8'
import { fromSlugRefs, toSlugRefs } from './refs'
import { pageIds } from './run'

const LOCALES: Locale[] = ['nl', 'en']
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const isObj = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value)

/** The row id of the A4 item in the home FAQ (written by 200500, kept by v8). */
export const exitFaqItemId = (l: Locale): string => v5Id(l, 'home-faq-data')

/** The v8 home draft without A4. Throws when the item is not exactly where and what v8 left it. */
export function withoutExitFaq(base: PageDoc, l: Locale): PageDoc {
  const doc = clone(base)
  const faqs = doc.layout.filter((b) => isObj(b) && b.id === v5Id(l, 'home-faq'))
  if (faqs.length !== 1 || !isObj(faqs[0]) || !Array.isArray(faqs[0].items)) throw new Error(`[home-exit-faq] home.${l}: expected one FAQ block`)
  const faq = faqs[0] as Obj & { items: Obj[] }
  const hits = faq.items.filter((item) => isObj(item) && item.id === exitFaqItemId(l))
  if (hits.length !== 1 || hits[0].title !== V5.home.dataFaqTitle[l]) throw new Error(`[home-exit-faq] home.${l}: A4 item not found as written by v5/v8`)
  faq.items = faq.items.filter((item) => item.id !== exitFaqItemId(l))
  return doc
}

/** The home draft as it should be published: v8 without A4. */
export function homeDraft(l: Locale): PageDoc {
  return withoutExitFaq(v8Page('home', l), l)
}

/** The draft the publish step expects for a redesign page. */
export function finalRedesignDraft(slug: V8Slug, l: Locale): PageDoc {
  return slug === 'home' ? homeDraft(l) : v8Page(slug, l)
}

export type ExitFaqReport = { written: string[]; unchanged: string[]; skipped: string[] }
type Args = { payload: Payload; req?: PayloadRequest; direction: 'up' | 'down' }

const asPage = (raw: Obj, slugById: Map<number, string>): PageDoc =>
  toSlugRefs({ layout: (raw.layout ?? []) as PageDoc['layout'], meta: (raw.meta ?? {}) as Obj }, slugById)

export async function runHomeExitFaq({ payload, req, direction }: Args): Promise<ExitFaqReport> {
  const report: ExitFaqReport = { written: [], unchanged: [], skipped: [] }
  const { idBySlug, slugById } = await pageIds(payload, req)
  const say = (line: string) => {
    payload.logger.info(`[home-exit-faq ${direction}] ${line}`)
  }
  const writes: { where: string; write: () => Promise<unknown> }[] = []
  const id = idBySlug.get('home')
  if (id === undefined) report.skipped.push('home: page not found')
  else
    for (const locale of LOCALES) {
      const where = `home.${locale}`
      const read = async (draft: boolean) =>
        asPage((await payload.findByID({ collection: 'pages', id, locale, fallbackLocale: false, depth: 0, draft, req })) as unknown as Obj, slugById)
      const current = await read(true)
      const before = v8Page('home', locale)
      const after = homeDraft(locale)
      let target: PageDoc
      if (direction === 'up') {
        if (sameValue(current, after)) {
          report.unchanged.push(where)
          continue
        }
        if (!sameValue(current, before)) {
          report.skipped.push(`${where}: latest draft is not the v8 draft (edited, published or not migrated), not overwriting`)
          continue
        }
        target = after
      } else {
        if (sameValue(current, before)) {
          report.unchanged.push(where)
          continue
        }
        if (!sameValue(current, after)) {
          report.skipped.push(`${where}: edited after this migration, not reverting`)
          continue
        }
        if (sameValue(await read(false), after)) {
          report.skipped.push(`${where}: the draft without A4 was published, not reverting (restore by hand from the version history)`)
          continue
        }
        target = before
      }
      const data = { ...fromSlugRefs(target, idBySlug), _status: 'draft' }
      writes.push({
        where: `${where} (draft)`,
        write: () => payload.update({ collection: 'pages', id, locale, depth: 0, draft: true, req, data: data as never }),
      })
    }

  for (const { where, write } of writes) {
    await write()
    report.written.push(where)
    say(`wrote ${where}`)
  }
  for (const line of report.unchanged) say(`unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[home-exit-faq ${direction}] SKIPPED ${line}`)
  return report
}
