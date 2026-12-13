/**
 * Drafts-only content step for the contest entry form v1213 (form spec 13 Dec 2026, Lawyer GO
 * 13 Dec). Runs after the schema migration 20261213_010000_contest_form_v1213 and writes the new
 * contestEntry block copy (CONTEST_FORM_V1213_COPY) into a new DRAFT of the landing page
 * (prijsvraag), NL and EN. Same runner as the other content migrations (runGuardedPageEdits):
 * never publishes, a second run is a no-op, and down() has the published-page check.
 *
 * Per field:
 * - NEW fields (placeholders, KvK helper, boxes.*, privacyLine*, errors.*, share.buttonLabel,
 *   share.shareText): written when empty. A different non-empty value is a conflict and the page
 *   is skipped as a whole (someone filled it by hand; never overwritten).
 * - CHANGED fields (labels.kvkNummer/website, submitLabel, share.title/text): replaced only when the
 *   current text is one of the known earlier texts (seed, u-form, je-form) or empty. Any other text
 *   was edited by hand and is kept as is; the run logs it (KEPT) instead of skipping the page, so the
 *   new required fields still arrive.
 * - Unchanged fields (labels.email, copyLabel, copiedLabel, everything else) are not touched.
 *
 * DO NOT PUBLISH the drafts here: publishing needs Yaron's OK, together with the contest go-live.
 */
import type { Payload, PayloadRequest } from 'payload'

import { CONTEST_FORM_V1213_COPY, type ContestFormLocale } from '../contestFormCopy'
import type { EditLog } from './edit'
import type { PageDoc } from './pages'
import { type Direction, type GuardedReport, type PagePlan, runGuardedPageEdits } from './textSwaps'

type Obj = Record<string, unknown>
type Path = readonly [string] | readonly [string, string]

const isObj = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Fields that did not exist before v1213. */
export const V1213_NEW_FIELDS: readonly Path[] = [
  ['labels', 'emailPlaceholder'],
  ['labels', 'kvkNummerPlaceholder'],
  ['labels', 'kvkNummerHelper'],
  ['labels', 'websitePlaceholder'],
  ['boxes', 'terms'],
  ['boxes', 'termsLinkLabel'],
  ['boxes', 'publicity'],
  ['boxes', 'publicityLinkLabel'],
  ['privacyLine'],
  ['privacyLineLinkLabel'],
  ['errors', 'emailRequired'],
  ['errors', 'emailInvalid'],
  ['errors', 'kvkRequired'],
  ['errors', 'kvkFormat'],
  ['errors', 'websiteRequired'],
  ['errors', 'websiteInvalid'],
  ['errors', 'termsRequired'],
  ['errors', 'publicityRequired'],
  ['share', 'buttonLabel'],
  ['share', 'shareText'],
]

/** Existing fields whose text changes, with every earlier text they may hold (seed, u, je). */
export const V1213_CHANGED_FIELDS: Record<ContestFormLocale, ReadonlyArray<{ path: Path; earlier: readonly string[] }>> = {
  nl: [
    { path: ['labels', 'website'], earlier: ['Website URL', 'Website-adres', 'Website-URL'] },
    { path: ['submitLabel'], earlier: ['Inzenden'] },
    {
      path: ['share', 'title'],
      earlier: ['Kent u een bedrijf dat in aanmerking komt?', 'Ken je een bedrijf dat in aanmerking komt?'],
    },
    {
      path: ['share', 'text'],
      earlier: [
        'Kent u een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart uw tip niet en neemt zelf geen contact op.',
        'Ken je een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart je tip niet en neemt zelf geen contact op.',
      ],
    },
  ],
  en: [
    {
      path: ['labels', 'kvkNummer'],
      earlier: ['Chamber of Commerce (KvK) number / Dutch Commercial Register (Handelsregister)'],
    },
    { path: ['labels', 'website'], earlier: ['Website URL'] },
    { path: ['submitLabel'], earlier: ['Submit'] },
    { path: ['share', 'title'], earlier: ['Know a business that may qualify?'] },
    {
      path: ['share', 'text'],
      earlier: [
        'Know a business whose website may qualify? Send the link to this page yourself. Rinsly does not store your tip and will not make contact.',
      ],
    },
  ],
}

function getAt(block: Obj, path: Path): unknown {
  if (path.length === 1) return block[path[0]]
  const group = block[path[0]]
  return isObj(group) ? group[path[1]] : undefined
}

function setAt(block: Obj, path: Path, value: string | null): void {
  if (path.length === 1) {
    block[path[0]] = value
    return
  }
  const group = isObj(block[path[0]]) ? { ...(block[path[0]] as Obj) } : {}
  group[path[1]] = value
  block[path[0]] = group
}

function copyAt(locale: ContestFormLocale, path: Path): string {
  const value = getAt(CONTEST_FORM_V1213_COPY[locale], path)
  if (typeof value !== 'string') throw new Error(`contest form v1213: no copy for ${path.join('.')}`)
  return value
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === ''

/** Fields kept because they were edited by hand (logged by the run, not a conflict). */
export type KeptNote = { where: string; field: string }

/**
 * Pure edit of one locale of the landing page. Exported for the unit tests.
 */
export function editContestFormV1213(
  doc: PageDoc,
  locale: ContestFormLocale,
  direction: Direction,
  log: EditLog,
  kept: KeptNote[] = [],
): PageDoc {
  const where = `prijsvraag.${locale}.contestEntry`
  const index = doc.layout.findIndex((row) => isObj(row) && row['blockType'] === 'contestEntry')
  if (index === -1) {
    log.conflict(where, 'no contestEntry block on the page')
    return doc
  }
  const block: Obj = { ...(doc.layout[index] as unknown as Obj) }
  for (const path of V1213_NEW_FIELDS) {
    const field = path.join('.')
    const current = getAt(block, path)
    const target = copyAt(locale, path)
    if (direction === 'up') {
      if (current === target) continue
      if (!isEmpty(current)) {
        log.conflict(`${where}.${field}`, 'already holds a different text, not overwritten')
        continue
      }
      setAt(block, path, target)
      log.apply(`${where}.${field}`)
    } else if (current === target) {
      setAt(block, path, null)
      log.apply(`${where}.${field}`)
    }
  }
  for (const { path, earlier } of V1213_CHANGED_FIELDS[locale]) {
    const field = path.join('.')
    const current = getAt(block, path)
    const target = copyAt(locale, path)
    if (direction === 'up') {
      if (current === target) continue
      if (isEmpty(current) || (typeof current === 'string' && earlier.includes(current))) {
        setAt(block, path, target)
        log.apply(`${where}.${field}`)
      } else {
        kept.push({ where, field })
      }
    } else if (current === target) {
      // Back to the latest earlier text (the je form for NL).
      setAt(block, path, earlier[earlier.length - 1] ?? null)
      log.apply(`${where}.${field}`)
    }
  }
  const layout = [...doc.layout]
  layout[index] = block as unknown as PageDoc['layout'][number]
  return { ...doc, layout }
}

export const CONTEST_FORM_V1213_PLANS = (kept: KeptNote[]): readonly PagePlan[] =>
  (['nl', 'en'] as const).map(
    (locale) =>
      ({
        slug: 'prijsvraag',
        locale,
        edit: (doc, direction, log) => editContestFormV1213(doc, locale, direction, log, kept),
        // Published check on down(): only the new fields decide (a hand edit of a changed field
        // later must not read as "not migrated").
        publishedHoldsMigrated: (published: PageDoc) => {
          const row = published.layout.find((r) => isObj(r) && r['blockType'] === 'contestEntry')
          if (!isObj(row)) return false
          return V1213_NEW_FIELDS.every((path) => getAt(row, path) === copyAt(locale, path))
        },
      }) satisfies PagePlan,
  )

export async function runContestFormV1213(args: {
  payload: Payload
  req?: PayloadRequest
  direction: Direction
}): Promise<GuardedReport> {
  const kept: KeptNote[] = []
  const report = await runGuardedPageEdits({
    ...args,
    tag: 'contest-form-v1213',
    plans: CONTEST_FORM_V1213_PLANS(kept),
  })
  for (const note of kept) {
    args.payload.logger.warn(
      `[contest-form-v1213 ${args.direction}] KEPT ${note.where}.${note.field}: edited by hand, left as is (set the 13 Dec text in the admin if wanted)`,
    )
  }
  return report
}
