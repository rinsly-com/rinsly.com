import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import config from '@payload-config'

import { resolveI18n } from '@rinsly-com/site-core/lib/locale'
import { getPageBySlug } from '@rinsly-com/site-core/lib/pages'
import { Section } from '@rinsly-com/site-core/ui'

import { ContestConfirm } from '@/components/contest/ContestConfirm'
import {
  CONTEST_PAGES,
  hasOwnLocaleLayout,
  type ContestLocale,
} from '@/lib/contestSlugs'
import {
  contestConfirmPath,
  contestEntryBlockFromPage,
  verifyPageCopyFromBlock,
} from '@/lib/contestVerify'
import { siteConfig } from '@/site.config'

/**
 * The confirm page (/nl/prijsvraag/bevestigen, /en/contest/confirm).
 *
 * It does NOT read the query string: on the static rinsly.com export this page
 * is pre-rendered, so `searchParams` would always be empty. The token travels in
 * the URL fragment and is read in the browser (see ContestConfirm).
 *
 * Gated ONLY on the landing document, like the landing routes: 404 unless a
 * published document exists in this locale (EN: with its own layout), so the
 * page never shows placeholder or draft confirm copy (Code Review 4771382746,
 * Bugbot 4822583838). The confirm route does not take searchParams (the token
 * is in the fragment), so it has no admin preview path and stays published-only.
 * It is
 * deliberately NOT gated on RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED: that is an
 * accp runtime flag, and the static prod build would otherwise drop the page
 * (and every mailed link with it) whenever the build env lacks the flag
 * (Security L-3). With entries off no confirm mail exists and the verify API
 * answers 'invalid', so the page shows the invalid/expired state.
 */
export function createContestConfirmRoute(routeLocale: ContestLocale) {
  const cmsSlug = CONTEST_PAGES.landing.cmsSlug

  async function landing() {
    const page = await getPageBySlug(config, cmsSlug, routeLocale)
    // Public requests must not render a draft, even if the Local API returns
    // one when `draft: false` (same gate as loadContestPage).
    if (!page || page._status !== 'published') return null
    if (routeLocale === 'en' && !hasOwnLocaleLayout(page, await getPageBySlug(config, cmsSlug, 'nl'))) {
      return null
    }
    return page
  }

  type Props = { params: Promise<{ locale: string }> }

  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params
    if (locale !== routeLocale) return {}
    const page = await landing()
    if (!page) return {}
    const copy = verifyPageCopyFromBlock(contestEntryBlockFromPage(page))
    // The confirm page has no CMS document of its own: its description is the landing's SEO
    // description (C1 v3 spec M3/M4), and its Open Graph / Twitter tags mirror the title and
    // description like site-core's buildPageMetadata does (they were the site default before).
    // The og/twitter part is Marketeer's suggestion (C1 v3 spec 9.6), not wording Lawyer checked.
    const description =
      page.meta?.description?.trim() || siteConfig.seo.description[routeLocale]
    const socialTitle = `${copy.confirm.title}${siteConfig.seo.titleSuffix}`
    const canonical = contestConfirmPath(routeLocale)
    return {
      title: copy.confirm.title,
      description,
      robots: { index: false, follow: false },
      alternates: { canonical },
      openGraph: {
        type: 'website',
        siteName: siteConfig.name,
        locale: resolveI18n(siteConfig).og(routeLocale),
        url: canonical,
        title: socialTitle,
        description,
      },
      twitter: { card: 'summary_large_image', title: socialTitle, description },
    }
  }

  async function Page({ params }: Props) {
    const { locale } = await params
    if (locale !== routeLocale) notFound()
    const page = await landing()
    if (!page) notFound()
    const copy = verifyPageCopyFromBlock(contestEntryBlockFromPage(page))
    return (
      <Section className="flex min-h-[calc(100vh-12rem)] items-center justify-center py-block-lg">
        <div className="w-full max-w-lg">
          <ContestConfirm copy={copy} />
        </div>
      </Section>
    )
  }

  return { generateMetadata, Page }
}
