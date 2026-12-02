import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import config from '@payload-config'

import { getPageBySlug } from '@rinsly-com/site-core/lib/pages'
import { Section } from '@rinsly-com/site-core/ui'

import { ContestConfirm } from '@/components/contest/ContestConfirm'
import { CONTEST_PAGES, type ContestLocale } from '@/lib/contestSlugs'
import {
  contestConfirmPath,
  contestEntryBlockFromPage,
  verifyPageCopyFromBlock,
} from '@/lib/contestVerify'

export function createContestConfirmRoute(routeLocale: ContestLocale) {
  async function copyFor(locale: ContestLocale) {
    const page = await getPageBySlug(config, CONTEST_PAGES.landing.cmsSlug, locale)
    return verifyPageCopyFromBlock(contestEntryBlockFromPage(page))
  }

  type Props = {
    params: Promise<{ locale: string }>
    searchParams: Promise<{ token?: string | string[]; result?: string | string[] }>
  }

  async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
    const { locale } = await params
    if (locale !== routeLocale) return {}
    const copy = await copyFor(routeLocale)
    return {
      title: copy.confirm.title,
      robots: { index: false, follow: false },
      alternates: { canonical: contestConfirmPath(routeLocale) },
    }
  }

  async function Page({ params, searchParams }: Props) {
    const { locale } = await params
    if (locale !== routeLocale) notFound()
    const query = await searchParams
    const token = typeof query.token === 'string' ? query.token : ''
    const result = typeof query.result === 'string' ? query.result : ''
    const initial = result === 'ok' ? 'ok' : result === 'invalid' || !token ? 'invalid' : 'confirm'
    const copy = await copyFor(routeLocale)
    return (
      <Section className="flex min-h-[calc(100vh-12rem)] items-center justify-center py-16 sm:py-24">
        <div className="w-full max-w-lg">
          <ContestConfirm token={token} initial={initial} copy={copy} />
        </div>
      </Section>
    )
  }

  return { generateMetadata, Page }
}
