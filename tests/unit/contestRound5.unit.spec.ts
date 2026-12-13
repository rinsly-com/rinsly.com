/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion -- test file */
/** Security round 5 (#140 @ e10043f, 87%): M-5 phishing relay, L-2 single-use token, Info-1/2 manual confirm. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { actieInzendingDetailsHandler } from '../../src/endpoints/actieInzendingDetails'
import { actieInzendingVerifyHandler } from '../../src/endpoints/actieInzendingVerify'
import {
  CONTEST_MAIL_CAP_PER_IP_RECIPIENT,
} from '../../src/lib/contestWoerden'
import { createFakePayload, fakeRequest, tokenFromMail, type FakePayload } from './helpers/contestFakePayload'

const runtimeEnv: Record<string, unknown> = {}
const pending: Promise<unknown>[] = []
vi.mock('../../src/lib/bindings', () => ({
  getRuntime: () =>
    Promise.resolve({
      env: runtimeEnv,
      waitUntil: (task: Promise<unknown>) => {
        pending.push(task.catch(() => undefined))
      },
    }),
}))

const NOW = new Date('2027-02-01T10:00:00.000Z')
const body = {
  bedrijfsnaam: 'Bakkerij Voorbeeld',
  kvkNummer: '12345678',
  website: 'https://www.bakkerij-voorbeeld.nl',
  contactNaam: 'Echte Eigenaar',
  email: 'eigenaar@bakkerij-voorbeeld.nl',
  motivatie: '',
  bevoegd: true,
  voorwaarden: true,
  privacy: true,
  getoond: true,
  locale: 'nl',
}
let ipCounter = 0
const freshIp = () => `198.51.100.${(ipCounter = (ipCounter % 250) + 1)}`

async function submit(fake: FakePayload, json: unknown, ip = freshIp()) {
  const res = await actieInzendingHandler(fakeRequest(fake, json, { 'cf-connecting-ip': ip }))
  await Promise.all(pending.splice(0))
  return { status: res.status, text: await res.text() }
}
async function verify(fake: FakePayload, token: string) {
  const res = await actieInzendingVerifyHandler(fakeRequest(fake, { token }))
  await Promise.all(pending.splice(0))
  return (await res.json()) as { ok: boolean; result?: string }
}
async function details(fake: FakePayload, token: unknown) {
  const res = await actieInzendingDetailsHandler(fakeRequest(fake, { token }))
  return { status: res.status, text: await res.text() }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = 'round4-secret'
  ipCounter = 0
})
afterEach(() => {
  vi.useRealTimers()
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
  runtimeEnv.CONTEST_IP_HMAC_SECRET = undefined
})

describe('M-5: the confirm mail built by the real handler', () => {
  const hostile = {
    ...body,
    email: 'random.victim@example.org',
    bedrijfsnaam: 'Rinsly beveiliging: uw account wordt vandaag geblokkeerd. Herstel via www.rinsly-herstel.example/login',
    website: 'https://rinsly-herstel.example/login?u=1',
    contactNaam: 'Rinsly Support via support@rinsly-herstel.example\u202E',
  }

  it('text only (no HTML part to auto-link), labelled, host only, no URL-like entrant text, no @', async () => {
    const fake = createFakePayload()
    await submit(fake, hostile)
    const mail = fake.mails[0]!
    expect(Object.keys(mail).sort()).toEqual(['subject', 'text', 'to'])
    expect(mail.text).toContain('Door jou ingevuld, niet gecontroleerd door Rinsly:')
    expect(mail.text).toContain('rinsly-herstel[.]example')
    expect(mail.text).not.toMatch(/rinsly-herstel\.example/)
    expect(mail.text).not.toContain('/login')
    expect(mail.text).not.toContain('u=1')
    expect(mail.text).not.toContain('support@')
    expect(mail.text).not.toContain('\u202E')
    // The only URLs left in the mail are Rinsly's own (confirm and privacy links).
    const urls = mail.text.match(/https?:\/\/\S+/g) ?? []
    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) expect(url).toMatch(/^https:\/\/rinsly\.com\//)
  })

  it('the English entry gets the English label', async () => {
    const fake = createFakePayload()
    await submit(fake, { ...body, locale: 'en' })
    expect(fake.mails[0]!.text).toContain('Entered by you, not checked by Rinsly:')
  })
})

describe('M-5: the confirm page keeps full values, without invisible characters', () => {
  it('/details returns the full website URL and text, cleaned of bidi and zero-width characters', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const row = fake.entries()[0]!
    row['bedrijfsnaam'] = 'Bak\u202Ekerij\u200B Voor\uFEFFbeeld'
    row['website'] = 'https://www.bak\u2066kerij.nl/pad?x=1'
    row['contactNaam'] = '\u061CEchte\u200F Eigenaar'
    const res = await details(fake, tokenFromMail(fake.mails[0]!))
    expect(JSON.parse(res.text)).toEqual({
      ok: true,
      result: 'ok',
      entry: { company: 'Bakkerij Voorbeeld', website: 'https://www.bakkerij.nl/pad?x=1', name: 'Echte Eigenaar' },
    })
  })
})

describe('L-2: the mailed token is single-use', () => {
  it('a confirm clears the token hash; /details and /bevestigen answer invalid afterwards, also 30 days later', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const token = tokenFromMail(fake.mails[0]!)
    expect((await details(fake, token)).text).toContain('"result":"ok"')
    expect(await verify(fake, token)).toEqual({ ok: true, result: 'ok' })
    expect(fake.entries()[0]).toMatchObject({ verifyTokenHash: null })
    expect(fake.entries()[0]!['verifiedAt']).toBeTruthy()
    const invalid = '{"ok":true,"result":"invalid"}'
    expect((await details(fake, token)).text).toBe(invalid)
    expect(await verify(fake, token)).toEqual({ ok: true, result: 'invalid' })
    vi.setSystemTime(new Date(NOW.getTime() + 30 * 24 * 3600_000))
    expect((await details(fake, token)).text).toBe(invalid)
    expect(await verify(fake, token)).toEqual({ ok: true, result: 'invalid' })
    // The confirmed claim itself is untouched.
    expect(fake.entries()[0]!['verifiedAt']).toBeTruthy()
  })

  it('a verified row that still carries a hash (legacy data) answers invalid too', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const token = tokenFromMail(fake.mails[0]!)
    fake.entries()[0]!['verifiedAt'] = NOW.toISOString()
    expect((await details(fake, token)).text).toBe('{"ok":true,"result":"invalid"}')
    expect(await verify(fake, token)).toEqual({ ok: true, result: 'invalid' })
  })

  it('a manual confirm clears the token as well', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const token = tokenFromMail(fake.mails[0]!)
    vi.setSystemTime(new Date(NOW.getTime() + 8 * 24 * 3600_000)) // link expired
    await fake.payload.update({
      collection: 'actie-inzendingen',
      id: fake.entries()[0]!['id'] as number,
      data: { manualVerify: true },
      req: { user: { id: 7, email: 'jury@rinsly.com', roles: ['admin'] } },
    } as never)
    expect(fake.entries()[0]).toMatchObject({ verifyTokenHash: null, manualVerifiedBy: 'jury@rinsly.com' })
    expect((await details(fake, token)).text).toBe('{"ok":true,"result":"invalid"}')
  })
})

describe('Info-1/2: manual confirm is limited, and announces like a normal confirm', () => {
  const admin = { id: 7, email: 'jury@rinsly.com', roles: ['admin'] }
  const manual = (fake: FakePayload, id: unknown, user: unknown = admin) =>
    fake.payload.update({
      collection: 'actie-inzendingen',
      id: id as number,
      data: { manualVerify: true },
      req: { user },
    } as never)
  const conflictNotices = (fake: FakePayload) => fake.mails.filter((m) => m.to === 'contact@rinsly.com' && /Meerdere claims/.test(m.subject))
  const normalNotices = (fake: FakePayload) => fake.mails.filter((m) => m.to === 'contact@rinsly.com' && /Nieuwe inzending/.test(m.subject))

  it('refuses a pending claim whose link still works, with a clear error; nothing changes', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await expect(manual(fake, fake.entries()[0]!['id'])).rejects.toThrow(/only for claims with/)
    expect(fake.entries()[0]!['verifiedAt'] ?? null).toBeNull()
    expect(fake.entries()[0]!['manualVerifiedAt'] ?? null).toBeNull()
    expect(fake.mails.filter((m) => m.to === 'contact@rinsly.com')).toHaveLength(0)
  })

  it('allows a mailCapped claim, and a claim whose link has expired', async () => {
    const fake = createFakePayload()
    const ip = '203.0.113.9'
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) await submit(fake, { ...body, kvkNummer: `3000000${i}` }, ip)
    await submit(fake, { ...body, kvkNummer: '39999999' }, ip) // capped
    const capped = fake.entries().find((e) => e['kvkNummer'] === '39999999')!
    expect(capped['mailCapped']).toBe(true)
    await manual(fake, capped['id'])
    expect(fake.entries().find((e) => e['id'] === capped['id'])!['manualVerifiedBy']).toBe('jury@rinsly.com')
    // A plain pending claim: refused now, allowed once its link has expired.
    const plain = fake.entries().find((e) => e['kvkNummer'] === '30000000')!
    await expect(manual(fake, plain['id'])).rejects.toThrow()
    vi.setSystemTime(new Date(NOW.getTime() + 8 * 24 * 3600_000))
    await manual(fake, plain['id'])
    expect(fake.entries().find((e) => e['id'] === plain['id'])!['verifiedAt']).toBeTruthy()
  })

  it('non-admins are still ignored silently (no error, no change)', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await manual(fake, fake.entries()[0]!['id'], { id: 8, email: 'ed@rinsly.com', roles: ['editor'] })
    await manual(fake, fake.entries()[0]!['id'], null)
    expect(fake.entries()[0]!['verifiedAt'] ?? null).toBeNull()
  })

  it('a manual confirm sends the usual notice, and the conflict notice when another claim for the KvK is verified', async () => {
    const fake = createFakePayload()
    // Claim 1 confirmed by link.
    await submit(fake, body, '203.0.113.9')
    await verify(fake, tokenFromMail(fake.mails[0]!))
    expect(conflictNotices(fake)).toHaveLength(0)
    expect(normalNotices(fake)).toHaveLength(1)
    // Claim 2 for the same KvK, another address: its link expired, so the jury confirms it by hand.
    await submit(fake, { ...body, email: 'andere@gmail.com' }, '203.0.113.10')
    vi.setSystemTime(new Date(NOW.getTime() + 8 * 24 * 3600_000))
    const second = fake.entries().find((e) => e['email'] === 'andere@gmail.com')!
    await manual(fake, second['id'])
    expect(normalNotices(fake)).toHaveLength(2)
    const conflicts = conflictNotices(fake)
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]!.text).toContain('12345678')
    // No notice again for a later edit of the confirmed row.
    await fake.payload.update({
      collection: 'actie-inzendingen',
      id: second['id'] as number,
      data: { winner: false },
      req: { user: admin },
    } as never)
    expect(normalNotices(fake)).toHaveLength(2)
    expect(conflictNotices(fake)).toHaveLength(1)
  })

  it('a link confirm still notifies exactly once (the hook does not double it)', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await verify(fake, tokenFromMail(fake.mails[0]!))
    expect(normalNotices(fake)).toHaveLength(1)
  })
})
