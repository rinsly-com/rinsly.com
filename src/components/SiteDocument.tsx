import config from '@payload-config'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import React from 'react'

import { JsonLd } from '@rinsly-com/site-core/components/frontend/JsonLd'
import { SiteAnimator } from '@rinsly-com/site-core/components/frontend/SiteAnimator'
import { isStaticBuild } from '@rinsly-com/site-core/lib/contentSnapshot'
import { getFooter, getHeader } from '@rinsly-com/site-core/lib/globals'
import { resolveI18n } from '@rinsly-com/site-core/lib/locale'
import { buildSiteJsonLd } from '@rinsly-com/site-core/lib/structuredData'
import { unifyOrganizationJsonLd } from '@/lib/siteJsonLd'
import { siteConfig } from '@/site.config'

import { AppleTouchIconLink } from '../../node_modules/@rinsly-com/site-core/src/lib/appleTouchIconLink'
import { SiteFooter } from '../../node_modules/@rinsly-com/site-core/src/components/frontend/SiteFooter'
import { SiteHeader } from '../../node_modules/@rinsly-com/site-core/src/components/frontend/SiteHeader'

/**
 * Set by middleware when the document URL is a live preview. A layout cannot
 * read searchParams, and a `<script>` in this tree is what React 19 reports
 * on client navigations ("Encountered a script tag while rendering").
 */
export const NO_ANIM_HEADER = 'x-rinsly-no-anim'

/**
 * Finished picture for no-JS. The `.anim` class is on `<html>` from the
 * server so motion can start at first paint; without JS nothing ever runs
 * to clear the start states. Browsers ignore this stylesheet when JS is on.
 * Reduced motion is handled in globals.css, which is present at first paint.
 */
const NO_JS_MOTION_RESET = `
.anim [data-reveal],
.anim [data-reveal-group] > *,
.anim [data-door],
.anim [data-trust] > li,
.anim [data-hero-el],
.anim [data-assemble="frame"],
.anim [data-assemble="phone"] {
  opacity: 1 !important;
  transform: none !important;
  animation: none !important;
}
.anim [data-step-line],
.anim [data-hero-title],
.anim [data-hero-glow] {
  transform: none !important;
  animation: none !important;
}
.anim [data-morph-overlay] {
  opacity: 0 !important;
}
`

async function motionClass(): Promise<string | undefined> {
  if (isStaticBuild()) return 'anim'
  const incoming = await headers()
  if (incoming.get(NO_ANIM_HEADER) === '1') return undefined
  return 'anim'
}

/**
 * Document shell the engine's `createLocaleLayout` used to render, without
 * the inline motion `<script>`. `.anim` is a class on `<html>` unless this
 * request is a preview. Reduced motion stays visible via CSS.
 */
export async function SiteDocument(props: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  const i18n = resolveI18n(siteConfig)
  if (!i18n.isLocale(locale)) notFound()

  const [header, footer, anim] = await Promise.all([
    getHeader(config, locale),
    getFooter(config, locale),
    motionClass(),
  ])

  return (
    <html lang={i18n.htmlLang(locale)} className={anim} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <AppleTouchIconLink />
      </head>
      <body className="font-sans">
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: NO_JS_MOTION_RESET }} />
        </noscript>
        <JsonLd data={unifyOrganizationJsonLd(buildSiteJsonLd(siteConfig, footer), locale)} />
        <SiteAnimator />
        <SiteHeader
          header={header}
          locale={locale}
          locales={[...i18n.locales]}
          localeLabels={Object.fromEntries(i18n.locales.map((code) => [code, i18n.label(code)]))}
          siteName={siteConfig.name}
          logoFallback={siteConfig.logo}
          wordmark={siteConfig.wordmark}
        />
        <main>{props.children}</main>
        <SiteFooter
          footer={footer}
          locale={locale}
          siteName={siteConfig.name}
          logoFallback={siteConfig.logo}
        />
      </body>
    </html>
  )
}
