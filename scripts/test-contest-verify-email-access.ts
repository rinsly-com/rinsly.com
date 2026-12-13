/**
 * LOCAL ONLY (Security round 7, L-1): real Payload local API against the local
 * D1 mock, with field access evaluated (`overrideAccess: false`). Checks that
 * the contestEntry `verifyEmail` group is admin-only on create AND update:
 *
 *   pnpm test:contest-access      (= payload run scripts/test-contest-verify-email-access.ts)
 *
 * Needs the local D1 migrated (`pnpm payload migrate`). Refuses NODE_ENV=production
 * and accp targets. Creates one admin, one editor and one throw-away page slug,
 * and removes them again.
 */
import { getPayload } from 'payload'

import config from '../src/payload.config'

if (process.env.NODE_ENV === 'production' || /accp/i.test(`${process.env.SEED_TARGET ?? ''}${process.env.SEED_COMMAND ?? ''}`)) {
  throw new Error('refusing to run against production or accp')
}

const fail = (message: string): never => {
  console.error(`FAIL ${message}`)
  process.exit(1)
}
const ok = (message: string) => { console.log(`PASS ${message}`); }

const payload = await getPayload({ config })
const stamp = Date.now()
const EVIL = 'EVIL https://evil.example/c?next={link}'
const GOOD = 'Plain intro written by an admin'
const slug = `zz-access-test-${stamp}`

const block = (verifyEmail: Record<string, unknown> | undefined) => ({
  blockType: 'contestEntry',
  title: 'Access test',
  labels: { kvkNummer: 'b', website: 'c', email: 'e' },
  boxes: { terms: 'a', termsLinkLabel: 'b', publicity: 'c', publicityLinkLabel: 'd' },
  privacyLine: 'p',
  privacyLineLinkLabel: 'l',
  errors: {
    emailRequired: 'e', emailInvalid: 'e', kvkRequired: 'k', kvkFormat: 'k',
    websiteRequired: 'w', websiteInvalid: 'w', termsRequired: 't', publicityRequired: 'p',
  },
  declineNote: 'd',
  submitLabel: 's',
  messages: {
    missing: 'm', successTitle: 't', successText: 't', error: 'e', notYetOpen: 'n', closed: 'c', rateLimited: 'r',
    verifySent: { title: 't', text: 't', noMail: 'n' }, verified: { title: 't', text: 't' }, verifyExpired: { title: 't', text: 't' },
    verifyConfirm: { title: 't', text: 't', confirmLabel: 'c' },
  },
  ...(verifyEmail ? { verifyEmail } : {}),
  share: { title: 't' },
  organiser: 'o',
})

async function makeUser(role: 'admin' | 'editor') {
  const email = `access-${role}-${stamp}@example.test`
  const doc = await payload.create({
    collection: 'users',
    data: { email, password: 'Access-Test-Passw0rd!x', roles: [role] },
    overrideAccess: true,
  })
  return { id: doc.id, user: { ...doc, collection: 'users' as const } }
}

process.on('unhandledRejection', (e) => { console.error(JSON.stringify((e as { data?: unknown }).data ?? String(e), null, 1).slice(0, 1500)); process.exit(1) })
const admin = await makeUser('admin')
const editor = await makeUser('editor')
const ve = (page: unknown): Record<string, unknown> | undefined => {
  const layout = (page as { layout?: Array<Record<string, unknown>> }).layout ?? []
  return layout.find((b) => b['blockType'] === 'contestEntry')?.['verifyEmail'] as Record<string, unknown> | undefined
}
const ids: Array<number | string> = []
try {
  // 1. An editor creates a page with a contest block and an evil verifyEmail.
  let outcome = 'created'
  let editorPage: Awaited<ReturnType<typeof payload.create>> | undefined
  try {
    editorPage = await payload.create({
      collection: 'pages',
      locale: 'nl',
      draft: false,
      overrideAccess: false,
      user: editor.user,
      data: { title: 'Access test editor', slug, _status: 'published', layout: [block({ subject: EVIL, body: EVIL, outro: EVIL })] } as never,
    })
    ids.push(editorPage.id)
  } catch (err) {
    outcome = `refused: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`
  }
  if (editorPage) {
    const stored = await payload.findByID({ collection: 'pages', id: editorPage.id, locale: 'nl', depth: 0, overrideAccess: true })
    const v = ve(stored)
    const text = JSON.stringify(v ?? {})
    if (text.includes('evil')) fail(`editor create stored the verifyEmail text: ${text}`)
    ok(`editor create with an evil verifyEmail: page ${outcome}, verifyEmail NOT stored (${text})`)
  } else {
    ok(`editor create with an evil verifyEmail: ${outcome}`)
  }

  // 2. An admin creates a page with the block: kept.
  const adminPage = await payload.create({
    collection: 'pages',
    locale: 'nl',
    overrideAccess: false,
    user: admin.user,
    data: { title: 'Access test admin', slug: `${slug}-admin`, _status: 'published', layout: [block({ subject: 'Bevestig', body: GOOD, outro: 'Tot ziens' })] } as never,
  })
  ids.push(adminPage.id)
  const kept = ve(await payload.findByID({ collection: 'pages', id: adminPage.id, locale: 'nl', depth: 0, overrideAccess: true }))
  if (kept?.['body'] !== GOOD) fail(`admin create lost verifyEmail: ${JSON.stringify(kept)}`)
  ok('admin create keeps verifyEmail')

  // 3. An editor updates it (replacing the block with evil copy): unchanged.
  let upd = 'updated'
  try {
    await payload.update({
      collection: 'pages',
      id: adminPage.id,
      locale: 'nl',
      overrideAccess: false,
      user: editor.user,
      data: { layout: [block({ subject: EVIL, body: EVIL, outro: EVIL })] } as never,
    })
  } catch (err) {
    upd = `refused: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`
  }
  const after = JSON.stringify(ve(await payload.findByID({ collection: 'pages', id: adminPage.id, locale: 'nl', depth: 0, overrideAccess: true })) ?? {})
  if (after.includes('evil')) fail(`editor update stored evil verifyEmail: ${after}`)
  ok(`editor update with an evil verifyEmail: ${upd}; stored verifyEmail unchanged (${after})`)
} finally {
  for (const id of ids) await payload.delete({ collection: 'pages', id, overrideAccess: true }).catch(() => undefined)
  for (const u of [admin, editor]) await payload.delete({ collection: 'users', id: u.id, overrideAccess: true }).catch(() => undefined)
}
console.log('ALL PASSED')
process.exit(0)
