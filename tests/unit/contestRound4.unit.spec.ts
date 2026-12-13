/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/require-await -- test file */
/**
 * Security round 4 (#140 @ 963e6d4, 86%):
 * - 429 stays a pure per-IP decision (no KvK / address term),
 * - M-4 the owner sees what a link confirms (mail + details lookup) and the jury
 *   sees `replacedBeforeConfirm`,
 * - L-1 mail-capped rows survive the 7-day purge until the close; manual confirm,
 * - L-2 a slot is never released after a send attempt (fault injection),
 * - L-3 per-address caps use the normalised address.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { contestEntryBlock } from '../../src/blocks/ContestEntry'
import { ActieInzendingen, LOCKED_ENTRY_FIELDS } from '../../src/collections/ActieInzendingen'
import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { actieInzendingDetailsHandler } from '../../src/endpoints/actieInzendingDetails'
import { actieInzendingVerifyHandler } from '../../src/endpoints/actieInzendingVerify'
import { normaliseContestRecipient, hashContestRecipient } from '../../src/lib/contestIp'
import { expiredPendingWhere, purgeExpiredPending } from '../../src/lib/contestPurge'
import { CONTEST_RATE_LIMITED_MESSAGE } from '../../src/lib/contestForm'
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

describe('429 stays a pure per-IP decision (Security round 4: keep it that way)', () => {
  it('the rate-limit branch counts only this IP: no KvK, address or claim lookup; identical for every target', async () => {
    const targets: Array<(fake: FakePayload) => Promise<void>> = [
      async () => undefined, // fresh KvK
      async (fake) => {
        await submit(fake, body) // pending claim
      },
      async (fake) => {
        await submit(fake, body) // verified claim
        await verify(fake, tokenFromMail(fake.mails[0]!))
      },
    ]
    const seen: Array<{ text: string; ops: string[]; where: string }> = []
    for (const prepare of targets) {
      const fake = createFakePayload()
      await prepare(fake)
      for (let i = 0; i < CONTEST_RATE_LIMIT; i++) {
        await submit(fake, { ...body, kvkNummer: `1000000${i}`, email: `x${i}@x.nl` }, '203.0.113.50')
      }
      fake.ops.length = 0
      fake.payload.count.mockClear()
      const res = await actieInzendingHandler(fakeRequest(fake, body, { 'cf-connecting-ip': '203.0.113.50' }))
      await Promise.all(pending.splice(0))
      expect(res.status).toBe(429)
      const where = JSON.stringify(fake.payload.count.mock.calls.map((c) => (c[0] as { where: unknown }).where))
      seen.push({ text: await res.text(), ops: [...fake.ops], where })
    }
    for (const s of seen) {
      expect(s.text).toBe('{"ok":false,"error":"rate_limited"}')
      expect(s.ops).toEqual(seen[0]!.ops)
      expect(s.ops.filter((op) => op.includes('actie-inzendingen'))).toHaveLength(0)
      expect(s.where).toContain('ipHash')
      expect(s.where).not.toMatch(/recipientHash|kvk|email/i)
    }
  })

  it('the rateLimited copy field tells editors to keep it generic', () => {
    const block = JSON.stringify(contestEntryBlock)
    expect(block).toContain('never from the KvK number or e-mail address')
    expect(block).toContain('contact@rinsly.com')
  })
})

describe('M-4: the owner sees what is being confirmed', () => {
  it('the confirm mail names company, website and contact name of the CURRENT data', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    expect(fake.mails[0]!.text).toContain('Bakkerij Voorbeeld')
    expect(fake.mails[0]!.text).toContain('www[.]bakkerij-voorbeeld[.]nl') // host only, defanged (M-5)
    expect(fake.mails[0]!.text).toContain('Echte Eigenaar')
    // A third party overwrites the pending claim with other data: the next mail shows THAT.
    await submit(fake, { ...body, website: 'https://attacker.example', contactNaam: 'Concurrent' })
    const second = fake.mails[1]!.text
    expect(second).toContain('attacker[.]example')
    expect(second).toContain('Concurrent')
    expect(second).not.toContain('bakkerij-voorbeeld')
  })

  it('a refresh sets replacedBeforeConfirm; a first claim and a capped resubmit do not', async () => {
    const fake = createFakePayload()
    await submit(fake, body, '203.0.113.9')
    expect(fake.entries()[0]!['replacedBeforeConfirm'] ?? false).toBe(false)
    await submit(fake, { ...body, website: 'https://attacker.example' }, '203.0.113.10')
    expect(fake.entries()[0]).toMatchObject({ replacedBeforeConfirm: true, website: 'https://attacker.example/' })
    // Another row, refreshed only past the mail cap: nothing was replaced, so no flag.
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) {
      await submit(fake, { ...body, kvkNummer: '22222222' }, '203.0.113.20')
    }
    const row = fake.entries().find((e) => e['kvkNummer'] === '22222222')!
    expect(row['mailCapped']).toBe(false)
    await submit(fake, { ...body, kvkNummer: '22222222', website: 'https://x.example' }, '203.0.113.20')
    const capped = fake.entries().find((e) => e['kvkNummer'] === '22222222')!
    expect(capped['mailCapped']).toBe(true)
    expect(capped['website']).not.toBe('https://x.example')
  })

  it('replacedBeforeConfirm is read-only, shown in the admin list, and locked once verified', async () => {
    const field = ActieInzendingen.fields.find((f) => 'name' in f && f.name === 'replacedBeforeConfirm') as {
      admin: { readOnly: boolean }
      access: { update: () => boolean }
    }
    expect(field.admin.readOnly).toBe(true)
    expect(field.access.update()).toBe(false)
    expect(ActieInzendingen.admin?.defaultColumns).toContain('replacedBeforeConfirm')
    expect(LOCKED_ENTRY_FIELDS).toContain('replacedBeforeConfirm')
    const fake = createFakePayload()
    await submit(fake, body, '203.0.113.9')
    await submit(fake, { ...body, contactNaam: 'Ander' }, '203.0.113.10')
    await verify(fake, tokenFromMail(fake.mails.at(-1)!))
    await fake.payload.update({
      collection: 'actie-inzendingen',
      id: fake.entries()[0]!['id'],
      data: { replacedBeforeConfirm: false },
    })
    expect(fake.entries()[0]!['replacedBeforeConfirm']).toBe(true)
  })

  it('details lookup: a valid token returns exactly company, website and name', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const res = await details(fake, tokenFromMail(fake.mails[0]!))
    expect(res.status).toBe(200)
    const json = JSON.parse(res.text) as { ok: boolean; result: string; entry: Record<string, string> }
    expect(json).toEqual({
      ok: true,
      result: 'ok',
      entry: {
        company: 'Bakkerij Voorbeeld',
        website: 'https://www.bakkerij-voorbeeld.nl/',
        name: 'Echte Eigenaar',
      },
    })
    expect(res.text).not.toMatch(/12345678|eigenaar@|kvk|email|motivatie|id"/i)
    // The lookup changes nothing.
    expect(fake.entries()[0]!['verifiedAt']).toBeNull()
  })

  it('details lookup is token-bound and non-enumerable: unknown, replaced, expired, empty and malformed tokens answer the same', async () => {
    const fake = createFakePayload()
    await submit(fake, body, '203.0.113.9')
    const oldToken = tokenFromMail(fake.mails[0]!)
    await submit(fake, { ...body, contactNaam: 'Ander' }, '203.0.113.10')
    const fresh = tokenFromMail(fake.mails[1]!)
    const invalid = '{"ok":true,"result":"invalid"}'
    expect((await details(fake, oldToken)).text).toBe(invalid) // replaced
    expect((await details(fake, 'f'.repeat(64))).text).toBe(invalid) // unknown
    expect((await details(fake, '')).text).toBe(invalid)
    expect((await details(fake, 12345)).text).toBe(invalid)
    expect((await details(fake, undefined)).text).toBe(invalid)
    expect((await details(fake, fresh)).text).toContain('"result":"ok"')
    vi.setSystemTime(new Date(NOW.getTime() + 8 * 24 * 3600_000))
    expect((await details(fake, fresh)).text).toBe(invalid) // expired
    // No lookup by KvK, e-mail or id exists on this endpoint.
    const res = await actieInzendingDetailsHandler(
      fakeRequest(fake, { kvkNummer: '12345678', email: body.email, id: 1 }),
    )
    expect(await res.text()).toBe(invalid)
  })

  it('details lookup is 503 without the HMAC secret and needs no entries flag (like verify)', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    const token = tokenFromMail(fake.mails[0]!)
    runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
    expect((await details(fake, token)).text).toContain('"result":"ok"')
    runtimeEnv.CONTEST_IP_HMAC_SECRET = undefined
    expect((await details(fake, token)).status).toBe(503)
  })
})

describe('L-1: mailCapped rows survive the unverified purge until the close; manual confirm', () => {
  async function cappedAndPlain(fake: FakePayload) {
    const ip = '203.0.113.9'
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) {
      await submit(fake, { ...body, kvkNummer: `3000000${i}` }, ip)
    }
    await submit(fake, { ...body, kvkNummer: '39999999' }, ip) // capped: stored without a token
    await submit(fake, { ...body, kvkNummer: '38888888', email: 'plain@x.nl' }, '203.0.113.99')
  }

  it('after the 7-day expiry the purge deletes plain pending rows but keeps the mailCapped one', async () => {
    const fake = createFakePayload()
    await cappedAndPlain(fake)
    vi.setSystemTime(new Date(NOW.getTime() + 8 * 24 * 3600_000))
    await purgeExpiredPending(fake.payload as never, new Date())
    expect(fake.entries().map((e) => e['kvkNummer'] as unknown)).toEqual(['39999999'])
    expect(fake.entries()[0]).toMatchObject({ mailCapped: true, verifyTokenHash: null })
  })

  it('from the close instant the normal rules apply again', async () => {
    const fake = createFakePayload()
    await cappedAndPlain(fake)
    vi.setSystemTime(new Date('2027-04-12T15:00:00.000Z')) // exactly the close (17:00 CEST)
    await purgeExpiredPending(fake.payload as never, new Date())
    expect(fake.entries()).toHaveLength(0)
  })

  it('the purge where-clause carries the exemption before the close and drops it after', () => {
    expect(JSON.stringify(expiredPendingWhere(NOW))).toContain('mailCapped')
    expect(JSON.stringify(expiredPendingWhere(new Date('2027-04-13T00:00:00Z')))).not.toContain('mailCapped')
  })

  const admin = { id: 7, email: 'jury@rinsly.com', roles: ['admin'] }
  const cappedRow = async (fake: FakePayload) => {
    await cappedAndPlain(fake)
    return fake.entries().find((e) => e['kvkNummer'] === '39999999')!
  }
  const update = (fake: FakePayload, id: unknown, data: Record<string, unknown>, user?: unknown) =>
    fake.payload.update({ collection: 'actie-inzendingen', id: id as number, data, req: user ? { user } : undefined } as never)

  it('manual confirm: an admin ticks it, the row is verified and records who and when', async () => {
    const fake = createFakePayload()
    const row = await cappedRow(fake)
    await update(fake, row['id'], { manualVerify: true }, admin)
    const after = fake.entries().find((e) => e['id'] === row['id'])!
    expect(after['verifiedAt']).toBe(NOW.toISOString())
    expect(after['manualVerifiedAt']).toBe(NOW.toISOString())
    expect(after['manualVerifiedBy']).toBe('jury@rinsly.com')
    expect(after['manualVerify']).toBe(false)
    // Once verified the usual lock applies: identity and the record of who did it are frozen.
    await update(fake, row['id'], { email: 'x@y.nl', manualVerifiedBy: 'someone@else.nl', verifiedAt: null }, admin)
    const frozen = fake.entries().find((e) => e['id'] === row['id'])!
    expect(frozen).toMatchObject({ email: row['email'], manualVerifiedBy: 'jury@rinsly.com', verifiedAt: NOW.toISOString() })
  })

  it('manual confirm: not for editors, not for anonymous or internal updates, not by writing the fields', async () => {
    const fake = createFakePayload()
    const row = await cappedRow(fake)
    const editor = { id: 8, email: 'ed@rinsly.com', roles: ['editor'] }
    await update(fake, row['id'], { manualVerify: true }, editor)
    await update(fake, row['id'], { manualVerify: true }) // no user (internal)
    await update(fake, row['id'], { verifiedAt: NOW.toISOString(), manualVerifiedAt: NOW.toISOString(), manualVerifiedBy: 'x' }, admin)
    await update(fake, row['id'], { verifiedAt: NOW.toISOString() }, editor)
    const after = fake.entries().find((e) => e['id'] === row['id'])!
    expect(after['verifiedAt'] ?? null).toBeNull()
    expect(after['manualVerifiedAt'] ?? null).toBeNull()
    expect(after['manualVerifiedBy'] ?? null).toBeNull()
    expect(after['manualVerify']).toBe(false)
  })

  it('the manual fields are admin-only at field level and an entrant cannot send them', async () => {
    for (const name of ['manualVerify', 'manualVerifiedAt', 'manualVerifiedBy']) {
      const f = ActieInzendingen.fields
        .flatMap((x) => ('fields' in x ? x.fields : [x]))
        .find((x) => 'name' in x && x.name === name) as { access: { create: () => boolean; update: (a: unknown) => boolean } }
      expect(f.access.create()).toBe(false)
      expect(f.access.update({ req: { user: null } })).toBe(false)
      expect(f.access.update({ req: { user: { roles: ['editor'] } } })).toBe(false)
      expect(f.access.update({ req: { user: { roles: ['admin'] } } })).toBe(true)
    }
    const fake = createFakePayload()
    await submit(fake, {
      ...body,
      manualVerify: true,
      manualVerifiedAt: NOW.toISOString(),
      manualVerifiedBy: 'me',
      verifiedAt: NOW.toISOString(),
      mailCapped: false,
    })
    expect(fake.entries()[0]!['verifiedAt']).toBeNull()
    expect(fake.entries()[0]!['manualVerifiedAt']).toBeUndefined()
    expect(fake.entries()[0]!['manualVerifiedBy']).toBeUndefined()
  })
})

describe('L-2: a slot is never released after a send attempt (fault injection)', () => {
  it(`the cap of ${CONTEST_MAIL_CAP_PER_RECIPIENT} holds when every mailSent write fails`, async () => {
    const fake = createFakePayload()
    const original = fake.payload.update.getMockImplementation()!
    fake.payload.update.mockImplementation(async (arg) => {
      if ((arg as { collection: string; data: Record<string, unknown> }).collection === 'actie-inzending-pogingen' &&
        'mailSent' in (arg as { data: Record<string, unknown> }).data) {
        throw new Error('D1_ERROR: write failed')
      }
      return original(arg)
    })
    const target = 'victim@target.nl'
    for (let i = 0; i < 15; i++) {
      await submit(fake, { ...body, kvkNummer: `500000${String(i).padStart(2, '0')}`, email: target }, `192.0.2.${i + 1}`)
    }
    expect(fake.mails.filter((m) => m.to === target)).toHaveLength(CONTEST_MAIL_CAP_PER_RECIPIENT)
    expect(fake.entries()).toHaveLength(15)
    expect(fake.attempts().filter((a) => a['mailReserved'] === true)).toHaveLength(CONTEST_MAIL_CAP_PER_RECIPIENT)
    expect(fake.logger.error).toHaveBeenCalledWith(expect.objectContaining({ msg: '[actie-inzending] could not record mailSent' }))
  })

  it('a provider error after the request was sent keeps the slot: 15 timeouts still mean at most 10 provider calls', async () => {
    const fake = createFakePayload()
    fake.payload.sendEmail.mockRejectedValue(new Error('timeout'))
    const target = 'victim@target.nl'
    for (let i = 0; i < 15; i++) {
      await submit(fake, { ...body, kvkNummer: `600000${String(i).padStart(2, '0')}`, email: target }, `192.0.2.${i + 1}`)
    }
    expect(fake.payload.sendEmail).toHaveBeenCalledTimes(CONTEST_MAIL_CAP_PER_RECIPIENT)
    expect(fake.entries().every((e) => e['mailCapped'] === true)).toBe(true)
  })

  it('a slot still goes back when nothing was attempted: over a cap, or the own claim is already verified', async () => {
    const fake = createFakePayload()
    await submit(fake, body, '203.0.113.9')
    await verify(fake, tokenFromMail(fake.mails[0]!))
    await submit(fake, body, '203.0.113.10') // own claim already verified: no mail
    expect(fake.mails.filter((m) => m.to !== 'contact@rinsly.com')).toHaveLength(1)
    expect(fake.attempts().filter((a) => a['mailReserved'] === true)).toHaveLength(1)
  })

  it('an error before the provider call (e.g. the row write) releases the slot', async () => {
    const fake = createFakePayload()
    const original = fake.payload.create.getMockImplementation()!
    fake.payload.create.mockImplementation(async (arg) => {
      if ((arg as { collection: string }).collection === 'actie-inzendingen') throw new Error('D1 down')
      return original(arg)
    })
    await submit(fake, body, '203.0.113.9')
    expect(fake.mails).toHaveLength(0)
    expect(fake.attempts().every((a) => a['mailReserved'] === false)).toBe(true)
  })
})

describe('L-3: the per-address cap uses the normalised address', () => {
  it('lower-cases, strips +tag, and removes dots for gmail.com / googlemail.com only', () => {
    expect(normaliseContestRecipient('Owner+shop@Example.NL')).toBe('owner@example.nl')
    expect(normaliseContestRecipient('o.w.n.e.r+1@gmail.com')).toBe('owner@gmail.com')
    expect(normaliseContestRecipient('O.Wner@googlemail.com')).toBe('owner@gmail.com')
    expect(normaliseContestRecipient('o.wner@example.nl')).toBe('o.wner@example.nl')
    expect(normaliseContestRecipient('o.wner@outlook.com')).toBe('o.wner@outlook.com')
    expect(normaliseContestRecipient('+tag@example.nl')).toBe('+tag@example.nl')
    expect(normaliseContestRecipient(' x@y.nl ')).toBe('x@y.nl')
  })

  it('the stored HMAC is of the normalised form, so variants collide', async () => {
    const a = await hashContestRecipient('Owner+1@gmail.com', 's')
    const b = await hashContestRecipient('o.w.n.e.r@googlemail.com', 's')
    const c = await hashContestRecipient('other@gmail.com', 's')
    expect(a).toBe(b)
    expect(a).not.toBe(c)
    expect(a).toMatch(/^[0-9a-f]{32}$/)
  })

  it('+tag and dot variants share one cap, but each mail still goes to the address as typed', async () => {
    const fake = createFakePayload()
    const variants = ['own.er@gmail.com', 'owner+a@gmail.com', 'o.w.ner@googlemail.com', 'owner+b@gmail.com', 'OWNER@gmail.com']
    for (let i = 0; i < variants.length; i++) {
      await submit(fake, { ...body, kvkNummer: `700000${String(i).padStart(2, '0')}`, email: variants[i] }, '203.0.113.9')
    }
    expect(fake.mails).toHaveLength(CONTEST_MAIL_CAP_PER_IP_RECIPIENT)
    expect(fake.mails.map((m) => m.to)).toEqual(variants.slice(0, CONTEST_MAIL_CAP_PER_IP_RECIPIENT))
    expect(fake.entries()).toHaveLength(variants.length)
    expect(JSON.stringify(fake.attempts())).not.toMatch(/gmail|owner/i)
  })

  it('the stored claim keeps the address as typed (only the log is normalised)', async () => {
    const fake = createFakePayload()
    await submit(fake, { ...body, email: 'Own.er+x@gmail.com' })
    expect(fake.entries()[0]!['email']).toBe('own.er+x@gmail.com')
  })
})

describe('rateLimited default and manualVerify Lawyer rule (copy only)', () => {
  it('uses Marketeer rateLimited wording and does not promise a hand confirmation', () => {
    expect(CONTEST_RATE_LIMITED_MESSAGE).toEqual({
      nl: 'Dit is nu even niet gelukt. Probeer het later opnieuw, of mail naar contact@rinsly.com.',
      en: 'This could not be completed just now. Please try again later, or mail contact@rinsly.com.',
    })
    expect(CONTEST_RATE_LIMITED_MESSAGE.nl).not.toMatch(/handmatig|bevestig/i)
    expect(CONTEST_RATE_LIMITED_MESSAGE.en).not.toMatch(/hand.?confirm|manually confirm/i)
  })

  it('the manualVerify admin description requires a mail from the exact entered address', async () => {
    const src = JSON.stringify(ActieInzendingen)
    expect(src).toMatch(/exact entered address/)
    expect(src).toMatch(/precies het ingevulde adres/)
    expect(src).toMatch(/re-sent link, which is not a manual confirmation/)
    expect(src).toMatch(/opnieuw verzonden link gebruikt; dat is geen handmatige bevestiging/)
    expect(src).toMatch(/Never confirm by hand otherwise/)
    expect(src).toMatch(/Bevestig verder nooit met de hand/)
  })
})
