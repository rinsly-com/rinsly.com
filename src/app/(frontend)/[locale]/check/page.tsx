import type { Metadata } from 'next'

import { CheckPageView } from '@/components/check/CheckPageView'
import { checkMetadata, resolveCheckLocale } from '@/components/check/checkCopy'

// force-dynamic on the accp worker, like every other [locale] route: the locale
// layout reads header/footer globals from D1. build-static.mjs swaps this to
// force-static so /nl/check and /en/check prerender into the static export.
export const dynamic = 'force-dynamic'

type Params = { locale: string }

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { locale } = await params
  const resolved = resolveCheckLocale(locale)
  return checkMetadata(resolved, `/${resolved}/check`)
}

export default async function LocaleCheckPage({ params }: { params: Promise<Params> }) {
  const { locale } = await params
  return <CheckPageView locale={resolveCheckLocale(locale)} />
}
