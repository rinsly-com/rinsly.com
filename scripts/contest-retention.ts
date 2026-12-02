/**
 * D7 retention runner for 'Ouderwetste website van Woerden' entries (BD-20).
 *
 *   CONTEST_WOERDEN_ANNOUNCED_AT=2027-03-06 pnpm payload run scripts/contest-retention.ts
 *       → dry run: prints the cutoff and how many rows would go. Writes nothing.
 *   ... scripts/contest-retention.ts --apply
 *       → deletes the non-winning rows of this action once the cutoff
 *         (announcement + 3 months) has passed. Winners are kept.
 *
 * Off by default in every sense: no schedule, no cron, no Worker trigger. With
 * NODE_ENV=production the Payload CLI talks to the REMOTE accp D1; an --apply
 * run there additionally needs CONTEST_RETENTION_CONFIRM=delete-non-winners
 * and is a people step (PR "setup steps"), never run by a bot.
 *
 * Output has counts and ids only, never names, e-mail or KvK numbers.
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { CONTEST_WOERDEN_KEY } from '../src/lib/contestWoerden'
import {
  parseAnnouncedAt,
  planContestRetention,
  type RetentionRow,
} from '../src/lib/contestRetention'

const apply = process.argv.includes('--apply')
const remote = process.env.NODE_ENV === 'production'

const announcedAt = parseAnnouncedAt(process.env.CONTEST_WOERDEN_ANNOUNCED_AT)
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
  select: { winner: true, createdAt: true },
})
const rows: RetentionRow[] = found.docs.map((doc) => ({
  id: doc.id,
  winner: doc.winner,
  createdAt: doc.createdAt,
}))
const plan = planContestRetention(rows, announcedAt, new Date())

console.log(
  JSON.stringify({
    mode: apply ? 'apply' : 'dry-run',
    target: remote ? 'remote' : 'local',
    rows: rows.length,
    ...plan,
    ids: plan.ids.length,
  }),
)

if (apply && plan.due && plan.ids.length > 0) {
  const result = await payload.delete({
    collection: 'actie-inzendingen',
    where: {
      and: [
        { actie: { equals: CONTEST_WOERDEN_KEY } },
        { winner: { not_equals: true } },
        { id: { in: plan.ids } },
      ],
    },
    overrideAccess: true,
  })
  console.log(JSON.stringify({ deleted: result.docs.length, errors: result.errors.length }))
}
process.exit(0)
