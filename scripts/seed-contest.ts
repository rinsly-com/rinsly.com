/**
 * Seed the three Woerden contest CMS pages as drafts. See seed-contestPages.ts.
 *
 *   pnpm seed:contest
 *   pnpm payload run scripts/seed-contest.ts
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { beginSeed } from './seedLock'
import { contestSeedPublishOn, refuseAndClearDeployDispatch } from './seed-contestLib'
import { seedContestPages, type SeededPageReport } from './seed-contestPages'

function printReports(reports: readonly SeededPageReport[]) {
  for (const row of reports) {
    console.log(
      `[seed-contest] ${row.slug} id=${row.id} nl=${row.nl} en=${row.en} action=${row.action}` +
        (row.note ? ` ${row.note}` : ''),
    )
  }
}

// beginSeed() is the first seed API call in run(): no getPayload or writes
// before it. The dispatch guard is not a database access; it must still run
// before getPayload so triggerDeploy cannot see a token.
async function run() {
  refuseAndClearDeployDispatch()
  const accp =
    process.env['NODE_ENV'] === 'production' ||
    process.env['SEED_COMMAND'] === 'seed-contest-accp' ||
    process.env['SEED_TARGET'] === 'accp'
  beginSeed(accp ? { command: 'seed-accp', target: 'accp' } : undefined)
  const payload = await getPayload({ config })
  const reports = await seedContestPages(payload, { publish: contestSeedPublishOn() })
  printReports(reports)
  console.log('[seed-contest] done')
}

try {
  await run()
  process.exit(0)
} catch (err) {
  console.error(err)
  process.exit(1)
}
