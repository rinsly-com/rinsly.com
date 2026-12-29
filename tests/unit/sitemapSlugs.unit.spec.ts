import { describe, expect, it } from 'vitest'

import {
  PLACEHOLDER_NOINDEX_SLUGS,
  SITEMAP_EXCLUDED_SLUGS,
  contestSitemapPaths,
  slugsForSitemap,
  slugsForSitemapFromPages,
} from '../../src/lib/sitemapSlugs'
import { CONTEST_WOERDEN_SLUGS } from '../../src/lib/contestSlugs'

/** Locs on https://rinsly.com/sitemap.xml as fetched 12 Oct 2026 (18 URLs). */
const LIVE_SITEMAP_SLUGS = [
  'home',
  'contact',
  'over',
  'website',
  'prijzen',
  'platform',
  'partnerprogramma',
  'voorwaarden',
  'privacy',
]

const localePaths = (slugs: readonly string[]) =>
  slugs.flatMap((slug) =>
    (['nl', 'en'] as const).map((locale) =>
      slug === 'home' ? `/${locale}` : `/${locale}/${slug}`,
    ),
  )

describe('slugsForSitemap', () => {
  it('drops privacy and voorwaarden and keeps every other live sitemap slug', () => {
    const slugs = slugsForSitemap(LIVE_SITEMAP_SLUGS)
    const paths = localePaths(slugs)

    expect(SITEMAP_EXCLUDED_SLUGS).toEqual(
      new Set([
        'privacy',
        'voorwaarden',
        'cases',
        'website-laten-maken-woerden',
        'website-voor-cultuur',
        'website-voor-praktijken',
        'website-voor-kantoren',
        'voor-ontwerpstudios',
        'prijsvraag',
        'prijsvraag-actievoorwaarden',
        'prijsvraag-privacy',
        'prijsvraag-bevestigen',
      ]),
    )
    expect(slugsForSitemap(['domeinnaamregistratie'])).toEqual(['home', 'domeinnaamregistratie'])
    expect(paths).toEqual(
      expect.not.arrayContaining([
        '/nl/voorwaarden',
        '/en/voorwaarden',
        '/nl/privacy',
        '/en/privacy',
      ]),
    )
    expect(paths).toEqual([
      '/nl',
      '/en',
      '/nl/contact',
      '/en/contact',
      '/nl/over',
      '/en/over',
      '/nl/website',
      '/en/website',
      '/nl/prijzen',
      '/en/prijzen',
      '/nl/platform',
      '/en/platform',
      '/nl/partnerprogramma',
      '/en/partnerprogramma',
    ])
    expect(paths).toHaveLength(14)
  })

  it('keeps home first and preserves the order of the remaining pages', () => {
    expect(
      slugsForSitemap(['privacy', 'contact', 'home', 'voorwaarden', 'over', null, '']),
    ).toEqual(['home', 'contact', 'over'])
  })

  it('drops /cases and the Woerden page in both locales, even when those slugs are published', () => {
    const slugs = slugsForSitemap([...LIVE_SITEMAP_SLUGS, 'cases', 'website-laten-maken-woerden'])
    const paths = localePaths(slugs)
    expect(paths).toEqual(
      expect.not.arrayContaining([
        '/nl/cases',
        '/en/cases',
        '/nl/website-laten-maken-woerden',
        '/en/website-laten-maken-woerden',
      ]),
    )
    expect(paths).toContain('/nl/over')
    expect(paths).toContain('/en/over')
    expect(paths).toHaveLength(14)
  })
})

describe('slugsForSitemapFromPages', () => {
  it('omits noindex pages even when the slug is not in the denylist, and still drops denylisted slugs', () => {
    const slugs = slugsForSitemapFromPages([
      { slug: 'over', meta: { noindex: false } },
      { slug: 'cases', meta: { noindex: false } },
      { slug: 'website-laten-maken-woerden', meta: { noindex: true } },
      { slug: 'draft-offer', meta: { noindex: true } },
      { slug: 'privacy', meta: { noindex: true } },
    ])
    const paths = localePaths(slugs)
    expect(slugs).toEqual(['home', 'over'])
    expect(paths).toEqual(
      expect.not.arrayContaining([
        '/nl/cases',
        '/en/cases',
        '/nl/website-laten-maken-woerden',
        '/en/website-laten-maken-woerden',
        '/nl/draft-offer',
        '/en/draft-offer',
        '/nl/privacy',
        '/en/privacy',
      ]),
    )
    expect(paths).toEqual(['/nl', '/en', '/nl/over', '/en/over'])
  })
})

describe('contestSitemapPaths', () => {
  it('adds no public contest URLs while the page flag is off', () => {
    expect(
      contestSitemapPaths({ pageFlagOn: false, enKinds: new Set(['landing', 'terms', 'privacy']) }),
    ).toEqual([])
  })

  it('adds NL contest paths when the flag is on, and EN only for kinds with their own layout', () => {
    expect(contestSitemapPaths({ pageFlagOn: true })).toEqual([
      '/nl/prijsvraag',
      '/nl/prijsvraag/actievoorwaarden',
      '/nl/prijsvraag/privacy',
    ])
    expect(
      contestSitemapPaths({ pageFlagOn: true, enKinds: new Set(['landing', 'terms']) }),
    ).toEqual([
      '/nl/prijsvraag',
      '/en/contest',
      '/nl/prijsvraag/actievoorwaarden',
      '/en/contest/terms',
      '/nl/prijsvraag/privacy',
    ])
  })

  it('keeps CMS contest slugs in the permanent exclude set, not the placeholder set', () => {
    expect(PLACEHOLDER_NOINDEX_SLUGS).toEqual(
      new Set([
        'cases',
        'website-laten-maken-woerden',
        'website-voor-cultuur',
        'website-voor-praktijken',
        'website-voor-kantoren',
        'voor-ontwerpstudios',
      ]),
    )
    for (const slug of CONTEST_WOERDEN_SLUGS) {
      expect(SITEMAP_EXCLUDED_SLUGS.has(slug)).toBe(true)
      expect(PLACEHOLDER_NOINDEX_SLUGS.has(slug)).toBe(false)
    }
  })

  it('drops contest URLs whose published document is noindex', () => {
    expect(
      contestSitemapPaths({
        pageFlagOn: true,
        enKinds: new Set(['landing', 'terms', 'privacy']),
        nlNoindexKinds: new Set(['landing', 'terms', 'privacy']),
        enNoindexKinds: new Set(['landing', 'terms', 'privacy']),
      }),
    ).toEqual([])
    expect(
      contestSitemapPaths({
        pageFlagOn: true,
        enKinds: new Set(['landing']),
        nlNoindexKinds: new Set(['terms']),
        enNoindexKinds: new Set(['landing']),
      }),
    ).toEqual(['/nl/prijsvraag', '/nl/prijsvraag/privacy'])
  })
})
