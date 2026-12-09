import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import config from '@payload-config'
import { isStaticBuild } from '@rinsly-com/site-core/lib/contentSnapshot'

import { createSlugRoute } from '@rinsly-com/site-core/app'
import { getPageBySlug } from '@rinsly-com/site-core/lib/pages'
import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'

import { extraRenderers } from '@/blockRenderers'
import { EDITOR_SITE_ID, EDITOR_TENANT } from '@/lib/editorScope'
import { siteConfig } from '@/site.config'

import { CONTEST_PREVIEW_ROBOTS } from './contestPreview'
import { resolveContestPreview } from './contestPreviewAuth'
import { contestRobotsOverride } from './contestWoerden'
import {
  CONTEST_PAGES,
  contestPath,
  hasOwnLocaleLayout,
  type ContestLocale,
  type ContestPageKind,
} from './contestSlugs'
import { readServerEnv } from './env'
import type { SearchParams } from './siteCorePreview'

export type ContestDraftOptions = { draft?: boolean }

/**
 * Load a contest CMS document the same way the generic slug route does:
 * published-only, unless an authenticated admin asked for preview
 * (`resolveContestPreview` → { draft: true } for this locale and for the NL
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

type ContestMetaPage = {
  title?: string | null
  meta?: { title?: string | null; description?: string | null } | null
}

/**
 * SEO/OG for a preview request must come from the draft document. site-core's
 * slug `generateMetadata` does not accept searchParams and always looks up the
 * published page, so we build title/description here and still force noindex.
 */
export function metadataFromContestPage(page: ContestMetaPage | null | undefined): Metadata {
  if (!page) return {}
  const metaTitle = page.meta?.title?.trim() || undefined
  const title = metaTitle ? { absolute: metaTitle } : page.title?.trim() || undefined
  const description = page.meta?.description?.trim() || undefined
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
  }
}

/**
 * Serves one contest CMS document on its localized public path (BD-20):
 * /nl/prijsvraag, /nl/prijsvraag/actievoorwaarden, /nl/prijsvraag/privacy,
 * /en/contest, /en/contest/terms, /en/contest/privacy. The route folder fixes
 * the locale, so /en/prijsvraag and /nl/contest 404. An EN path renders only when the EN document has its own
 * layout (not the Dutch fallback), so a missing EN translation is a 404, not
 * Dutch text on an English URL.
 *
 * Preview is `?preview=1` plus a valid Payload JWT plus the admin role
 * (`resolveContestPreview`). There is no Next draft-mode cookie and no
 * preview secret. A visitor who sends a draft-mode cookie, `?preview=1`
 * without a session, or a signed-in non-admin (e.g. editor) still gets
 * published-only data and 404s when the page exists only as a draft. When a
 * published page also has a newer draft, that editor still sees the published
 * document: this route does not forward `searchParams` (so not `?preview=1`)
 * to site-core's `createSlugRoute` unless the admin gate returned
 * `isPreview: true`. Confirm routes do not take searchParams, and contest
 * slugs 404 on the generic `[slug]` route, so this is the only contest path
 * into site-core preview. The
 * prod static export is unaffected (`resolvePreview` bails out on
 * `isStaticBuild()`; `loadPreviewShell` is omitted during that build and
 * stripped from this file by `scripts/build-static.mjs`).
 */
export function createContestRoute(kind: ContestPageKind, routeLocale: ContestLocale) {
  const cmsSlug = CONTEST_PAGES[kind].cmsSlug
  const previewShell = isStaticBuild()
    ? {}
    : {
        loadPreviewShell: () => import('@/components/PreviewShell'),
      }
  const route = createSlugRoute({
    siteConfig,
    config,
    extraRenderers,
    ...previewShell,
    siteId: EDITOR_SITE_ID,
    tenant: EDITOR_TENANT,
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
    const { isPreview } = await resolveContestPreview({ config, searchParams })
    if (locale !== routeLocale || !(await available(isPreview))) return {}
    const base = isPreview
      ? metadataFromContestPage(await loadContestPage(cmsSlug, routeLocale, { draft: true }))
      : await route.generateMetadata({ params: slugParams(locale) })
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
    const { isPreview } = await resolveContestPreview({ config, searchParams })
    if (locale !== routeLocale || !(await available(isPreview))) notFound()
    // site-core re-runs resolvePreview for any authenticated user. Only forward
    // searchParams (including ?preview=1) when the admin gate already said yes.
    return (
      <route.Page params={slugParams(locale)} searchParams={isPreview ? searchParams : undefined} />
    )
  }

  return { generateMetadata, Page }
}
