/**
 * Contest Woerden: privacy page, the terms' personal-data paragraph and the start date aligned to
 * the 13 Dec form and to "signups open right away" (Lawyer draft privacy-align-2026-12-13.md;
 * Yaron 13 Dec 01:49). Data: contestPrivacyAlignEdits.ts.
 *
 * - prijsvraag-privacy NL/EN: the paragraphs "Welke gegevens / What we collect", "Doel / Purpose",
 *   "Grondslag / Legal basis", "Bewaartermijn / Retention" and "Je rechten / Your rights" (no more
 *   business name, contact person or note; abuse/spam log and Turnstile named).
 * - prijsvraag-actievoorwaarden NL/EN: "Inzendingen open: vanaf de publicatie van de pagina van
 *   deze prijsvraag" and the personal-data paragraph.
 * - prijsvraag NL/EN: "Inzendingen open: vanaf de publicatie van deze pagina" and the (no longer
 *   shown) notYetOpen message without the 12 Jan date.
 *
 * Same guarded runner as the other content migrations: drafts only (never publishes), a page with
 * any conflict (old text not found exactly as expected, e.g. a hand edit) is skipped as a whole and
 * logged, and a second run is a no-op. There is deliberately no down(): rolling back the schema
 * must not put the outdated privacy text back into a newer draft.
 */
import type { Payload, PayloadRequest } from 'payload'

import { CONTEST_PRIVACY_ALIGN_SWAPS, type AlignSlug } from './contestPrivacyAlignEdits'
import { type PagePlan, type Swap, applySwaps, countText, runGuardedPageEdits } from './textSwaps'
import type { PageDoc } from './pages'

/**
 * Two swaps only append sentences (Bewaartermijn / Retention), so their new text contains the old
 * one. applySwaps would read a second run as "old and new both present" (conflict). Such an
 * append-only swap counts as done when its new text is already there the expected number of times.
 */
export function pendingSwaps(doc: PageDoc, swaps: readonly Swap[]): readonly Swap[] {
  return swaps.filter((s) => !(s.to.includes(s.from) && countText(doc, s.to) === s.count))
}

export const CONTEST_PRIVACY_ALIGN_PLANS: readonly PagePlan[] = (
  ['prijsvraag', 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy'] as const satisfies readonly AlignSlug[]
).flatMap((slug) =>
  (['nl', 'en'] as const).map(
    (locale) =>
      ({
        slug,
        locale,
        edit: (doc, direction, log) =>
          applySwaps(doc, pendingSwaps(doc, CONTEST_PRIVACY_ALIGN_SWAPS[slug][locale]), direction, log, `${slug}.${locale}`),
      }) satisfies PagePlan,
  ),
)

/** Up only. Drafts only. */
export function runContestPrivacyAlign(args: { payload: Payload; req?: PayloadRequest }) {
  return runGuardedPageEdits({ ...args, direction: 'up', tag: 'contest-privacy-align', plans: CONTEST_PRIVACY_ALIGN_PLANS })
}
