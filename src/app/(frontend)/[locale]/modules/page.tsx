import type { Metadata } from 'next'

import { JsonLd } from '@rinsly-com/site-core/components/frontend/JsonLd'

import { ModulesPageView } from '@/components/modules/ModulesPageView'
import { MODULES_COPY, modulesMetadata } from '@/components/modules/modulesCopy'
import { resolveModulesLocale } from '@/lib/modulesDemo'
import { buildBreadcrumbJsonLd } from '@/lib/siteJsonLd'
import { siteConfig } from '@/site.config'

// Swapped to force-static by scripts/build-static.mjs during static export.
export const dynamic = 'force-dynamic'

type Params = { locale: string }

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { locale } = await params
  return modulesMetadata(resolveModulesLocale(locale))
}

export default async function LocaleModulesPage({ params }: { params: Promise<Params> }) {
  const { locale } = await params
  const resolved = resolveModulesLocale(locale)
  const breadcrumb = buildBreadcrumbJsonLd(
    siteConfig.url,
    resolved,
    'modules',
    MODULES_COPY[resolved].meta.breadcrumbName,
  )

  return (
    <>
      {breadcrumb ? <JsonLd data={breadcrumb} /> : null}
      <ModulesPageView locale={resolved} />
    </>
  )
}
