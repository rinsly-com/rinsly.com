import {
  CONTEST_PAGES,
  CONTEST_WOERDEN_SLUGS,
  contestPath,
  type ContestPageKind,
} from './contestSlugs'

/**
 * Published slugs that stay on the site but are omitted from sitemap.xml.
 *
 * /nl/privacy, /en/privacy, /nl/voorwaarden and /en/voorwaarden are live with
 * noindex,nofollow. The slug is shared across locales, so dropping these two
 * slugs removes exactly those four URLs. /domeinnaamregistratie is a public
 * legal page (Cbw); it is not noindex and is not excluded from the sitemap.
 *
 * Placeholder slugs in PLACEHOLDER_NOINDEX_SLUGS stay noindex and omitted
 * from the sitemap until Yaron decides otherwise. The seed only writes
 * meta.noindex for a page row it creates; it never rewrites an existing page.
 * For a page that already exists, set meta.noindex to false through the
 * content endpoint or in the admin, and remove the slug from this set, or
 * the page stays noindex while the sitemap lists it.
 */
export const PLACEHOLDER_NOINDEX_SLUGS = new Set([
  'cases',
  'website-laten-maken-woerden',
  // Niche landing pages (migration 20261213_001000): drafts until Yaron's publish OK. The slugs
  // are proposals; they stay noindex and out of the sitemap until Yaron says otherwise.
  'website-voor-cultuur',
  'website-voor-praktijken',
  'website-voor-kantoren',
  'voor-ontwerpstudios',
])

/**
 * CMS slugs of the contest pages stay out of sitemap.xml permanently (they are
 * the internal document slugs, not the public localized paths). Public contest
 * URLs are added by contestSitemapPaths() only when the go-live page flag is
 * on (Code Review / Bugbot 4770458657).
 */
export const SITEMAP_EXCLUDED_SLUGS = new Set([
  'privacy',
  'voorwaarden',
  ...PLACEHOLDER_NOINDEX_SLUGS,
  ...CONTEST_WOERDEN_SLUGS,
])

const CONTEST_KINDS = Object.keys(CONTEST_PAGES) as ContestPageKind[]

/**
 * Public contest paths to list in sitemap.xml. Empty while the page flag is off.
 *
 * A contest URL is listed only when that locale's published document is
 * indexable. While the page flag is off the contest routes force noindex, so
 * nothing is listed. While the flag is on, the document's own meta.noindex
 * decides, which is the same source the contest page metadata uses.
 */
export function contestSitemapPaths(opts: {
  pageFlagOn: boolean
  enKinds?: ReadonlySet<ContestPageKind>
  nlNoindexKinds?: ReadonlySet<ContestPageKind>
  enNoindexKinds?: ReadonlySet<ContestPageKind>
}): string[] {
  if (!opts.pageFlagOn) return []
  const en = opts.enKinds ?? new Set<ContestPageKind>()
  const nlNoindex = opts.nlNoindexKinds ?? new Set<ContestPageKind>()
  const enNoindex = opts.enNoindexKinds ?? new Set<ContestPageKind>()
  const paths: string[] = []
  for (const kind of CONTEST_KINDS) {
    if (!nlNoindex.has(kind)) paths.push(contestPath(kind, 'nl'))
    if (en.has(kind) && !enNoindex.has(kind)) paths.push(contestPath(kind, 'en'))
  }
  return paths
}

export function slugsForSitemap(pageSlugs: readonly (string | null | undefined)[]): string[] {
  return [
    'home',
    ...pageSlugs.filter(
      (slug): slug is string =>
        typeof slug === 'string' &&
        slug !== '' &&
        slug !== 'home' &&
        !SITEMAP_EXCLUDED_SLUGS.has(slug),
    ),
  ]
}

/** Page rows from getRenderablePages (slug plus optional meta.noindex). */
export type SitemapPage = {
  slug?: string | null
  updatedAt?: string | null
  meta?: { noindex?: boolean | null } | null
}

/**
 * Sitemap slugs from CMS page rows: drop the denylist, and also drop any
 * page with meta.noindex set. The denylist is the safety net when a stored
 * row is missing noindex (seed is create-only and will not rewrite it).
 */
export function slugsForSitemapFromPages(pages: readonly SitemapPage[]): string[] {
  return slugsForSitemap(
    pages.filter((page) => page.meta?.noindex !== true).map((page) => page.slug),
  )
}

/**
 * `<lastmod>` per slug: the page row's `updatedAt` as an ISO string. Rows
 * without a valid date are left out, so the sitemap omits lastmod rather than
 * inventing one.
 */
export function lastModifiedBySlug(pages: readonly SitemapPage[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const page of pages) {
    if (typeof page.slug !== 'string' || page.slug === '' || typeof page.updatedAt !== 'string')
      continue
    const time = Date.parse(page.updatedAt)
    if (Number.isNaN(time)) continue
    out.set(page.slug, new Date(time).toISOString())
  }
  return out
}
