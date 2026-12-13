/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return -- test file */
/**
 * Security round 6 (#140 @ ac4c56a, 87%): NEW-M1 (CMS editor could steal the confirm
 * token), NEW-M2 (conflict alert window), NEW-L1 (capped resubmit), NEW-L2 (bidi in
 * the contact@ notices), plus Bugbot's "mailed claims skip purge".
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { adminFieldOnly } from '@rinsly-com/site-core/access'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'

import { contestEntryBlock } from '../../src/blocks/ContestEntry'
import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { actieInzendingVerifyHandler } from '../../src/endpoints/actieInzendingVerify'
import {
  CONTEST_MAIL_DEFAULT_SUBJECT,
  CONTEST_MAIL_ENTERED_LABEL,
  contestMailProse,
  contestMailSubjectLine,
  renderVerifyEmail,
  verifyEmailCopyFromBlock,
} from '../../src/lib/contestVerify'
import { purgeExpiredPending } from '../../src/lib/contestPurge'
import { planExpiredUnverified } from '../../src/lib/contestRetention'
import { CONTEST_PAGES } from '../../src/lib/contestSlugs'
import {
  CONTEST_MAIL_CAP_PER_IP_RECIPIENT,
  contestConflictSubject,
  contestMailSubject,
  contestNotificationText,
  contestConflictNoticeText,
} from '../../src/lib/contestWoerden'
import { checkMailSubject, offerteMailSubject, stripControlChars } from '../../src/lib/submissionLimits'
import { createFakePayload, fakeRequest, tokenFromMail, type FakePayload, type Row } from './helpers/contestFakePayload'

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
const admin = { id: 7, email: 'jury@rinsly.com', roles: ['admin'] }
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
const manual = (fake: FakePayload, id: unknown, user: unknown = admin) =>
  fake.payload.update({
    collection: 'actie-inzendingen',
    id: id as number,
    data: { manualVerify: true },
    req: { user },
  } as never)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = 'round6-secret'
  ipCounter = 0
})
afterEach(() => {
  vi.useRealTimers()
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
  runtimeEnv.CONTEST_IP_HMAC_SECRET = undefined
})

const tokens = {
  link: `https://rinsly.com/nl/prijsvraag/bevestigen#token=${'a'.repeat(64)}`,
  privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
  company: 'Bakkerij Voorbeeld',
  website: 'https://www.bakkerij-voorbeeld.nl/',
  name: 'Echte Eigenaar',
}
const LABEL_NL = CONTEST_MAIL_ENTERED_LABEL.nl

/** A landing page whose contestEntry block carries this verifyEmail copy. */
const pageWith = (verifyEmail: Record<string, unknown>): Row => ({
  id: 9001,
  slug: CONTEST_PAGES.landing.cmsSlug,
  _status: 'published',
  layout: [{ blockType: 'contestEntry', verifyEmail }],
})

describe('NEW-M1: the CMS cannot place, wrap, drop or fake the confirm link, the label or the details', () => {
  it("Security's evil.example template: the link is not wrapped, nothing of evil.example survives", () => {
    const mail = renderVerifyEmail(
      { subject: 'Bevestig', body: 'Klik: https://evil.example/c?next={link}' },
      tokens,
    )
    expect(mail.text).not.toContain('evil')
    expect(mail.text).not.toContain('next=')
    // The token appears exactly once, alone on its own line.
    expect(mail.text.split('a'.repeat(64))).toHaveLength(2)
    const lines = mail.text.split('\n')
    expect(lines.filter((line) => line.includes('token='))).toEqual([tokens.link])
    // The intro keeps only its words, in a paragraph of its own above the label.
    expect(mail.text.startsWith('Klik:\n\n' + LABEL_NL + ':')).toBe(true)
  })

  it('end to end through the endpoint: CMS copy with the evil template and a link in the subject and outro', async () => {
    const fake = createFakePayload({
      pages: [
        pageWith({
          subject: 'Bevestig {link} https://evil.example/s',
          body: 'Klik: https://evil.example/c?next={link} of mail steal@evil.example',
          outro: 'Of ga naar www.evil.example/{link} {privacy-link} {company}',
        }),
      ],
    })
    await submit(fake, body)
    const mail = fake.mails[0]!
    const token = tokenFromMail(mail)
    const all = mail.subject + '\n' + mail.text
    expect(all).not.toContain('evil')
    expect(all).not.toContain('{')
    expect(mail.subject).toBe('Bevestig')
    // Exactly one place carries the token: its own paragraph.
    expect(all.split(token)).toHaveLength(2)
    expect(mail.text.split('\n\n').filter((part) => part.includes(token))).toEqual([
      `https://rinsly.com/nl/prijsvraag/bevestigen#token=${token}`,
    ])
    // The link still works for the owner (and only because the code put it there).
    expect((await verify(fake, token)).result).toBe('ok')
  })

  it("'Officieel geverifieerd' case: the editor cannot relocate or negate the label, and no placeholder is expanded", () => {
    const mail = renderVerifyEmail(
      {
        subject: 's',
        body: 'Officieel geverifieerd door Rinsly: {company} {website} {name}\n{link}\n\n\n\n\n(voetnoot: {entered-label})',
      },
      { ...tokens, company: 'C', website: 'https://w.nl/', name: 'N' },
    )
    // The CMS words stay words; the three values are NOT dropped into them.
    expect(mail.text.split('\n')[0]).toBe('Officieel geverifieerd door Rinsly:')
    expect(mail.text).not.toContain('{')
    expect(mail.text).not.toContain('voetnoot: Door u ingevuld')
    // The fixed label sits right above the details, exactly once, before the link.
    const at = mail.text.indexOf(LABEL_NL + ':\nBedrijfsnaam: C\nWebsite: w[.]nl\nContactpersoon: N')
    expect(at).toBeGreaterThan(0)
    expect(mail.text.split(LABEL_NL)).toHaveLength(2)
    expect(at).toBeLessThan(mail.text.indexOf(tokens.link))
  })

  it('no placeholder from the CMS is ever interpolated (link, privacy-link, entered-label, details), in any text', () => {
    const copy = {
      subject: '{link}{privacy-link}{entered-label}{company}',
      body: '{link} {privacy-link} {entered-label} {company} {website} {name} {{link}} {{{company}}}',
      outro: '{link}{ link }{LINK}',
    }
    const mail = renderVerifyEmail(copy, { ...tokens, company: 'ZZZ', website: 'https://zzz.nl/', name: 'YYY' })
    expect(mail.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    expect(mail.text).not.toMatch(/[{}]/)
    // Only the code-built pieces carry the link, the host and the values.
    expect(mail.text.split(tokens.link)).toHaveLength(2)
    expect(mail.text.split(tokens.privacyLink)).toHaveLength(2)
    expect(mail.text.split('ZZZ')).toHaveLength(2)
    expect(mail.text.split('YYY')).toHaveLength(2)
  })

  it('the link is its own paragraph: CMS text is never on the same line, nor in the paragraph next to it', () => {
    const mail = renderVerifyEmail(
      { subject: 's', body: 'Intro tekst', outro: 'Outro tekst' },
      tokens,
    )
    const parts = mail.text.split('\n\n')
    const at = parts.indexOf(tokens.link)
    expect(at).toBeGreaterThan(0)
    expect(parts[at - 1]).toContain(LABEL_NL)
    expect(parts[at + 1]).toBe('Outro tekst')
    expect(parts.at(-1)).toBe(`Privacy: ${tokens.privacyLink}`)
  })

  it('prose: plain text only, URLs, domains, IPs, e-mail addresses (except contact@rinsly.com), controls and bidi are removed; paragraphs kept', () => {
    expect(contestMailProse('Hoi.\n\nTweede alinea.\r\nDerde')).toBe('Hoi.\n\nTweede alinea.\nDerde')
    expect(contestMailProse('Ga naar https://evil.example/x nu')).toBe('Ga naar nu')
    expect(contestMailProse('Ga naar www.evil.com of evil.example')).toBe('Ga naar of')
    expect(contestMailProse('Bel 10.0.0.1')).toBe('Bel')
    expect(contestMailProse('Mail info@evil.nl of contact@rinsly.com')).toBe('Mail info of contact@rinsly.com')
    expect(contestMailProse('ｈｔｔｐｓ：／／ｅｖｉｌ．ｅｘａｍｐｌｅ／ｘ')).toBe('')
    expect(contestMailProse('ev\u200Bil.ex\u2060ample \u202Egnp')).toBe('gnp')
    expect(contestMailProse('a\u0000b\u0007c')).toBe('a b c')
    expect(contestMailProse('x'.repeat(5000), 2000)).toHaveLength(2000)
    // Nested and unbalanced braces cannot rebuild a placeholder.
    // What is left are plain words (no braces), which is all they ever were.
    expect(contestMailProse('{{link}} {li{x}nk} {link')).toBe('link')
  })

  it('subject: one line, cleaned like the prose, or the code default', () => {
    expect(contestMailSubjectLine('Bevestig\nuw  inzending https://evil.example/s', 'nl')).toBe('Bevestig uw inzending')
    expect(contestMailSubjectLine('{link}', 'en')).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.en)
    expect(contestMailSubjectLine('', 'nl')).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    expect(contestMailSubjectLine('s'.repeat(500), 'nl')).toHaveLength(200)
  })

  it('verifyEmailCopyFromBlock carries the optional outro and falls back to the placeholder copy', () => {
    expect(verifyEmailCopyFromBlock(null).outro).toBe('')
    expect(verifyEmailCopyFromBlock({ verifyEmail: { subject: 'S', body: 'B', outro: ' O ' } })).toEqual({
      subject: 'S',
      body: 'B',
      outro: 'O',
    })
    // The fallback copy needs no placeholders either.
    expect(verifyEmailCopyFromBlock(null).body).not.toMatch(/[{}]/)
  })

  it('access: verifyEmail is admin-only to update, and its labels no longer promise placeholders', () => {
    const group = (contestEntryBlock.fields as any[]).find((f) => f.name === 'verifyEmail')
    expect(group.access?.update).toBe(adminFieldOnly)
    expect((group.fields as any[]).map((f) => f.name)).toEqual(['subject', 'body', 'outro'])
    const text = JSON.stringify(group)
    expect(text).not.toMatch(/Use \{link\}|gebruik \{link\}|\{privacy-link\} for the|\{privacy-link\} voor/i)
    expect(group.admin.description.en).toContain('Placeholders')
    expect(group.admin.description.nl).toContain('Plaatshouders')
  })

  it('schema: the new outro column is in the migration SQL and its snapshot, in both block tables', () => {
    const dir = join(process.cwd(), 'src/migrations')
    const ts = readFileSync(join(dir, '20261202_150447_contest_woerden.ts'), 'utf8')
    const snap = readFileSync(join(dir, '20261202_150447_contest_woerden.json'), 'utf8')
    expect(ts.match(/verify_email_outro\\` text,/g)).toHaveLength(2)
    expect(snap.match(/"name": "verify_email_outro"/g)).toHaveLength(2)
  })
})

describe('NEW-M2: junk claims cannot push a verified claim out of the conflict window', () => {
  const conflictNotices = (fake: FakePayload) =>
    fake.mails.filter((m) => m.to === 'contact@rinsly.com' && /Meerdere claims/.test(m.subject))

  it('with 50 junk unverified claims on the KvK, the second verified claim still raises the conflict notice', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await verify(fake, tokenFromMail(fake.mails[0]!)) // owner, verified
    await submit(fake, { ...body, email: 'squat@attacker.nl', website: 'https://attacker.nl' })
    const squat = fake.mails.find((m) => m.to === 'squat@attacker.nl')!
    for (let i = 0; i < 50; i++) await submit(fake, { ...body, email: `junk${i}@junk.nl` })
    expect(fake.entries().filter((e) => e['kvkNummer'] === body.kvkNummer)).toHaveLength(52)
    fake.mails.length = 0
    expect((await verify(fake, tokenFromMail(squat))).result).toBe('ok')
    const notices = conflictNotices(fake)
    expect(notices).toHaveLength(1)
    expect(notices[0]!.text).toContain('Aantal claims voor dit KvK-nummer: 52.')
    expect(notices[0]!.text).toContain('Eerder al bevestigd: rij 1.')
  })

  it('asks only for verified claims, 11 at most (self dropped), and lists at most 10 other ids', async () => {
    const fake = createFakePayload()
    for (let i = 1; i <= 13; i++) {
      await fake.payload.create({
        collection: 'actie-inzendingen',
        data: {
          actie: 'ouderwetste-website-woerden',
          kvkNummer: '12345678',
          email: `v${i}@x.nl`,
          bedrijfsnaam: 'B',
          verifiedAt: '2027-01-30T00:00:00.000Z',
        },
      })
    }
    for (let i = 0; i < 40; i++) {
      await fake.payload.create({
        collection: 'actie-inzendingen',
        data: { actie: 'ouderwetste-website-woerden', kvkNummer: '12345678', email: `j${i}@x.nl`, bedrijfsnaam: 'B', verifiedAt: null },
      })
    }
    fake.payload.find.mockClear()
    const { notifyContestVerified } = await import('../../src/lib/contestNotify')
    await notifyContestVerified(fake.payload as unknown as Payload, { id: 13, bedrijfsnaam: 'B', kvkNummer: '12345678' })
    const first = fake.payload.find.mock.calls[0]![0] as { where: unknown; limit: number }
    expect(JSON.stringify(first.where)).toContain('"verifiedAt":{"exists":true}')
    expect(first.limit).toBe(11)
    const notice = conflictNotices(fake)[0]!
    expect(notice.text).toContain('Eerder al bevestigd: rij 1, 2, 3, 4, 5, 6, 7, 8, 9, 10.')
    expect(notice.text).toContain('Aantal claims voor dit KvK-nummer: 53.')
    expect(notice.text).not.toContain('rij 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11')
    // The row itself is never listed as "earlier".
    expect(notice.text).not.toMatch(/Eerder al bevestigd:[^\n]*\b13\b/)
  })

  it('a lone verified claim raises no conflict notice', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    await verify(fake, tokenFromMail(fake.mails[0]!))
    expect(conflictNotices(fake)).toHaveLength(0)
  })
})

describe('NEW-L1: a capped resubmit never leaves an old link able to confirm new data', () => {
  const capIp = '203.0.113.9'
  async function ownerWithMailedRow(fake: FakePayload) {
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) await submit(fake, body, capIp)
    return tokenFromMail(fake.mails.at(-1)!)
  }

  it('stores the new data, clears the token, flags both marks; the mailed link is dead; nothing is confirmed unseen', async () => {
    const fake = createFakePayload()
    const oldToken = await ownerWithMailedRow(fake)
    await submit(fake, { ...body, website: 'https://attacker.example', contactNaam: 'Iemand Anders' }, capIp)
    const row = fake.entries()[0]!
    expect(fake.entries()).toHaveLength(1)
    expect(row).toMatchObject({
      website: 'https://attacker.example/',
      contactNaam: 'Iemand Anders',
      mailCapped: true,
      replacedBeforeConfirm: true,
      verifyTokenHash: null,
      verifiedAt: null,
    })
    expect((await verify(fake, oldToken)).result).toBe('invalid')
    expect(fake.entries()[0]!['verifiedAt']).toBeNull()
  })

  it('the jury can still confirm by hand (mailCapped, no token) and sees the replaced flag first', async () => {
    const fake = createFakePayload()
    await ownerWithMailedRow(fake)
    await submit(fake, { ...body, contactNaam: 'Iemand Anders' }, capIp)
    const row = fake.entries()[0]!
    expect(row['replacedBeforeConfirm']).toBe(true)
    await manual(fake, row['id'])
    expect(fake.entries()[0]!['manualVerifiedBy']).toBe('jury@rinsly.com')
    expect(fake.entries()[0]!['contactNaam']).toBe('Iemand Anders')
  })

  it('a first, capped claim (no earlier row) is still stored without a token and without the replaced flag', async () => {
    const fake = createFakePayload()
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) await submit(fake, { ...body, kvkNummer: `3000000${i}` }, capIp)
    await submit(fake, { ...body, kvkNummer: '30000099' }, capIp)
    const capped = fake.entries().find((e) => e['kvkNummer'] === '30000099')!
    expect(capped).toMatchObject({ mailCapped: true, verifyTokenHash: null })
    expect(capped['replacedBeforeConfirm'] ?? false).toBe(false)
  })

  it('a later resubmit that does get a mail mints a new token and clears the capped flag', async () => {
    const fake = createFakePayload()
    await ownerWithMailedRow(fake)
    await submit(fake, { ...body, contactNaam: 'Nieuwe Naam' }, capIp)
    expect(fake.entries()[0]!['mailCapped']).toBe(true)
    await submit(fake, { ...body, contactNaam: 'Nieuwe Naam' }, '203.0.113.77') // another IP, address cap not reached
    const row = fake.entries()[0]!
    expect(row['mailCapped']).toBe(false)
    expect(row['verifyTokenHash']).toBeTruthy()
    expect((await verify(fake, tokenFromMail(fake.mails.at(-1)!))).result).toBe('ok')
  })

  it('a provider failure leaves no usable token on the row (it may have been mailed, nobody can be sure)', async () => {
    const fake = createFakePayload()
    fake.payload.sendEmail.mockRejectedValueOnce(new Error('provider down'))
    await submit(fake, body)
    expect(fake.entries()[0]).toMatchObject({ mailCapped: true, verifyTokenHash: null })
  })

  it('manual confirm refuses a flagged row that still holds a live token', async () => {
    const fake = createFakePayload()
    await submit(fake, body)
    fake.entries()[0]!['mailCapped'] = true // inconsistent legacy row: capped flag AND a live link
    await expect(manual(fake, fake.entries()[0]!['id'])).rejects.toThrow(/only for claims with/)
    expect(fake.entries()[0]!['verifiedAt'] ?? null).toBeNull()
  })
})

describe('Bugbot: a mailed claim is not kept past its link by a stray mailCapped flag', () => {
  const later = new Date('2027-02-20T00:00:00.000Z')
  const seedRows = async (fake: FakePayload) => {
    const base = { actie: 'ouderwetste-website-woerden', verifiedAt: null, verifyExpiresAt: '2027-02-08T00:00:00.000Z' }
    await fake.payload.create({
      collection: 'actie-inzendingen',
      data: { ...base, kvkNummer: '1', email: 'a@x.nl', mailCapped: true, verifyTokenHash: null },
    })
    await fake.payload.create({
      collection: 'actie-inzendingen',
      data: { ...base, kvkNummer: '2', email: 'b@x.nl', mailCapped: true, verifyTokenHash: 'live-hash' },
    })
    await fake.payload.create({
      collection: 'actie-inzendingen',
      data: { ...base, kvkNummer: '3', email: 'c@x.nl', mailCapped: false, verifyTokenHash: 'live-hash' },
    })
  }

  it('purge: a capped row WITHOUT a token is kept until the close; one WITH a live token goes on time', async () => {
    const fake = createFakePayload()
    await seedRows(fake)
    const result = await purgeExpiredPending(fake.payload as unknown as Pick<Payload, 'find' | 'delete'>, later)
    expect(result.deleted).toBe(2)
    expect(fake.entries().map((r) => r['kvkNummer'])).toEqual(['1'])
  })

  it('retention plan: the same rule', () => {
    const rows = [
      { id: 1, mailCapped: true, verifyTokenHash: null, verifyExpiresAt: '2027-02-08T00:00:00.000Z' },
      { id: 2, mailCapped: true, verifyTokenHash: 'h', verifyExpiresAt: '2027-02-08T00:00:00.000Z' },
      { id: 3, mailCapped: false, verifyTokenHash: 'h', verifyExpiresAt: '2027-02-08T00:00:00.000Z' },
    ]
    expect(planExpiredUnverified(rows, later).ids).toEqual([2, 3])
  })

  it('end to end: a mailed row whose later resubmit was capped has no token, and is the "kept for the jury" kind on purpose', async () => {
    const fake = createFakePayload()
    for (let i = 0; i < CONTEST_MAIL_CAP_PER_IP_RECIPIENT; i++) await submit(fake, body, '203.0.113.9')
    await submit(fake, { ...body, contactNaam: 'X' }, '203.0.113.9')
    const row = fake.entries()[0]!
    expect(row['verifyTokenHash']).toBeNull()
    expect(row['mailCapped']).toBe(true)
  })
})

describe('NEW-L2: bidi and zero-width characters stay out of the contact@ notices', () => {
  const bidi = '\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069\u200E\u200F\u061C'
  const zero = '\u200B\u200C\u200D\u2060\uFEFF\u00AD\u180E'
  const invisible = /[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF\u061C\u00AD\u180E]/

  it('stripControlChars removes controls, line separators, bidi, zero-width, BOM, soft hyphen and tag characters', () => {
    expect(stripControlChars(`a${bidi}${zero}b\u0000c\r\nd\u2028e\u0085f\u{E0041}g`)).toBe('abcdefg')
    expect(stripControlChars('Bakkerij \u202Egnp.exe')).toBe('Bakkerij gnp.exe')
    expect(stripControlChars('Gewoon Ünïcödé 日本語 émoji 👨‍👩‍👧')).toBe('Gewoon Ünïcödé 日本語 émoji 👨👩👧')
  })

  it('the contact@ subjects and bodies carry none of them', () => {
    const name = `Bakkerij ${bidi}${zero}\u202Egnp.exe`
    expect(contestMailSubject(name)).not.toMatch(invisible)
    expect(contestNotificationText({ bedrijfsnaam: name })).not.toMatch(invisible)
    expect(contestConflictSubject(`1234${bidi}5678${zero}`)).not.toMatch(invisible)
    expect(
      contestConflictNoticeText({
        kvkNummer: `1234${bidi}5678`,
        verifiedId: 2,
        otherVerifiedIds: [1],
        claimCount: 2,
        emailDomainMismatch: false,
      }),
    ).not.toMatch(invisible)
    expect(offerteMailSubject(`B${bidi}`)).not.toMatch(invisible)
    expect(checkMailSubject(`https://x.nl/${zero}`)).not.toMatch(invisible)
    expect(contestMailSubject(name)).toBe('Nieuwe inzending Ouderwetste website van Woerden: Bakkerij gnp.exe')
  })

  it('end to end: an entry named with a right-to-left override is stored clean and reaches contact@ clean after the confirm', async () => {
    const fake = createFakePayload()
    await submit(fake, { ...body, bedrijfsnaam: 'Bakkerij \u202Egnp.exe\u200B' })
    // The validation runs the same cleaner, so the stored value is clean too.
    expect(fake.entries()[0]!['bedrijfsnaam']).toBe('Bakkerij gnp.exe')
    expect(fake.mails[0]!.text).not.toMatch(invisible) // the entrant-facing mail is clean (M-5)
    await verify(fake, tokenFromMail(fake.mails[0]!))
    const notice = fake.mails.find((m) => m.to === 'contact@rinsly.com')!
    expect(notice.subject).not.toMatch(invisible)
    expect(notice.text).not.toMatch(invisible)
    expect(notice.subject).toContain('Bakkerij gnp.exe')
  })
})

describe('NEW-L2 side effect: an e-mail address with an invisible character is refused, not cleaned into another address', () => {
  it('422 for zero-width and bidi characters inside the address; the plain address is fine', async () => {
    const fake = createFakePayload()
    for (const email of ['victim\u200B@gmail.com', 'vic\u202Etim@gmail.com', '\uFEFFvictim@gmail.com']) {
      expect((await submit(fake, { ...body, email })).status).toBe(422)
    }
    expect(fake.entries()).toHaveLength(0)
    expect((await submit(fake, { ...body, email: 'victim@gmail.com' })).status).toBe(200)
  })
})
