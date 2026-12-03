import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  applyContestPreviewUrls,
  contestKindForCmsSlug,
  contestPreviewPath,
} from '@/lib/contestPreview'

const root = join(import.meta.dirname, '../..')

describe('contestPreviewPath maps cmsSlugs onto the public contest paths', () => {
  it('maps every contest page in both locales', () => {
    expect(contestPreviewPath('nl', 'prijsvraag')).toBe('/nl/prijsvraag?preview=1')
    expect(contestPreviewPath('en', 'prijsvraag')).toBe('/en/contest?preview=1')
    expect(contestPreviewPath('nl', 'prijsvraag-actievoorwaarden')).toBe(
      '/nl/prijsvraag/actievoorwaarden?preview=1',
    )
    expect(contestPreviewPath('en', 'prijsvraag-actievoorwaarden')).toBe('/en/contest/terms?preview=1')
    expect(contestPreviewPath('nl', 'prijsvraag-privacy')).toBe('/nl/prijsvraag/privacy?preview=1')
    expect(contestPreviewPath('en', 'prijsvraag-privacy')).toBe('/en/contest/privacy?preview=1')
  })

  it('returns null for a non-contest slug, including the generic home/other pages', () => {
    expect(contestPreviewPath('nl', 'over-ons')).toBeNull()
    expect(contestPreviewPath('en', 'home')).toBeNull()
    expect(contestPreviewPath('nl', null)).toBeNull()
    expect(contestKindForCmsSlug('prijsvraag')).toBe('landing')
    expect(contestKindForCmsSlug('blog')).toBeNull()
  })
})

describe('applyContestPreviewUrls wraps site-core preview URLs', () => {
  it('rewrites Pages admin.preview and livePreview.url for contest slugs only', () => {
    const previousPreview = (doc: Record<string, unknown> | undefined, _ctx: { locale?: string }) =>
      `/generic/${String(doc?.['slug'])}`
    const previousUrl = (args: { data?: Record<string, unknown>; locale?: { code: string }; globalConfig?: unknown }) =>
      `/generic-live/${String(args.data?.['slug'])}`
    const config = {
      admin: { livePreview: { url: previousUrl } },
      collections: [{ slug: 'pages', admin: { preview: previousPreview } }],
    }
    applyContestPreviewUrls(config)

    const pages = config.collections[0]
    expect(pages.admin.preview({ slug: 'prijsvraag' }, { locale: 'en' })).toBe('/en/contest?preview=1')
    expect(pages.admin.preview({ slug: 'over-ons' }, { locale: 'nl' })).toBe('/generic/over-ons')
    expect(
      config.admin.livePreview.url({ data: { slug: 'prijsvraag-privacy' }, locale: { code: 'nl' } }),
    ).toBe('/nl/prijsvraag/privacy?preview=1')
    expect(config.admin.livePreview.url({ data: { slug: 'over-ons' }, locale: { code: 'en' } })).toBe(
      '/generic-live/over-ons',
    )
    expect(
      config.admin.livePreview.url({
        data: { slug: 'prijsvraag' },
        locale: { code: 'en' },
        globalConfig: { slug: 'header' },
      }),
    ).toBe('/generic-live/prijsvraag')
  })

  it('is wired after applyCasesPageReadAccess in payload.config.ts', () => {
    const src = readFileSync(join(root, 'src/payload.config.ts'), 'utf8')
    expect(src).toMatch(/\.then\(applyCasesPageReadAccess\)\s*\n\s*\.then\(applyContestPreviewUrls\)/)
  })
})

describe('submit API and publishedLandingBlock stay published-only', () => {
  it('publishedLandingBlock still queries draft: false and _status published', () => {
    const src = readFileSync(join(root, 'src/endpoints/actieInzending.ts'), 'utf8')
    const fn = src.slice(src.indexOf('async function publishedLandingBlock'))
    const body = fn.slice(0, fn.indexOf('\nfunction windowStart'))
    expect(body).toMatch(/_status:\s*\{\s*equals:\s*'published'\s*\}/)
    expect(body).toMatch(/draft:\s*false/)
    expect(body).not.toMatch(/draft:\s*true/)
  })
})
