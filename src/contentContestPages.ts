import { CONTEST_PAGES, type ContestLocale } from './lib/contestSlugs'

/**
 * Contest CMS documents the content endpoint may be used on (Yaron, 2 Dec 23:11:
 * PR first, then drafts on accp). The allowlist itself is field-path based and
 * cannot name a page: `meta.title` / `meta.description` already apply to every
 * page, including these, in both locales. Marketeer addresses a page by slug
 * (`rinsly content get <slug>`) and locale (`body.locale`); the three CMS slugs
 * × two locales are the six targets.
 *
 * Layout / form copy is not pinned yet: those paths need Payload row ids from
 * the accp drafts, which do not exist until after this PR. Admin-only fields
 * (`verifyEmail`, and entry fields such as `manualVerify`) stay off the
 * allowlist; tests lock that down because the endpoint writes with
 * `overrideAccess: true`.
 */
export const CONTENT_ENDPOINT_CONTEST_PAGES: readonly {
  slug: string
  locale: ContestLocale
}[] = (['nl', 'en'] as const).flatMap((locale) =>
  Object.values(CONTEST_PAGES).map((page) => ({
    slug: page.cmsSlug,
    locale,
  })),
)
