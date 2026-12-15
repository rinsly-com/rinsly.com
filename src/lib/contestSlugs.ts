/**
 * Public paths and CMS slugs of the 'Ouderwetste website van Woerden' pages
 * (BD-20). Dependency-free so the sitemap, seed and build scripts can import it.
 *
 * Paths: Yaron, 2 Dec 2026, 14:11 (via Management): localized slug, NL
 * `prijsvraag`, EN `contest`; terms as a sub-page per locale, NL
 * `prijsvraag/actievoorwaarden`, EN `contest/terms`; privacy as its own
 * page per locale, NL `prijsvraag/privacy`, EN `contest/privacy`
 * (Yaron 2 Dec 14:41, "Own page is better"). Change them only here.
 * Both languages are in scope at launch (Yaron 2 Dec 14:41, "English and
 * dutch yes"); a locale still 404s until that locale has its own content.
 *
 * site-core pages share one slug across locales and the generic route is
 * `/[locale]/[slug]`, so the two CMS documents keep an internal slug
 * (`cmsSlug`) and are served only on the localized paths by the routes in
 * `src/app/(frontend)/[locale]/{prijsvraag,contest}`. The generic route 404s
 * the internal slugs. Everything stays noindex and out of nav and sitemap
 * until Yaron says the action is live.
 */

export type ContestLocale = 'nl' | 'en'
export type ContestPageKind = 'landing' | 'terms' | 'privacy'

export const CONTEST_PAGES: Record<
  ContestPageKind,
  { cmsSlug: string; paths: Record<ContestLocale, string> }
> = {
  landing: { cmsSlug: 'prijsvraag', paths: { nl: 'prijsvraag', en: 'contest' } },
  terms: {
    cmsSlug: 'prijsvraag-actievoorwaarden',
    paths: { nl: 'prijsvraag/actievoorwaarden', en: 'contest/terms' },
  },
  // Yaron 2 Dec 14:41: "Own page is better."
  privacy: {
    cmsSlug: 'prijsvraag-privacy',
    paths: { nl: 'prijsvraag/privacy', en: 'contest/privacy' },
  },
}

/** CMS slug of the confirm route (no CMS document; public path is not a page). */
export const CONTEST_CONFIRM_CMS_SLUG = 'prijsvraag-bevestigen'

/** Internal CMS slugs: noindex, out of the sitemap, and 404 on the generic route. */
export const CONTEST_WOERDEN_SLUGS: readonly string[] = [
  ...Object.values(CONTEST_PAGES).map((page) => page.cmsSlug),
  CONTEST_CONFIRM_CMS_SLUG,
]

export function isContestWoerdenSlug(slug: string | null | undefined): boolean {
  return typeof slug === 'string' && CONTEST_WOERDEN_SLUGS.includes(slug)
}

/**
 * BD-31 C4. site-core's header language switch swaps only the locale segment
 * ("/nl/diensten" → "/en/diensten"), so the NL contest page linked to
 * /en/prijsvraag and the EN page to /nl/contest, both 404. Each pair maps the
 * other locale's path under this locale to this locale's real path. Confirm
 * paths mirror CONTEST_CONFIRM in src/lib/contestVerify.ts (a test keeps
 * them equal). Used by src/middleware.ts (accp) and, as plain lines, by
 * scripts/staticRedirects.mjs (prod static export, only when the contest
 * pages are in the export).
 */
export const CONTEST_LOCALE_SWAP_REDIRECTS: readonly (readonly [from: string, to: string])[] =
  (() => {
    const pairs: Record<string, Record<ContestLocale, string>> = {
      ...Object.fromEntries(
        Object.entries(CONTEST_PAGES).map(([kind, page]) => [kind, page.paths]),
      ),
      confirm: { nl: 'prijsvraag/bevestigen', en: 'contest/confirm' },
    }
    const out: [string, string][] = []
    for (const paths of Object.values(pairs)) {
      out.push([`/en/${paths.nl}`, `/en/${paths.en}`])
      out.push([`/nl/${paths.en}`, `/nl/${paths.nl}`])
    }
    return out
  })()

/** Real contest path for a language-switch path that would 404, else null. Ignores one trailing slash. */
export function contestLocaleSwapRedirect(pathname: string): string | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  return CONTEST_LOCALE_SWAP_REDIRECTS.find(([from]) => from === clean)?.[1] ?? null
}

/** `/nl/prijsvraag`, `/en/contest/terms`, … */
export function contestPath(kind: ContestPageKind, locale: ContestLocale): string {
  return `/${locale}/${CONTEST_PAGES[kind].paths[locale]}`
}

/** Link target for the form's terms box (same locale as the form). */
export function contestTermsHref(formLocale: ContestLocale): string {
  return contestPath('terms', formLocale)
}

/** Link target for the form's privacy box (own page, same locale as the form). */
export function contestPrivacyHref(formLocale: ContestLocale): string {
  return contestPath('privacy', formLocale)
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
 * closes Mon 12 Apr 2027 17:00 CEST (Europe/Amsterdam). Explicit offsets, so the
 * instants do not depend on the server or browser time zone. No opening date is
 * announced: since Yaron's go-live answers of 15 Dec 2026 (G13, wait for Johan's KSB
 * opinion) opening is a switch, not a date: the one flag RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED
 * (contestEntriesOpen in contestWoerden.ts: API, hero label and dialog all follow it). opensAt (12 Jan 2027,
 * the old plan) gates nothing and must never be shown on the site; only closesAt is read.
 * The server enforces the close (POST /api/actie-inzending answers 403 `ended`);
 * the form only mirrors it. Visible date texts come from the CMS, not from here.
 */
/**
 * Announcement date (Yaron 2 Dec 14:48, "dates a, firm"): Friday 7 May 2027.
 * Non-winning entries become deletable 3 calendar months later, from
 * 2027-08-07. The retention script stays dry-run by default.
 */
export const CONTEST_ANNOUNCED_AT = '2027-05-07'

export const CONTEST_WINDOW = {
  opensAt: '2027-01-12T09:00:00+01:00',
  closesAt: '2027-04-12T17:00:00+02:00',
} as const

export type ContestWindowState = 'open' | 'closed'

/**
 * What the entry dialog shows (Lawyer closed-state list K3/K4, 15 Dec 2026):
 * - 'closed': after closesAt, or the API answered closed/ended (messages.closed)
 * - 'soon': entries are not open yet, the flag RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is off or
 *   unset (messages.notYetOpen); unset counts as closed on purpose
 * - 'open': the form
 * Closed wins over soon: after the close the text must say closed, whatever the box says.
 */
export type ContestEntryGate = 'open' | 'soon' | 'closed'

export function contestEntryGate(input: {
  entriesOpen: boolean | null | undefined
  windowState: ContestWindowState
  apiClosed: boolean
}): ContestEntryGate {
  if (input.apiClosed || input.windowState === 'closed') return 'closed'
  return input.entriesOpen === true ? 'open' : 'soon'
}

/** Open until closesAt; the dialog itself shows the form only while the entries flag is on (see above). */
export function contestWindowState(
  now: Date,
  window: { closesAt: string } = CONTEST_WINDOW,
): ContestWindowState {
  return now.getTime() >= Date.parse(window.closesAt) ? 'closed' : 'open'
}
