/**
 * Yaron, 13 Dec 2026 01:11: "remove most eyebrows. Only when they are absolutely needed (which is
 * almost never)". This blanks the small label above a heading (and the step/door labels and
 * "Hoe het werkt" lines that read the same way) on the pages that are not legal pages, in NL and EN.
 *
 * What is blanked: 64 fields (32 per language) on home, partnerprogramma, platform, prijzen,
 * website, over and contact, taken from Marketeer's inventory
 * (Marketing/homepage-review-triage-2026-12-13.md, section 4.3, routes "B1" and "B2 first").
 * What is not: the legal pages (/privacy, /voorwaarden), the prijsvraag hero eyebrow (the H1 alone
 * does not say it is a contest), and the 14 fields that are already on the content-endpoint
 * allowlist (prijzen hero, over details, the Woerden page), which Marketeer blanks through the endpoint.
 *
 * Besides the blanking, the two partnerprogramma FAQ headings move from "Eerlijk antwoord" /
 * "Straight answers" to "Veelgestelde vragen" / "FAQ": their eyebrow was the only place that said
 * it is a FAQ (plan E23, E32).
 *
 * Same rules as the other guarded page migrations (textSwaps.ts):
 *  - Drafts only. Never publishes. Yaron publishes in the admin.
 *  - A field is blanked only while it still holds the text it had on accp on 13 Dec 2026. A field that
 *    is already empty, or whose row is gone, is done. A field someone reworded since is a conflict and
 *    the whole page + locale is skipped and logged, so nobody's later edit is overwritten.
 *  - Reads the latest draft first (composes with an existing draft), idempotent, down() does nothing.
 */
import type { Payload, PayloadRequest } from 'payload'

import { byId, EditLog, type Json, type Obj } from './edit'
import type { Locale, PageDoc } from './pages'
import { type Direction, type PagePlan, runGuardedPageEdits } from './textSwaps'

export type EyebrowField = {
  slug: string
  locale: Locale
  /** Layout block id. */
  block: string
  /** Keys below the block; an array is followed by the id of its row, e.g. ['doors', '<row id>', 'label']. */
  path: string[]
  /** The text the field holds on accp (13 Dec 2026). Blanked only while it still reads exactly this. */
  was: string
}

export type TitleSwap = {
  slug: string
  locale: Locale
  block: string
  path: string[]
  from: string
  to: string
}

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const EYEBROW_FIELDS: readonly EyebrowField[] = [
  // home nl (8)
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-doors', path: ['doors', 'v5-20261127-nl-home-door-1', 'howLine'], was: 'Hoe het werkt' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-doors', path: ['doors', 'v5-20261127-nl-home-door-1', 'label'], was: 'Deur 1' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-doors', path: ['doors', 'v5-20261127-nl-home-door-2', 'howLine'], was: 'Hoe het werkt' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-doors', path: ['doors', 'v5-20261127-nl-home-door-2', 'label'], was: 'Deur 2' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-hero', path: ['eyebrow'], was: 'Bouw en hosting van websites, voor ontwerpstudio’s en bedrijven' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-steps', path: ['steps', 'v5-20261127-nl-home-step-1', 'label'], was: 'Stap 1' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-steps', path: ['steps', 'v5-20261127-nl-home-step-2', 'label'], was: 'Stap 2' },
  { slug: 'home', locale: 'nl', block: 'v5-20261127-nl-home-steps', path: ['steps', 'v5-20261127-nl-home-step-3', 'label'], was: 'Stap 3' },
  // home en (8)
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-doors', path: ['doors', 'v5-20261127-en-home-door-1', 'howLine'], was: 'How it works' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-doors', path: ['doors', 'v5-20261127-en-home-door-1', 'label'], was: 'Door 1' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-doors', path: ['doors', 'v5-20261127-en-home-door-2', 'howLine'], was: 'How it works' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-doors', path: ['doors', 'v5-20261127-en-home-door-2', 'label'], was: 'Door 2' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-hero', path: ['eyebrow'], was: 'Website build and hosting, for design studios and businesses' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-steps', path: ['steps', 'v5-20261127-en-home-step-1', 'label'], was: 'Step 1' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-steps', path: ['steps', 'v5-20261127-en-home-step-2', 'label'], was: 'Step 2' },
  { slug: 'home', locale: 'en', block: 'v5-20261127-en-home-steps', path: ['steps', 'v5-20261127-en-home-step-3', 'label'], was: 'Step 3' },
  // partnerprogramma nl (9)
  { slug: 'partnerprogramma', locale: 'nl', block: '6b087147bb5dd40a0f68afed', path: ['eyebrow'], was: 'Rekenen' },
  { slug: 'partnerprogramma', locale: 'nl', block: '6b087147bb5dd40a0f68afef', path: ['eyebrow'], was: 'Twee routes' },
  { slug: 'partnerprogramma', locale: 'nl', block: '6b087147bb5dd40a0f68aff6', path: ['header', 'eyebrow'], was: 'Veelgestelde vragen' },
  { slug: 'partnerprogramma', locale: 'nl', block: 'v5-20261127-nl-partner-hero', path: ['eyebrow'], was: 'Voor ontwerpstudio’s' },
  { slug: 'partnerprogramma', locale: 'nl', block: 'v5-20261127-nl-partner-ladder', path: ['eyebrow'], was: 'Omzetaandeel' },
  { slug: 'partnerprogramma', locale: 'nl', block: 'v5-20261127-nl-partner-steps', path: ['eyebrow'], was: 'Hoe het werkt' },
  { slug: 'partnerprogramma', locale: 'nl', block: 'v5-20261127-nl-partner-steps', path: ['steps', 'v5-20261127-nl-partner-step-1', 'label'], was: 'Stap 1' },
  { slug: 'partnerprogramma', locale: 'nl', block: 'v5-20261127-nl-partner-steps', path: ['steps', 'v5-20261127-nl-partner-step-2', 'label'], was: 'Stap 2' },
  { slug: 'partnerprogramma', locale: 'nl', block: 'v5-20261127-nl-partner-steps', path: ['steps', 'v5-20261127-nl-partner-step-3', 'label'], was: 'Stap 3' },
  // partnerprogramma en (9)
  { slug: 'partnerprogramma', locale: 'en', block: '6b08714bbb5dd40a0f68b027', path: ['eyebrow'], was: 'Do the maths' },
  { slug: 'partnerprogramma', locale: 'en', block: '6b08714bbb5dd40a0f68b029', path: ['eyebrow'], was: 'Two routes' },
  { slug: 'partnerprogramma', locale: 'en', block: '6b08714bbb5dd40a0f68b030', path: ['header', 'eyebrow'], was: 'FAQ' },
  { slug: 'partnerprogramma', locale: 'en', block: 'v5-20261127-en-partner-hero', path: ['eyebrow'], was: 'For design studios' },
  { slug: 'partnerprogramma', locale: 'en', block: 'v5-20261127-en-partner-ladder', path: ['eyebrow'], was: 'Revenue share' },
  { slug: 'partnerprogramma', locale: 'en', block: 'v5-20261127-en-partner-steps', path: ['eyebrow'], was: 'How it works' },
  { slug: 'partnerprogramma', locale: 'en', block: 'v5-20261127-en-partner-steps', path: ['steps', 'v5-20261127-en-partner-step-1', 'label'], was: 'Step 1' },
  { slug: 'partnerprogramma', locale: 'en', block: 'v5-20261127-en-partner-steps', path: ['steps', 'v5-20261127-en-partner-step-2', 'label'], was: 'Step 2' },
  { slug: 'partnerprogramma', locale: 'en', block: 'v5-20261127-en-partner-steps', path: ['steps', 'v5-20261127-en-partner-step-3', 'label'], was: 'Step 3' },
  // platform nl (5)
  { slug: 'platform', locale: 'nl', block: '6b087159bb5dd40a0f68b032', path: ['header', 'eyebrow'], was: 'Het platform' },
  { slug: 'platform', locale: 'nl', block: '6b087159bb5dd40a0f68b03f', path: ['header', 'eyebrow'], was: 'De stack' },
  { slug: 'platform', locale: 'nl', block: '6b087159bb5dd40a0f68b040', path: ['eyebrow'], was: 'Al onze sites' },
  { slug: 'platform', locale: 'nl', block: '6b087159bb5dd40a0f68b047', path: ['header', 'eyebrow'], was: 'Goed om te weten' },
  { slug: 'platform', locale: 'nl', block: '6b087159bb5dd40a0f68b048', path: ['eyebrow'], was: 'Meten' },
  // platform en (5)
  { slug: 'platform', locale: 'en', block: '6b08715bbb5dd40a0f68b049', path: ['header', 'eyebrow'], was: 'The platform' },
  { slug: 'platform', locale: 'en', block: '6b08715bbb5dd40a0f68b056', path: ['header', 'eyebrow'], was: 'The stack' },
  { slug: 'platform', locale: 'en', block: '6b08715bbb5dd40a0f68b057', path: ['eyebrow'], was: 'Every site' },
  { slug: 'platform', locale: 'en', block: '6b08715bbb5dd40a0f68b05e', path: ['header', 'eyebrow'], was: 'Good to know' },
  { slug: 'platform', locale: 'en', block: '6b08715bbb5dd40a0f68b05f', path: ['eyebrow'], was: 'Measure' },
  // prijzen nl (2)
  { slug: 'prijzen', locale: 'nl', block: '6b087164bb5dd40a0f68b089', path: ['header', 'eyebrow'], was: 'Veelgestelde vragen' },
  { slug: 'prijzen', locale: 'nl', block: 'v5-20261127-nl-prijzen-showcase', path: ['eyebrow'], was: 'Wat de klant betaalt' },
  // prijzen en (2)
  { slug: 'prijzen', locale: 'en', block: '6b087167bb5dd40a0f68b0b4', path: ['header', 'eyebrow'], was: 'FAQ' },
  { slug: 'prijzen', locale: 'en', block: 'v5-20261127-en-prijzen-showcase', path: ['eyebrow'], was: 'What the client pays' },
  // website nl (4)
  { slug: 'website', locale: 'nl', block: '6b087172bb5dd40a0f68b0b7', path: ['header', 'eyebrow'], was: 'Direct bij Rinsly' },
  { slug: 'website', locale: 'nl', block: '6b087172bb5dd40a0f68b0c1', path: ['header', 'eyebrow'], was: 'Wat u krijgt' },
  { slug: 'website', locale: 'nl', block: '6b087172bb5dd40a0f68b0c2', path: ['header', 'eyebrow'], was: 'Hoe het gaat' },
  { slug: 'website', locale: 'nl', block: '6b087172bb5dd40a0f68b0c6', path: ['eyebrow'], was: 'Aan de slag' },
  // website en (4)
  { slug: 'website', locale: 'en', block: '6b087175bb5dd40a0f68b0c8', path: ['header', 'eyebrow'], was: 'Directly from Rinsly' },
  { slug: 'website', locale: 'en', block: '6b087175bb5dd40a0f68b0d2', path: ['header', 'eyebrow'], was: 'What you get' },
  { slug: 'website', locale: 'en', block: '6b087175bb5dd40a0f68b0d3', path: ['header', 'eyebrow'], was: 'How it goes' },
  { slug: 'website', locale: 'en', block: '6b087175bb5dd40a0f68b0d7', path: ['eyebrow'], was: 'Get started' },
  // over nl (2)
  { slug: 'over', locale: 'nl', block: '6b087189bb5dd40a0f68b0f0', path: ['header', 'eyebrow'], was: 'Over Rinsly' },
  { slug: 'over', locale: 'nl', block: '6b087189bb5dd40a0f68b0f1', path: ['header', 'eyebrow'], was: 'Hoe we werken' },
  // over en (2)
  { slug: 'over', locale: 'en', block: '6b08718bbb5dd40a0f68b0fb', path: ['header', 'eyebrow'], was: 'About Rinsly' },
  { slug: 'over', locale: 'en', block: '6b08718bbb5dd40a0f68b0fc', path: ['header', 'eyebrow'], was: 'How we work' },
  // contact nl (2)
  { slug: 'contact', locale: 'nl', block: '6b087194bb5dd40a0f68b106', path: ['header', 'eyebrow'], was: 'Contact' },
  { slug: 'contact', locale: 'nl', block: '6b087194bb5dd40a0f68b10a', path: ['header', 'eyebrow'], was: 'Stuur een bericht' },
  // contact en (2)
  { slug: 'contact', locale: 'en', block: '6b087195bb5dd40a0f68b10b', path: ['header', 'eyebrow'], was: 'Contact' },
  { slug: 'contact', locale: 'en', block: '6b087195bb5dd40a0f68b10f', path: ['header', 'eyebrow'], was: 'Send a message' },
]

export const TITLE_SWAPS: readonly TitleSwap[] = [
  { slug: 'partnerprogramma', locale: 'nl', block: '6b087147bb5dd40a0f68aff6', path: ['header', 'title'], from: 'Eerlijk antwoord', to: 'Veelgestelde vragen' },
  { slug: 'partnerprogramma', locale: 'en', block: '6b08714bbb5dd40a0f68b030', path: ['header', 'title'], from: 'Straight answers', to: 'FAQ' },
]

/** The object that holds the last key of `path`, or undefined when the block or a row on the way is gone. */
function holderOf(doc: PageDoc, block: string, path: string[]): Obj | undefined {
  let current: Obj | undefined = byId(doc.layout, block)
  for (let i = 0; current && i < path.length - 1; i++) {
    const next: Json | undefined = current[path[i]]
    if (Array.isArray(next)) {
      i += 1
      current = byId(next, path[i])
    } else {
      current = isObj(next) ? next : undefined
    }
  }
  return current
}

const preview = (value: unknown): string => JSON.stringify(value ?? null).slice(0, 80)

/** Blank every listed eyebrow of one page + locale, and swap its FAQ heading. Pure; logs every change and conflict. */
export function removeEyebrows(
  base: PageDoc,
  direction: Direction,
  log: EditLog,
  fields: readonly EyebrowField[],
  swaps: readonly TitleSwap[] = [],
): PageDoc {
  const doc = JSON.parse(JSON.stringify(base)) as PageDoc
  if (direction === 'down') return doc // drafts only, nothing to undo here
  for (const field of fields) {
    const where = `${field.slug}.${field.locale}.${field.block}.${field.path.join('.')}`
    const holder = holderOf(doc, field.block, field.path)
    const key = field.path[field.path.length - 1]
    const current = holder?.[key]
    if (!holder || current === undefined || current === null || current === '') continue // gone or already empty: done
    if (current === field.was) {
      holder[key] = ''
      log.apply(where)
    } else {
      log.conflict(where, `expected ${preview(field.was)}, found ${preview(current)}`)
    }
  }
  for (const swap of swaps) {
    const where = `${swap.slug}.${swap.locale}.${swap.block}.${swap.path.join('.')}`
    const holder = holderOf(doc, swap.block, swap.path)
    const key = swap.path[swap.path.length - 1]
    const current = holder?.[key]
    if (!holder || current === swap.to) continue
    if (current === swap.from) {
      holder[key] = swap.to
      log.apply(where)
    } else {
      log.conflict(where, `expected ${preview(swap.from)}, found ${preview(current)}`)
    }
  }
  return doc
}

const LOCALES: Locale[] = ['nl', 'en']

/** One plan per page + locale that has fields to blank. */
export const EYEBROW_PLANS: readonly PagePlan[] = [
  ...new Set(EYEBROW_FIELDS.map((f) => f.slug)),
].flatMap((slug) =>
  LOCALES.map((locale) => ({
    slug,
    locale,
    edit: (doc: PageDoc, direction: Direction, log: EditLog) =>
      removeEyebrows(
        doc,
        direction,
        log,
        EYEBROW_FIELDS.filter((f) => f.slug === slug && f.locale === locale),
        TITLE_SWAPS.filter((s) => s.slug === slug && s.locale === locale),
      ),
  })),
)

/** Drafts only, never publishes; reads the latest draft first, so it composes with an existing one. */
export function runEyebrowRemoval(args: { payload: Payload; req?: PayloadRequest }) {
  return runGuardedPageEdits({
    ...args,
    direction: 'up',
    tag: 'eyebrow-removal',
    plans: EYEBROW_PLANS,
  })
}
