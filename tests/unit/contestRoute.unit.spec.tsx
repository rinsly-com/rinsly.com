/* eslint-disable @typescript-eslint/no-unsafe-return -- test file */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

const getPageBySlug = vi.fn()
const resolveContestPreview = vi.fn()
const slugPage = vi.fn(() => Promise.resolve('page'))
const slugMeta = vi.fn(() => Promise.resolve({ title: 'published-title' }))
const createSlugRoute = vi.fn((_opts?: unknown) => ({ Page: slugPage, generateMetadata: slugMeta }))

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@rinsly-com/site-core/lib/pages', () => ({
  getPageBySlug: (...args: unknown[]) => getPageBySlug(...args),
}))
vi.mock('@rinsly-com/site-core/lib/siteUrl', () => ({
  absoluteUrl: (_config: unknown, path: string) => `https://rinsly.com${path}`,
}))
vi.mock('@rinsly-com/site-core/app', () => ({
  createSlugRoute: (opts: unknown) => createSlugRoute(opts),
}))
vi.mock('@/lib/contestPreviewAuth', () => ({
  resolveContestPreview: (...args: unknown[]) => resolveContestPreview(...args),
}))
vi.mock('@/blockRenderers', () => ({ extraRenderers: {} }))
vi.mock('@/site.config', () => ({ siteConfig: { origin: 'https://rinsly.com' } }))

import { createContestRoute, loadContestPage } from '@/lib/contestRoute'

const root = join(import.meta.dirname, '../..')
const nlDoc = { layout: [{ id: 'nl-1', blockType: 'hero' }] }
const enOwn = { layout: [{ id: 'en-1', blockType: 'hero' }] }
const enFallback = { layout: [{ id: 'nl-1', blockType: 'hero' }] }

type DocRec = { doc: unknown; draftOnly?: boolean }

function docs(map: { nl?: DocRec; en?: DocRec }) {
  getPageBySlug.mockImplementation(
    (_config: unknown, _slug: string, locale: string, options?: { draft?: boolean }) => {
      const rec = locale === 'nl' ? map.nl : map.en
      if (!rec) return Promise.resolve(null)
      if (rec.draftOnly && options?.draft !== true) return Promise.resolve(null)
      return Promise.resolve(rec.doc)
    },
  )
}

const params = (locale: string, searchParams?: Record<string, string>) => ({
  params: Promise.resolve({ locale }),
  ...(searchParams ? { searchParams: Promise.resolve(searchParams) } : {}),
})

const isNotFound = (err: unknown) =>
  typeof err === 'object' && err !== null && String((err as { digest?: unknown }).digest).includes('404')

beforeEach(() => {
  getPageBySlug.mockReset()
  resolveContestPreview.mockReset()
  slugPage.mockClear()
  slugMeta.mockClear()
  resolveContestPreview.mockResolvedValue({ isPreview: false })
  vi.stubEnv('RINSLY_FLAG_CONTEST_WOERDEN_PAGE', '')
  vi.stubEnv('BUILD_STATIC', '')
})

describe('createContestRoute preview (?preview=1 + admin JWT, not draftMode)', () => {
  it('404s a draft-only page for a public request', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    const route = createContestRoute('landing', 'nl')
    await expect(route.Page(params('nl'))).rejects.toSatisfy(isNotFound)
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: false })
  })

  it('404s a public request even if getPageBySlug returns a draft document (draft: false leak)', async () => {
    getPageBySlug.mockResolvedValue({ ...nlDoc, _status: 'draft' })
    const route = createContestRoute('landing', 'nl')
    await expect(route.Page(params('nl'))).rejects.toSatisfy(isNotFound)
    expect(await route.generateMetadata(params('nl'))).toEqual({})
  })

  it('renders a draft-only page for an authenticated admin preview request', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    resolveContestPreview.mockResolvedValue({ isPreview: true })
    const route = createContestRoute('landing', 'nl')
    const props = params('nl', { preview: '1' })
    const el = await route.Page(props)
    expect(el).toBeTruthy()
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: true })
    expect((el as { props: { searchParams?: unknown } }).props.searchParams).toBe(props.searchParams)
  })

  it('still 404s a draft-only page when ?preview=1 is present but resolveContestPreview is not an admin', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    resolveContestPreview.mockResolvedValue({ isPreview: false })
    const route = createContestRoute('landing', 'nl')
    await expect(route.Page(params('nl', { preview: '1' }))).rejects.toSatisfy(isNotFound)
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: false })
  })

  it('404s a draft-only EN page unless that locale has its own layout, even in preview', async () => {
    resolveContestPreview.mockResolvedValue({ isPreview: true })
    docs({
      nl: { doc: nlDoc, draftOnly: true },
      en: { doc: enFallback, draftOnly: true },
    })
    await expect(createContestRoute('landing', 'en').Page(params('en', { preview: '1' }))).rejects.toSatisfy(
      isNotFound,
    )
    docs({
      nl: { doc: nlDoc, draftOnly: true },
      en: { doc: enOwn, draftOnly: true },
    })
    await expect(createContestRoute('landing', 'en').Page(params('en', { preview: '1' }))).resolves.toBeTruthy()
  })

  it('renders a published page for the public, without asking for drafts', async () => {
    docs({ nl: { doc: { ...nlDoc, _status: 'published' } } })
    const route = createContestRoute('landing', 'nl')
    await expect(route.Page(params('nl'))).resolves.toBeTruthy()
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: false })
  })

  it('uses draft metadata and stays noindex in preview, even if the public page flag is on', async () => {
    vi.stubEnv('RINSLY_FLAG_CONTEST_WOERDEN_PAGE', '1')
    docs({
      nl: {
        doc: { ...nlDoc, title: 'Ouderwetste bedrijfswebsite', meta: { title: 'Draft SEO title' } },
        draftOnly: true,
      },
    })
    resolveContestPreview.mockResolvedValue({ isPreview: true })
    const route = createContestRoute('landing', 'nl')
    const meta = await route.generateMetadata(params('nl', { preview: '1' }))
    expect(meta.robots).toEqual({ index: false, follow: false })
    expect(meta.title).toEqual({ absolute: 'Draft SEO title' })
    expect(slugMeta).not.toHaveBeenCalled()
  })

  it('404s a draft-only page for an authenticated non-admin (the gate returns isPreview: false)', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    resolveContestPreview.mockResolvedValue({ isPreview: false, serverURL: 'http://localhost:3000' })
    const route = createContestRoute('landing', 'nl')
    await expect(route.Page(params('nl', { preview: '1' }))).rejects.toSatisfy(isNotFound)
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: false })
  })

  it('does not forward ?preview=1 to site-core when the admin gate said no, so an editor on a published+draft page gets the published version', async () => {
    const published = { ...nlDoc, _status: 'published', title: 'Published terms', meta: { title: 'Published SEO' } }
    const draft = { ...nlDoc, _status: 'draft', title: 'Draft terms', meta: { title: 'Draft SEO' } }
    getPageBySlug.mockImplementation(
      (_config: unknown, _slug: string, _locale: string, options?: { draft?: boolean }) =>
        Promise.resolve(options?.draft ? draft : published),
    )
    resolveContestPreview.mockResolvedValue({ isPreview: false, serverURL: 'http://localhost:3000' })
    const route = createContestRoute('terms', 'nl')
    const el = await route.Page(params('nl', { preview: '1' }))
    expect(el).toBeTruthy()
    expect(getPageBySlug).toHaveBeenCalledWith(
      expect.anything(),
      'prijsvraag-actievoorwaarden',
      'nl',
      { draft: false },
    )
    expect(getPageBySlug).not.toHaveBeenCalledWith(
      expect.anything(),
      'prijsvraag-actievoorwaarden',
      'nl',
      { draft: true },
    )
    expect((el as { props: { searchParams?: unknown } }).props.searchParams).toBeUndefined()

    const meta = await route.generateMetadata(params('nl', { preview: '1' }))
    expect(slugMeta).toHaveBeenCalled()
    expect(meta.title).toBe('published-title')
    expect(meta.title).not.toEqual({ absolute: 'Draft SEO' })
  })

  it('serves the published text to an editor on a published+draft privacy page, even with ?preview=1', async () => {
    const published = { ...nlDoc, _status: 'published', title: 'Published privacy' }
    const draft = { ...nlDoc, _status: 'draft', title: 'Draft privacy' }
    getPageBySlug.mockImplementation(
      (_config: unknown, _slug: string, _locale: string, options?: { draft?: boolean }) =>
        Promise.resolve(options?.draft ? draft : published),
    )
    resolveContestPreview.mockResolvedValue({ isPreview: false, serverURL: 'http://localhost:3000' })
    const route = createContestRoute('privacy', 'nl')
    const el = await route.Page(params('nl', { preview: '1' }))
    expect(el).toBeTruthy()
    expect(getPageBySlug).toHaveBeenCalledWith(
      expect.anything(),
      'prijsvraag-privacy',
      'nl',
      { draft: false },
    )
    expect(getPageBySlug).not.toHaveBeenCalledWith(
      expect.anything(),
      'prijsvraag-privacy',
      'nl',
      { draft: true },
    )
    expect((el as { props: { searchParams?: unknown } }).props.searchParams).toBeUndefined()
  })

  it('forwards searchParams to site-core for an admin preview of a published page that also has a draft', async () => {
    const published = { ...nlDoc, _status: 'published', title: 'Published terms' }
    const draft = { ...nlDoc, _status: 'draft', title: 'Draft terms', meta: { title: 'Draft SEO' } }
    getPageBySlug.mockImplementation(
      (_config: unknown, _slug: string, _locale: string, options?: { draft?: boolean }) =>
        Promise.resolve(options?.draft ? draft : published),
    )
    resolveContestPreview.mockResolvedValue({ isPreview: true })
    const route = createContestRoute('terms', 'nl')
    const props = params('nl', { preview: '1' })
    const el = await route.Page(props)
    expect(el).toBeTruthy()
    expect(getPageBySlug).toHaveBeenCalledWith(
      expect.anything(),
      'prijsvraag-actievoorwaarden',
      'nl',
      { draft: true },
    )
    expect((el as { props: { searchParams?: unknown } }).props.searchParams).toBe(props.searchParams)

    const meta = await route.generateMetadata(props)
    expect(meta.title).toEqual({ absolute: 'Draft SEO' })
    expect(meta.robots).toEqual({ index: false, follow: false })
  })

  it('wires loadPreviewShell into createSlugRoute outside a static build, and does not use Next draftMode()', () => {
    const routeSrc = readFileSync(join(root, 'src/lib/contestRoute.tsx'), 'utf8')
    expect(routeSrc).toMatch(/loadPreviewShell:\s*\(\)\s*=>\s*import\('@\/components\/PreviewShell'\)/)
    expect(routeSrc).toMatch(/resolveContestPreview/)
    expect(routeSrc).not.toMatch(/from ['"]next\/headers['"]/)
    expect(routeSrc).not.toMatch(/draftMode/)
    const first = createSlugRoute.mock.calls[0]?.[0] as { loadPreviewShell?: unknown } | undefined
    expect(typeof first?.loadPreviewShell).toBe('function')
  })

  it('omits loadPreviewShell during a static build (BUILD_STATIC=true)', () => {
    vi.stubEnv('BUILD_STATIC', 'true')
    createSlugRoute.mockClear()
    createContestRoute('landing', 'nl')
    const opts = createSlugRoute.mock.calls[0]?.[0] as { loadPreviewShell?: unknown } | undefined
    expect(opts?.loadPreviewShell).toBeUndefined()
  })

  it('build-static.mjs strips loadPreviewShell from contestRoute.tsx', () => {
    const src = readFileSync(join(root, 'scripts/build-static.mjs'), 'utf8')
    expect(src).toMatch(/['"]src\/lib\/contestRoute\.tsx['"]/)
    expect(src).toMatch(/loadPreviewShell/)
  })
})

describe('loadContestPage', () => {
  it('passes { draft: true } only when asked', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    expect(await loadContestPage('prijsvraag', 'nl')).toBeNull()
    expect(await loadContestPage('prijsvraag', 'nl', { draft: true })).toEqual(nlDoc)
  })

  it('rejects a draft _status on a public load, even when the Local API returned the row', async () => {
    getPageBySlug.mockResolvedValue({ ...nlDoc, _status: 'draft' })
    expect(await loadContestPage('prijsvraag', 'nl')).toBeNull()
    expect(await loadContestPage('prijsvraag', 'nl', { draft: true })).toEqual({ ...nlDoc, _status: 'draft' })
  })
})
