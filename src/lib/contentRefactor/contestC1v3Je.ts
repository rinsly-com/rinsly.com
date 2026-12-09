/**
 * Contest C1 v3 je-redo (9 Dec 2026): guarded u/uw -> je/jouw swaps on the NL contest pages
 * (landing prijsvraag, terms prijsvraag-actievoorwaarden, privacy prijsvraag-privacy).
 * Data: contestC1v3JeEdits.ts. Same runner as the other content migrations: drafts only, every
 * swap names the exact text it replaces and how often, a page with a conflict is skipped as a
 * whole, a second run is a no-op, and down() has the F1 published-page check.
 */
import type { Payload, PayloadRequest } from 'payload'

import { CONTEST_C1V3_JE_SWAPS, type JeSlug } from './contestC1v3JeEdits'
import { type Direction, type PagePlan, applySwaps, runGuardedPageEdits } from './textSwaps'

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
