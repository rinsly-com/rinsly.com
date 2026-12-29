import { notFound } from 'next/navigation'
import config from '@payload-config'

import { createSlugRoute } from '@rinsly-com/site-core/app'
import { JsonLd } from '@rinsly-com/site-core/components/frontend/JsonLd'
import { siteConfig } from '@/site.config'
import { extraRenderers } from '@/blockRenderers'
import { EDITOR_SITE_ID, EDITOR_TENANT } from '@/lib/editorScope'
import { getPayload } from 'payload'

import { excludeHiddenCasesParams, isCasesPublicRouteHidden } from '@/lib/casesPagePublicRoute'
import { isContestWoerdenSlug } from '@/lib/contestSlugs'
import { LOCAL_PAGE_SLUG, buildLocalPageJsonLd } from '@/lib/localPageJsonLd'
import { buildBreadcrumbJsonLd, withXDefault } from '@/lib/siteJsonLd'
import { buildPricingServiceJsonLd, pricingPlansFromLayout } from '@/lib/pricingJsonLd'
import { getPageBySlug } from '@rinsly-com/site-core/lib/pages'

const loadPayload = () => getPayload({ config })

// accp: any slug on demand. The static prod build (build-static.mjs) strips the
// `dynamic` line and flips `dynamicParams` to false, so only the published slugs
// (from generateStaticParams) are prerendered.
export const dynamic = 'force-dynamic'
export const dynamicParams = true

const route = createSlugRoute({
  siteConfig,
  config,
  extraRenderers,
  // A loader, not an import — see the home route.
  loadPreviewShell: () => import('@/components/PreviewShell'),
  siteId: EDITOR_SITE_ID,
  tenant: EDITOR_TENANT,
})

export const generateStaticParams = async () => {
  const params = (await route.generateStaticParams()).filter((p) => !isContestWoerdenSlug(p.slug))
  return excludeHiddenCasesParams(params, loadPayload)
}

export const generateMetadata = async (props: Parameters<typeof route.generateMetadata>[0]) => {
  const { slug } = await props.params
  if (isContestWoerdenSlug(slug)) notFound()
  if (await isCasesPublicRouteHidden(slug, loadPayload)) notFound()
  // hreflang x-default → the Dutch URL (plan 003 T-02).
  return withXDefault(await route.generateMetadata(props))
}

/**
 * The engine page, plus a BreadcrumbList (Home → page, plan 003 T-02) and the
 * Woerden local page's Service JSON-LD (remote service from Woerden, Utrecht
 * province as the area served). /cases 404s until the public-page flag is on
 * (written client consent). A renamed cases document is hidden the same
 * way — slug-only checks would still render it.
 */
export default async function Page(props: Parameters<typeof route.Page>[0]) {
  const { locale, slug } = await props.params
  // Contest documents live on their localized paths only (BD-20, lib/contestSlugs).
  if (isContestWoerdenSlug(slug)) notFound()
  if (await isCasesPublicRouteHidden(slug, loadPayload)) notFound()
  const content = <route.Page {...props} />
  if (locale !== 'nl' && locale !== 'en') return content
  const page = await getPageBySlug(config, slug, locale)
  const breadcrumb = page ? buildBreadcrumbJsonLd(siteConfig.url, locale, slug, page.title) : null
  const pricing =
    slug === 'prijzen' && page
      ? buildPricingServiceJsonLd({
          siteUrl: siteConfig.url,
          locale,
          plans: pricingPlansFromLayout(page.layout),
        })
      : null
  return (
    <>
      {breadcrumb && <JsonLd data={breadcrumb} />}
      {pricing && <JsonLd data={pricing} />}
      {slug === LOCAL_PAGE_SLUG && <JsonLd data={buildLocalPageJsonLd(siteConfig.url, locale)} />}
      {content}
    </>
  )
}
