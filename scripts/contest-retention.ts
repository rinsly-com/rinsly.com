/**
 * D7 retention runner for 'Ouderwetste website van Woerden' entries (BD-20).
 *
 *   pnpm payload run scripts/contest-retention.ts
 *       → dry run, using CONTEST_ANNOUNCED_AT (2027-05-07, firm;
 *         cutoff 2027-08-07). Prints the cutoff and how many rows would go.
 *         Writes nothing.
 *   CONTEST_WOERDEN_ANNOUNCED_AT=2027-05-07 pnpm payload run scripts/contest-retention.ts
 *       → same, with an explicit date (overrides the config default).
 *   ... scripts/contest-retention.ts --apply
 *       → deletes the non-winning rows of this action once the cutoff
 *         (announcement + 3 months) has passed. Winners are kept.
 *
 * Off by default in every sense: no schedule, no cron, no Worker trigger. With
 * NODE_ENV=production the Payload CLI talks to the REMOTE accp D1; an --apply
 * run there additionally needs CONTEST_RETENTION_CONFIRM=delete-non-winners
 * and is a people step (PR "setup steps"), never run by a bot.
 *
 * Output has counts and numeric ids only, never names, e-mail or KvK numbers.
 * Also clears ipHash on rows older than 24 h (rate-limit data, Security L1).
 * A calendar reminder for 2027-08-07 is a follow-up (not this script).
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { CONTEST_ANNOUNCED_AT } from '../src/lib/contestSlugs'
import { CONTEST_RATE_WINDOW_MS, CONTEST_WOERDEN_KEY } from '../src/lib/contestWoerden'
import {
  chunkIds,
  parseAnnouncedAt,
  planContestRetention,
  planExpiredUnverified,
  planExpiredVerifyHashes,
  type RetentionRow,
} from '../src/lib/contestRetention'

const apply = process.argv.includes('--apply')
const remote = process.env.NODE_ENV === 'production'

const announcedAt =
  parseAnnouncedAt(process.env.CONTEST_WOERDEN_ANNOUNCED_AT) ??
  parseAnnouncedAt(CONTEST_ANNOUNCED_AT)
if (apply && remote && process.env.CONTEST_RETENTION_CONFIRM !== 'delete-non-winners') {
  console.error(
    '[contest-retention] refusing --apply against remote D1 without CONTEST_RETENTION_CONFIRM=delete-non-winners',
  )
  process.exit(2)
}

const payload = await getPayload({ config })
const found = await payload.find({
  collection: 'actie-inzendingen',
  where: { actie: { equals: CONTEST_WOERDEN_KEY } },
  limit: 0,
  pagination: false,
  depth: 0,
  overrideAccess: true,
  select: {
    winner: true,
    createdAt: true,
    ipHash: true,
    verifiedAt: true,
    verifyExpiresAt: true,
    verifyTokenHash: true,
  },
})
const rows: RetentionRow[] = found.docs.map((doc) => ({
  id: doc.id,
  winner: doc.winner,
  createdAt: doc.createdAt,
  ipHash: doc.ipHash,
  verifiedAt: doc.verifiedAt,
  verifyExpiresAt: doc.verifyExpiresAt,
  verifyTokenHash: doc.verifyTokenHash,
}))
const now = new Date()
const plan = planContestRetention(rows, announcedAt, now)
const expiredPending = planExpiredUnverified(rows, now)
const expiredHashes = planExpiredVerifyHashes(rows, now)
const staleHashIds = rows
  .filter(
    (row) =>
      Boolean(row.ipHash) &&
      row.createdAt &&
      Date.parse(row.createdAt) <= now.getTime() - CONTEST_RATE_WINDOW_MS,
  )
  .map((row) => row.id)

console.log(
  JSON.stringify({
    mode: apply ? 'apply' : 'dry-run',
    target: remote ? 'remote' : 'local',
    rows: rows.length,
    ...plan,
    idCount: plan.ids.length,
    ids: plan.ids,
    staleIpHashCount: staleHashIds.length,
    staleIpHashIds: staleHashIds,
    expiredPendingCount: expiredPending.ids.length,
    expiredPendingIds: expiredPending.ids,
    expiredVerifyHashCount: expiredHashes.ids.length,
    expiredVerifyHashIds: expiredHashes.ids,
  }),
)

if (apply && expiredPending.ids.length > 0) {
  let deletedPending = 0
  let pendingErrors = 0
  for (const ids of chunkIds(expiredPending.ids)) {
    const result = await payload.delete({
      collection: 'actie-inzendingen',
      where: { and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { id: { in: ids } }] },
      overrideAccess: true,
    })
    deletedPending += result.docs.length
    pendingErrors += result.errors.length
  }
  console.log(JSON.stringify({ deletedPending, pendingErrors }))
}

if (apply && expiredHashes.ids.length > 0) {
  let clearedTokens = 0
  for (const ids of chunkIds(expiredHashes.ids)) {
    const result = await payload.update({
      collection: 'actie-inzendingen',
      where: { and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { id: { in: ids } }] },
      data: { verifyTokenHash: null, verifyExpiresAt: null },
      overrideAccess: true,
    })
    clearedTokens += result.docs.length
  }
  console.log(JSON.stringify({ clearedVerifyHashes: clearedTokens }))
}

if (apply && staleHashIds.length > 0) {
  let cleared = 0
  for (const ids of chunkIds(staleHashIds)) {
    const result = await payload.update({
      collection: 'actie-inzendingen',
      where: { and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { id: { in: ids } }] },
      data: { ipHash: null },
      overrideAccess: true,
    })
    cleared += result.docs.length
  }
  console.log(JSON.stringify({ clearedIpHashes: cleared }))
}

if (apply && plan.due && plan.ids.length > 0) {
  let deleted = 0
  let errors = 0
  // Delete by the planner's ids (includes winner=null) in chunks under D1's
  // 100-parameter limit (Security L5).
  for (const ids of chunkIds(plan.ids)) {
    const result = await payload.delete({
      collection: 'actie-inzendingen',
      where: { and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { id: { in: ids } }] },
      overrideAccess: true,
    })
    deleted += result.docs.length
    errors += result.errors.length
  }
  console.log(JSON.stringify({ deleted, errors }))
}
process.exit(0)
