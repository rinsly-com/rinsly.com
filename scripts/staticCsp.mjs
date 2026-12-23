/**
 * Content-Security-Policy for the static rinsly.com export (`out/_headers`).
 *
 * Cloudflare Web Analytics (zone setting) injects
 * `https://static.cloudflareinsights.com/beacon.min.js` and posts RUM to
 * `https://cloudflareinsights.com/cdn-cgi/rum`. Without those hosts in
 * script-src / connect-src the browser blocks the beacon and PageSpeed
 * Best Practices fails "Browser errors were logged to the console" /
 * "Issues were logged in the Issues panel" (rinsly.com 2026-08-31).
 *
 * `apiOrigin` is the Payload worker (accp) for CMS images + forms.
 * `mediaCdnOrigin` is the shared Media CDN origin (defaults to https://cdn.rinsly.com;
 * pass `null` to omit).
 *
 * @param {string} apiOrigin
 * @param {{ mediaCdnOrigin?: string | null }} [options]
 */
export function staticContentSecurityPolicy(
  apiOrigin,
  { mediaCdnOrigin = 'https://cdn.rinsly.com' } = {},
) {
  const origin = new URL(apiOrigin).origin
  const cdnOrigin = mediaCdnOrigin ? new URL(mediaCdnOrigin).origin : null
  const imgSources = ["'self'", 'data:', origin]
  if (cdnOrigin && cdnOrigin !== origin) imgSources.push(cdnOrigin)
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(' ')}`,
    "font-src 'self' data:",
    `connect-src 'self' ${origin} https://cloudflareinsights.com https://challenges.cloudflare.com`,
    "frame-src https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    `form-action 'self' ${origin}`,
    "object-src 'none'",
  ].join('; ')
}
