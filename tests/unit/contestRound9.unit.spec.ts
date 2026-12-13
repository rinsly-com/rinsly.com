/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return -- test file */
/**
 * Security round 9 (#141 @ 9b2aff7, 95%), Info-1, plus round 10 L-1: without a PUBLISHED
 * landing page (for that locale: fallbackLocale: false and hasOwnLocaleLayout for EN) the
 * submit endpoint stores nothing and sends nothing (404 `closed`, as with entries off), and
 * no `[PLACEHOLDER]` string can reach a real mail. Any remaining code default is a neutral,
 * real DRAFT string for Marketeer.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import {
  CONTEST_MAIL_DEFAULT_INTRO,
  CONTEST_MAIL_DEFAULT_SUBJECT,
  contestMailSubjectLine,
  renderVerifyEmail,
  verifyEmailCopyFromBlock,
} from '../../src/lib/contestVerify'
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
  getoond: true,
  locale: 'nl',
}
let ip = 0
async function submit(fake: FakePayload, json: unknown = entry) {
  const res = await actieInzendingHandler(fakeRequest(fake, json, { 'cf-connecting-ip': `198.51.100.${(ip = (ip % 250) + 1)}` }))
  await Promise.all(pending.splice(0))
  return { status: res.status, body: (await res.json()) }
}
const landing = (
  block: Record<string, unknown> | undefined,
  status = 'published',
  locales: 'both' | 'nl' = 'both',
): Row => {
  const row = (id: string) =>
    block ? { id, blockType: 'contestEntry', ...block } : { id, blockType: 'richText' }
  if (locales === 'nl') {
    return { id: 9001, slug: 'prijsvraag', _status: status, layout: [row('contest-nl')] }
  }
  return {
    id: 9001,
    slug: 'prijsvraag',
    _status: status,
    layouts: { nl: [row('contest-nl')], en: [row('contest-en')] },
  }
}

const tokens = {
  link: `https://rinsly.com/nl/prijsvraag/bevestigen#token=${'a'.repeat(64)}`,
  privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
  company: 'B',
  website: 'https://w.nl/',
  name: 'N',
}
const PLACEHOLDER = /placeholder/i

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-02-01T10:00:00.000Z'))
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = 'round9-secret'
})
afterEach(() => {
  vi.useRealTimers()
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
  runtimeEnv.CONTEST_IP_HMAC_SECRET = undefined
})

describe('no published landing page: fail closed (same answer as entries off)', () => {
  const none: Array<[string, Row[]]> = [
    ['no page at all', []],
    ['only a draft page', [landing({ verifyEmail: { subject: 'S', body: 'B' } }, 'draft')]],
    ['a published page without a contest block', [landing(undefined)]],
  ]

  it.each(none)('%s: 404 closed, nothing stored, no mail, no submit-log row', async (_label, pages) => {
    const fake = createFakePayload({ pages })
    const res = await submit(fake)
    expect(res).toEqual({ status: 404, body: { ok: false, error: 'closed' } })
    expect(fake.mails).toHaveLength(0)
    expect(fake.entries()).toHaveLength(0)
    expect(fake.attempts()).toHaveLength(0)
    expect(fake.ops.filter((op) => op.startsWith('create:') || op.startsWith('update:') || op.startsWith('mail:'))).toEqual([])
  })

  it('is the byte-identical body and status of the entries-off answer', async () => {
    runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = undefined
    const off = await submit(createFakePayload())
    runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
    const noPage = await submit(createFakePayload({ pages: [] }))
    expect(noPage).toEqual(off)
    expect(noPage.status).toBe(404)
  })

  it('a failing page read fails closed too', async () => {
    const fake = createFakePayload()
    const original = fake.payload.find.getMockImplementation()!
    fake.payload.find.mockImplementation(async (arg: { collection: string }) => {
      if (arg.collection === 'pages') throw new Error('d1 down')
      return original(arg)
    })
    const res = await submit(fake)
    expect(res.status).toBe(404)
    expect(fake.mails).toHaveLength(0)
    expect(fake.entries()).toHaveLength(0)
  })

  it('the honeypot and validation answers do not depend on the page (no oracle on it)', async () => {
    const fake = createFakePayload({ pages: [] })
    expect((await submit(fake, { ...entry, homepage: 'x' })).status).toBe(200)
    expect((await submit(fake, { ...entry, kvkNummer: '1' })).status).toBe(422)
  })

  it('a published page with a contest block still takes the entry, mails it and stores it', async () => {
    const fake = createFakePayload({ pages: [landing({ verifyEmail: { subject: 'Bevestig nu', body: 'Hallo.' } })] })
    expect(await submit(fake)).toEqual({ status: 200, body: { ok: true } })
    expect(fake.entries()).toHaveLength(1)
    expect(fake.mails).toHaveLength(1)
    expect(fake.mails[0].subject).toBe('Bevestig nu')
    expect(tokenFromMail(fake.mails[0])).toMatch(/^[a-f0-9]{64}$/)
  })

  it('the English entry reads the page for its own locale (fallbackLocale: false, and NL for hasOwnLocaleLayout)', async () => {
    const fake = createFakePayload({ pages: [landing({})] })
    await submit(fake, { ...entry, locale: 'en' })
    const calls = (fake.payload.find as any).mock.calls
      .map((c: any[]) => c[0])
      .filter((a: any) => a.collection === 'pages')
    expect(calls.some((c: any) => c.locale === 'en' && c.fallbackLocale === false)).toBe(true)
    expect(calls.some((c: any) => c.locale === 'nl' && c.fallbackLocale === false)).toBe(true)
    expect(fake.mails[0].subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.en)
  })

  it('an NL-only published page: EN submit is 404 closed (nothing stored/mailed/logged), NL still works', async () => {
    const pages = [
      landing({ verifyEmail: { subject: 'Bevestig NL', body: 'Hallo in het Nederlands.' } }, 'published', 'nl'),
    ]
    const afterEn = createFakePayload({ pages })
    expect(await submit(afterEn, { ...entry, locale: 'en' })).toEqual({
      status: 404,
      body: { ok: false, error: 'closed' },
    })
    expect(afterEn.mails).toHaveLength(0)
    expect(afterEn.entries()).toHaveLength(0)
    expect(afterEn.attempts()).toHaveLength(0)
    expect(
      afterEn.ops.filter((op) => op.startsWith('create:') || op.startsWith('update:') || op.startsWith('mail:')),
    ).toEqual([])

    const nl = createFakePayload({ pages })
    expect(await submit(nl)).toEqual({ status: 200, body: { ok: true } })
    expect(nl.entries()).toHaveLength(1)
    expect(nl.mails).toHaveLength(1)
    expect(nl.mails[0].subject).toBe('Bevestig NL')
    expect(nl.mails[0].text).toContain('Hallo in het Nederlands.')
    expect(nl.mails[0].text).toContain('/nl/prijsvraag/bevestigen')
    expect(nl.mails[0].text).not.toContain('/en/contest/confirm')
  })

  it('an EN layout with its own block ids still mails the English copy, not the Dutch', async () => {
    const bilingual = {
      id: 9001,
      slug: 'prijsvraag',
      _status: 'published',
      layouts: {
        nl: [{ id: 'contest-nl', blockType: 'contestEntry', verifyEmail: { subject: 'Bevestig NL', body: 'NL intro' } }],
        en: [{ id: 'contest-en', blockType: 'contestEntry', verifyEmail: { subject: 'Confirm EN', body: 'EN intro' } }],
      },
    }
    const fake = createFakePayload({ pages: [bilingual] })
    expect(await submit(fake, { ...entry, locale: 'en' })).toEqual({ status: 200, body: { ok: true } })
    expect(fake.mails[0].subject).toBe('Confirm EN')
    expect(fake.mails[0].text).toContain('EN intro')
    expect(fake.mails[0].text).toContain('/en/contest/confirm')
    expect(fake.mails[0].text).not.toContain('NL intro')
  })
})

describe('no [PLACEHOLDER] string can reach a real mail', () => {
  it('the code defaults are real, neutral and placeholder-free, per locale', () => {
    expect(CONTEST_MAIL_DEFAULT_SUBJECT).toEqual({ nl: 'Bevestig je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’', en: 'Confirm your entry for the ‘Most old-fashioned business website’ contest' })
    for (const locale of ['nl', 'en'] as const) {
      expect(CONTEST_MAIL_DEFAULT_SUBJECT[locale]).not.toMatch(PLACEHOLDER)
      expect(CONTEST_MAIL_DEFAULT_INTRO[locale]).not.toMatch(PLACEHOLDER)
      expect(CONTEST_MAIL_DEFAULT_INTRO[locale].length).toBeGreaterThan(20)
    }
  })

  it('a published page with empty subject and intro mails the neutral defaults (not a placeholder), end to end', async () => {
    for (const locale of ['nl', 'en'] as const) {
      const fake = createFakePayload({ pages: [landing({ verifyEmail: { subject: '', body: '  ' } })] })
      expect((await submit(fake, { ...entry, locale })).status).toBe(200)
      const mail = fake.mails[0]
      expect(mail.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT[locale])
      expect(mail.text.startsWith(CONTEST_MAIL_DEFAULT_INTRO[locale] + '\n\n')).toBe(true)
      expect(mail.subject + mail.text).not.toMatch(PLACEHOLDER)
    }
  })

  it('a block without any verifyEmail group does the same', async () => {
    const fake = createFakePayload({ pages: [landing({})] })
    await submit(fake)
    expect(fake.mails[0].subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    expect(fake.mails[0].subject + fake.mails[0].text).not.toMatch(PLACEHOLDER)
  })

  it('CMS copy that carries a [PLACEHOLDER] marker (unfinished copy, local fixtures) is replaced per field', async () => {
    const fake = createFakePayload({
      pages: [
        landing({
          verifyEmail: {
            subject: '[PLACEHOLDER] Bevestig',
            body: '[PLACEHOLDER] Intro',
            outro: '[PLACEHOLDER] Tot ziens',
          },
        }),
      ],
    })
    await submit(fake)
    const mail = fake.mails[0]
    expect(mail.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    expect(mail.text.startsWith(CONTEST_MAIL_DEFAULT_INTRO.nl)).toBe(true)
    expect(mail.text).not.toContain('Tot ziens')
    expect(mail.subject + mail.text).not.toMatch(PLACEHOLDER)
    // A good field next to a placeholder one is kept.
    const mixed = renderVerifyEmail({ subject: 'Bevestig', body: '[PLACEHOLDER] x', outro: 'Tot ziens' }, tokens)
    expect(mixed.subject).toBe('Bevestig')
    expect(mixed.text).toContain('Tot ziens')
    expect(mixed.text).not.toMatch(PLACEHOLDER)
  })

  it('also catches the marker in odd forms: casing, spaces, full-width, zero-width splits', () => {
    for (const marker of ['[placeholder]', '[ PlaceHolder ]', '［ＰＬＡＣＥＨＯＬＤＥＲ］', '[PLACE\u200BHOLDER]', '[PLACEHOLDER', 'PLACEHOLDER]']) {
      const mail = renderVerifyEmail({ subject: `${marker} s`, body: `${marker} b`, outro: `${marker} o` }, tokens)
      expect(mail.subject, marker).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
      expect(mail.text, marker).not.toMatch(PLACEHOLDER)
      expect(mail.text, marker).toContain(CONTEST_MAIL_DEFAULT_INTRO.nl)
      expect(contestMailSubjectLine(`${marker} s`, 'en'), marker).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.en)
    }
  })

  it('also catches accents, lookalikes, other brackets, and a bare all-caps PLACEHOLDER', () => {
    const markers = [
      '<placeholder>',
      '(placeholder)',
      '⟦placeholder⟧',
      '【placeholder】',
      '〔placeholder〕',
      '‹placeholder›',
      '«placeholder»',
      'PLACEHOLDEŔ',
      'P̲LACEHOLDER',
      'РLACEHOLDER', // Cyrillic Р
      'PLACEH0LDER',
      'PLACE HOLDER',
      'PLACEHOLDER',
    ]
    for (const marker of markers) {
      const mail = renderVerifyEmail({ subject: `${marker} s`, body: `${marker} b`, outro: `${marker} o` }, tokens)
      expect(mail.subject, marker).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
      expect(mail.text, marker).not.toMatch(PLACEHOLDER)
      expect(mail.text, marker).toContain(CONTEST_MAIL_DEFAULT_INTRO.nl)
    }
    // `{placeholder}` is removed by the existing `{…}` strip, so the field is empty
    // and already falls back to the same default (a curly-bracket form of the marker).
    const braces = renderVerifyEmail({ subject: '{placeholder}', body: '{placeholder}', outro: '{placeholder}' }, tokens)
    expect(braces.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    expect(braces.text).toContain(CONTEST_MAIL_DEFAULT_INTRO.nl)
    expect(braces.text).not.toMatch(PLACEHOLDER)
  })

  it('keeps ordinary prose that only mentions the word', () => {
    const prose = 'Dit is geen placeholder-tekst.'
    const mail = renderVerifyEmail({ subject: 'Bevestig', body: prose, outro: 'Tot ziens' }, tokens)
    expect(mail.subject).toBe('Bevestig')
    expect(mail.text).toContain(prose)
    expect(mail.text).toContain('Tot ziens')
  })

  it('verifyEmailCopyFromBlock never returns a placeholder string any more', () => {
    for (const block of [null, undefined, {}, { verifyEmail: {} }]) {
      const copy = verifyEmailCopyFromBlock(block)
      expect(JSON.stringify(copy)).not.toMatch(PLACEHOLDER)
    }
    expect(verifyEmailCopyFromBlock(null)).toEqual({ subject: '', body: '', outro: '' })
  })

  it('every mail the endpoint can send is placeholder-free, whatever the page holds', async () => {
    const pages: Row[][] = [
      [landing({})],
      [landing({ verifyEmail: { subject: '', body: '' } })],
      [landing({ verifyEmail: { subject: '[PLACEHOLDER]', body: '[PLACEHOLDER]' } })],
      [landing({ verifyEmail: { subject: '{link}', body: '{company}' } })],
    ]
    for (const set of pages) {
      const fake = createFakePayload({ pages: set })
      await submit(fake)
      expect(fake.mails).toHaveLength(1)
      expect(fake.mails[0].subject + '\n' + fake.mails[0].text).not.toMatch(PLACEHOLDER)
    }
  })
})
