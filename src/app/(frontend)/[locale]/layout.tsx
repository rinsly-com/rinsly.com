import config from '@payload-config'
import React from 'react'

import { createLocaleLayout } from '@rinsly-com/site-core/app'
import { JsonLd } from '@rinsly-com/site-core/components/frontend/JsonLd'
import { siteConfig } from '@/site.config'
import { buildProfessionalServiceJsonLd } from '@/lib/siteJsonLd'
import { RinslyFooter } from '@/components/custom/RinslyFooter'
import { RinslyMotion } from '@/components/custom/product/RinslyMotion'
import { SiteDocument } from '@/components/SiteDocument'

import '../globals.css'

const layout = createLocaleLayout({ siteConfig, config })

export const viewport = layout.viewport
export const generateStaticParams = layout.generateStaticParams
export const generateMetadata = layout.generateMetadata

/**
 * Site document shell (the engine layout's `<script>` is what React 19
 * reports on client navigations), plus Rinsly's ProfessionalService JSON-LD
 * (plan 003 T-01) at the top of <main>, and RinslyMotion (no-op without
 * product blocks, under reduced motion and in a preview).
 */
export default async function LocaleLayout(props: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  const jsonLdLocale = locale === 'en' ? 'en' : 'nl'
  return (
    <SiteDocument params={props.params}>
      <JsonLd data={buildProfessionalServiceJsonLd(siteConfig.url, jsonLdLocale)} />
      <RinslyMotion />
      {props.children}
      <RinslyFooter locale={locale} />
    </SiteDocument>
  )
}
