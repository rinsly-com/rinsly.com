/**
 * Lines for out/_redirects on the static rinsly.com export (Workers Static
 * Assets). Written by build-static.mjs.
 *
 * Refactor plan 003 T-03: the bare root and trailing-slash URLs answer with a
 * permanent redirect (308), not 302 / 307. Without the two trailing-slash
 * rules, `html_handling: auto-trailing-slash` answers `/nl/prijzen/` with a
 * 307. The specific rules come first, because the first match wins. The
 * placeholders match one path segment, so `/` itself never matches a
 * trailing-slash rule.
 *
 * `/partner` stays 302 on purpose: it is a convenience alias for invite links,
 * not a canonical move.
 */
/**
 * BD-31 C4: the header language switch on a contest page swaps only the
 * locale segment. Same pairs as CONTEST_LOCALE_SWAP_REDIRECTS in
 * src/lib/contestSlugs.ts (a unit test keeps them equal). Written only when
 * the contest pages are in the export (RINSLY_FLAG_CONTEST_WOERDEN_PAGE on);
 * otherwise no contest path appears in out/ at all.
 * @param {boolean} contestInExport
 */
export function contestSwapRedirectLines(contestInExport) {
  if (!contestInExport) return []
  return [
    '/en/prijsvraag    /en/contest    308',
    '/nl/contest    /nl/prijsvraag    308',
    '/en/prijsvraag/actievoorwaarden    /en/contest/terms    308',
    '/nl/contest/terms    /nl/prijsvraag/actievoorwaarden    308',
    '/en/prijsvraag/privacy    /en/contest/privacy    308',
    '/nl/contest/privacy    /nl/prijsvraag/privacy    308',
    '/en/prijsvraag/bevestigen    /en/contest/confirm    308',
    '/nl/contest/confirm    /nl/prijsvraag/bevestigen    308',
  ]
}

export function staticRedirectLines(defaultLocale, locales) {
  return [
    `/    /${defaultLocale}    308`,
    // Cloudflare's splat also matches an empty capture, so without this rule
    // /en/check/ would land on the Dutch /check instead of /en/check.
    ...locales.flatMap((l) => [`/${l}/check/    /${l}/check    308`, `/${l}/check/*    /check/:splat    301`]),
    // The mirror of next.config's /partner rule: bare /partner goes to the
    // default locale, so an invite link without one still lands on the form.
    `/partner    /${defaultLocale}/partner    302`,
    `/modules    /${defaultLocale}/modules    308`,
    // Bare legal paths cited in older mails and PDFs (audit L-24).
    `/voorwaarden    /${defaultLocale}/voorwaarden    308`,
    `/privacy    /${defaultLocale}/privacy    308`,
    // Bare paths used in internal documents (BUSINESS.md) that otherwise 404.
    `/prijzen    /${defaultLocale}/prijzen    308`,
    `/partnerprogramma    /${defaultLocale}/partnerprogramma    308`,
    // Same idea as /partner: a typable shortcut. The locale route itself is
    // not in this export (it is stashed and zone-routed to rinsly-accp).
    `/afmelden    /${defaultLocale}/afmelden    302`,
    // Trailing slash -> no slash, permanently (one and two path segments are
    // all the routes the export has).
    '/:a/    /:a    308',
    '/:a/:b/    /:a/:b    308',
    '',
  ]
}
