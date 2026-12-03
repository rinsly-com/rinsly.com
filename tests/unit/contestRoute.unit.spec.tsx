/* eslint-disable @typescript-eslint/no-unsafe-return -- test file */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

const getPageBySlug = vi.fn()
const resolvePreview = vi.fn()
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
vi.mock('@/lib/siteCorePreview', () => ({
  resolvePreview: (...args: unknown[]) => resolvePreview(...args),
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
  resolvePreview.mockReset()
  slugPage.mockClear()
  slugMeta.mockClear()
  resolvePreview.mockResolvedValue({ isPreview: false })
  vi.stubEnv('RINSLY_FLAG_CONTEST_WOERDEN_PAGE', '')
})

describe('createContestRoute preview (resolvePreview, not draftMode)', () => {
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

  it('renders a draft-only page for an authenticated preview request', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    resolvePreview.mockResolvedValue({ isPreview: true })
    const route = createContestRoute('landing', 'nl')
    const props = params('nl', { preview: '1' })
    const el = await route.Page(props)
    expect(el).toBeTruthy()
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: true })
    expect((el as { props: { searchParams?: unknown } }).props.searchParams).toBe(props.searchParams)
  })

  it('still 404s a draft-only page when ?preview=1 is present but resolvePreview is not authenticated', async () => {
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    resolvePreview.mockResolvedValue({ isPreview: false })
    const route = createContestRoute('landing', 'nl')
    await expect(route.Page(params('nl', { preview: '1' }))).rejects.toSatisfy(isNotFound)
    expect(getPageBySlug).toHaveBeenCalledWith(expect.anything(), 'prijsvraag', 'nl', { draft: false })
  })

  it('404s a draft-only EN page unless that locale has its own layout, even in preview', async () => {
    resolvePreview.mockResolvedValue({ isPreview: true })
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

  it('always noindexes in preview, even if the public page flag is on', async () => {
    vi.stubEnv('RINSLY_FLAG_CONTEST_WOERDEN_PAGE', '1')
    docs({ nl: { doc: nlDoc, draftOnly: true } })
    resolvePreview.mockResolvedValue({ isPreview: true })
    const route = createContestRoute('landing', 'nl')
    expect((await route.generateMetadata(params('nl', { preview: '1' }))).robots).toEqual({
      index: false,
      follow: false,
    })
  })

  it('wires loadPreviewShell into createSlugRoute and does not use Next draftMode()', () => {
    const routeSrc = readFileSync(join(root, 'src/lib/contestRoute.tsx'), 'utf8')
    expect(routeSrc).toMatch(/loadPreviewShell:\s*\(\)\s*=>\s*import\('@\/components\/PreviewShell'\)/)
    expect(routeSrc).toMatch(/resolvePreview/)
    expect(routeSrc).not.toMatch(/from ['"]next\/headers['"]/)
    const first = createSlugRoute.mock.calls[0]?.[0] as { loadPreviewShell?: unknown } | undefined
    expect(typeof first?.loadPreviewShell).toBe('function')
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
