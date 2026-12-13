/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/require-await -- test file */
/**
 * BD-20 claims, send caps and verify race, against an in-memory Payload fake
 * (tests/unit/helpers/contestFakePayload.ts).
 *
 * - M3 (Yaron 2 Dec 16:02, via Management, "M3 flag email-domain mismatch"):
 *   every claim for a KvK is its own row, emailDomainMismatch is computed on
 *   the server, the admin shows a claim count, a second verified claim sends
 *   an internal notice, and the entrant always gets the same 200 {ok:true}.
 * - Security M-A/M-1/M-2/L-2: reserve-first send caps (per IP, per IP + address, per address), claims always stored, parallel submits.
 * - Security M-C: the handler itself awaits the same work on every path.
 * - Code Review: verify is a conditional update (race), 0 rows -> invalid.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ActieInzendingen } from '../../src/collections/ActieInzendingen'
import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { actieInzendingVerifyHandler } from '../../src/endpoints/actieInzendingVerify'
import {
  CONTEST_MAIL_CAP_PER_IP_RECIPIENT,
  CONTEST_MAIL_CAP_PER_RECIPIENT,
  CONTEST_RATE_LIMIT,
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
  kvkNummer: '12345678',
  website: 'https://www.bakkerij-voorbeeld.nl',
  email: 'eigenaar@bakkerij-voorbeeld.nl',
  terms: true,
  publicityAcknowledged: true,
  locale: 'nl',
}
const OK = { status: 200, text: '{"ok":true}' }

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
  return { status: res.status, json: (await res.json()) as { ok: boolean; result?: string } }
}

const notices = (fake: FakePayload) => fake.mails.filter((m) => m.to === 'contact@rinsly.com')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = 'claims-test-secret'
  ipCounter = 0
})
afterEach(() => {
  vi.useRealTimers()
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
  runtimeEnv.CONTEST_IP_HMAC_SECRET = undefined
})

describe('M3: every claim for a KvK is its own row', () => {
  it('stores a second claim with a different e-mail next to the first, overwriting nothing', async () => {
    const fake = createFakePayload()
    expect(await submit(fake, body)).toEqual(OK)
    const first = { ...fake.entries()[0] }
    const second = await submit(fake, {
      ...body,
      email: 'andere@gmail.com',
    })
    expect(second).toEqual(OK)
    expect(fake.entries()).toHaveLength(2)
    expect(fake.entries()[0]).toEqual(first) // untouched: same token, same data
    expect(fake.entries()[1]).toMatchObject({
      kvkNummer: '12345678',
      email: 'andere@gmail.com',
      verifiedAt: null,
    })
    // Each claim got its own confirmation mail, to its own address.
    expect(fake.mails.map((m) => m.to)).toEqual([body.email, 'andere@gmail.com'])
    expect(tokenFromMail(fake.mails[0]!)).not.toBe(tokenFromMail(fake.mails[1]!))
  })

  it('never touches a VERIFIED claim when another address claims the same KvK', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await verify(fake, tokenFromMail(fake.mails[0]!))
    const verified = { ...fake.entries()[0] }
    expect(verified.verifiedAt).toBeTruthy()
    expect(await submit(fake, { ...body, email: 'squat@attacker.nl' })).toEqual(OK)
    expect(fake.entries()).toHaveLength(2)
    expect(fake.entries()[0]).toEqual(verified)
    expect(fake.entries()[1]).toMatchObject({ email: 'squat@attacker.nl', verifiedAt: null })
  })

  it('lets the same address refresh its OWN pending row (same id, new token, old token dead)', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const oldToken = tokenFromMail(fake.mails[0]!)
    const id = fake.entries()[0]!['id']
    await submit(fake, { ...body, website: 'https://www.bakkerij-voorbeeld.nl/naam-gecorrigeerd' })
    expect(fake.entries()).toHaveLength(1)
    expect(fake.entries()[0]).toMatchObject({ id, website: 'https://www.bakkerij-voorbeeld.nl/naam-gecorrigeerd' })
    expect(fake.mails).toHaveLength(2)
    expect((await verify(fake, oldToken)).json.result).toBe('invalid')
    expect((await verify(fake, tokenFromMail(fake.mails[1]!))).json.result).toBe('ok')
  })

  it('leaves the same address alone once its claim is verified (no write, no mail)', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await verify(fake, tokenFromMail(fake.mails[0]!))
    const mails = fake.mails.length
    fake.payload.update.mockClear()
    fake.payload.create.mockClear()
    expect(await submit(fake, { ...body, website: 'https://www.bakkerij-voorbeeld.nl/nieuwe-naam' })).toEqual(OK)
    expect(fake.mails).toHaveLength(mails)
    expect(fake.payload.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'actie-inzendingen' }),
    )
    expect(fake.payload.create).not.toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'actie-inzendingen' }),
    )
    expect(String(fake.entries()[0]!['website'])).not.toContain('nieuwe-naam')
  })

  it('the entrant gets the identical 200 {ok:true} in every case', async () => {
    const fake = createFakePayload()
    const results = [
      await submit(fake, body), // new
      await submit(fake, body), // own pending refresh
      await submit(fake, { ...body, email: 'x@y.nl' }), // second claim, same KvK
    ]
    await verify(fake, tokenFromMail(fake.mails.at(-1)!))
    results.push(await submit(fake, { ...body, email: 'x@y.nl' })) // own verified
    results.push(await submit(fake, { ...body, email: 'z@w.nl' })) // third claim vs verified
    fake.payload.create.mockRejectedValueOnce(
      new Error('UNIQUE constraint failed: actie_inzendingen.actie'),
    )
    results.push(await submit(fake, { ...body, kvkNummer: '87654321' })) // unique violation (concurrent)
    fake.payload.create.mockRejectedValueOnce(new Error('D1 down'))
    results.push(await submit(fake, { ...body, kvkNummer: '11112222' })) // store failure
    for (const result of results) expect(result).toEqual(OK)
  })

  it('a concurrent duplicate of the same claim hits the unique index: logged, 200, no extra mail', async () => {
    const fake = createFakePayload()
    // Both requests saw "no row" before either wrote: simulate by racing the lookups.
    const release = fake.hold()
    const a = actieInzendingHandler(fakeRequest(fake, body, { 'cf-connecting-ip': '1.1.1.1' }))
    const b = actieInzendingHandler(fakeRequest(fake, body, { 'cf-connecting-ip': '1.1.1.2' }))
    const [ra, rb] = await Promise.all([a, b])
    expect([ra.status, rb.status]).toEqual([200, 200])
    release()
    await Promise.all(pending.splice(0))
    expect(fake.entries()).toHaveLength(1)
    expect(fake.mails.filter((m) => m.to === body.email)).toHaveLength(1)
  })
})

describe('M3: emailDomainMismatch is computed on the server when the claim is stored', () => {
  it.each([
    ['same domain', 'info@bakkerij-voorbeeld.nl', 'https://www.bakkerij-voorbeeld.nl', false],
    ['www. ignored on the website', 'info@bakkerij-voorbeeld.nl', 'https://www.bakkerij-voorbeeld.nl/over', false],
    ['subdomain of the same registrable domain', 'jan@mail.bakkerij-voorbeeld.nl', 'https://bakkerij-voorbeeld.nl', false],
    ['website on a subdomain', 'jan@bakkerij-voorbeeld.nl', 'https://shop.bakkerij-voorbeeld.nl', false],
    ['upper-case address', 'Info@Bakkerij-Voorbeeld.NL', 'https://bakkerij-voorbeeld.nl', false],
    ['co.uk registrable domain', 'a@firma.co.uk', 'https://www.firma.co.uk', false],
    ['different company on co.uk', 'a@other.co.uk', 'https://www.firma.co.uk', true],
    ['other domain', 'info@concurrent.nl', 'https://bakkerij-voorbeeld.nl', true],
    ['gmail.com is always a mismatch', 'bakkerij@gmail.com', 'https://bakkerij-voorbeeld.nl', true],
    ['free-mail is a mismatch even on a look-alike site', 'x@hotmail.com', 'https://hotmail.com', true],
    ['ziggo.nl (ISP mail) is free-mail', 'x@ziggo.nl', 'https://bakkerij-voorbeeld.nl', true],
  ])('%s -> %s', async (_label, email, website, expected) => {
    const fake = createFakePayload()
    expect(await submit(fake, { ...body, email, website })).toEqual(OK)
    expect(fake.entries()[0]!['emailDomainMismatch']).toBe(expected)
  })

  it('recomputes the flag when the same address refreshes its pending row with another website', async () => {
    const fake = createFakePayload()
    await submit(fake, { ...body, website: 'https://bakkerij-voorbeeld.nl' })
    expect(fake.entries()[0]!['emailDomainMismatch']).toBe(false)
    await submit(fake, { ...body, website: 'https://iets-anders.nl' })
    expect(fake.entries()[0]!['emailDomainMismatch']).toBe(true)
  })

  it('ignores a client-sent emailDomainMismatch', async () => {
    const fake = createFakePayload()
    await submit(fake, { ...body, email: 'x@gmail.com', emailDomainMismatch: false })
    expect(fake.entries()[0]!['emailDomainMismatch']).toBe(true)
  })

  it('is a read-only, server-set checkbox in the admin, locked once verified, and in the list columns', () => {
    const field = ActieInzendingen.fields.find(
      (f) => 'name' in f && f.name === 'emailDomainMismatch',
    ) as { type: string; admin: { readOnly: boolean }; access: { update: () => boolean } }
    expect(field.type).toBe('checkbox')
    expect(field.admin.readOnly).toBe(true)
    expect(field.access.update()).toBe(false)
    expect(ActieInzendingen.admin?.defaultColumns).toEqual(
      expect.arrayContaining(['emailDomainMismatch', 'claimCount', 'kvkNummer']),
    )
  })

  it('the hook keeps the flag on a verified row even when an admin script updates it', async () => {
    const fake = createFakePayload()
    await submit(fake, { ...body, email: 'x@gmail.com' })
    await verify(fake, tokenFromMail(fake.mails[0]!))
    await fake.payload.update({
      collection: 'actie-inzendingen',
      id: fake.entries()[0]!['id'],
      data: { emailDomainMismatch: false },
    })
    expect(fake.entries()[0]!['emailDomainMismatch']).toBe(true)
  })
})

describe('M3: claim count per KvK in the admin list', () => {
  it('claimCount is a read-only virtual field computed on read from the rows sharing the KvK', async () => {
    const field = ActieInzendingen.fields.find((f) => 'name' in f && f.name === 'claimCount') as {
      virtual: boolean
      admin: { readOnly: boolean }
      hooks: { afterRead: Array<(a: unknown) => Promise<unknown>> }
    }
    expect(field.virtual).toBe(true)
    expect(field.admin.readOnly).toBe(true)
    const fake = createFakePayload()
    await submit(fake, body)
    await submit(fake, { ...body, email: 'b@gmail.com' })
    await submit(fake, { ...body, email: 'c@gmail.com' })
    await submit(fake, { ...body, kvkNummer: '99990000' })
    const read = (kvk: string) =>
      field.hooks.afterRead[0]!({
        siblingData: { kvkNummer: kvk },
        req: { payload: fake.payload },
      })
    expect(await read('12345678')).toBe(3)
    expect(await read('99990000')).toBe(1)
  })
})

describe('M3: internal notice when a SECOND claim for the same KvK is verified', () => {
  it('the first verified claim only sends the usual notice', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await submit(fake, { ...body, email: 'b@gmail.com' })
    await verify(fake, tokenFromMail(fake.mails[0]!))
    expect(notices(fake)).toHaveLength(1)
    expect(notices(fake)[0]!.subject).not.toMatch(/Meerdere claims/)
  })

  it('verifying a second claim while another one is verified sends a conflict notice to contact@rinsly.com', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await submit(fake, { ...body, website: 'https://www.bakkerij-voorbeeld.nl/squatter-geheim', email: 'squat@gmail.com' })
    await verify(fake, tokenFromMail(fake.mails[0]!))
    await verify(fake, tokenFromMail(fake.mails[1]!))
    const all = notices(fake)
    expect(all).toHaveLength(3) // usual x2 + conflict
    const conflict = all.find((m) => /Meerdere claims/.test(m.subject))!
    expect(conflict.subject).toContain('12345678')
    expect(conflict.text).toContain('12345678')
    expect(conflict.text).toMatch(/rij 2/)
    expect(conflict.text).toMatch(/rij 1/)
    expect(conflict.text).toMatch(/Aantal claims voor dit KvK-nummer: 2/)
    expect(conflict.text).toMatch(/wijkt af van de website: ja/)
    // Service mail: no entrant PII (names, addresses, motivation) in the notice.
    expect(JSON.stringify(conflict)).not.toMatch(/Squatter|Geheim|gmail|attacker|eigenaar@|Echte Eigenaar/)
  })

  it('a claim verified while the other is still pending is not a conflict; the later verify of the other is', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await submit(fake, { ...body, email: 'b@gmail.com' })
    await verify(fake, tokenFromMail(fake.mails[1]!))
    expect(notices(fake).filter((m) => /Meerdere claims/.test(m.subject))).toHaveLength(0)
    await verify(fake, tokenFromMail(fake.mails[0]!))
    expect(notices(fake).filter((m) => /Meerdere claims/.test(m.subject))).toHaveLength(1)
  })

  it('claims for other KvK numbers never trigger it, and a repeated verify sends no second notice', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await submit(fake, { ...body, kvkNummer: '99990000', email: 'other@x.nl' })
    const t0 = tokenFromMail(fake.mails[0]!)
    await verify(fake, t0)
    await verify(fake, tokenFromMail(fake.mails[1]!))
    await verify(fake, t0)
    expect(notices(fake).filter((m) => /Meerdere claims/.test(m.subject))).toHaveLength(0)
    expect(notices(fake)).toHaveLength(2)
  })

  it('a failing notice mail never changes the verify answer', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    fake.payload.sendEmail.mockRejectedValue(new Error('provider down'))
    expect((await verify(fake, tokenFromMail(fake.mails[0]!))).json).toEqual({
      ok: true,
      result: 'ok',
    })
  })
})

async function submitParallel(fake: FakePayload, jsons: unknown[], ips: string[]) {
  const results = await Promise.all(
    jsons.map(async (json, i) => {
      const res = await actieInzendingHandler(
        fakeRequest(fake, json, { 'cf-connecting-ip': ips[i % ips.length]! }),
      )
      return { status: res.status, text: await res.text() }
    }),
  )
  await Promise.all(pending.splice(0))
  return results
}

describe('M-A / M-1 / M-2: caps are reserve-first, keyed on the sender, and never drop a claim', () => {
  it(`caps submits per IP: ${CONTEST_RATE_LIMIT} per 24 h, then 429 (the rejected row is not kept)`, async () => {
    const fake = createFakePayload()
    for (let i = 0; i < CONTEST_RATE_LIMIT; i++) {
      expect((await submit(fake, { ...body, email: `a${i}@x.nl` }, '203.0.113.9')).status).toBe(200)
    }
    expect((await submit(fake, { ...body, email: 'late@x.nl' }, '203.0.113.9')).status).toBe(429)
    expect(fake.attempts()).toHaveLength(CONTEST_RATE_LIMIT)
    vi.setSystemTime(new Date(NOW.getTime() + 25 * 3600_000))
    expect((await submit(fake, { ...body, email: 'late@x.nl' }, '203.0.113.9')).status).toBe(200)
  })

  it(`mails at most ${CONTEST_MAIL_CAP_PER_IP_RECIPIENT} per (IP, address); the rest of the claims are still stored, flagged mailCapped, same 200`, async () => {
    const fake = createFakePayload()
    const target = 'owner@target.nl'
    for (let i = 0; i < CONTEST_RATE_LIMIT; i++) {
      expect(
        await submit(fake, { ...body, kvkNummer: `1000000${i}`, email: target }, '203.0.113.9'),
      ).toEqual(OK)
    }
    expect(fake.mails.filter((m) => m.to === target)).toHaveLength(CONTEST_MAIL_CAP_PER_IP_RECIPIENT)
    expect(fake.entries()).toHaveLength(CONTEST_RATE_LIMIT)
    expect(fake.entries().map((e) => Boolean(e['mailCapped']))).toEqual([false, false, false, true, true])
    // The jury can see which ones got no mail, and the slots are not used.
    expect(fake.attempts().filter((a) => a['mailReserved'])).toHaveLength(CONTEST_MAIL_CAP_PER_IP_RECIPIENT)
    // After 24 h the same sender gets a mail again.
    vi.setSystemTime(new Date(NOW.getTime() + 25 * 3600_000))
    await submit(fake, { ...body, kvkNummer: '10000099', email: target }, '203.0.113.9')
    expect(fake.mails.filter((m) => m.to === target)).toHaveLength(CONTEST_MAIL_CAP_PER_IP_RECIPIENT + 1)
  })

  it('M-2: an attacker spamming the owner address and KvK cannot lock the owner out', async () => {
    const fake = createFakePayload()
    const owner = 'eigenaar@bakkerij-voorbeeld.nl'
    // The attacker burns his own (IP, address) budget and junk-claims the KvK.
    for (let i = 0; i < CONTEST_RATE_LIMIT; i++) {
      await submit(fake, { ...body, email: i < 3 ? owner : `junk${i}@x.nl` }, '203.0.113.66')
    }
    const before = fake.mails.length
    // The owner submits from another IP: stored AND mailed.
    expect(await submit(fake, body, '198.51.100.200')).toEqual(OK)
    expect(fake.mails).toHaveLength(before + 1)
    const ownerRow = fake.entries().find((e) => e['email'] === owner)!
    expect(ownerRow['mailCapped']).toBe(false)
  })

  it(`a global per-address cap of ${CONTEST_MAIL_CAP_PER_RECIPIENT} stops mailing one inbox from many IPs, but the claim is still stored`, async () => {
    const fake = createFakePayload()
    const target = 'victim@target.nl'
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_RECIPIENT + 3; i++) {
      expect(await submit(fake, { ...body, kvkNummer: `200000${String(i).padStart(2, "0")}`, email: target })).toEqual(OK)
    }
    expect(fake.mails.filter((m) => m.to === target)).toHaveLength(CONTEST_MAIL_CAP_PER_RECIPIENT)
    expect(fake.entries()).toHaveLength(CONTEST_MAIL_CAP_PER_RECIPIENT + 3)
    expect(fake.entries().filter((e) => e['mailCapped'])).toHaveLength(3)
  })

  it('a capped resubmit of the own pending row stores the new data, switches the earlier link off and flags the row (round 6)', async () => {
    const fake = createFakePayload()
    const ip = '203.0.113.9'
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) await submit(fake, body, ip)
    const lastToken = tokenFromMail(fake.mails.at(-1)!)
    expect(await submit(fake, { ...body, website: 'https://www.bakkerij-voorbeeld.nl/nieuwe-naam' }, ip)).toEqual(OK)
    expect(fake.mails).toHaveLength(CONTEST_MAIL_CAP_PER_IP_RECIPIENT)
    expect(fake.entries()).toHaveLength(1)
    expect(fake.entries()[0]).toMatchObject({
      mailCapped: true,
      replacedBeforeConfirm: true,
      verifyTokenHash: null,
    })
    // The mailed link showed the old data: it must not confirm the new data.
    expect((await verify(fake, lastToken)).json.result).toBe('invalid')
    expect(fake.entries()[0]!['verifiedAt'] ?? null).toBeNull()
  })

  it('a capped claim is stored without a token and can never be confirmed', async () => {
    const fake = createFakePayload()
    const ip = '203.0.113.9'
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) {
      await submit(fake, { ...body, kvkNummer: `3000000${i}` }, ip)
    }
    await submit(fake, { ...body, kvkNummer: '30000099' }, ip)
    const capped = fake.entries().find((e) => e['kvkNummer'] === '30000099')!
    expect(capped).toMatchObject({ mailCapped: true, verifiedAt: null, verifyTokenHash: null })
    expect(capped['verifyExpiresAt']).toBeTruthy()
  })

  it('L-2 (round 4): a failed send keeps its slot (the provider may have delivered) and flags the row', async () => {
    const fake = createFakePayload()
    const ip = '203.0.113.9'
    for (let i = 0; i < 3; i++) fake.payload.sendEmail.mockRejectedValueOnce(new Error('provider down'))
    for (let i = 0; i < 3; i++) await submit(fake, { ...body, kvkNummer: `4000000${i}` }, ip)
    expect(fake.mails).toHaveLength(0)
    expect(fake.entries().every((e) => e['mailCapped'] === true)).toBe(true)
    expect(fake.attempts().every((a) => a['mailReserved'] === true && a['mailSent'] === false)).toBe(true)
    // The three attempts used the (IP, address) cap: the 4th and 5th submit get no mail.
    await submit(fake, { ...body, kvkNummer: '40000003' }, ip)
    await submit(fake, { ...body, kvkNummer: '40000004' }, ip)
    expect(fake.mails).toHaveLength(0)
    expect(fake.entries().filter((e) => e['mailCapped'] === true)).toHaveLength(5)
  })

  it(`M-1: 20 parallel submits from one IP to one address: at most ${CONTEST_RATE_LIMIT} accepted, at most ${CONTEST_MAIL_CAP_PER_IP_RECIPIENT} mails`, async () => {
    const fake = createFakePayload({ jitter: true })
    const target = 'owner@target.nl'
    const jsons = Array.from({ length: 20 }, (_, i) => ({ ...body, kvkNummer: `5000${String(i).padStart(4, '0')}`, email: target }))
    const results = await submitParallel(fake, jsons, ['203.0.113.9'])
    expect(results.filter((r) => r.status === 200)).toHaveLength(CONTEST_RATE_LIMIT)
    expect(results.filter((r) => r.status === 429)).toHaveLength(20 - CONTEST_RATE_LIMIT)
    expect(fake.mails.filter((m) => m.to === target)).toHaveLength(CONTEST_MAIL_CAP_PER_IP_RECIPIENT)
    expect(fake.entries()).toHaveLength(CONTEST_RATE_LIMIT)
    expect(fake.attempts()).toHaveLength(CONTEST_RATE_LIMIT)
  })

  it(`M-1: 30 parallel submits from 30 IPs to one address: at most ${CONTEST_MAIL_CAP_PER_RECIPIENT} mails, every claim stored`, async () => {
    const fake = createFakePayload({ jitter: true })
    const target = 'victim@target.nl'
    const jsons = Array.from({ length: 30 }, (_, i) => ({ ...body, kvkNummer: `6000${String(i).padStart(4, '0')}`, email: target }))
    const ips = Array.from({ length: 30 }, (_, i) => `192.0.2.${i + 1}`)
    const results = await submitParallel(fake, jsons, ips)
    expect(results.every((r) => r.status === 200 && r.text === '{"ok":true}')).toBe(true)
    expect(fake.mails.filter((m) => m.to === target).length).toBeLessThanOrEqual(CONTEST_MAIL_CAP_PER_RECIPIENT)
    expect(fake.entries()).toHaveLength(30)
  })

  it('M-1: parallel identical submits (same row) send at most the (IP, address) cap and leave one row', async () => {
    const fake = createFakePayload({ jitter: true })
    const results = await submitParallel(fake, Array.from({ length: 5 }, () => body), ['203.0.113.9'])
    expect(results.every((r) => r.status === 200)).toBe(true)
    expect(fake.mails.length).toBeLessThanOrEqual(CONTEST_MAIL_CAP_PER_IP_RECIPIENT)
    expect(fake.entries()).toHaveLength(1)
    // Losers of the unique-index race gave their slot back.
    expect(fake.attempts().filter((a) => a['mailReserved'])).toHaveLength(fake.mails.length)
  })

  it('the submit log holds HMACs only, never the IP, KvK number or address', async () => {
    const fake = createFakePayload()
    await submit(fake, body, '203.0.113.77')
    const log = JSON.stringify(fake.attempts())
    expect(log).not.toContain('203.0.113.77')
    expect(log).not.toContain('12345678')
    expect(log).not.toContain('bakkerij')
    expect(fake.attempts()[0]).toMatchObject({ mailReserved: true, mailSent: true })
  })

  it('the admin sees mailCapped on the entry list and it is server-set only', () => {
    const field = ActieInzendingen.fields.find((f) => 'name' in f && f.name === 'mailCapped') as {
      admin: { readOnly: boolean }
    }
    expect(field.admin.readOnly).toBe(true)
    expect(ActieInzendingen.admin?.defaultColumns).toContain('mailCapped')
  })
})

describe('M-C: the handler awaits the same work on every path', () => {
  it('returns with deferred work still blocked, with an identical op sequence on every path', async () => {
    const shapes: string[][] = []
    const cases: Array<(fake: FakePayload) => Promise<void>> = [
      async () => undefined, // new claim
      async (fake) => {
        await submit(fake, body) // own pending (replace)
      },
      async (fake) => {
        await submit(fake, body) // verified
        await verify(fake, tokenFromMail(fake.mails[0]!))
      },
      async (fake) => {
        await submit(fake, { ...body, email: 'other@x.nl' }) // second claim on the KvK
      },
    ]
    for (const prepare of cases) {
      const fake = createFakePayload()
      await prepare(fake)
      fake.ops.length = 0
      const release = fake.hold()
      const res = await actieInzendingHandler(
        fakeRequest(fake, body, { 'cf-connecting-ip': freshIp() }),
      )
      expect(res.status).toBe(200)
      shapes.push([...fake.ops])
      expect(fake.ops.some((op) => op.startsWith('mail:'))).toBe(false)
      expect(fake.ops).not.toContain('find:actie-inzendingen')
      release()
      await Promise.all(pending.splice(0))
    }
    for (const shape of shapes) expect(shape).toEqual(shapes[0])
  })
})

describe('Code Review: verify is a conditional update (race)', () => {
  it('a replace between the token lookup and the update leaves 0 rows and answers invalid', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const oldToken = tokenFromMail(fake.mails[0]!)
    const original = fake.payload.find.getMockImplementation()!
    fake.payload.find.mockImplementationOnce(async (arg) => {
      const found = await original(arg)
      await submit(fake, { ...body, website: 'https://www.bakkerij-voorbeeld.nl/vervangen' }) // same address refreshes its row now
      return found
    })
    expect((await verify(fake, oldToken)).json).toEqual({ ok: true, result: 'invalid' })
    expect(fake.entries()[0]!['verifiedAt']).toBeNull()
    expect(fake.entries()[0]!['website']).toBe('https://www.bakkerij-voorbeeld.nl/vervangen')
    // The fresh token still works.
    expect((await verify(fake, tokenFromMail(fake.mails.at(-1)!))).json.result).toBe('ok')
  })

  it('two concurrent verifies of one token: exactly one wins and answers ok, the other invalid, one notice; the token is dead afterwards', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const token = tokenFromMail(fake.mails[0]!)
    const [a, b] = await Promise.all([verify(fake, token), verify(fake, token)])
    expect([a.json.result, b.json.result].sort()).toEqual(['invalid', 'ok'])
    expect(notices(fake)).toHaveLength(1)
    expect(fake.entries()[0]!['verifyTokenHash']).toBeNull()
    expect((await verify(fake, token)).json.result).toBe('invalid')
  })
})
