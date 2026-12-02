/**
 * Public paths and CMS slugs of the 'Ouderwetste website van Woerden' pages
 * (BD-20). Dependency-free so the sitemap, seed and build scripts can import it.
 *
 * Paths: Yaron, 2 Dec 2026, 14:11 (via Management): localized slug, NL
 * `prijsvraag`, EN `contest`; terms as a sub-page per locale, NL
 * `prijsvraag/actievoorwaarden`, EN `contest/terms`. Change them only here.
 *
 * site-core pages share one slug across locales and the generic route is
 * `/[locale]/[slug]`, so the two CMS documents keep an internal slug
 * (`cmsSlug`) and are served only on the localized paths by the routes in
 * `src/app/(frontend)/[locale]/{prijsvraag,contest}`. The generic route 404s
 * the internal slugs. Everything stays noindex and out of nav and sitemap
 * until Yaron says the action is live.
 */

export type ContestLocale = 'nl' | 'en'
export type ContestPageKind = 'landing' | 'terms'

export const CONTEST_PAGES: Record<
  ContestPageKind,
  { cmsSlug: string; paths: Record<ContestLocale, string> }
> = {
  landing: { cmsSlug: 'prijsvraag', paths: { nl: 'prijsvraag', en: 'contest' } },
  terms: {
    cmsSlug: 'prijsvraag-actievoorwaarden',
    paths: { nl: 'prijsvraag/actievoorwaarden', en: 'contest/terms' },
  },
}

/**
 * Which locale's terms page the form links to. The full actievoorwaarden are
 * NL only for now (Marketeer builder-spec, 2 Dec 2026), so the EN form links to
 * the NL terms. Set `en: 'en'` once EN terms are published.
 */
export const CONTEST_TERMS_LOCALE_FOR: Record<ContestLocale, ContestLocale> = { nl: 'nl', en: 'nl' }

/** Section anchor of the action's short privacy notice on the terms page. */
export const CONTEST_WOERDEN_PRIVACY_ANCHOR = 'privacy'

/** Internal CMS slugs: noindex, out of the sitemap, and 404 on the generic route. */
export const CONTEST_WOERDEN_SLUGS: readonly string[] = [
  CONTEST_PAGES.landing.cmsSlug,
  CONTEST_PAGES.terms.cmsSlug,
]

export function isContestWoerdenSlug(slug: string | null | undefined): boolean {
  return typeof slug === 'string' && CONTEST_WOERDEN_SLUGS.includes(slug)
}

/** `/nl/prijsvraag`, `/en/contest/terms`, … */
export function contestPath(kind: ContestPageKind, locale: ContestLocale): string {
  return `/${locale}/${CONTEST_PAGES[kind].paths[locale]}`
}

/** Link target for the form's terms box (and `#privacy` for the privacy box). */
export function contestTermsHref(formLocale: ContestLocale, anchor?: string): string {
  const path = contestPath('terms', CONTEST_TERMS_LOCALE_FOR[formLocale])
  return anchor ? `${path}#${anchor}` : path
}

type LayoutRow = { id?: string | null } | null | undefined
type LocalePage = { layout?: readonly LayoutRow[] | null } | null | undefined

/**
 * True when the EN document has its own layout rather than Payload's Dutch
 * fallback. `layout` is localized as a whole, so a fallback returns the NL
 * rows with the same ids; an EN translation has its own rows. Works on the
 * live API and on the static snapshot alike.
 */
export function hasOwnLocaleLayout(localized: LocalePage, dutch: LocalePage): boolean {
  const own = (localized?.layout ?? [])
    .map((row) => row?.id)
    .filter((id): id is string => typeof id === 'string')
  if (own.length === 0) return false
  const nl = new Set(
    (dutch?.layout ?? [])
      .map((row) => row?.id)
      .filter((id): id is string => typeof id === 'string'),
  )
  return own.some((id) => !nl.has(id))
}

/**
 * Entry window (Yaron, 2 Dec 2026, 14:13; exact times from Marketeer):
 * opens Tue 12 Jan 2027 09:00 CET, closes Mon 12 Apr 2027 17:00 CEST
 * (Europe/Amsterdam). Explicit offsets, so the instants do not depend on the
 * server or browser time zone. Open means opensAt <= now < closesAt. The
 * server enforces this (POST /api/actie-inzending); the form only mirrors it.
 * Visible date texts come from the CMS, not from here.
 */
export const CONTEST_WINDOW = {
  opensAt: '2027-01-12T09:00:00+01:00',
  closesAt: '2027-04-12T17:00:00+02:00',
} as const

export type ContestWindowState = 'notYetOpen' | 'open' | 'closed'

export function contestWindowState(
  now: Date,
  window: { opensAt: string; closesAt: string } = CONTEST_WINDOW,
): ContestWindowState {
  const t = now.getTime()
  if (t < Date.parse(window.opensAt)) return 'notYetOpen'
  if (t >= Date.parse(window.closesAt)) return 'closed'
  return 'open'
}
