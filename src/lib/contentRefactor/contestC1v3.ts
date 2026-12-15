/**
 * Contest C1 v3 (Yaron, 9 Dec 2026): three winners, the first contract year of Care free under
 * a 36-month agreement, the prize value shown, a 30% participant discount, and the SEO
 * descriptions of the contest pages. Marketeer's final spec (C1-v3-change-spec.md section 9) and
 * Lawyer's final GO (16:05). The edits are data in contestC1v3Edits.ts.
 *
 * It runs after migration 20261209_130000_contest_prize_care, so it starts from the Care text
 * that migration writes. Guarded like the other content migrations: every edit names what it
 * replaces, a page that holds neither the old nor the new text is skipped as a whole (a
 * conflict), a second run is a no-op, nothing is published, and down() reverses it with the
 * same published-page check as runGuardedPageEdits.
 *
 * Edit kinds: swap (text in a string or a text node), field (a whole string field), run (a run
 * of sibling Lexical nodes replaced by another run, built like the seeded nodes), insert (one
 * FAQ item) and meta (the SEO description, set only while it is empty).
 */
import { createHash } from 'node:crypto'
import type { Payload, PayloadRequest } from 'payload'

import { EditLog, type Json, type Obj, normalise, sameValue } from './edit'
import type { Locale, PageDoc } from './pages'
import { proseNodesToLexical } from './proseLexical'
import {
  CONTEST_C1V3_EDITS,
  type C1Insert,
  type C1Page,
  type C1Run,
  type C1Slug,
} from './contestC1v3Edits'
import { type Direction, type PagePlan, applySwaps, runGuardedPageEdits } from './textSwaps'

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const key = (value: unknown): string => JSON.stringify(normalise(value))

/** Every array in the document, with the path for messages. */
function eachArray(value: Json, visit: (array: Json[]) => void): void {
  if (Array.isArray(value)) {
    visit(value)
    for (const item of value) eachArray(item, visit)
  } else if (isObj(value)) {
    for (const item of Object.values(value)) eachArray(item, visit)
  }
}

const nodesOf = (run: C1Run['old']): Json[] => proseNodesToLexical(run) as unknown as Json[]

export function indexesOfRun(array: Json[], run: string[]): number[] {
  const hits: number[] = []
  if (run.length === 0) return hits
  const keys = array.map(key)
  for (let i = 0; i + run.length <= keys.length; i += 1) {
    if (run.every((k, j) => keys[i + j] === k)) hits.push(i)
  }
  return hits
}

export function countRun(doc: Json, run: Json[]): number {
  const keys = run.map(key)
  let total = 0
  eachArray(doc, (array) => {
    total += indexesOfRun(array, keys).length
  })
  return total
}

export function containsRun(outer: Json[], inner: Json[]): boolean {
  return indexesOfRun(outer, inner.map(key)).length > 0
}

/** Replace the one run `from` by `to`; the caller counted it. */
export function replaceRun(doc: Json, from: Json[], to: Json[]): void {
  const keys = from.map(key)
  let done = false
  eachArray(doc, (array) => {
    if (done) return
    const hits = indexesOfRun(array, keys)
    if (hits.length === 0) return
    array.splice(hits[0], from.length, ...clone(to))
    done = true
  })
}

function applyRuns(
  doc: PageDoc,
  runs: readonly C1Run[],
  direction: Direction,
  log: EditLog,
  where: string,
): PageDoc {
  const current = clone(doc)
  const ordered = direction === 'up' ? runs : [...runs].reverse()
  for (const run of ordered) {
    const from = nodesOf(direction === 'up' ? run.old : run.new)
    const to = nodesOf(direction === 'up' ? run.new : run.old)
    const label = `${where} run "${JSON.stringify(from[0]).slice(0, 0)}${textPreview(from[0])}"`
    const found = countRun(current, from)
    const done = countRun(current, to)
    const fromInTo = containsRun(to, from)
    const toInFrom = containsRun(from, to)
    if (!fromInTo && !toInFrom) {
      if (found === 0 && done === 1) continue
      if (found !== 1 || done !== 0) {
        log.conflict(label, `expected 1× old and 0× new, found ${found}× old and ${done}× new`)
        continue
      }
    } else if (fromInTo) {
      // Growing edit (an insertion): the new run holds the old one.
      if (done === 1) continue
      if (found !== 1 || done !== 0) {
        log.conflict(label, `expected 1× old and 0× new, found ${found}× old and ${done}× new`)
        continue
      }
    } else {
      // Shrinking edit (a deletion, or the reverse of an insertion).
      if (found === 0 && done === 1) continue
      if (found !== 1) {
        log.conflict(label, `expected 1× old, found ${found}× old and ${done}× new`)
        continue
      }
    }
    replaceRun(current, from, to)
    log.apply(label)
  }
  return current
}

export function textPreview(node: Json | undefined): string {
  const out: string[] = []
  const walk = (value: Json | undefined): void => {
    if (Array.isArray(value)) value.forEach(walk)
    else if (isObj(value)) {
      if (typeof value.text === 'string') out.push(value.text)
      Object.values(value).forEach(walk)
    }
  }
  walk(node)
  return out.join(' ').slice(0, 48)
}

/** Replace a whole string field (not a substring), so old may be a prefix of new. */
function applyFields(
  doc: PageDoc,
  fields: C1Page['fields'],
  direction: Direction,
  log: EditLog,
  where: string,
): PageDoc {
  let current = clone(doc) as unknown as Json
  for (const field of fields) {
    const from = direction === 'up' ? field.from : field.to
    const to = direction === 'up' ? field.to : field.from
    const count = (needle: string) => {
      let total = 0
      const walk = (value: Json): void => {
        if (typeof value === 'string') total += value === needle ? 1 : 0
        else if (Array.isArray(value)) value.forEach(walk)
        else if (isObj(value)) Object.values(value).forEach(walk)
      }
      walk(current)
      return total
    }
    const label = `${where} field "${from.slice(0, 48)}"`
    const found = count(from)
    const done = count(to)
    if (found === 0 && done === 1) continue
    if (found !== 1 || done !== 0) {
      log.conflict(label, `expected 1× old and 0× new, found ${found}× old and ${done}× new`)
      continue
    }
    const swap = (value: Json): Json => {
      if (typeof value === 'string') return value === from ? to : value
      if (Array.isArray(value)) return value.map(swap)
      if (isObj(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v)]))
      return value
    }
    current = swap(current)
    log.apply(label)
  }
  return current as unknown as PageDoc
}

/** A stable Payload array-row id (24 hex) for an inserted FAQ item. */
export function faqRowId(slug: string, locale: string, question: string): string {
  return createHash('sha256').update(`c1v3|${slug}|${locale}|${question}`).digest('hex').slice(0, 24)
}

function applyInserts(
  doc: PageDoc,
  inserts: readonly C1Insert[],
  direction: Direction,
  log: EditLog,
  where: string,
  slug: string,
  locale: string,
): PageDoc {
  const current = clone(doc)
  const ordered = direction === 'up' ? inserts : [...inserts].reverse()
  for (const insert of ordered) {
    const label = `${where} FAQ "${insert.q}"`
    const body = {
      root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: proseNodesToLexical([{ p: insert.a }]) },
    }
    const lists: Json[][] = []
    eachArray(current, (array) => {
      if (array.some((item) => isObj(item) && typeof item.title === 'string' && 'body' in item))
        lists.push(array)
    })
    const holders = lists.filter((list) =>
      list.some((item) => isObj(item) && item.title === insert.q),
    )
    if (direction === 'up') {
      if (holders.length === 1) {
        const item = holders[0]?.find((it) => isObj(it) && it.title === insert.q)
        if (isObj(item) && sameValue(item.body, body)) continue
        log.conflict(label, 'an item with this question already exists with other text')
        continue
      }
      const anchors = lists.filter((list) =>
        list.filter((item) => isObj(item) && item.title === insert.after).length === 1,
      )
      if (holders.length !== 0 || anchors.length !== 1 || !anchors[0]) {
        log.conflict(label, `cannot place it after "${insert.after}"`)
        continue
      }
      const at = anchors[0].findIndex((item) => isObj(item) && item.title === insert.after)
      anchors[0].splice(at + 1, 0, {
        id: faqRowId(slug, locale, insert.q),
        title: insert.q,
        body,
      } as Json)
      log.apply(label)
    } else {
      if (holders.length === 0) continue
      const list = holders[0]
      const at = list.findIndex((item) => isObj(item) && item.title === insert.q)
      const item = list[at]
      if (holders.length !== 1 || !isObj(item) || !sameValue(item.body, body)) {
        log.conflict(label, 'the item was edited, not removing it')
        continue
      }
      list.splice(at, 1)
      log.apply(label)
    }
  }
  return current
}

function applyMeta(
  doc: PageDoc,
  description: string,
  direction: Direction,
  log: EditLog,
  where: string,
): PageDoc {
  const current = clone(doc)
  const meta = current.meta
  const existing = typeof meta.description === 'string' ? meta.description.trim() : ''
  const label = `${where} meta.description`
  if (direction === 'up') {
    if (existing === description) return current
    if (existing !== '') {
      log.conflict(label, 'the SEO description is already set to other text')
      return current
    }
    meta.description = description
    log.apply(label)
  } else {
    if (existing === '') return current
    if (existing !== description) {
      log.conflict(label, 'the SEO description was edited, not clearing it')
      return current
    }
    meta.description = null
    log.apply(label)
  }
  return current
}

export function editContestC1v3(
  doc: PageDoc,
  page: C1Page,
  direction: Direction,
  log: EditLog,
  slug: string,
  locale: Locale,
): PageDoc {
  const where = `${slug}.${locale}`
  const steps: ((d: PageDoc) => PageDoc)[] = [
    (d) => applySwaps(d, page.swaps, direction, log, where),
    (d) => applyFields(d, page.fields, direction, log, where),
    (d) => applyRuns(d, page.runs, direction, log, where),
    (d) => applyInserts(d, page.inserts, direction, log, where, slug, locale),
    (d) => applyMeta(d, page.metaDescription, direction, log, where),
  ]
  return (direction === 'up' ? steps : [...steps].reverse()).reduce((d, step) => step(d), doc)
}

export const CONTEST_C1V3_PLANS: readonly PagePlan[] = (
  ['prijsvraag', 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy'] as const satisfies readonly C1Slug[]
).flatMap((slug) =>
  (['nl', 'en'] as const).map(
    (locale) =>
      ({
        slug,
        locale,
        edit: (doc, direction, log) =>
          editContestC1v3(doc, CONTEST_C1V3_EDITS[slug][locale], direction, log, slug, locale),
      }) satisfies PagePlan,
  ),
)

export function runContestC1v3(args: {
  payload: Payload
  req?: PayloadRequest
  direction: Direction
}) {
  return runGuardedPageEdits({ ...args, tag: 'contest-c1-v3', plans: CONTEST_C1V3_PLANS })
}
