/**
 * Contest go-live copy as DRAFTS (Lawyer fix list G5 to G12, 15 Dec 2026; Yaron 16:58 "Builder
 * preps them as drafts, I review and publish"). Data: contestGoLiveEdits.ts.
 *
 * Closed state (closed-state-2026-12-15.md): K5/K7 on the landing, K8/K9 on the terms, K6 (landing lead,
 * replaces G11) and K1/K2 (the home contestBar, editContestHomeBar), see contestGoLiveEdits.ts.
 *
 * - prijsvraag NL/EN: step 5 of "Hoe het werkt", the publicity FAQ (question + answer), the
 *   participant-list FAQ answer, the announcement date line, "Wie mag meedoen" (start of entries)
 *   and the "owner, not bevoegd" form lead.
 * - prijsvraag-actievoorwaarden NL/EN: the Bekendmaking section (naming is a condition, standard
 *   sentence, extra publicity is voluntary), the date line, "Wie mag meedoen", the disqualification
 *   sentence and "Hoe meedoen" (first paragraph + the e-mail domain paragraph).
 *
 * Guard: every edit replaces only the exact old text. A page + locale where any edit finds neither
 * the exact old text nor the finished new text (a hand edit, a reworded paragraph) is skipped as a
 * whole and logged, so Yaron's edits are never overwritten and a page is never half-migrated. A
 * second run is a no-op (finished text counts as done). Drafts only: the runner never publishes.
 * There is deliberately no down(): rolling back the schema must not put the outdated publicity
 * wording ("alleen met akkoord op de exacte tekst") back into a newer draft.
 */
import type { Payload, PayloadRequest } from 'payload'

import { containsRun, countRun, replaceRun, textPreview } from './contestC1v3'
import {
  CONTEST_GOLIVE_EDITS,
  CONTEST_HOME_BAR,
  type GoLiveRun,
  type GoLiveSlug,
} from './contestGoLiveEdits'
import { EditLog, type Json } from './edit'
import type { Locale, PageDoc } from './pages'
import { proseNodesToLexical } from './proseLexical'
import { type PagePlan, applySwaps, countText, runGuardedPageEdits } from './textSwaps'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

const nodesOf = (prose: GoLiveRun['old']): Json[] => proseNodesToLexical(prose) as unknown as Json[]

/** The Lexical node of one list item, built like the seeded list (same value / format keys). */
export function listItemNode(list: 'ol' | 'ul', index: number, text: string): Json {
  const items = [...Array.from({ length: index }, () => ''), text]
  const node = proseNodesToLexical([list === 'ol' ? { ol: items } : { ul: items }])[0] as {
    children: Json[]
  }
  return node.children[index]
}

/** Replace the run `old` by `new` once; done when the new run is already there; else a conflict. */
function applyRun(
  doc: PageDoc,
  from: Json[],
  to: Json[],
  log: EditLog,
  label: string,
  alsoFrom: Json[][] = [],
): PageDoc {
  const current = clone(doc)
  if (countRun(current, from) === 0 && countRun(current, to) === 0) {
    // Another known old state (e.g. the G11 text that K6 replaces).
    const other = alsoFrom.find((candidate) => countRun(current, candidate) === 1)
    if (other) from = other
  }
  const found = countRun(current, from)
  const done = countRun(current, to)
  if (containsRun(to, from)) {
    // Growing edit (an inserted paragraph): the new run holds the old one.
    if (done === 1) return current
  } else if (found === 0 && done === 1) {
    return current
  }
  if (found !== 1 || done !== 0) {
    log.conflict(label, `expected 1× old and 0× new, found ${found}× old and ${done}× new`)
    return current
  }
  replaceRun(current, from, to)
  log.apply(label)
  return current
}

export function editContestGoLive(
  doc: PageDoc,
  slug: GoLiveSlug,
  locale: Locale,
  log: EditLog,
): PageDoc {
  const page = CONTEST_GOLIVE_EDITS[slug][locale]
  const where = `${slug}.${locale}`
  let current = applySwaps(doc, page.swaps, 'up', log, where)
  for (const item of page.items) {
    const from = [listItemNode(item.list, item.index, item.old)]
    const to = [listItemNode(item.list, item.index, item.new)]
    current = applyRun(current, from, to, log, `${where} list item "${item.old.slice(0, 48)}"`)
  }
  for (const run of page.runs) {
    const from = nodesOf(run.old)
    const to = nodesOf(run.new)
    const alsoFrom = (run.alsoOld ?? []).map(nodesOf)
    current = applyRun(current, from, to, log, `${where} run "${textPreview(from[0])}"`, alsoFrom)
  }
  for (const field of page.fields) {
    const found = countText(current, field.from)
    if (found > 0) {
      current = applySwaps(current, [{ ...field, count: found }], 'up', log, where)
    }
  }
  return current
}

const isBar = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  (value as Record<string, unknown>)['blockType'] === 'contestBar'

function eachBar(value: unknown, visit: (bar: Record<string, unknown>) => void): void {
  if (Array.isArray(value)) value.forEach((item) => { eachBar(item, visit); })
  else if (typeof value === 'object' && value !== null) {
    if (isBar(value)) visit(value)
    Object.values(value).forEach((item) => { eachBar(item, visit); })
  }
}

/**
 * K1/K2: the closed-state line and button of every contestBar on the home page. A field is changed
 * when it was never set or holds a known earlier text; already new = done; any other value (a hand
 * edit, a cleared field) is a conflict. A page without a bar (the EN home has none) is left as is.
 */
export function editContestHomeBar(doc: PageDoc, locale: Locale, log: EditLog): PageDoc {
  const current = clone(doc)
  const closed = CONTEST_HOME_BAR.closed[locale]
  const known = {
    detail: CONTEST_HOME_BAR.knownDetail[locale] as readonly string[],
    buttonLabel: CONTEST_HOME_BAR.knownButton[locale] as readonly string[],
  }
  const target = { detail: closed.detail, buttonLabel: closed.button }
  let index = 0
  eachBar(current, (bar) => {
    index += 1
    for (const field of ['detail', 'buttonLabel'] as const) {
      const where = `home.${locale} contestBar #${index} ${field}`
      const value = bar[field]
      if (value === target[field]) continue
      if (
        value === undefined ||
        value === null ||
        (typeof value === 'string' && known[field].includes(value))
      ) {
        bar[field] = target[field]
        log.apply(where)
      } else {
        log.conflict(where, `holds ${JSON.stringify(value)}, not a known earlier text`)
      }
    }
  })
  return current
}

const landingPlans: PagePlan[] = (
  ['prijsvraag', 'prijsvraag-actievoorwaarden'] as const satisfies readonly GoLiveSlug[]
).flatMap((slug) =>
  (['nl', 'en'] as const).map((locale): PagePlan => ({
    slug,
    locale,
    edit: (doc, direction, log) =>
      direction === 'up' ? editContestGoLive(doc, slug, locale, log) : doc,
  })),
)

const homePlans: PagePlan[] = (['nl', 'en'] as const).map((locale): PagePlan => ({
  slug: 'home',
  locale,
  edit: (doc, direction, log) => (direction === 'up' ? editContestHomeBar(doc, locale, log) : doc),
}))

export const CONTEST_GOLIVE_PLANS: readonly PagePlan[] = [...landingPlans, ...homePlans]

/** Up only. Drafts only. */
export function runContestGoLive(args: { payload: Payload; req?: PayloadRequest }) {
  return runGuardedPageEdits({
    ...args,
    direction: 'up',
    tag: 'contest-golive',
    plans: CONTEST_GOLIVE_PLANS,
  })
}
