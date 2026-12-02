/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call -- test file */
/**
 * Security round 8 (#141 @ ce60766, 94%), the optional items:
 * Info-1 Unicode-aware boundaries for the contact@ exception, Info-2 more active
 * schemes, Info-3 the mail copy is read from the PUBLISHED landing page only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { contestMailProse, contestMailSubjectLine, renderVerifyEmail } from '../../src/lib/contestVerify'
import { CONTEST_PAGES } from '../../src/lib/contestSlugs'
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

const keep = 'contact@rinsly.com'
const mailParts = {
  link: `https://rinsly.com/nl/prijsvraag/bevestigen#token=${'a'.repeat(64)}`,
  privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
  company: 'B',
  website: 'https://w.nl/',
  name: 'N',
}

describe('Info-1: the contact@ boundaries are Unicode-aware', () => {
  it('refuses a non-ASCII TLD or label after the domain: .рф, .中国, .évil, .ελ and a Cyrillic а', () => {
    for (const lookalike of [
      'contact@rinsly.com.рф',
      'contact@rinsly.com.中国',
      'contact@rinsly.com.évil',
      'contact@rinsly.com.ελ',
      'contact@rinsly.com.аu',
    ]) {
      const out = contestMailProse(`Mail ${lookalike} nu`)
      expect(out, lookalike).not.toContain('@')
      expect(out, lookalike).not.toMatch(/rinsly/)
    }
  })

  it('refuses a non-ASCII letter before the local part (écontact@rinsly.com, 中contact@rinsly.com)', () => {
    for (const lookalike of ['écontact@rinsly.com', '中contact@rinsly.com', 'аcontact@rinsly.com']) {
      const out = contestMailProse(`Mail ${lookalike} nu`)
      expect(out, lookalike).not.toContain('@')
    }
  })

  it('still keeps the real address, also before or after non-ASCII text and at a sentence end', () => {
    expect(contestMailProse(`Mail ${keep}.`)).toBe(`Mail ${keep}.`)
    expect(contestMailProse(`Мейл: ${keep}`)).toBe(`Мейл: ${keep}`)
    expect(contestMailProse(`${keep} 中国`)).toBe(`${keep} 中国`)
    expect(contestMailProse(`(${keep}) of via ${keep}, dank`)).toBe(`(${keep}) of via ${keep}, dank`)
  })

  it('holds in the subject, intro and outro of the rendered mail', () => {
    const mail = renderVerifyEmail(
      { subject: 'Bevestig contact@rinsly.com.рф', body: 'Intro contact@rinsly.com.中国', outro: 'Uit contact@rinsly.com.évil of contact@rinsly.com.' },
      mailParts,
    )
    expect(mail.subject).toBe('Bevestig contact')
    expect(mail.text).not.toMatch(/@rinsly\.com\.[^\s]/)
    expect(mail.text).toContain(`Uit contact of ${keep}.`)
  })
})

describe('Info-2: more active schemes are stripped (callto, sip, sips, skype, facetime, facetime-audio, ms-*, geo)', () => {
  const cases: Array<[string, string]> = [
    ['Bel callto:+31612345678 nu', 'Bel nu'],
    ['Bel sip:jan@evil.example nu', 'Bel nu'],
    ['Bel sips:jan@evil.example nu', 'Bel nu'],
    ['Bel skype:live:jan?call nu', 'Bel nu'],
    ['Bel facetime:jan@evil.example nu', 'Bel nu'],
    ['Bel facetime-audio:+31612345678 nu', 'Bel nu'],
    ['Open ms-settings:network nu', 'Open nu'],
    ['Open ms-word:ofe|u|https://x.example nu', 'Open nu'],
    ['Open MS-Excel:ofv|u|x nu', 'Open nu'],
    ['Zie geo:52.0,4.9 nu', 'Zie nu'],
    ['Zie GEO:52.0,4.9 nu', 'Zie nu'],
    ['Zie Skype:jan nu', 'Zie nu'],
    ['Bel FaceTime-Audio:+3161 nu', 'Bel nu'],
  ]
  it('removes the scheme text, in any casing', () => {
    for (const [input, expected] of cases) expect(contestMailProse(input), input).toBe(expected)
  })

  it('also in the full-width form and in the subject, intro and outro', () => {
    expect(contestMailProse('Bel ｃａｌｌｔｏ：+316 nu')).toBe('Bel nu')
    expect(contestMailSubjectLine('Bevestig skype:jan geo:1,2', 'nl')).toBe('Bevestig')
    const mail = renderVerifyEmail({ subject: 's', body: 'Bel callto:+316', outro: 'Of facetime:x ms-settings:y sips:z' }, mailParts)
    expect(mail.text).not.toMatch(/callto:|facetime|ms-settings|sips:|skype|geo:/i)
  })

  it('leaves ordinary prose with a colon alone', () => {
    expect(contestMailProse('Let op: geo: zie hieronder. Sip: een slokje. Ms. Jansen belt.')).toBe(
      'Let op: geo: zie hieronder. Sip: een slokje. Ms. Jansen belt.',
    )
  })
})

describe('Info-3: the confirm mail copy comes from the published landing page only', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-02-01T10:00:00.000Z'))
    runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
    runtimeEnv.CONTEST_IP_HMAC_SECRET = 'round8-secret'
  })
  afterEach(() => {
    vi.useRealTimers()
    runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
    runtimeEnv.CONTEST_IP_HMAC_SECRET = undefined
  })
  const entry = {
    bedrijfsnaam: 'Bakkerij Voorbeeld',
    kvkNummer: '12345678',
    website: 'https://www.bakkerij-voorbeeld.nl',
    contactNaam: 'Echte Eigenaar',
    email: 'eigenaar@bakkerij-voorbeeld.nl',
    motivatie: '',
    bevoegd: true,
    voorwaarden: true,
    privacy: true,
    locale: 'nl',
  }
  const page = (status: string | undefined, subject: string): Row => ({
    id: 9001,
    slug: CONTEST_PAGES.landing.cmsSlug,
    ...(status ? { _status: status } : {}),
    layout: [{ blockType: 'contestEntry', verifyEmail: { subject, body: 'Intro van ' + subject } }],
  })
  async function submit(fake: FakePayload) {
    const res = await actieInzendingHandler(fakeRequest(fake, entry, { 'cf-connecting-ip': '198.51.100.9' }))
    await Promise.all(pending.splice(0))
    return res.status
  }

  it('asks for _status = published on a non-draft read', async () => {
    const fake = createFakePayload({ pages: [page('published', 'Gepubliceerd')] })
    await submit(fake)
    const call = (fake.payload.find as any).mock.calls.map((c: any[]) => c[0]).find((a: any) => a.collection === 'pages')
    expect(call.where.slug).toEqual({ equals: CONTEST_PAGES.landing.cmsSlug })
    expect(call.where._status).toEqual({ equals: 'published' })
    expect(call.draft).toBe(false)
  })

  it('a published page supplies the mail copy', async () => {
    const fake = createFakePayload({ pages: [page('published', 'Gepubliceerd')] })
    expect(await submit(fake)).toBe(200)
    expect(fake.mails).toHaveLength(1)
    expect(fake.mails[0]!.subject).toBe('Gepubliceerd')
    expect(fake.mails[0]!.text.startsWith('Intro van Gepubliceerd')).toBe(true)
    expect(tokenFromMail(fake.mails[0]!)).toMatch(/^[a-f0-9]{64}$/)
  })

  it('a draft-only page (anyone can read it through the pages API) is ignored: the code default copy is used', async () => {
    const fake = createFakePayload({ pages: [page('draft', 'Concept van een editor')] })
    expect(await submit(fake)).toBe(200)
    expect(fake.mails).toHaveLength(1)
    expect(fake.mails[0]!.subject).not.toContain('Concept')
    expect(fake.mails[0]!.text).not.toContain('Concept')
    expect(fake.mails[0]!.text).toContain('token=')
  })

  it('a page without any _status is not trusted either', async () => {
    const fake = createFakePayload({ pages: [page(undefined, 'Zonder status')] })
    await submit(fake)
    expect(fake.mails[0]!.subject).not.toContain('Zonder status')
  })
})
