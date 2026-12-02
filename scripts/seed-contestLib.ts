/**
 * Helpers for scripts/seed-contest.ts. Kept separate so unit tests can cover
 * the publish-flag, the deploy-dispatch guard, and the keep-vs-write plan
 * without booting Payload.
 */
export type Env = Record<string, string | undefined>
export type Locale = 'nl' | 'en'

export const CONTEST_SEED_SLUGS = [
  'prijsvraag',
  'prijsvraag-actievoorwaarden',
  'prijsvraag-privacy',
] as const

export type ContestSeedSlug = (typeof CONTEST_SEED_SLUGS)[number]

export function isContestSeedSlug(slug: string): slug is ContestSeedSlug {
  return (CONTEST_SEED_SLUGS as readonly string[]).includes(slug)
}

/** True when the operator asked this run to publish (off by default). */
export function contestSeedPublishOn(
  argv: readonly string[] = process.argv,
  env: Env = process.env,
): boolean {
  if (argv.includes('--publish')) return true
  const value = env['CONTEST_SEED_PUBLISH']?.trim().toLowerCase()
  return value === '1' || value === 'true' || value === 'yes'
}

export class DeployDispatchEnvError extends Error {
  readonly code = 'deploy-dispatch-env'
  constructor() {
    super(
      'seed-contest refuses to run when DEPLOY_DISPATCH_URL or DEPLOY_DISPATCH_TOKEN is set. ' +
        'triggerDeploy reads process.env only (src/lib/env.ts readServerEnv); a published write ' +
        'would fire onContentPublished. Clear those variables, or use the seed-contest-accp ' +
        'workflow, which does not pass them.',
    )
    this.name = 'DeployDispatchEnvError'
  }
}

function isSet(value: string | undefined): boolean {
  return value !== undefined && value.trim() !== ''
}

/**
 * Refuse if a dispatch token/URL is present, then blank both so triggerDeploy
 * can only log 'skipped' even if a hook ran. Call this before getPayload.
 */
export function refuseAndClearDeployDispatch(env: Env = process.env): void {
  if (isSet(env['DEPLOY_DISPATCH_URL']) || isSet(env['DEPLOY_DISPATCH_TOKEN'])) {
    throw new DeployDispatchEnvError()
  }
  env['DEPLOY_DISPATCH_URL'] = ''
  env['DEPLOY_DISPATCH_TOKEN'] = ''
}

export type LocaleDoc = {
  id?: number | string
  layout?: unknown
  _status?: unknown
} | null | undefined

/** A locale already has content when it has layout blocks (draft or published). */
export function localeHasContent(doc: LocaleDoc): boolean {
  if (!doc) return false
  const layout = doc.layout
  return Array.isArray(layout) && layout.length > 0
}

export type LocaleWritePlan = {
  /** Write layout for this locale (empty stub only). */
  write: boolean
  /** Publish this locale after the write (or publish an existing draft). */
  publish: boolean
}

/**
 * Never rewrite a locale that already has content. Default writes are drafts.
 * `--publish` / CONTEST_SEED_PUBLISH=1 may publish a locale after it has
 * content, but it still does not overwrite layout. A locale that is already
 * published is never updated (a write would fire onContentPublished because
 * withPagesPublishHooks treats previousDoc._status === 'published' as a
 * published-change; see @rinsly-com/site-core/src/config/buildSiteConfig.ts
 * withPagesPublishHooks, afterChange).
 */
export function planLocaleWrite(
  published: LocaleDoc,
  draft: LocaleDoc,
  publishRequested: boolean,
): LocaleWritePlan {
  const alreadyPublished = published?._status === 'published' && localeHasContent(published)
  if (alreadyPublished) return { write: false, publish: false }
  const hasDraftContent = localeHasContent(draft)
  if (hasDraftContent) return { write: false, publish: publishRequested }
  return { write: true, publish: publishRequested }
}

/**
 * The exact afterChange condition from site-core's withPagesPublishHooks
 * (buildSiteConfig.ts). Keep in lockstep with the source citation in the tests.
 */
export function pagesPublishHookWouldFire(
  doc: { _status?: string | null } | null | undefined,
  previousDoc: { _status?: string | null } | null | undefined,
): boolean {
  const status = (d: { _status?: string | null } | null | undefined) => d?._status === 'published'
  return status(doc) || status(previousDoc)
}
