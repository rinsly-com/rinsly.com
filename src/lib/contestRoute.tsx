import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import config from '@payload-config'

import { createSlugRoute } from '@rinsly-com/site-core/app'
import { getPageBySlug } from '@rinsly-com/site-core/lib/pages'
import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'
import { resolvePreview, type SearchParams } from './siteCorePreview'

import { extraRenderers } from '@/blockRenderers'
import { siteConfig } from '@/site.config'

import { CONTEST_PREVIEW_ROBOTS } from './contestPreview'
import { contestRobotsOverride } from './contestWoerden'
import {
  CONTEST_PAGES,
  contestPath,
  hasOwnLocaleLayout,
  type ContestLocale,
  type ContestPageKind,
} from './contestSlugs'
import { readServerEnv } from './env'

export type ContestDraftOptions = { draft?: boolean }

/**
 * Load a contest CMS document the same way the generic slug route does:
 * published-only, unless an authenticated editor asked for preview
 * (`resolvePreview` → { draft: true } for this locale and for the NL
 * comparison used by hasOwnLocaleLayout).
 */
function isPublishedDoc(page: { _status?: unknown } | null | undefined): boolean {
  return page?._status === 'published'
}

export async function loadContestPage(
  cmsSlug: string,
  locale: ContestLocale,
  options: ContestDraftOptions = {},
) {
  const page = await getPageBySlug(config, cmsSlug, locale, options)
  if (!page) return null
  // Public requests must not render a draft, even if the Local API returns
  // one when `draft: false` (seen on the local D1 adapter with a draft-only row).
  if (!options.draft && !isPublishedDoc(page)) return null
  if (locale === 'nl') return page
  const dutch = await getPageBySlug(config, cmsSlug, 'nl', options)
  const dutchForCompare = options.draft || isPublishedDoc(dutch) ? dutch : null
  return hasOwnLocaleLayout(page, dutchForCompare) ? page : null
}

/**
 * Serves one contest CMS document on its localized public path (BD-20):
 * /nl/prijsvraag, /nl/prijsvraag/actievoorwaarden, /nl/prijsvraag/privacy,
 * /en/contest, /en/contest/terms, /en/contest/privacy. The route folder fixes
 * the locale, so /en/prijsvraag and /nl/contest 404. An EN path renders only when the EN document has its own
 * layout (not the Dutch fallback), so a missing EN translation is a 404, not
 * Dutch text on an English URL.
 *
 * Preview reuses site-core's generic-route mechanism: `?preview=1` plus an
 * authenticated Payload session (`resolvePreview` in lib/preview.ts). There is
 * no Next draft-mode cookie; a visitor who sends that cookie, or
 * `?preview=1` without a session, still gets published-only data and 404s
 * when the page exists only as a draft. The prod static export is unaffected
 * (`resolvePreview` bails out on `isStaticBuild()`).
 */
export function createContestRoute(kind: ContestPageKind, routeLocale: ContestLocale) {
  const cmsSlug = CONTEST_PAGES[kind].cmsSlug
  const route = createSlugRoute({
    siteConfig,
    config,
    extraRenderers,
    loadPreviewShell: () => import('@/components/PreviewShell'),
  })

  async function available(isPreview: boolean): Promise<boolean> {
    return Boolean(await loadContestPage(cmsSlug, routeLocale, { draft: isPreview }))
  }

  async function enAvailable(isPreview: boolean): Promise<boolean> {
    return Boolean(await loadContestPage(cmsSlug, 'en', { draft: isPreview }))
  }

  type Props = { params: Promise<{ locale: string }>; searchParams?: SearchParams }
  const slugParams = (locale: string) => Promise.resolve({ locale, slug: cmsSlug })

  async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
    const { locale } = await params
    const { isPreview } = await resolvePreview({ config, searchParams })
    if (locale !== routeLocale || !(await available(isPreview))) return {}
    const base = await route.generateMetadata({ params: slugParams(locale) })
    const canonical = absoluteUrl(siteConfig, contestPath(kind, routeLocale))
    const languages: Record<string, string> = {
      'nl-NL': absoluteUrl(siteConfig, contestPath(kind, 'nl')),
    }
    if (await enAvailable(isPreview)) languages.en = absoluteUrl(siteConfig, contestPath(kind, 'en'))
    languages['x-default'] = languages['nl-NL'] ?? canonical
    const robots = isPreview
      ? CONTEST_PREVIEW_ROBOTS
      : contestRobotsOverride(cmsSlug, readServerEnv().RINSLY_FLAG_CONTEST_WOERDEN_PAGE)
    return {
      ...base,
      alternates: { canonical, languages },
      ...(base.openGraph ? { openGraph: { ...base.openGraph, url: canonical } } : {}),
      ...(robots ?? {}),
    }
  }

  async function Page({ params, searchParams }: Props) {
    const { locale } = await params
    const { isPreview } = await resolvePreview({ config, searchParams })
    if (locale !== routeLocale || !(await available(isPreview))) notFound()
    return <route.Page params={slugParams(locale)} searchParams={searchParams} />
  }

  return { generateMetadata, Page }
}
