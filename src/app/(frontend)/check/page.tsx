import type { Metadata } from 'next'

import { CheckPageView } from '@/components/check/CheckPageView'
import { CHECK_COPY } from '@/components/check/checkCopy'

// force-dynamic on the accp worker: the layout reads the CMS header and footer,
// so a build-time render would freeze them. build-static.mjs swaps this to
// force-static for the rinsly.com export (the content snapshot).
export const dynamic = 'force-dynamic'

const { title: TITLE, description: DESCRIPTION, ogLocale: OG_LOCALE } = CHECK_COPY.nl.meta

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: false },
  openGraph: {
    type: 'website',
    siteName: 'Rinsly',
    locale: OG_LOCALE,
    url: '/check',
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
}

export default function CheckPage() {
  return <CheckPageView locale="nl" />
}
