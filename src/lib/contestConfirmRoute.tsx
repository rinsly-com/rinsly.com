import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import config from '@payload-config'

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

/**
 * The confirm page (/nl/prijsvraag/bevestigen, /en/contest/confirm).
 *
 * It does NOT read the query string: on the static rinsly.com export this page
 * is pre-rendered, so `searchParams` would always be empty. The token travels in
 * the URL fragment and is read in the browser (see ContestConfirm).
 *
 * Gated ONLY on the landing document, like the landing routes: 404 unless it
 * exists in this locale (EN: with its own layout), so the page never shows
 * placeholder copy before the content is there (Code Review 4771382746). It is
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
    if (!page) return null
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
    return {
      title: copy.confirm.title,
      robots: { index: false, follow: false },
      alternates: { canonical: contestConfirmPath(routeLocale) },
    }
  }

  async function Page({ params }: Props) {
    const { locale } = await params
    if (locale !== routeLocale) notFound()
    const page = await landing()
    if (!page) notFound()
    const copy = verifyPageCopyFromBlock(contestEntryBlockFromPage(page))
    return (
      <Section className="flex min-h-[calc(100vh-12rem)] items-center justify-center py-16 sm:py-24">
        <div className="w-full max-w-lg">
          <ContestConfirm copy={copy} />
        </div>
      </Section>
    )
  }

  return { generateMetadata, Page }
}
