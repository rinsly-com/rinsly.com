/**
 * Branding passed into @rinsly-com/site-core (SEO, URL, theme, logo, CORS).
 * Keep `themeColor` in sync with `--accent` in globals.css.
 */
import { publicString } from '@/lib/publicEnv'
import { RINSLY_LOGO_KEY, staticCdnSrc } from '@/lib/staticCdn'

export const siteConfig = {
  name: 'Rinsly',
  url: (publicString(process.env.NEXT_PUBLIC_SITE_URL) || 'https://rinsly.com').replace(/\/+$/, ''),
  themeColor: '#2c7ea8',
  logo: staticCdnSrc(RINSLY_LOGO_KEY, 640),
  icon: '/rinsly-logo.png',
  // Rinsly's only asset is the square mark, so the header renders the name as
  // text beside it (engine 0.7.4+). A brand whose logo already contains its name
  // leaves this off.
  wordmark: true,
  seo: {
    titleSuffix: ' · Rinsly',
    // Partner-first, per ~/Rinsly/Marketing/MESSAGING.md. The old defaults still
    // said "webontwikkeling & beheer" and sold to the end customer, which is the
    // positioning the company moved away from.
    defaultTitle: 'Rinsly · bouw & hosting voor ontwerpstudio’s',
    description: {
      nl: 'Rinsly bouwt en host websites voor ontwerpstudio’s. Jullie leveren het design system aan, wij bouwen het als een echte applicatie en houden het draaiend.',
      en: 'Rinsly builds and hosts websites for design studios. You deliver the design system, we build it as a real application and keep it running.',
    },
  },
  // `url` (rinsly.com) is the public static site — allow it so the accp CMS
  // accepts API calls from it (e.g. the offerte form). accp.rinsly.com is the
  // CMS's own origin.
  extraOrigins: ['https://accp.rinsly.com'] as string[],
  // Same locales and default as the engine's built-in nl/en set, so Payload
  // localization (and the D1 schema) is unchanged. Only the Open Graph locale
  // of the English pages moves from en_US to en_GB (refactor plan 003 T-02).
  i18n: {
    locales: ['nl', 'en'] as string[],
    defaultLocale: 'nl',
    og: { nl: 'nl_NL', en: 'en_GB' } as Record<string, string>,
  },
  // v2 editor (site-core 0.40+). Exactly `true` loads it. Off until we
  // turn it back on. There is no env twin.
  aiEditor: false,
} as const
