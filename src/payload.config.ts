import path from 'path'
import { fileURLToPath } from 'url'

import { buildSiteConfig } from '@rinsly-com/site-core/config'
import { siteConfig } from '@/site.config'

import { ActieInzendingen } from './collections/ActieInzendingen'
import { ActieInzendingPogingen } from './collections/ActieInzendingPogingen'
import { CheckAanvragen } from './collections/CheckAanvragen'
import { cloudflareEmailAdapter } from './email/cloudflareEmailAdapter'
import { CheckRuns } from './collections/CheckRuns'
import { Offertes } from './collections/Offertes'
import { PartnerAanvragen } from './collections/PartnerAanvragen'
import { contentAllowlist } from './contentAllowlist'
import { editorExtraBlocks } from './lib/editorScope'
import { actieInzendingHandler } from './endpoints/actieInzending'
import { actieInzendingDetailsHandler } from './endpoints/actieInzendingDetails'
import { actieInzendingVerifyHandler } from './endpoints/actieInzendingVerify'
import { checkAanvraagHandler } from './endpoints/checkAanvraag'
import { checkRunStartHandler, checkRunStatusHandler } from './endpoints/checkRun'
import { offerteHandler } from './endpoints/offerte'
import {
  partnerAanvraagHandler,
  partnerInteresseHandler,
  partnerMarkHandler,
  partnerPendingHandler,
  partnerVerifyHandler,
} from './endpoints/partnerAanvraag'
import { deployHandler } from './endpoints/deploy'
import { triggerDeploy } from './hooks/triggerStaticDeploy'
import { applyCasesPageReadAccess } from './lib/casesPageReadAccess'
import { applyContestPreviewUrls } from './lib/contestPreview'
import { withMarketingOptoutsSchema } from './lib/marketingOptoutsSchema'
import { readServerEnv } from './lib/env'
import { skipTotpInLocalDev, totpOptionForEnv } from './lib/localDevTotp'
import { disableImportMapAutoGenerate } from './lib/importMapAutoGenerate'
import { stripLocalOrigins } from './lib/productionCors'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Rinsly's Payload config. The engine (@rinsly-com/site-core) provides all the
 * shared plumbing (Cloudflare/D1/R2, localization, SEO, base collections, blocks);
 * here we add Rinsly's quote-request feature (Offertes collection + /offerte
 * endpoint) and the accp→prod static Deploy button, and pass the two path
 * anchors that must resolve app-side.
 *
 * `applyCasesPageReadAccess` hides the cases document from the public Payload
 * API while RINSLY_CASES_PAGE_ENABLED is off (Lawyer §13 P2-01). site-core's
 * pages collection is otherwise world-readable.
 */
export default buildSiteConfig({
  siteConfig,
  // POST /api/rinsly/content (site-core 0.26+). Adds the content-audit and
  // content-replay collections (migration 20261126_232114_content_endpoint). Only the
  // accp Worker runs Payload; the prod static export has no runtime and no D1,
  // so prod never serves the route. On accp it answers 404 until
  // RINSLY_CONTENT_ENABLED is set on the rinsly-accp Worker (never set by
  // `rinsly content setup`), and stays closed without Access
  // (RINSLY_ACCESS_AUD / RINSLY_ACCESS_TEAM_DOMAIN secrets) and the
  // RINSLY_CONTENT_RATE_LIMITER binding. The allowlist is the generated,
  // reviewable list in src/contentAllowlist.ts (SEO title/description, the
  // pinned plain-text block and row paths, and two footer global fields).
  // RINSLY_CONTENT_ALLOWLIST stays unset: when set it
  // replaces this list. See docs/content-endpoint.md.
  contentEndpoint: true,
  contentAllowlist,
  // Accp origin for auth mails (forgot-password links). Not the static public URL.
  serverURL: readServerEnv().PAYLOAD_SERVER_URL || 'https://accp.rinsly.com',
  // Transactional mail (auth mails + submission notifications) as
  // noreply@rinsly.com via Cloudflare Email Sending; logs when no binding.
  email: cloudflareEmailAdapter,
  // ActieInzendingen: 'Ouderwetste website van Woerden' self-entries (BD-20,
  // migration 20261202_150447_contest_woerden).
  extraCollections: [Offertes, CheckAanvragen, CheckRuns, PartnerAanvragen, ActieInzendingen, ActieInzendingPogingen],
  // Site-specific blocks: they encode Rinsly's own commercial model, its
  // mechanics, or its offer pages (the product-led redesign blocks, migration
  // 20261127_200000_redesign_v5_blocks), so they stay app-side rather than
  // going into the shared engine.
  // contestEntry: the prijsvraag entry form (BD-20, same migration as above).
  extraBlocks: editorExtraBlocks,
  extraEndpoints: [
    { path: '/offerte', method: 'post', handler: offerteHandler },
    // POST /api/check-aanvraag — lead form on the generic /check page.
    { path: '/check-aanvraag', method: 'post', handler: checkAanvraagHandler },
    // Self-service website check: start + progress polling (see lib/siteCheck).
    { path: '/check-run', method: 'post', handler: checkRunStartHandler },
    { path: '/check-run/status', method: 'get', handler: checkRunStatusHandler },
    // The partner funnel: Lens mints a signed invite link, the studio configures
    // itself here, and Ledger pulls the result. See endpoints/partnerAanvraag.ts.
    { path: '/partner-aanvraag', method: 'post', handler: partnerAanvraagHandler },
    // POST /api/partner-interesse — a studio that arrived on /contact by itself,
    // so there is no signed link to verify. Same collection, unverified domain.
    { path: '/partner-interesse', method: 'post', handler: partnerInteresseHandler },
    { path: '/partner-aanvraag/verify', method: 'get', handler: partnerVerifyHandler },
    // Read/ack side, for `ledger partners --pull`. Bearer-guarded.
    { path: '/partner-aanvraag/pending', method: 'get', handler: partnerPendingHandler },
    { path: '/partner-aanvraag/mark', method: 'post', handler: partnerMarkHandler },
    // POST /api/actie-inzending — 'Ouderwetste website van Woerden' self-entry.
    // 404 until RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is on (Yaron's go).
    { path: '/actie-inzending', method: 'post', handler: actieInzendingHandler },
    // POST /api/actie-inzending/bevestigen — e-mail confirm (no Turnstile; token is the secret).
    { path: '/actie-inzending/bevestigen', method: 'post', handler: actieInzendingVerifyHandler },
    // POST /api/actie-inzending/details — token-scoped: company, website and contact name of the claim a link would confirm (M-4).
    { path: '/actie-inzending/details', method: 'post', handler: actieInzendingDetailsHandler },
    // POST /api/deploy — manual "rebuild production" trigger (endpoints/deploy.ts).
    { path: '/deploy', method: 'post', handler: deployHandler },
  ],
  // Turnstile on public form POSTs. Requires TURNSTILE_SECRET (Worker secret) +
  // TURNSTILE_HOSTNAMES (vars) + NEXT_PUBLIC_TURNSTILE_SITEKEY (build). Widget
  // create is human-only (turnstile-spin). Keep honeypots.
  turnstile: {
    protect: [
      '/offerte',
      '/check-aanvraag',
      '/check-run',
      '/partner-aanvraag',
      '/partner-interesse',
      '/actie-inzending',
    ],
  },
  // Sidebar link + custom view for the manual production static deploy.
  adminComponents: {
    afterNavLinks: ['/components/DeployNavLink#DeployNavLink'],
    views: {
      deploy: { Component: '/components/DeployView#DeployView', path: '/deploy' },
    },
  },
  // Publishing a page / editing a global rebuilds the static prod site.
  onContentPublished: async ({ reason, payload }) => {
    await triggerDeploy(payload, reason)
  },
  importMapBaseDir: path.resolve(dirname),
  typesOutputFile: path.resolve(dirname, 'payload-types.ts'),
  // Widgets resolve through src/components/RinslyAdmin.tsx and render nothing
  // until their Worker secrets exist.
  // Analytics: CLOUDFLARE_ZONE_ID + CLOUDFLARE_ANALYTICS_TOKEN.
  dashboardAnalytics: true,
  // Uptime (online/offline, 30/90-day): RINSLY_UPTIME_TOKEN.
  dashboardUptime: true,
  // Last rinsly-backups run plus the D1 Time Travel line:
  // RINSLY_BACKUPS_TOKEN + RINSLY_BACKUPS_SITE.
  dashboardBackups: true,
  // TOTP for admins on accp. Local `next dev` skips the code and the setup
  // redirect. The login hook is removed below; this flag only controls the
  // admin UI. Production still steers unenrolled admins into enrolment.
  totp: totpOptionForEnv(),
})
  .then((config) => skipTotpInLocalDev(config))
  .then(disableImportMapAutoGenerate)
  .then(applyCasesPageReadAccess)
  .then(applyContestPreviewUrls)
  .then(withMarketingOptoutsSchema)
  .then(stripLocalOrigins)
