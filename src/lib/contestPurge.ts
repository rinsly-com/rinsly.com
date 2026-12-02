import type { Payload, Where } from 'payload'

import { chunkIds } from './contestRetention'
import { CONTEST_WINDOW } from './contestSlugs'
import { CONTEST_RATE_WINDOW_MS, CONTEST_WOERDEN_KEY } from './contestWoerden'

/**
 * Re-checking deletes (Security L-3). The selection (a `find`) can go stale
 * while a purge runs: a pending row may be replaced (fresh token and expiry)
 * or verified in between. So every delete repeats the conditions in its own
 * `where`, next to the id list, and a row that no longer matches is kept.
 * Ids are chunked (D1's 100-parameter limit).
 */

const PAGE = 50
const MAX_ROUNDS = 200

/**
 * Pending rows whose confirm window has ended, as a where clause.
 *
 * `mailCapped` rows without a token (stored without a mail, so the entrant could not
 * confirm) are kept until the contest closes, so contact@ can still confirm them
 * by hand (Security L-1). From the close instant the normal rules apply again.
 */
export function expiredPendingWhere(now: Date): Where {
  const closed = now.getTime() >= new Date(CONTEST_WINDOW.closesAt).getTime()
  return {
    and: [
      { actie: { equals: CONTEST_WOERDEN_KEY } },
      { verifiedAt: { exists: false } },
      { verifyExpiresAt: { less_than_equal: now.toISOString() } },
      ...(closed
        ? []
        : [
            {
              // Kept only when nobody holds a link: a mailed row (live token)
              // is purged on time even if it was flagged (round 6, Bugbot).
              or: [
                { mailCapped: { equals: false } },
                { mailCapped: { exists: false } },
                { verifyTokenHash: { exists: true } },
              ],
            },
          ]),
    ],
  }
}

/** Submit-log rows older than the 24 h rate window. */
export function expiredAttemptsWhere(now: Date): Where {
  return {
    createdAt: { less_than: new Date(now.getTime() - CONTEST_RATE_WINDOW_MS).toISOString() },
  }
}

async function purge(
  payload: Pick<Payload, 'find' | 'delete'>,
  collection: 'actie-inzendingen' | 'actie-inzending-pogingen',
  base: Where,
  rounds = MAX_ROUNDS,
): Promise<{ deleted: number; errors: number }> {
  let deleted = 0
  let errors = 0
  for (let round = 0; round < rounds; round++) {
    const found = await payload.find({
      collection,
      where: base,
      limit: PAGE,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    const ids = found.docs.map((doc) => doc.id)
    if (ids.length === 0) break
    let progressed = 0
    for (const chunk of chunkIds(ids)) {
      // `base` is repeated here: a stale id that no longer matches is skipped.
      const result = await payload.delete({
        collection,
        where: { and: [base, { id: { in: chunk } }] },
        overrideAccess: true,
      })
      progressed += result.docs.length
      deleted += result.docs.length
      errors += result.errors.length
    }
    if (progressed === 0) break
  }
  return { deleted, errors }
}

export function purgeExpiredPending(payload: Pick<Payload, 'find' | 'delete'>, now: Date) {
  return purge(payload, 'actie-inzendingen', expiredPendingWhere(now))
}

export function purgeExpiredAttempts(payload: Pick<Payload, 'find' | 'delete'>, now: Date) {
  return purge(payload, 'actie-inzending-pogingen', expiredAttemptsWhere(now))
}
