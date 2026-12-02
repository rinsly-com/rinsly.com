// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { isAllowlisted } from '../../node_modules/@rinsly-com/site-core/src/content/allowlist'

import { contentAllowlist } from '@/contentAllowlist'
import { CONTENT_ENDPOINT_CONTEST_PAGES } from '@/contentContestPages'
import { CONTEST_PAGES } from '@/lib/contestSlugs'

const allowed = (path: string, collection = 'pages') =>
  isAllowlisted(contentAllowlist, { kind: 'collection', slug: collection, path })

describe('content endpoint: contest pages (six slug × locale targets)', () => {
  it('lists the three CMS slugs in both locales, matching how the endpoint is locale-keyed', () => {
    expect(CONTENT_ENDPOINT_CONTEST_PAGES).toEqual([
      { slug: 'prijsvraag', locale: 'nl' },
      { slug: 'prijsvraag-actievoorwaarden', locale: 'nl' },
      { slug: 'prijsvraag-privacy', locale: 'nl' },
      { slug: 'prijsvraag', locale: 'en' },
      { slug: 'prijsvraag-actievoorwaarden', locale: 'en' },
      { slug: 'prijsvraag-privacy', locale: 'en' },
    ])
    expect(CONTENT_ENDPOINT_CONTEST_PAGES).toHaveLength(6)
    expect(new Set(CONTENT_ENDPOINT_CONTEST_PAGES.map((p) => p.slug))).toEqual(
      new Set(Object.values(CONTEST_PAGES).map((p) => p.cmsSlug)),
    )
  })

  it('already allows the every-page SEO fields Marketeer uses on those slugs, in either locale', () => {
    for (const { slug, locale } of CONTENT_ENDPOINT_CONTEST_PAGES) {
      expect(slug && locale).toBeTruthy()
      expect(allowed('meta.title')).toBe(true)
      expect(allowed('meta.description')).toBe(true)
    }
  })

  it('refuses verifyEmail, manualVerify and other contest admin fields (overrideAccess would otherwise skip field access)', () => {
    const blockId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
    const refused = [
      'verifyEmail',
      'verifyEmail.subject',
      'verifyEmail.body',
      'verifyEmail.outro',
      `layout.${blockId}.verifyEmail`,
      `layout.${blockId}.verifyEmail.subject`,
      `layout.${blockId}.verifyEmail.body`,
      `layout.${blockId}.verifyEmail.outro`,
      'manualVerify',
      'winner',
      'verifyTokenHash',
      'mailCapped',
      'replacedBeforeConfirm',
      'emailDomainMismatch',
      `layout.${blockId}.manualVerify`,
    ]
    for (const path of refused) {
      expect(allowed(path), path).toBe(false)
    }
    // Entry collection is not on the allowlist at all.
    expect(allowed('manualVerify', 'actie-inzendingen')).toBe(false)
    expect(allowed('winner', 'actie-inzendingen')).toBe(false)
    expect(allowed('verifyTokenHash', 'actie-inzendingen')).toBe(false)
  })

  it('does not add create/delete or a new collection: still only pages + footer, and not slug/_status', () => {
    expect(Object.keys(contentAllowlist.collections)).toEqual(['pages'])
    expect(Object.keys(contentAllowlist.globals)).toEqual(['footer'])
    for (const path of ['slug', 'title', '_status', 'id']) {
      expect(allowed(path), path).toBe(false)
    }
  })
})
