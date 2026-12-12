/**
 * Pricelist v2 (Yaron, 9 Dec 2026), the content the content endpoint cannot
 * write: row removals, the Op maat card without a price, rich-text FAQ
 * answers, and three non-allowlisted lines Lawyer · Legal asked for
 * (9 Dec 12:16 and 12:19). Spec: /home/box/Rinsly/marketing/pricelist-v2-change-plan.md.
 *
 *  /prijzen (NL + EN)
 *   - B2: remove One-pager (card 1) rows "Staging-omgeving" (f8) and
 *     "Wijzigingen niet inbegrepen" (f9), and Growth (card 3) row
 *     "Kwartaalreview & roadmap" (f7).
 *   - B4: Op maat (card 4) gets no price and no period; button
 *     "Neem contact op" / "Get in contact" (link unchanged: contact page).
 *   - B5: FAQ "inbegrepen wijzigingen" answer (P48), tier names in bold.
 *   - Lawyer: FAQ question "e-mailondersteuning" → "ticketondersteuning".
 *  /platform (NL + EN)
 *   - B5 / Lawyer L6: backups FAQ "elk pakket, vanaf Care, zonder onderscheid"
 *     → "elk pakket, zonder onderscheid" (One-pager has the same backups).
 *   - Lawyer B9: staging is "vanaf Care" (One-pager has no staging).
 *  /website (NL + EN)
 *   - Lawyer B9: "Staging vóór elke livegang (vanaf Care)".
 *
 * Every other v2 field (titles, prices, taglines, feature texts, hero badge,
 * invoice rows, SEO) goes through the content endpoint once the allowlist
 * refresh is merged. Migration 20261209_140000_pricelist_v2_content writes
 * drafts only; nothing is published.
 */
import type { Payload, PayloadRequest } from 'payload'

import { byId, EditLog, insertAfter, type Json, type Obj, removeById, setField } from './edit'
import type { Locale, PageDoc } from './pages'
import {
  type Direction,
  type PagePlan,
  type Swap,
  applySwaps,
  runGuardedPageEdits,
} from './textSwaps'

const plansId = (l: Locale) => `v5-20261127-${l}-prijzen-plans`
const planId = (l: Locale, n: number) => `v5-20261127-${l}-prijzen-plan-${n}`
const featureId = (l: Locale, n: number, f: number) => `${planId(l, n)}-f${f}`
export const FAQ_BLOCK: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b089',
  en: '6b087167bb5dd40a0f68b0b4',
}
const FAQ_SUPPORT: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b088',
  en: '6b087167bb5dd40a0f68b0b3',
}
export const FAQ_CHANGES: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b086',
  en: '6b087167bb5dd40a0f68b0b1',
}

type Row = { id: string; text: string; included: boolean }
/** Rows removed by B2, with the row before each (for down). */
export const REMOVED_ROWS: Record<Locale, { plan: number; after: string; row: Row }[]> = {
  nl: [
    {
      plan: 1,
      after: featureId('nl', 1, 7),
      row: { id: featureId('nl', 1, 8), text: 'Staging-omgeving', included: true },
    },
    {
      plan: 1,
      after: featureId('nl', 1, 8),
      row: { id: featureId('nl', 1, 9), text: 'Wijzigingen niet inbegrepen', included: false },
    },
    {
      plan: 3,
      after: featureId('nl', 3, 6),
      row: { id: featureId('nl', 3, 7), text: 'Kwartaalreview & roadmap', included: true },
    },
  ],
  en: [
    {
      plan: 1,
      after: featureId('en', 1, 7),
      row: { id: featureId('en', 1, 8), text: 'Staging environment', included: true },
    },
    {
      plan: 1,
      after: featureId('en', 1, 8),
      row: { id: featureId('en', 1, 9), text: 'Changes not included', included: false },
    },
    {
      plan: 3,
      after: featureId('en', 3, 6),
      row: { id: featureId('en', 3, 7), text: 'Quarterly review & roadmap', included: true },
    },
  ],
}

export const OP_MAAT: Record<Locale, { price: string; period: string; label: [string, string] }> = {
  nl: {
    price: 'vanaf €499',
    period: '/ mnd, excl. btw',
    label: ['Vraag een offerte aan', 'Neem contact op'],
  },
  en: {
    price: 'from €499',
    period: '/ mo, excl. VAT',
    label: ['Request a quote', 'Get in contact'],
  },
}

export const SUPPORT_QUESTION: Record<Locale, [string, string]> = {
  nl: ['Wat houdt e-mailondersteuning bij Care in?', 'Wat houdt ticketondersteuning bij Care in?'],
  en: ['What does email support on Care include?', 'What does ticket support on Care include?'],
}

type Segment = [text: string, bold?: boolean]
const node = ([text, bold]: Segment): Obj => ({
  detail: 0,
  format: bold ? 1 : 0,
  mode: 'normal',
  style: '',
  text,
  type: 'text',
  version: 1,
})

/** P48: the "inbegrepen wijzigingen" answer, old and new, as Lexical text nodes of its one paragraph. */
export const CHANGES_ANSWER: Record<Locale, { old: Segment[]; next: Segment[] }> = {
  nl: {
    old: [
      ['Bij '],
      ['Managed', true],
      [' en '],
      ['Growth', true],
      [
        ' zit een vast aantal uren per maand voor klein layout- en bugfixwerk door ons. Teksten, foto’s en pagina’s beheert u zelf in het CMS; dat is de bedoeling. Wilt u dat wij content aanpassen, dan kan dat binnen die uren, maar het komt uit dezelfde pot. Ongebruikte uren vervallen aan het eind van de maand. Bij ',
      ],
      ['Care', true],
      [' zit geen inbegrepen tijd: u doet content zelf, en technisch werk offreren we apart.'],
    ],
    next: [
      ['Bij '],
      ['Growth', true],
      [
        ' zit 1 uur per maand voor klein layout- en bugfixwerk door ons. Teksten, foto’s en pagina’s beheert u zelf in het CMS; dat is de bedoeling. Wilt u dat wij content aanpassen, dan kan dat binnen dat uur, maar het komt uit dezelfde pot. Ongebruikte uren vervallen aan het eind van de maand. Bij ',
      ],
      ['One-pager', true],
      [' en '],
      ['Care', true],
      [' zit geen inbegrepen tijd: u doet content zelf, en technisch werk offreren we apart.'],
    ],
  },
  en: {
    old: [
      ['On '],
      ['Managed', true],
      [' and '],
      ['Growth', true],
      [
        ', a fixed number of hours each month covers small layout and bugfix work by us. Words, pictures and pages you manage yourself in the CMS; that is the design. If you want us to change content, we can do that within those hours, but it draws from the same pool. Unused hours expire at the end of the month. ',
      ],
      ['Care', true],
      [
        ' has no included time: you handle content yourself, and we quote technical work separately.',
      ],
    ],
    next: [
      ['On '],
      ['Growth', true],
      [
        ', 1 hour each month covers small layout and bugfix work by us. Words, pictures and pages you manage yourself in the CMS; that is the design. If you want us to change content, we can do that within that hour, but it draws from the same pool. Unused hours expire at the end of the month. ',
      ],
      ['One-pager', true],
      [' and '],
      ['Care', true],
      [
        ' have no included time: you handle content yourself, and we quote technical work separately.',
      ],
    ],
  },
}

export const PLATFORM_SWAPS: Record<Locale, readonly Swap[]> = {
  nl: [
    {
      from: 'Dagelijkse back-ups horen bij elk pakket, vanaf Care, zonder onderscheid',
      to: 'Dagelijkse back-ups horen bij elk pakket, zonder onderscheid',
      count: 1,
    },
    {
      from: 'Daarnaast krijgt elke site een staging-omgeving',
      to: 'Vanaf Care krijgt elke site daarnaast een staging-omgeving',
      count: 1,
    },
  ],
  en: [
    {
      from: 'Daily backups come with every plan, from Care up, with no distinction',
      to: 'Daily backups come with every plan, with no distinction',
      count: 1,
    },
    {
      from: 'Each site also gets a staging environment',
      to: 'From Care, each site also gets a staging environment',
      count: 1,
    },
  ],
}

const WEBSITE_STAGING: Record<
  Locale,
  { block: string; card: string; row: string; text: [string, string] }
> = {
  nl: {
    block: '6b087172bb5dd40a0f68b0c1',
    card: '6b087172bb5dd40a0f68b0bd',
    row: '6b087172bb5dd40a0f68b0bc',
    text: ['Staging vóór elke livegang', 'Staging vóór elke livegang (vanaf Care)'],
  },
  en: {
    block: '6b087175bb5dd40a0f68b0d2',
    card: '6b087175bb5dd40a0f68b0ce',
    row: '6b087175bb5dd40a0f68b0cd',
    text: ['Staging before every go-live', 'Staging before every go-live (from Care)'],
  },
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const pair = <T>(direction: Direction, [a, b]: [T, T]): [T, T] =>
  direction === 'up' ? [a, b] : [b, a]
const isRecord = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const sub = (obj: Obj | undefined, key: string): Obj | undefined => {
  const value = obj?.[key]
  return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined
}

/**
 * Marketeer 9 Dec 2026 13:26 (yes to both), Lawyer GO 9 Dec 13:27. Two /prijzen FAQ answers:
 * - support answer: its first sentence becomes the new one (plain text node, guarded swap);
 * - outside-work answer: "al het werk op Care, is meerwerk" / "all work on Care, is additional
 *   work" names One-pager too. "Care" is a bold text node of its own, so a text swap cannot
 *   span it; instead "One-pager en " / "One-pager and " is inserted right before that bold
 *   node, with the same format. The comma, the bold and everything else stay as they are.
 */
export const SUPPORT_ANSWER_SENTENCE: Record<Locale, readonly Swap[]> = {
  nl: [
    {
      from: 'Bij Care beantwoorden we gewone vragen per e-mail.',
      to: 'Bij One-pager en Care beantwoorden we gewone vragen via een ticket.',
      count: 1,
    },
  ],
  en: [
    {
      from: 'On Care we answer ordinary questions by email.',
      to: 'On One-pager and Care we answer ordinary questions through a support ticket.',
      count: 1,
    },
  ],
}

const FAQ_OUTSIDE_WORK: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b087',
  en: '6b087167bb5dd40a0f68b0b2',
}

/** Inserted before the bold "Care" node: old = nothing, new = the One-pager prefix. */
const OUTSIDE_WORK_PREFIX: Record<Locale, readonly [string, string]> = {
  nl: ['', 'One-pager en '],
  en: ['', 'One-pager and '],
}

/**
 * Snapshot of the outside-work answer (plain text, before the One-pager prefix). The edit only
 * inserts or strips the prefix when the answer, with the prefix taken out, still equals this
 * text. Otherwise the answer was edited by hand and the whole page is skipped (Bugbot Medium
 * 4859795850: without this guard up() inserted the prefix into a hand-edited answer and down()
 * left the page half-reverted).
 */
const OUTSIDE_WORK_OLD_TEXT: Record<Locale, string> = {
  nl: 'Alles buiten de inbegrepen uren, en al het werk op Care, is meerwerk tegen €95 per uur (excl. btw), vooraf afgestemd. Grote uitbreidingen of nieuwe functionaliteit offreren we apart, met een heldere scope.',
  en: 'Anything beyond the included hours, and all work on Care, is additional work at €95 an hour (excl. VAT), agreed up front. Larger extensions or new functionality we quote separately, with a clear scope.',
}

/**
 * Published-check probe for prijzen (Bugbot Medium 4860182091 on #165). The snapshot guard above
 * turns a hand-edited outside-work answer into a conflict. For the draft being written that is
 * right (skip the whole page). For the published check on down() it is wrong: a published page
 * that is migrated but whose answer was edited later would read as "not migrated", and down()
 * would revert the draft to pre-v2. The probe therefore replays up() on the published page for
 * every prijzen edit except the outside-work answer, so migrated-ness is judged from the other
 * guarded edits (rows, Op maat, FAQ) and a later hand edit of that one answer is kept separate
 * from "not migrated". Nothing is written from the probe.
 */
function probePrijzenPublished(doc: PageDoc, l: Locale, log: EditLog): PageDoc {
  return editPrijzen(doc, l, 'up', log, true)
}

/** Up: insert the prefix node before the bold "Care" node. Down: remove exactly that node. */
function editOutsideWorkAnswer(
  doc: PageDoc,
  l: Locale,
  direction: Direction,
  log: EditLog,
  where: string,
): void {
  const item = byId(byId(doc.layout, FAQ_BLOCK[l])?.items, FAQ_OUTSIDE_WORK[l])
  const paragraphs = sub(sub(item, 'body'), 'root')?.children
  const label = `${where}.faq.${FAQ_OUTSIDE_WORK[l]}.body`
  if (!item || !Array.isArray(paragraphs) || paragraphs.length !== 1) {
    log.conflict(label, 'expected one paragraph in the outside-work answer')
    return
  }
  const children = (paragraphs[0] as Obj).children
  if (!Array.isArray(children)) {
    log.conflict(label, 'paragraph has no children')
    return
  }
  const boldCare = children
    .map((child: Json, index) => ({ child, index }))
    .filter(
      (entry): entry is { child: Obj; index: number } =>
        isRecord(entry.child) &&
        entry.child.type === 'text' &&
        entry.child.text === 'Care' &&
        entry.child.format === 1,
    )
  if (boldCare.length !== 1) {
    log.conflict(label, `expected one bold "Care" node, found ${boldCare.length}`)
    return
  }
  const { child: care, index } = boldCare[0]
  const insert = OUTSIDE_WORK_PREFIX[l][1]
  const previous = children[index - 1]
  const previousText =
    isRecord(previous) && previous.type === 'text' && typeof previous.text === 'string'
      ? previous.text
      : undefined
  // Detect the prefix by text, not as a standalone node: the admin editor merges the inserted
  // plain node into the plain node before it (Bugbot Medium / Security F2 on #159).
  const prefixThere = previousText !== undefined && previousText.endsWith(insert)

  // Snapshot guard: the answer's text, with the prefix (if there) taken out, must equal the text
  // the migration expects. Up expects the old text (or the migrated text on a re-run, which is
  // the old text plus the prefix); down expects the migrated text (or the old text on a re-run).
  // Taking the prefix out makes both the same comparison. Anything else is a hand edit: conflict,
  // so the whole page is skipped and never left half-migrated or half-reverted.
  const before = children.slice(0, index)
  const beforeText = before
    .map((child: Json) => (isRecord(child) && typeof child.text === 'string' ? child.text : ''))
    .join('')
  const strippedBefore = prefixThere
    ? beforeText.slice(0, beforeText.length - insert.length)
    : beforeText
  const strippedText =
    strippedBefore +
    children
      .slice(index)
      .map((child: Json) => (isRecord(child) && typeof child.text === 'string' ? child.text : ''))
      .join('')
  const textOnly = (nodes: Json[]) =>
    nodes.every(
      (child: Json) => isRecord(child) && child.type === 'text' && typeof child.text === 'string',
    )
  if (!textOnly(children) || strippedText !== OUTSIDE_WORK_OLD_TEXT[l]) {
    log.conflict(
      label,
      `the outside-work answer no longer matches the snapshot (text differs outside the One-pager prefix), skipping the page`,
    )
    return
  }
  if (direction === 'up') {
    if (prefixThere) return
    // Plain (not bold) text: only the "Care" node is bold.
    children.splice(index, 0, { ...clone(care), text: insert, format: 0 })
  } else {
    if (!prefixThere || !isRecord(previous)) return
    if (previousText === insert) children.splice(index - 1, 1)
    else previous.text = previousText.slice(0, previousText.length - insert.length)
  }
  log.apply(label)
}

export function editPrijzen(
  base: PageDoc,
  l: Locale,
  direction: Direction,
  log: EditLog,
  skipOutsideWork = false,
): PageDoc {
  let doc = clone(base)
  const where = `prijzen.${l}`
  const plans = byId(doc.layout, plansId(l))
  if (!plans) {
    log.conflict(where, `block ${plansId(l)} missing`)
    return doc
  }
  // B2: remove (up) or restore (down) the three rows.
  for (const { plan, after, row } of REMOVED_ROWS[l]) {
    const card = byId(plans.plans, planId(l, plan))
    if (!card || !Array.isArray(card.features)) {
      log.conflict(where, `${planId(l, plan)} missing`)
      continue
    }
    card.features =
      direction === 'up'
        ? removeById(log, `${where}.${planId(l, plan)}.features`, card.features, row.id, row)
        : insertAfter(log, `${where}.${planId(l, plan)}.features`, card.features, after, row)
  }
  // B4: Op maat without a price, contact button.
  const custom = byId(plans.plans, planId(l, 4))
  const o = OP_MAAT[l]
  const [price, nextPrice] = pair(direction, [o.price, ''])
  const [period, nextPeriod] = pair(direction, [o.period, ''])
  setField(log, `${where}.${planId(l, 4)}`, custom, 'price', price, nextPrice)
  setField(log, `${where}.${planId(l, 4)}`, custom, 'period', period, nextPeriod)
  const [label, nextLabel] = pair(direction, o.label)
  setField(log, `${where}.${planId(l, 4)}.button`, sub(custom, 'button'), 'label', label, nextLabel)
  // FAQ: ticket support question; P48 answer.
  const faq = byId(doc.layout, FAQ_BLOCK[l])
  const support = byId(faq?.items, FAQ_SUPPORT[l])
  const [question, nextQuestion] = pair(direction, SUPPORT_QUESTION[l])
  setField(log, `${where}.faq.${FAQ_SUPPORT[l]}`, support, 'title', question, nextQuestion)
  const changes = byId(faq?.items, FAQ_CHANGES[l])
  const root = sub(sub(changes, 'body'), 'root')
  const paragraphs = Array.isArray(root?.children) ? root.children : []
  if (paragraphs.length !== 1)
    log.conflict(
      `${where}.faq.${FAQ_CHANGES[l]}`,
      `expected one paragraph, found ${paragraphs.length}`,
    )
  else {
    const [from, to] = pair(direction, [
      CHANGES_ANSWER[l].old.map(node),
      CHANGES_ANSWER[l].next.map(node),
    ])
    setField(log, `${where}.faq.${FAQ_CHANGES[l]}.body`, paragraphs[0] as Obj, 'children', from, to)
  }
  // Marketeer / Lawyer FAQ answer sentences (guarded, counted per page).
  doc = applySwaps(doc, SUPPORT_ANSWER_SENTENCE[l], direction, log, `${where}.faq`)
  if (!skipOutsideWork) editOutsideWorkAnswer(doc, l, direction, log, where)
  return doc
}

export function editWebsite(base: PageDoc, l: Locale, direction: Direction, log: EditLog): PageDoc {
  const doc = clone(base)
  const s = WEBSITE_STAGING[l]
  const card = byId(byId(doc.layout, s.block)?.cards, s.card)
  const row = byId(card?.features, s.row)
  const [text, next] = pair(direction, s.text)
  setField(log, `website.${l}.${s.block}.${s.card}.${s.row}`, row, 'text', text, next)
  return doc
}

const LOCALES: Locale[] = ['nl', 'en']
export const PRICELIST_V2_PLANS: readonly PagePlan[] = [
  ...LOCALES.map((locale): PagePlan => ({
    slug: 'prijzen',
    locale,
    edit: (doc, d, log) => editPrijzen(doc, locale, d, log),
    publishedProbe: (doc, log) => probePrijzenPublished(doc, locale, log),
  })),
  ...LOCALES.map((locale): PagePlan => ({
    slug: 'platform',
    locale,
    edit: (doc, d, log) => applySwaps(doc, PLATFORM_SWAPS[locale], d, log, `platform.${locale}`),
  })),
  ...LOCALES.map((locale): PagePlan => ({
    slug: 'website',
    locale,
    edit: (doc, d, log) => editWebsite(doc, locale, d, log),
  })),
]

export function runPricelistV2Content(args: {
  payload: Payload
  req?: PayloadRequest
  direction: Direction
}) {
  return runGuardedPageEdits({ ...args, tag: 'pricelist-v2-content', plans: PRICELIST_V2_PLANS })
}

/**
 * Re-creates the pricelist v2 drafts that the 9 Dec migration wrote and that were
 * discarded afterwards (12 Dec 2026: "revert to published" on /prijzen in the accp CMS).
 * Same plans, same guards, but meant to run on top of whatever is published by now:
 * every edit is convergent (a row that is gone, or a field that already holds the new
 * text, is left alone; a value that is neither the old nor the new text is a conflict and
 * skips that page, locale and all, with a warning). So a page whose draft still exists and
 * matches reads as "unchanged", a page without a draft gets a new draft, and a page edited
 * by hand is skipped. Drafts only, never publishes.
 */
export function runPricelistV2Redraft(args: { payload: Payload; req?: PayloadRequest }) {
  return runGuardedPageEdits({
    ...args,
    direction: 'up',
    tag: 'pricelist-v2-redraft',
    plans: PRICELIST_V2_PLANS,
  })
}
