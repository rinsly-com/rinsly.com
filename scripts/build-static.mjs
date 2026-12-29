// Build the fully static production site (out/) for rinsly — the public
// rinsly.com site, a static export of the published content served from the
// accp CMS (accp.rinsly.com).
//
// The engine's data layer reads a per-locale JSON snapshot when CONTENT_SNAPSHOT
// is set (see @rinsly-com/site-core lib/pages + lib/globals), so we pre-fetch all
// published content from the accp API BEFORE stashing the (payload) admin/API
// group — locally the API is this same dev server, so stashing it first would
// break the very fetch the snapshot depends on.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

import { assertNoEditorStaticOutput } from './editorStaticGuard.mjs'
import { staticContentSecurityPolicy } from './staticCsp.mjs'
import {
  assertNoContestStaticOutput,
  contestPageFlagOn,
  contestStaticExcludeDirs,
  restoreStaticBackup,
} from './contestStaticExclude.mjs'
import { contestSwapRedirectLines, staticRedirectLines } from './staticRedirects.mjs'

const env = z
  .object({
    NODE_OPTIONS: z.string().optional(),
    NEXT_PUBLIC_API_URL: z.string().optional(),
    PAYLOAD_API_URL: z.string().optional(),
  })
  .parse({
    NODE_OPTIONS: process.env.NODE_OPTIONS,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    PAYLOAD_API_URL: process.env.PAYLOAD_API_URL,
  })

const root = process.cwd()
const backupDir = path.join(root, '.static-build-backup')
const snapshotDir = path.join(root, '.static-content')
const API_URL = (env.PAYLOAD_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

// Content locales — must match the engine's LOCALES (Dutch is the default).
const LOCALES = ['nl', 'en']
const DEFAULT_LOCALE = 'nl'

// Server-only routes to hide during the static export: the (payload) admin/API
// group, and the personal LeadLens scorecard pages (/check/<token>), which read
// R2 at request time — the runtime lives on accp (see wrangler.jsonc's
// LEADLENS_CHECKS notes). The generic /check page IS exported.
const EXCLUDED = [
  { live: 'src/app/(payload)', stashed: 'app__payload' },
  { live: 'src/app/(frontend)/check/[token]', stashed: 'app__frontend_check_token' },
  // Request-time HMAC + opt-out write; the static worker has no runtime.
  // Zone-route /{nl,en}/afmelden* to rinsly-accp (see docs/marketing-unsubscribe.md).
  { live: 'src/app/(frontend)/[locale]/afmelden', stashed: 'app__frontend_locale_afmelden' },
  // output: export forbids middleware. The rewrite only runs on rinsly-accp.
  { live: 'src/middleware.ts', stashed: 'src__middleware' },
  // Contest pages stay off the public static site until the go-live page flag is
  // set at build time (Yaron, 2 Dec 23:11). deploy-prod.yml does not set it.
  ...contestStaticExcludeDirs(),
]

const stash = () => {
  mkdirSync(backupDir, { recursive: true })
  for (const { live, stashed } of EXCLUDED) {
    const from = path.join(root, live)
    if (existsSync(from)) renameSync(from, path.join(backupDir, stashed))
  }
}

const restore = () => restoreStaticBackup(root, backupDir)

// The (frontend) routes are `force-dynamic` (accp renders live). `output: export`
// forbids dynamic routes, so for the static build only we strip that export and
// pin `dynamicParams = false` (only the slugs from generateStaticParams are
// prerendered). Route-segment config must be a static literal, so this is a
// source rewrite, not a runtime toggle. Originals are restored in `finally`.
const DYNAMIC_ROUTES = [
  'src/app/(frontend)/[locale]/page.tsx',
  'src/app/(frontend)/[locale]/[slug]/page.tsx',
  // Contest routes call createContestRoute() in this lib, which otherwise
  // ships PreviewShell into the public static bundle (the strip below only
  // rewrites files listed here).
  'src/lib/contestRoute.tsx',
  'src/app/(frontend)/[locale]/opengraph-image.tsx',
  'src/app/(frontend)/[locale]/[slug]/opengraph-image.tsx',
  'src/app/(frontend)/[locale]/partner/page.tsx',
  // 'Ouderwetste website van Woerden' localized paths (BD-20, lib/contestSlugs).
  // A locale without the page (wrong-locale folder, or no EN translation)
  // renders notFound() at export time.
  'src/app/(frontend)/[locale]/prijsvraag/page.tsx',
  'src/app/(frontend)/[locale]/prijsvraag/actievoorwaarden/page.tsx',
  'src/app/(frontend)/[locale]/prijsvraag/privacy/page.tsx',
  'src/app/(frontend)/[locale]/prijsvraag/bevestigen/page.tsx',
  'src/app/(frontend)/[locale]/contest/page.tsx',
  'src/app/(frontend)/[locale]/contest/terms/page.tsx',
  'src/app/(frontend)/[locale]/contest/privacy/page.tsx',
  'src/app/(frontend)/[locale]/contest/confirm/page.tsx',
  // /check renders the site header/footer (CMS globals) since plan 003 K-03.
  'src/app/(frontend)/[locale]/check/page.tsx',
  'src/app/(frontend)/[locale]/modules/page.tsx',
  'src/app/(frontend)/check/page.tsx',
  // sitemap.xml is force-dynamic on accp; static export reads the snapshot.
  'src/app/sitemap.ts',
]
const savedRouteSrc = new Map()
const staticizeRoutes = () => {
  for (const rel of DYNAMIC_ROUTES) {
    const file = path.join(root, rel)
    if (!existsSync(file)) continue
    const src = readFileSync(file, 'utf8')
    savedRouteSrc.set(file, src)
    // Swap force-dynamic -> force-static (output: export requires routes that
    // fetch to declare themselves static) and pin dynamicParams to false.
    //
    // Also drop `loadPreviewShell`. Live preview cannot run in the static export
    // at all — the engine's resolvePreview() returns false under BUILD_STATIC —
    // but the shell is a 'use client' module importing this site's block
    // renderers, and those reach `Icon`, which namespace-imports the whole
    // @tabler/icons-react barrel. Under `output: export` the reference is
    // bundled into the page's client JS whether it is a static import or a
    // dynamic one, so neither React.lazy nor a loader keeps it out: measured at
    // 3,29 MB of eagerly loaded JS per page with the line present and 684 KB
    // without it, a 4,8x difference for code no public visitor can ever run.
    // On accp (a Worker, not this export) preview is untouched.
    const patched = src
      .replace(
        /^export const dynamic = ['"]force-dynamic['"]/m,
        "export const dynamic = 'force-static'",
      )
      .replace(/^export const dynamicParams = true\b.*$/m, 'export const dynamicParams = false')
      .replace(/^\s*\/\/ A loader[\s\S]*?\n\s*loadPreviewShell: .*$/m, '')
      .replace(/^\s*loadPreviewShell: .*$/m, '')
    writeFileSync(file, patched)
  }
}
const restoreRoutes = () => {
  for (const [file, src] of savedRouteSrc) writeFileSync(file, src)
  savedRouteSrc.clear()
}

const fetchJson = async (url) => {
  const res = await fetch(url, { headers: { accept: 'application/json' } })
  if (!res.ok) {
    throw Object.assign(new Error(`GET ${url} -> HTTP ${res.status}`), { status: res.status })
  }
  return res.json()
}

// Pre-fetch published content, keyed exactly as the engine data layer reads it:
// pages-index-<locale>, page-<slug>-<locale>, global-<slug>-<locale>.
const snapshotContent = async () => {
  rmSync(snapshotDir, { recursive: true, force: true })
  mkdirSync(snapshotDir, { recursive: true })
  const write = (name, data) =>
    writeFileSync(path.join(snapshotDir, `${name}.json`), JSON.stringify(data))

  let total = 0
  for (const locale of LOCALES) {
    const index = await fetchJson(
      `${API_URL}/api/pages?where[_status][equals]=published&limit=200&depth=0&locale=${locale}`,
    )
    const pages = index.docs ?? []
    write(`pages-index-${locale}`, pages)

    for (const page of pages) {
      if (!page.slug) continue
      const detail = await fetchJson(
        `${API_URL}/api/pages?where[and][0][slug][equals]=${encodeURIComponent(page.slug)}` +
          `&where[and][1][_status][equals]=published&limit=1&depth=2&locale=${locale}`,
      )
      write(`page-${page.slug}-${locale}`, detail.docs?.[0] ?? null)
      total++
    }

    for (const slug of ['header', 'footer']) {
      try {
        write(
          `global-${slug}-${locale}`,
          await fetchJson(`${API_URL}/api/globals/${slug}?depth=2&locale=${locale}`),
        )
      } catch (err) {
        // Say which global failed and with what HTTP status. Only the slug,
        // locale and status are logged, never the URL or the error text (the
        // URL can carry query strings and the API origin).
        const status =
          err && typeof err === 'object' && typeof err.status === 'number'
            ? `HTTP ${err.status}`
            : `no HTTP status (${err instanceof Error ? err.name : typeof err})`
        console.warn(`⚠ snapshot: global "${slug}" (${locale}) could not be fetched: ${status}`)
        write(`global-${slug}-${locale}`, null)
      }
    }
  }
  console.log(
    `✔ Snapshotted ${total} page(s) across ${LOCALES.length} locale(s) + globals from ${API_URL}`,
  )
}

// Clean up any leftovers from a previously interrupted run before we start.
if (existsSync(backupDir)) restore()
rmSync(path.join(root, 'out'), { recursive: true, force: true })
// The static build has its own dist dir (see next.config.ts) so the running dev
// server's .next (which owns the content API) is never touched.
rmSync(path.join(root, '.next-static'), { recursive: true, force: true })

// The engine reads the snapshot ONLY (no HTTP fallback in static mode), so a
// failed snapshot must fail the build rather than ship an empty site.
await snapshotContent()

try {
  stash()
  staticizeRoutes()
  execFileSync('pnpm', ['exec', 'next', 'build'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      BUILD_STATIC: 'true',
      CONTENT_SNAPSHOT: snapshotDir,
      // Inlined into the client offerte form so it posts to the accp API
      // (cross-origin from rinsly.com; accp allows it via CORS).
      NEXT_PUBLIC_API_URL: env.NEXT_PUBLIC_API_URL || API_URL,
      // Route CMS media URLs to https://cdn.rinsly.com/rinsly/* in static builds.
      NEXT_PUBLIC_MEDIA_CDN_SITE: process.env.NEXT_PUBLIC_MEDIA_CDN_SITE ?? 'rinsly',
      // Same heap headroom as package.json's `build` script: page-data
      // collection for the full page set can exceed node's default heap.
      NODE_OPTIONS: `${env.NODE_OPTIONS ?? ''} --no-deprecation --max-old-space-size=8000`.trim(),
    },
  })
} finally {
  restoreRoutes()
  restore()
  rmSync(snapshotDir, { recursive: true, force: true })
}

// With a custom distDir, Next writes the export into the distDir itself — move
// it to out/, which wrangler.static.jsonc serves.
if (existsSync(path.join(root, '.next-static'))) {
  renameSync(path.join(root, '.next-static'), path.join(root, 'out'))
}

// The public site has no root page (routes live under /[locale]); redirect `/`
// to the default locale at the edge (Cloudflare static-asset _redirects). The
// /check funnel is locale-less — send locale-prefixed variants there too
// (mirrors next.config.ts's dynamic-server redirects). See staticRedirects.mjs.
writeFileSync(
  path.join(root, 'out', '_redirects'),
  [
    ...contestSwapRedirectLines(contestPageFlagOn()),
    ...staticRedirectLines(DEFAULT_LOCALE, LOCALES),
  ].join('\n'),
)

// Security AND caching headers for every static response (Workers Static Assets
// _headers). Written here rather than committed as public/_headers, because
// this script owns out/_headers: anything in public/ is copied there by the
// export and then overwritten by this write. A cache rule shipped in public/
// therefore looks correct in the repo and silently never reaches production —
// which is exactly what happened once.
//
// Cache rules come FIRST for readability only. Workers Assets MERGES every
// matching rule rather than stopping at the first, so ordering carries no
// meaning; what matters is that the `/*` block below sets no Cache-Control of
// its own. If it ever gains one, it would be appended to these and browsers
// would honour the most restrictive, quietly cancelling the caching.
//
// /_next/static is content-hashed, so the filename changes whenever the bytes
// do and it can be cached forever. /images and /fonts are stable author-chosen
// paths, so they are deliberately NOT immutable: a replaced file has to be able
// to reach people. Rename it if it must change immediately.
const apiOrigin = env.NEXT_PUBLIC_API_URL || API_URL
writeFileSync(
  path.join(root, 'out', '_headers'),
  [
    '/_next/static/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/images/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=86400',
    '',
    '/fonts/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/*',
    '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    `  Content-Security-Policy: ${staticContentSecurityPolicy(apiOrigin)}`,
    '',
  ].join('\n'),
)

assertNoContestStaticOutput(path.join(root, 'out'))
assertNoEditorStaticOutput(path.join(root, 'out'))

// internet.nl checks need a CSP without 'unsafe-inline' and a text/plain
// security.txt. This must follow the _headers write above, which it rewrites.
execFileSync(
  'pnpm',
  [
    'exec',
    'rinsly',
    'strict-static',
    '--origin',
    'https://rinsly.com',
    '--contact',
    'https://rinsly.com/nl/contact',
  ],
  { stdio: 'inherit', cwd: root },
)

execFileSync(process.execPath, [path.join(root, 'scripts', 'check-sitemap-indexable.mjs'), path.join(root, 'out')], {
  stdio: 'inherit',
  cwd: root,
})

console.log('\n✔ Static site built to ./out')
