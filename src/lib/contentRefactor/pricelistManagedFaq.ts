/**
 * Pricelist v2 leftover (Yaron OK, 12 Dec 2026 23:44): the /prijzen NL FAQ answer
 * "Wat valt onder de inbegrepen wijzigingen?" still starts with
 * "Bij **Managed** en **Growth** zit een vast aantal uren ..." although the Managed tier is
 * gone. It must read "Bij **Growth** zit een vast aantal uren ...".
 *
 * Only the "Managed" bold node and the " en " joiner go; the bold run on Growth and every
 * other node keep their text and format. The rich text comes in two shapes, both handled:
 *   A  "Bij " | **Managed** | " en " | **Growth** | " zit ..."   (separate nodes)
 *   B  "Bij " | **Managed en Growth** | " zit ..."               (one bold node)
 * Anything else is a conflict (the page is skipped and logged). An answer that already reads
 * "Bij **Growth** zit ..." (fixed by hand, or by the 20261212_190000 redraft) is left alone.
 * NL only; the EN answer never had the problem.
 */
import type { Payload, PayloadRequest } from 'payload'

import { byId, EditLog, type Obj } from './edit'
import type { PageDoc } from './pages'
import { FAQ_BLOCK, FAQ_CHANGES } from './pricelistV2Content'
import { type Direction, type PagePlan, runGuardedPageEdits } from './textSwaps'

const isRecord = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (node: unknown): node is Obj & { text: string; format?: number } =>
  isRecord(node) && node.type === 'text' && typeof node.text === 'string'
const bold = (node: unknown): boolean => isText(node) && ((node.format ?? 0) & 1) === 1
const plain = (node: unknown): boolean => isText(node) && ((node.format ?? 0) & 1) === 0

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function editManagedFaq(base: PageDoc, direction: Direction, log: EditLog): PageDoc {
  const doc = clone(base)
  if (direction === 'down') return doc // drafts only, nothing to undo here
  const where = `prijzen.nl.faq.${FAQ_CHANGES.nl}`
  const faq = byId(doc.layout, FAQ_BLOCK.nl)
  const item = byId(faq?.items, FAQ_CHANGES.nl)
  const root = isRecord(item?.body) && isRecord(item.body.root) ? item.body.root : undefined
  const paragraphs = Array.isArray(root?.children) ? root.children : []
  if (
    paragraphs.length !== 1 ||
    !isRecord(paragraphs[0]) ||
    !Array.isArray(paragraphs[0].children)
  ) {
    log.conflict(where, `expected one paragraph, found ${paragraphs.length}`)
    return doc
  }
  const c = paragraphs[0].children as unknown[]
  const lead = isText(c[0]) && c[0].text === 'Bij ' && plain(c[0])
  const [a, b, d, e] = [c[1], c[2], c[3], c[4]]
  // Already fixed: "Bij " | **Growth** | " zit ..."
  if (
    lead &&
    isText(a) &&
    bold(a) &&
    a.text === 'Growth' &&
    isText(b) &&
    plain(b) &&
    b.text.startsWith(' zit ')
  ) {
    return doc
  }
  // Shape A: "Bij " | **Managed** | " en " | **Growth** | " zit ..."
  if (
    lead &&
    isText(a) &&
    bold(a) &&
    a.text === 'Managed' &&
    isText(b) &&
    plain(b) &&
    b.text === ' en ' &&
    isText(d) &&
    bold(d) &&
    d.text === 'Growth' &&
    isText(e) &&
    plain(e) &&
    e.text.startsWith(' zit ')
  ) {
    c.splice(1, 2)
    log.apply(`${where} removed "Managed" and " en "`)
    return doc
  }
  // Shape B: "Bij " | **Managed en Growth** | " zit ..."
  if (
    lead &&
    isText(a) &&
    bold(a) &&
    a.text === 'Managed en Growth' &&
    isText(b) &&
    plain(b) &&
    b.text.startsWith(' zit ')
  ) {
    a.text = 'Growth'
    log.apply(`${where} "Managed en Growth" -> "Growth"`)
    return doc
  }
  log.conflict(
    where,
    'answer does not start with "Bij Managed en Growth zit" in a known node shape, not touching it',
  )
  return doc
}

export const PRIJZEN_MANAGED_FAQ_PLANS: readonly PagePlan[] = [
  { slug: 'prijzen', locale: 'nl', edit: (doc, d, log) => editManagedFaq(doc, d, log) },
]

/** Drafts only, never publishes; reads the latest draft first, so it composes with an existing one. */
export function runPrijzenManagedFaq(args: { payload: Payload; req?: PayloadRequest }) {
  return runGuardedPageEdits({
    ...args,
    direction: 'up',
    tag: 'prijzen-managed-faq',
    plans: PRIJZEN_MANAGED_FAQ_PLANS,
  })
}
