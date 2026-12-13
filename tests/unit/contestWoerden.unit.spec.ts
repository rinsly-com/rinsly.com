import { describe, expect, it } from 'vitest'

import {
  CONTEST_MOTIVATION_MAX,
  CONTEST_PAGES,
  CONTEST_WINDOW,
  CONTEST_WOERDEN_TERMS_VERSION,
  contestFlagOn,
  contestMailSubject,
  contestNotificationText,
  contestPath,
  contestRobotsOverride,
  contestPrivacyHref,
  contestTermsHref,
  contestWindowState,
  hasOwnLocaleLayout,
  normalizeEntryUrl,
  normalizeKvk,
  validateContestEntry,
} from '../../src/lib/contestWoerden'
import {
  contestStatusFrom,
  missingContestFields,
  splitLinkToken,
  EMPTY_CONTEST_FORM,
} from '../../src/lib/contestForm'
import {
  PLACEHOLDER_NOINDEX_SLUGS,
  SITEMAP_EXCLUDED_SLUGS,
  slugsForSitemap,
} from '../../src/lib/sitemapSlugs'

const NOW = new Date('2026-12-02T13:00:00.000Z')

const valid = {
  bedrijfsnaam: 'Bakkerij Voorbeeld',
  kvkNummer: '1234 5678',
  website: 'bakkerij-voorbeeld.nl',
  contactNaam: 'Test Persoon',
  email: 'Info@Bakkerij-Voorbeeld.nl',
  motivatie: 'Onze site is uit 2009.',
  bevoegd: true,
  voorwaarden: true,
  privacy: true,
  getoond: true,
}

describe('validateContestEntry', () => {
  it('accepts a complete self-entry and stamps all three boxes with the server clock', () => {
    const result = validateContestEntry(
      { ...valid, bevoegdAt: '1999-01-01T00:00:00Z', locale: 'en' },
      NOW,
    )
    expect(result).toEqual({
      ok: true,
      entry: {
        bedrijfsnaam: 'Bakkerij Voorbeeld',
        kvkNummer: '12345678',
        website: 'https://bakkerij-voorbeeld.nl/',
        contactNaam: 'Test Persoon',
        email: 'info@bakkerij-voorbeeld.nl',
        motivatie: 'Onze site is uit 2009.',
        locale: 'en',
        bevoegdAt: NOW.toISOString(),
        voorwaardenAt: NOW.toISOString(),
        privacyAt: NOW.toISOString(),
        termsVersion: CONTEST_WOERDEN_TERMS_VERSION,
      },
    })
  })

  it('stores only the agreed fields: phone, role, newsletter or publicity values are dropped', () => {
    const result = validateContestEntry(
      {
        ...valid,
        telefoon: '0612345678',
        rol: 'eigenaar',
        nieuwsbrief: true,
        publiciteit: true,
        genomineerd: 'Ander Bedrijf',
      },
      NOW,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(Object.keys(result.entry).sort()).toEqual(
      [
        'bedrijfsnaam',
        'bevoegdAt',
        'contactNaam',
        'email',
        'kvkNummer',
        'locale',
        'motivatie',
        'privacyAt',
        'termsVersion',
        'voorwaardenAt',
        'website',
      ].sort(),
    )
  })

  it('motivation is optional and capped at 500 characters server-side', () => {
    expect(validateContestEntry({ ...valid, motivatie: '' }, NOW).ok).toBe(true)
    expect(
      validateContestEntry({ ...valid, motivatie: 'a'.repeat(CONTEST_MOTIVATION_MAX) }, NOW).ok,
    ).toBe(true)
    expect(
      validateContestEntry({ ...valid, motivatie: 'a'.repeat(CONTEST_MOTIVATION_MAX + 1) }, NOW),
    ).toEqual({
      ok: false,
      fields: ['motivatie'],
    })
  })

  it('allows an entry with no business name and no contact name', () => {
    const result = validateContestEntry({ ...valid, bedrijfsnaam: '  ', contactNaam: '' }, NOW)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.entry.bedrijfsnaam).toBe('')
    expect(result.entry.contactNaam).toBe('')
  })

  it('requires the winners-shown acknowledgement as a literal true', () => {
    expect(validateContestEntry({ ...valid, getoond: false }, NOW)).toEqual({
      ok: false,
      fields: ['getoond'],
    })
  })

  it.each([
    ['kvkNummer', { kvkNummer: '1234567' }],
    ['kvkNummer', { kvkNummer: 12345678 }],
    ['website', { website: 'geen site' }],
    ['website', { website: 'javascript:alert(1)' }],
    ['website', { website: 'https://user:pw@example.nl' }],
    ['email', { email: 'not-an-email' }],
  ])('rejects a bad %s', (field, patch) => {
    expect(validateContestEntry({ ...valid, ...patch }, NOW)).toEqual({
      ok: false,
      fields: [field],
    })
  })

  it.each(['bevoegd', 'voorwaarden', 'privacy'])('requires box %s as a literal true', (box) => {
    for (const value of [false, 'true', 'on', 1, undefined]) {
      expect(validateContestEntry({ ...valid, [box]: value }, NOW)).toEqual({
        ok: false,
        fields: [box],
      })
    }
  })

  it('strips control characters from single-line fields', () => {
    const result = validateContestEntry({ ...valid, bedrijfsnaam: 'Bakkerij\r\nBcc: x@y.z' }, NOW)
    expect(result.ok && result.entry.bedrijfsnaam).toBe('BakkerijBcc: x@y.z')
  })
})

describe('helpers', () => {
  it('normalizeEntryUrl keeps http(s) only', () => {
    expect(normalizeEntryUrl('https://example.nl/pad')).toBe('https://example.nl/pad')
    expect(normalizeEntryUrl('ftp://example.nl')).toBeNull()
    expect(normalizeEntryUrl('localhost')).toBeNull()
  })

  it('the internal mail names the business only, never the contact, e-mail or KvK', () => {
    const text = contestNotificationText({
      bedrijfsnaam: 'Bakkerij Voorbeeld',
    })
    expect(text).toContain('Bakkerij Voorbeeld')
    expect(text).not.toMatch(/@|12345678|Test Persoon/)
    expect(contestMailSubject('A\r\nB')).toBe(
      'Nieuwe inzending Ouderwetste website van Woerden: AB',
    )
  })

  it('contestFlagOn reads the Worker env first and defaults off', () => {
    expect(contestFlagOn('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', {})).toBe(false)
    expect(
      contestFlagOn('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', {
        RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 'yes',
      }),
    ).toBe(true)
    expect(
      contestFlagOn('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', {
        RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: 'nope',
      }),
    ).toBe(false)
  })
})

const CONTEST_WOERDEN_SLUG = CONTEST_PAGES.landing.cmsSlug
const CONTEST_WOERDEN_TERMS_SLUG = CONTEST_PAGES.terms.cmsSlug

describe('localized paths (Yaron 2 Dec 14:11)', () => {
  it('NL prijsvraag + terms + privacy, EN contest + terms + privacy', () => {
    expect(contestPath('landing', 'nl')).toBe('/nl/prijsvraag')
    expect(contestPath('terms', 'nl')).toBe('/nl/prijsvraag/actievoorwaarden')
    expect(contestPath('privacy', 'nl')).toBe('/nl/prijsvraag/privacy')
    expect(contestPath('landing', 'en')).toBe('/en/contest')
    expect(contestPath('terms', 'en')).toBe('/en/contest/terms')
    expect(contestPath('privacy', 'en')).toBe('/en/contest/privacy')
  })

  it('the form links to the same-locale terms and privacy pages (NL + EN at launch)', () => {
    expect(contestTermsHref('nl')).toBe('/nl/prijsvraag/actievoorwaarden')
    expect(contestPrivacyHref('nl')).toBe('/nl/prijsvraag/privacy')
    expect(contestTermsHref('en')).toBe('/en/contest/terms')
    expect(contestPrivacyHref('en')).toBe('/en/contest/privacy')
  })

  it('treats an EN document as present only when it has its own layout rows', () => {
    const nl = { layout: [{ id: 'a' }, { id: 'b' }] }
    expect(hasOwnLocaleLayout({ layout: [{ id: 'a' }, { id: 'b' }] }, nl)).toBe(false)
    expect(hasOwnLocaleLayout({ layout: [] }, nl)).toBe(false)
    expect(hasOwnLocaleLayout(null, nl)).toBe(false)
    expect(hasOwnLocaleLayout({ layout: [{ id: 'x' }] }, nl)).toBe(true)
    expect(hasOwnLocaleLayout({ layout: [{ id: 'x' }] }, null)).toBe(true)
  })
})

describe('entry window (Yaron 2 Dec 14:13)', () => {
  it('uses explicit CET/CEST instants', () => {
    expect(new Date(CONTEST_WINDOW.opensAt).toISOString()).toBe('2027-01-12T08:00:00.000Z')
    expect(new Date(CONTEST_WINDOW.closesAt).toISOString()).toBe('2027-04-12T15:00:00.000Z')
  })

  it.each([
    ['2026-12-02T13:00:00.000Z', 'notYetOpen'],
    ['2027-01-12T07:59:59.999Z', 'notYetOpen'],
    ['2027-01-12T08:00:00.000Z', 'open'],
    ['2027-04-12T14:59:59.999Z', 'open'],
    ['2027-04-12T15:00:00.000Z', 'closed'],
    ['2027-06-01T00:00:00.000Z', 'closed'],
  ])('%s is %s', (iso, state) => {
    expect(contestWindowState(new Date(iso))).toBe(state)
  })
})

describe('noindex and sitemap until go-live', () => {
  it('forces noindex,nofollow on both contest slugs while the page flag is off', () => {
    for (const slug of [
      CONTEST_WOERDEN_SLUG,
      CONTEST_WOERDEN_TERMS_SLUG,
      CONTEST_PAGES.privacy.cmsSlug,
    ]) {
      expect(contestRobotsOverride(slug, undefined)).toEqual({
        robots: { index: false, follow: false },
      })
      expect(contestRobotsOverride(slug, '0')).toEqual({ robots: { index: false, follow: false } })
      expect(contestRobotsOverride(slug, '1')).toBeNull()
    }
    expect(contestRobotsOverride('prijzen', undefined)).toBeNull()
  })

  it('keeps both slugs out of sitemap.xml and seeds them noindex', () => {
    expect(SITEMAP_EXCLUDED_SLUGS.has(CONTEST_WOERDEN_SLUG)).toBe(true)
    expect(SITEMAP_EXCLUDED_SLUGS.has(CONTEST_WOERDEN_TERMS_SLUG)).toBe(true)
    expect(SITEMAP_EXCLUDED_SLUGS.has(CONTEST_PAGES.privacy.cmsSlug)).toBe(true)
    expect(PLACEHOLDER_NOINDEX_SLUGS.has(CONTEST_WOERDEN_SLUG)).toBe(false)
    expect(PLACEHOLDER_NOINDEX_SLUGS.has(CONTEST_WOERDEN_TERMS_SLUG)).toBe(false)
    expect(PLACEHOLDER_NOINDEX_SLUGS.has(CONTEST_PAGES.privacy.cmsSlug)).toBe(false)
    expect(
      slugsForSitemap([
        CONTEST_WOERDEN_SLUG,
        CONTEST_WOERDEN_TERMS_SLUG,
        CONTEST_PAGES.privacy.cmsSlug,
        'prijzen',
      ]),
    ).toEqual(['home', 'prijzen'])
  })
})

describe('client form helpers', () => {
  it('maps endpoint answers to form states', () => {
    expect(contestStatusFrom(200, { ok: true })).toBe('success')
    expect(contestStatusFrom(404, { ok: false, error: 'closed' })).toBe('closed')
    expect(contestStatusFrom(403, { ok: false, error: 'ended' })).toBe('closed')
    expect(contestStatusFrom(403, { ok: false, error: 'not_open' })).toBe('notYetOpen')
    expect(contestStatusFrom(429, { ok: false, error: 'rate_limited' })).toBe('rateLimited')
    expect(contestStatusFrom(422, { ok: false, error: 'validation' })).toBe('invalid')
    expect(contestStatusFrom(500, null)).toBe('error')
    expect(contestStatusFrom(200, { ok: false })).toBe('error')
  })

  it('splits a box text on {link}', () => {
    expect(splitLinkToken('Ik heb de {link} gelezen.')).toEqual({
      before: 'Ik heb de ',
      after: ' gelezen.',
      inline: true,
    })
    expect(splitLinkToken('Zonder token')).toEqual({
      before: 'Zonder token',
      after: '',
      inline: false,
    })
  })

  it('starts with every box unticked and reports them missing', () => {
    expect(EMPTY_CONTEST_FORM.owner || EMPTY_CONTEST_FORM.shown).toBe(false)
    expect(missingContestFields(EMPTY_CONTEST_FORM, 0)).toEqual(['email'])
    expect(missingContestFields(EMPTY_CONTEST_FORM, 1)).toEqual(['kvkNummer'])
    expect(missingContestFields(EMPTY_CONTEST_FORM)).toEqual(['website', 'owner', 'shown'])
  })
})

describe('Dutch KvK number (Yaron 2 Dec 15:06, Q16)', () => {
  it('accepts exactly 8 digits after spaces, dots or hyphens, and invents no checksum', () => {
    expect(normalizeKvk('12345678')).toBe('12345678')
    expect(normalizeKvk('1234 5678')).toBe('12345678')
    expect(normalizeKvk('1234.56.78')).toBe('12345678')
    expect(normalizeKvk('1234-5678')).toBe('12345678')
    // No official KvK checksum exists; a number that would fail a made-up one still passes.
    expect(normalizeKvk('00000000')).toBe('00000000')
  })

  it('rejects anything that is not 8 digits, before any store lookup', () => {
    expect(normalizeKvk('1234567')).toBeNull()
    expect(normalizeKvk('123456789')).toBeNull()
    expect(normalizeKvk('1234567a')).toBeNull()
    expect(normalizeKvk(12345678)).toBeNull()
    const result = validateContestEntry(
      {
        ...{
          bedrijfsnaam: 'B',
          kvkNummer: '1234567',
          website: 'https://b.nl',
          contactNaam: 'N',
          email: 'n@b.nl',
          bevoegd: true,
          voorwaarden: true,
          privacy: true,
  getoond: true,
        },
      },
      new Date('2027-02-01T10:00:00.000Z'),
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.fields).toContain('kvkNummer')
  })
})
