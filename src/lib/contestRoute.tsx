import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import config from '@payload-config'

import { createSlugRoute } from '@rinsly-com/site-core/app'
import { getPageBySlug } from '@rinsly-com/site-core/lib/pages'
import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'

import { extraRenderers } from '@/blockRenderers'
import { siteConfig } from '@/site.config'

import { contestRobotsOverride } from './contestWoerden'
import {
  CONTEST_PAGES,
  contestPath,
  hasOwnLocaleLayout,
  type ContestLocale,
  type ContestPageKind,
} from './contestSlugs'
import { readServerEnv } from './env'

/**
 * Serves one contest CMS document on its localized public path (BD-20):
 * /nl/prijsvraag, /nl/prijsvraag/actievoorwaarden, /nl/prijsvraag/privacy,
 * /en/contest, /en/contest/terms, /en/contest/privacy. The route folder fixes
 * the locale, so /en/prijsvraag and /nl/contest 404. An EN path renders only when the EN document has its own
 * layout (not the Dutch fallback), so a missing EN translation is a 404, not
 * Dutch text on an English URL.
 *
 * No live preview here (no `loadPreviewShell`): the admin preview opens
 * /{locale}/{cmsSlug}, which the generic route 404s for these slugs. Known
 * limit, listed in the PR.
 */
export function createContestRoute(kind: ContestPageKind, routeLocale: ContestLocale) {
  const cmsSlug = CONTEST_PAGES[kind].cmsSlug
  const route = createSlugRoute({ siteConfig, config, extraRenderers })

  async function available(): Promise<boolean> {
    const page = await getPageBySlug(config, cmsSlug, routeLocale)
    if (!page) return false
    if (routeLocale === 'nl') return true
    return hasOwnLocaleLayout(page, await getPageBySlug(config, cmsSlug, 'nl'))
  }

  async function enAvailable(): Promise<boolean> {
    const en = await getPageBySlug(config, cmsSlug, 'en')
    return Boolean(en) && hasOwnLocaleLayout(en, await getPageBySlug(config, cmsSlug, 'nl'))
  }

  type Props = { params: Promise<{ locale: string }> }
  const slugParams = (locale: string) => Promise.resolve({ locale, slug: cmsSlug })

  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params
    if (locale !== routeLocale || !(await available())) return {}
    const base = await route.generateMetadata({ params: slugParams(locale) })
    const canonical = absoluteUrl(siteConfig, contestPath(kind, routeLocale))
    const languages: Record<string, string> = {
      'nl-NL': absoluteUrl(siteConfig, contestPath(kind, 'nl')),
    }
    if (await enAvailable()) languages.en = absoluteUrl(siteConfig, contestPath(kind, 'en'))
    languages['x-default'] = languages['nl-NL'] ?? canonical
    const robots = contestRobotsOverride(cmsSlug, readServerEnv().RINSLY_FLAG_CONTEST_WOERDEN_PAGE)
    return {
      ...base,
      alternates: { canonical, languages },
      ...(base.openGraph ? { openGraph: { ...base.openGraph, url: canonical } } : {}),
      ...(robots ?? {}),
    }
  }

  async function Page({ params }: Props) {
    const { locale } = await params
    if (locale !== routeLocale || !(await available())) notFound()
    return <route.Page params={slugParams(locale)} />
  }

  return { generateMetadata, Page }
}
