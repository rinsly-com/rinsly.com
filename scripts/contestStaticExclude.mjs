/**
 * Contest routes in the production static export (scripts/build-static.mjs).
 *
 * While RINSLY_FLAG_CONTEST_WOERDEN_PAGE is off (the default; deploy-prod.yml
 * does not set it), the two route folders are stashed so Next does not emit
 * any contest HTML under out/, even when the CMS already has the docs.
 * Turn the flag on at build time to include them.
 */
export const CONTEST_STATIC_ROUTE_DIRS = [
  'src/app/(frontend)/[locale]/prijsvraag',
  'src/app/(frontend)/[locale]/contest',
]

/** Public URLs those folders would emit. None of these may appear under out/ while the flag is off. */
export const CONTEST_STATIC_PUBLIC_PATHS = [
  '/nl/prijsvraag',
  '/nl/prijsvraag/actievoorwaarden',
  '/nl/prijsvraag/privacy',
  '/nl/prijsvraag/bevestigen',
  '/en/contest',
  '/en/contest/terms',
  '/en/contest/privacy',
  '/en/contest/confirm',
]

/**
 * Same rule as parseFlag in src/lib/siteFlags.ts: `1`, `true` or `yes` is on.
 * @param {Record<string, string | undefined>} [env]
 */
export function contestPageFlagOn(env = process.env) {
  const value = (env.RINSLY_FLAG_CONTEST_WOERDEN_PAGE ?? '').trim().toLowerCase()
  return value === '1' || value === 'true' || value === 'yes'
}

/**
 * Extra EXCLUDED entries for build-static.mjs. Empty when the page flag is on.
 * @param {Record<string, string | undefined>} [env]
 */
export function contestStaticExcludeDirs(env = process.env) {
  if (contestPageFlagOn(env)) return []
  return [
    { live: 'src/app/(frontend)/[locale]/prijsvraag', stashed: 'app__frontend_locale_prijsvraag' },
    { live: 'src/app/(frontend)/[locale]/contest', stashed: 'app__frontend_locale_contest' },
  ]
}
