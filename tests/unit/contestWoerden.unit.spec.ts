import { describe, expect, it } from 'vitest'

import {
  CONTEST_PAGES,
  CONTEST_WINDOW,
  CONTEST_WOERDEN_PUBLICITY_TEXT_VERSION,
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
  validateContestEntry,
} from '../../src/lib/contestWoerden'
import {
  contestFieldErrors,
  contestStatusFrom,
  missingContestFields,
  normalizeContestKvk as normalizeKvk,
  splitLinkToken,
  stripEditorialMarkers,
  EMPTY_CONTEST_FORM,
} from '../../src/lib/contestForm'
import {
  PLACEHOLDER_NOINDEX_SLUGS,
  SITEMAP_EXCLUDED_SLUGS,
  slugsForSitemap,
} from '../../src/lib/sitemapSlugs'

const NOW = new Date('2026-12-02T13:00:00.000Z')

const valid = {
  kvkNummer: '1234 5678',
  website: 'bakkerij-voorbeeld.nl',
  email: 'Info@Bakkerij-Voorbeeld.nl',
  terms: true,
  publicityAcknowledged: true,
}

describe('validateContestEntry (form spec 13 Dec 2026)', () => {
  it('accepts a complete self-entry and stamps both boxes with the server clock and text versions', () => {
    const result = validateContestEntry(
      { ...valid, termsAcceptedAt: '1999-01-01T00:00:00Z', publicityAcknowledgedAt: '1999', locale: 'en' },
      NOW,
    )
    expect(result).toEqual({
      ok: true,
      entry: {
        kvkNummer: '12345678',
        website: 'https://bakkerij-voorbeeld.nl/',
        email: 'info@bakkerij-voorbeeld.nl',
        locale: 'en',
        termsAccepted: true,
        termsAcceptedAt: NOW.toISOString(),
        termsVersion: CONTEST_WOERDEN_TERMS_VERSION,
        publicityAcknowledged: true,
        publicityAcknowledgedAt: NOW.toISOString(),
        publicityTextVersion: CONTEST_WOERDEN_PUBLICITY_TEXT_VERSION,
      },
    })
  })

  it('stores only the agreed fields: the 2 Dec fields, phone, newsletter or a nominated business are dropped', () => {
    const result = validateContestEntry(
      {
        ...valid,
        bedrijfsnaam: 'Bakkerij',
        contactNaam: 'Echte Eigenaar',
        motivatie: 'x',
        telefoon: '0612345678',
        nieuwsbrief: true,
        genomineerd: 'Ander Bedrijf',
      },
      NOW,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(Object.keys(result.entry).sort()).toEqual(
      [
        'email',
        'kvkNummer',
        'locale',
        'publicityAcknowledged',
        'publicityAcknowledgedAt',
        'publicityTextVersion',
        'termsAccepted',
        'termsAcceptedAt',
        'termsVersion',
        'website',
      ].sort(),
    )
  })

  it.each([
    ['email', { email: '' }, 'emailRequired'],
    ['email', { email: 'not-an-email' }, 'emailInvalid'],
    ['email', { email: `${'a'.repeat(250)}@b.nl` }, 'emailInvalid'],
    ['email', { email: 'in\u200Bfo@bakkerij.nl' }, 'emailInvalid'],
    ['kvkNummer', { kvkNummer: '' }, 'kvkRequired'],
    ['kvkNummer', { kvkNummer: ' - . ' }, 'kvkRequired'],
    ['kvkNummer', { kvkNummer: '1234567' }, 'kvkFormat'],
    ['kvkNummer', { kvkNummer: '123456789' }, 'kvkFormat'],
    ['kvkNummer', { kvkNummer: 12345678 }, 'kvkRequired'],
    ['website', { website: '  ' }, 'websiteRequired'],
    ['website', { website: 'geen site' }, 'websiteInvalid'],
    ['website', { website: 'javascript:alert(1)' }, 'websiteInvalid'],
    ['website', { website: 'ftp://bakkerij.nl' }, 'websiteInvalid'],
    ['website', { website: 'localhost' }, 'websiteInvalid'],
    ['website', { website: 'https://user:pw@example.nl' }, 'websiteInvalid'],
    ['website', { website: `https://b.nl/${'a'.repeat(2050)}` }, 'websiteInvalid'],
  ])('rejects a bad %s (%j) with %s', (field, patch, key) => {
    expect(validateContestEntry({ ...valid, ...patch }, NOW)).toEqual({
      ok: false,
      fields: [field],
      errors: { [field]: key },
    })
  })

  it.each([
    ['terms', 'termsRequired'],
    ['publicityAcknowledged', 'publicityRequired'],
  ])('requires box %s as a literal true', (box, key) => {
    for (const value of [false, 'true', 'on', 1, undefined, null]) {
      expect(validateContestEntry({ ...valid, [box]: value }, NOW)).toEqual({
        ok: false,
        fields: [box],
        errors: { [box]: key },
      })
    }
  })

  it('reports every invalid field at once, in form order', () => {
    const result = validateContestEntry({}, NOW)
    expect(result).toEqual({
      ok: false,
      fields: ['email', 'kvkNummer', 'website', 'terms', 'publicityAcknowledged'],
      errors: {
        email: 'emailRequired',
        kvkNummer: 'kvkRequired',
        website: 'websiteRequired',
        terms: 'termsRequired',
        publicityAcknowledged: 'publicityRequired',
      },
    })
  })

  it('normalises the website (https:// added, trimmed) and strips control characters', () => {
    const result = validateContestEntry({ ...valid, website: '  www.bakkerij.nl/pad\r\n ' }, NOW)
    expect(result.ok && result.entry.website).toBe('https://www.bakkerij.nl/pad')
    expect(validateContestEntry({ ...valid, website: 'http://bakkerij.nl' }, NOW).ok).toBe(true)
  })

  it('client and server share one rule set (missingContestFields mirrors the server)', () => {
    const data = { ...EMPTY_CONTEST_FORM, email: 'x', kvkNummer: '1234', website: 'b.nl', terms: true }
    const server = validateContestEntry({ ...data }, NOW)
    expect(server.ok).toBe(false)
    if (server.ok) return
    expect(missingContestFields(data)).toEqual(server.fields)
    expect(contestFieldErrors(data)).toEqual(server.errors)
  })
})

describe('helpers', () => {
  it('normalizeEntryUrl keeps http(s) only', () => {
    expect(normalizeEntryUrl('https://example.nl/pad')).toBe('https://example.nl/pad')
    expect(normalizeEntryUrl('example.nl')).toBe('https://example.nl/')
    expect(normalizeEntryUrl('ftp://example.nl')).toBeNull()
    expect(normalizeEntryUrl('mailto:a@example.nl')).toBeNull()
    expect(normalizeEntryUrl('localhost')).toBeNull()
  })

  it('the internal mail names the KvK number only, never the e-mail address or website', () => {
    const text = contestNotificationText({ kvkNummer: '12345678' })
    expect(text).toContain('KvK-nummer: 12345678')
    expect(text).not.toMatch(/@|https?:/)
    expect(contestMailSubject('1234\r\n5678')).toBe(
      'Nieuwe inzending Ouderwetste website van Woerden: KvK 12345678',
    )
  })

  it('strips editorial markers such as <!-- 13 Dec: Lawyer --> (Lawyer A9)', () => {
    expect(stripEditorialMarkers('Ik ga akkoord. <!-- 13 Dec: Lawyer -->')).toBe('Ik ga akkoord.')
    expect(stripEditorialMarkers('A <!-- x\ny --> B')).toBe('A  B')
    expect(stripEditorialMarkers('open <!-- never closed')).toBe('open')
    expect(stripEditorialMarkers(null)).toBe('')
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
    // No 'notYetOpen' state any more (Yaron 13 Dec 01:49, signups open right away).
    ['2026-12-02T13:00:00.000Z', 'open'],
    ['2027-01-12T07:59:59.999Z', 'open'],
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
    // 'not_open' is no longer sent; an unknown error is a plain error state.
    expect(contestStatusFrom(403, { ok: false, error: 'not_open' })).toBe('error')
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

  it('starts with both boxes unticked and reports every field missing', () => {
    expect(EMPTY_CONTEST_FORM.terms || EMPTY_CONTEST_FORM.publicityAcknowledged).toBe(false)
    expect(missingContestFields(EMPTY_CONTEST_FORM)).toEqual([
      'email',
      'kvkNummer',
      'website',
      'terms',
      'publicityAcknowledged',
    ])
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
          kvkNummer: '1234567',
          website: 'https://b.nl',
          email: 'n@b.nl',
          terms: true,
          publicityAcknowledged: true,
        },
      },
      new Date('2027-02-01T10:00:00.000Z'),
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.fields).toContain('kvkNummer')
  })
})
