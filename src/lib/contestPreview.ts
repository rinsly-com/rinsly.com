/**
 * Admin preview URLs for the contest pages. site-core's default previewPath
 * is /[locale]/[cmsSlug]?preview=1, which is wrong for the EN landing and
 * for the terms/privacy subpaths. The livePreview url and Pages admin.preview
 * live in site-core, but this repo can wrap them after buildSiteConfig.
 */
import { CONTEST_PAGES, contestPath, type ContestLocale, type ContestPageKind } from './contestSlugs'

export const CONTEST_PREVIEW_ROBOTS = { robots: { index: false, follow: false } as const }

export function contestKindForCmsSlug(slug: string | null | undefined): ContestPageKind | null {
  if (!slug) return null
  const found = (Object.entries(CONTEST_PAGES) as Array<[ContestPageKind, (typeof CONTEST_PAGES)[ContestPageKind]]>).find(
    ([, page]) => page.cmsSlug === slug,
  )
  return found?.[0] ?? null
}

function previewLocale(locale: string | undefined): ContestLocale {
  return locale === 'en' ? 'en' : 'nl'
}

/** `/en/contest?preview=1`, `/nl/prijsvraag/actievoorwaarden?preview=1`, … or null if not a contest slug. */
export function contestPreviewPath(locale: string | undefined, slug: string | null | undefined): string | null {
  const kind = contestKindForCmsSlug(slug)
  if (!kind) return null
  return `${contestPath(kind, previewLocale(locale))}?preview=1`
}

type PreviewDoc = Record<string, unknown> | undefined
type PreviewCtx = { locale?: string }
type LivePreviewArgs = {
  data?: Record<string, unknown>
  locale?: { code: string }
  globalConfig?: unknown
}

type ConfigLike = {
  admin?: { livePreview?: { url?: unknown } }
  collections?: Array<{
    slug?: string
    admin?: { preview?: unknown }
  }>
}

/**
 * Point the Pages "Preview" button and the live-preview iframe at the contest
 * public paths. Other slugs keep site-core's previewPath.
 */
export function applyContestPreviewUrls<T extends ConfigLike>(config: T): T {
  const pages = config.collections?.find((collection) => collection.slug === 'pages')
  const previousPreview = pages?.admin?.preview
  if (pages?.admin && typeof previousPreview === 'function') {
    const fallback = previousPreview as (doc: PreviewDoc, ctx: PreviewCtx) => string
    pages.admin.preview = (doc: PreviewDoc, ctx: PreviewCtx) => {
      const slug = typeof doc?.['slug'] === 'string' ? doc['slug'] : undefined
      return contestPreviewPath(ctx.locale, slug) ?? fallback(doc, ctx)
    }
  }
  const live = config.admin?.livePreview
  const previousUrl = live?.url
  if (live && typeof previousUrl === 'function') {
    const fallback = previousUrl as (args: LivePreviewArgs) => unknown
    live.url = (args: LivePreviewArgs) => {
      if (!args.globalConfig) {
        const slug = typeof args.data?.['slug'] === 'string' ? args.data['slug'] : undefined
        const mapped = contestPreviewPath(args.locale?.code, slug)
        if (mapped) return mapped
      }
      return fallback(args)
    }
  }
  return config
}
