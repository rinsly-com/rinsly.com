import { withPayload } from '@payloadcms/next/withPayload'

import { readServerEnv } from './src/lib/env'
import { NON_INDEXABLE_ROBOTS_HEADER } from './src/lib/robotsPolicy'
import { UNSUBSCRIBE_HEADER_SOURCES, UNSUBSCRIBE_HTTP_HEADERS } from './src/lib/unsubscribeHeaders'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

function readResolve(config: unknown): { extensionAlias?: Record<string, string[]> } {
  if (typeof config !== 'object' || config === null || !('resolve' in config)) {
    throw new Error('next webpack config is missing resolve')
  }
  const resolve = config.resolve
  if (typeof resolve !== 'object' || resolve === null) {
    throw new Error('next webpack config is missing resolve')
  }
  return resolve
}

// When BUILD_STATIC=true we produce the fully static production site
// (`output: export` -> out/). scripts/build-static.mjs stashes the (payload)
// admin/API group and snapshots published content from the accp API first, so
// the export needs no Payload runtime.
const isStatic = readServerEnv().BUILD_STATIC === 'true'

const nextConfig: NextConfig = {
  // The engine ships as TypeScript/JSX source; Next must transpile it.
  // @rinsly-com/ui joined in site-core 0.8.0 (the primitives split out into
  // their own package) and needs the same treatment.
  transpilePackages: ['@rinsly-com/site-core', '@rinsly-com/ui'],
  images: {
    // Static export can't use the Next image optimizer.
    unoptimized: isStatic,
    localPatterns: [{ pathname: '/api/media/file/**' }],
    // CMS media served from the shared Media CDN (NEXT_PUBLIC_MEDIA_CDN_SITE=rinsly).
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.rinsly.com', pathname: '/rinsly/**' }],
  },
  // Packages with Cloudflare Workers (workerd) specific code.
  // https://opennext.js.org/cloudflare/howtos/workerd
  serverExternalPackages: ['jose', 'pg-cloudflare'],
  experimental: {
    // Security-advisory upgrade reminders during next dev / next build.
    agentUpgrade: 'security',
    // Page-data collection / prerender workers each open wrangler's local D1
    // mock; parallel workerd instances race on WAL recovery of the same SQLite
    // file (SQLITE_BUSY_RECOVERY) and abort the build. Collect serially.
    cpus: 1,
  },
  // The static build uses its own dist dir so it can run while the dev server
  // (which serves the accp content API it snapshots) stays up.
  ...(isStatic ? { output: 'export' as const, distDir: '.next-static' } : {}),
  webpack: (webpackConfig) => {
    const resolve = readResolve(webpackConfig)
    resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    // NextJsWebpackConfig types this callback's config as `any`.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
    // Webpack client builds stub Node builtins. Turbopack errors instead.
    // site-core's editor overlay is a client chunk that imports block configs,
    // and those import Payload's dependency checker (`fs`, `module`, `url`).
    // native-url, Turbopack's browser `url`, has no `fileURLToPath`, so the
    // checker throws while the module loads. Since site-core 0.41.3 the page
    // loads the overlay through EditorOverlayLoader (next/dynamic, ssr: false).
    // Turbopack still emits that async chunk while the loader import is in the
    // graph, so a flag-off page can still reference it. The static build sets
    // NEXT_PUBLIC_RINSLY_EDITOR_CHUNK=false (build:static, deploy-prod.yml),
    // which drops the loader import and the chunk. On accp the chunk is
    // compiled once aiEditor is on. Browser-only, so the server still resolves
    // the real modules.
    // https://nextjs.org/docs/app/guides/upgrading/version-16#resolve-alias-fallback
    resolveAlias: {
      fs: { browser: './src/lib/turbopack-node-stub.ts' },
      'node:fs': { browser: './src/lib/turbopack-node-stub.ts' },
      module: { browser: './src/lib/turbopack-node-stub.ts' },
      'node:module': { browser: './src/lib/turbopack-node-stub.ts' },
      url: { browser: './src/lib/turbopack-url-stub.ts' },
      'node:url': { browser: './src/lib/turbopack-url-stub.ts' },
    },
  },
}

// The bare-root redirect needs a server; `output: export` forbids redirects(),
// so the static site handles `/` via out/_redirects (written by build-static.mjs,
// which also mirrors the locale-prefixed /check redirects below).
if (!isStatic) {
  nextConfig.redirects = () => [
    // Permanent (308): the default locale is the canonical home (plan 003 T-03).
    { source: '/', destination: '/nl', permanent: true },
    // /check is deliberately locale-less (short URL in the LeadLens mail, Dutch
    // only) — catch intuitive locale-prefixed variants instead of 404ing.
    { source: '/:locale(nl|en)/check/:token+', destination: '/check/:token+', permanent: true },
    // /partner is the opposite: it lives under a locale, because a studio worth
    // recruiting may not be Dutch. Bare /partner keeps working — invites already
    // sent carry that form, and Next preserves the ?token= query across this.
    { source: '/partner', destination: '/nl/partner', permanent: false },
    { source: '/modules', destination: '/nl/modules', permanent: true },
    // Bare legal paths cited in older mails and PDFs (audit L-24).
    { source: '/voorwaarden', destination: '/nl/voorwaarden', permanent: true },
    { source: '/privacy', destination: '/nl/privacy', permanent: true },
    // Bare paths used in internal documents that otherwise 404. Prod static
    // export mirrors these in scripts/staticRedirects.mjs.
    { source: '/prijzen', destination: '/nl/prijzen', permanent: true },
    { source: '/partnerprogramma', destination: '/nl/partnerprogramma', permanent: true },
    // Bare /afmelden is redirected in middleware, not here. OpenNext's
    // routingHandler.handleRedirects would return this 307 before headers()
    // or (in the server function) middleware, dropping no-referrer/no-store.
  ]
}

const config = isStatic ? nextConfig : withPayload(nextConfig, { devBundleServerPackages: false })

if (!isStatic) {
  // withPayload adds Accept-CH/Critical-CH (Sec-CH-Prefers-Color-Scheme) on
  // every route for the admin's server-side theming. A Critical-CH response
  // makes Chromium RESTART the navigation to resend the hint — a full extra
  // round trip on every first visit. The /check funnel pages (LeadLens
  // scorecards) theme via pure CSS prefers-color-scheme and are exactly where
  // we sell speed, so carve them out of Payload's catch-all header entry.
  const payloadHeaders = config.headers?.bind(config)
  config.headers = async () => {
    const entries = payloadHeaders ? await payloadHeaders() : []
    return [
      ...entries.map((entry) =>
        entry.source === '/:path*' && entry.headers.some((h) => h.key === 'Critical-CH')
          ? { ...entry, source: '/((?!check).*)' }
          : entry,
      ),
      // Security headers on every accp response. X-Frame-Options stays
      // SAMEORIGIN (not DENY): the Payload admin's live preview iframes the
      // frontend. The static rinsly.com worker gets its own stricter set via
      // out/_headers (build-static.mjs).
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          NON_INDEXABLE_ROBOTS_HEADER,
        ],
      },
      // Next.js applies every matching headers() source; the last value for a
      // key wins. These must follow the catch-all so Referrer-Policy stays
      // no-referrer and ?token= is not sent as Referer on same-origin clicks.
      ...UNSUBSCRIBE_HEADER_SOURCES.map((source) => ({
        source,
        headers: [...UNSUBSCRIBE_HTTP_HEADERS],
      })),
    ]
  }
}

export default config
