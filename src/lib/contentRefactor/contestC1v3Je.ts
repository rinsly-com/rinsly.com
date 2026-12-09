/**
 * Contest C1 v3 je-redo (9 Dec 2026): guarded u/uw -> je/jouw swaps on the NL contest pages
 * (landing prijsvraag, terms prijsvraag-actievoorwaarden, privacy prijsvraag-privacy).
 * Data: contestC1v3JeEdits.ts. Same runner as the other content migrations: drafts only, every
 * swap names the exact text it replaces and how often, a page with a conflict is skipped as a
 * whole, a second run is a no-op, and down() has the F1 published-page check.
 */
import type { Payload, PayloadRequest } from 'payload'

import { CONTEST_C1V3_JE_SWAPS, type JeSlug } from './contestC1v3JeEdits'
import { type Direction, type PagePlan, type Swap, applySwaps, countText, runGuardedPageEdits } from './textSwaps'
import type { PageDoc } from './pages'

/**
 * Published check for down() (Code Review thread 4860680849 / Security Low). The default check
 * replays up() and reads any conflict as "not migrated". Here a published je page with one swapped
 * sentence edited by hand would then let down() write the u text back into a newer draft.
 *
 * The hook is set on every je plan that has swaps: the three NL pages (je-redo, plus the prize
 * and buy-out swaps) and the EN landing and terms (prize swap; terms also the buy-out and signing
 * swaps).
 *
 * So judge per swap, from what is still on the published page:
 * - the u text (`from`) is still there: this swap is not migrated;
 * - otherwise the je text (`to`) is there, or neither text is there (the sentence was edited by
 *   hand): this swap does not show the old text.
 * The published page holds the migrated text when no swap still has its u text AND at least one
 * swap's je text is still there. A page with neither (every swapped sentence removed by hand, or an
 * empty page) counts as not migrated, so down() reverts (Security Low on a50bb1f). A page without
 * swaps (only EN privacy) uses the default check.
 */
export function jePublishedHoldsMigrated(published: PageDoc, swaps: readonly Swap[]): boolean {
  if (swaps.length === 0) return false
  const noOldText = swaps.every((swap) => countText(published, swap.from) === 0)
  const someNewText = swaps.some((swap) => countText(published, swap.to) > 0)
  return noOldText && someNewText
}

export const CONTEST_C1V3_JE_PLANS: readonly PagePlan[] = (
  ['prijsvraag', 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy'] as const satisfies readonly JeSlug[]
).flatMap((slug) =>
  (['nl', 'en'] as const).map(
    (locale) =>
      ({
        slug,
        locale,
        edit: (doc, direction, log) =>
          applySwaps(doc, CONTEST_C1V3_JE_SWAPS[slug][locale], direction, log, `${slug}.${locale}`),
        ...(CONTEST_C1V3_JE_SWAPS[slug][locale].length > 0
          ? {
              publishedHoldsMigrated: (published: PageDoc) =>
                jePublishedHoldsMigrated(published, CONTEST_C1V3_JE_SWAPS[slug][locale]),
            }
          : {}),
      }) satisfies PagePlan,
  ),
)

export function runContestC1v3Je(args: {
  payload: Payload
  req?: PayloadRequest
  direction: Direction
}) {
  return runGuardedPageEdits({ ...args, tag: 'contest-c1v3-je', plans: CONTEST_C1V3_JE_PLANS })
}
