/* eslint-disable @typescript-eslint/no-unsafe-return -- test file */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getPageBySlug = vi.fn()
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@rinsly-com/site-core/lib/pages', () => ({
  getPageBySlug: (...args: unknown[]) => getPageBySlug(...args),
}))
vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({ children }: { children?: unknown }) => children,
}))
vi.mock('@/components/contest/ContestConfirm', () => ({ ContestConfirm: () => null }))

import { createContestConfirmRoute } from '@/lib/contestConfirmRoute'

const nlDoc = { _status: 'published', layout: [{ id: 'nl-1', blockType: 'contestEntry' }] }
const enOwn = { _status: 'published', layout: [{ id: 'en-1', blockType: 'contestEntry' }] }
const enFallback = { _status: 'published', layout: [{ id: 'nl-1', blockType: 'contestEntry' }] }

function docs(map: { nl?: unknown; en?: unknown }) {
  getPageBySlug.mockImplementation((_config: unknown, _slug: string, locale: string) =>
    Promise.resolve(locale === 'nl' ? (map.nl ?? null) : (map.en ?? null)),
  )
}
const params = (locale: string) => ({ params: Promise.resolve({ locale }) })
const isNotFound = (err: unknown) =>
  typeof err === 'object' && err !== null && String((err as { digest?: unknown }).digest).includes('404')

beforeEach(() => {
  getPageBySlug.mockReset()
  vi.stubEnv('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', '1')
})

describe('confirm routes 404 like contestRoute.available() (Code Review)', () => {
  it('renders when the NL landing document is published', async () => {
    docs({ nl: nlDoc })
    const route = createContestConfirmRoute('nl')
    await expect(route.Page(params('nl'))).resolves.toBeTruthy()
    expect((await route.generateMetadata(params('nl'))).robots).toEqual({ index: false, follow: false })
  })

  it('404s when the landing document is draft-only (Bugbot 4822583838)', async () => {
    docs({ nl: { ...nlDoc, _status: 'draft' } })
    const route = createContestConfirmRoute('nl')
    await expect(route.Page(params('nl'))).rejects.toSatisfy(isNotFound)
    expect(await route.generateMetadata(params('nl'))).toEqual({})
  })

  it('404s when getPageBySlug returns a draft document (draft: false leak)', async () => {
    getPageBySlug.mockResolvedValue({ ...nlDoc, _status: 'draft' })
    const route = createContestConfirmRoute('nl')
    await expect(route.Page(params('nl'))).rejects.toSatisfy(isNotFound)
    expect(await route.generateMetadata(params('nl'))).toEqual({})
  })

  it('still renders when the entries flag is off or unset (Security L-3: the static build must always emit the page)', async () => {
    for (const value of ['', '0', undefined]) {
      if (value === undefined) vi.unstubAllEnvs()
      else vi.stubEnv('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', value)
      docs({ nl: nlDoc })
      const route = createContestConfirmRoute('nl')
      await expect(route.Page(params('nl'))).resolves.toBeTruthy()
      expect((await route.generateMetadata(params('nl'))).robots).toEqual({ index: false, follow: false })
    }
  })

  it('404s when the landing document does not exist', async () => {
    docs({})
    const route = createContestConfirmRoute('nl')
    await expect(route.Page(params('nl'))).rejects.toSatisfy(isNotFound)
    expect(await route.generateMetadata(params('nl'))).toEqual({})
  })

  it('EN 404s on the Dutch fallback layout and renders with its own layout', async () => {
    docs({ nl: nlDoc, en: enFallback })
    const route = createContestConfirmRoute('en')
    await expect(route.Page(params('en'))).rejects.toSatisfy(isNotFound)
    docs({ nl: nlDoc, en: enOwn })
    await expect(route.Page(params('en'))).resolves.toBeTruthy()
  })

  it('404s for the wrong locale segment', async () => {
    docs({ nl: nlDoc, en: enOwn })
    await expect(createContestConfirmRoute('nl').Page(params('en'))).rejects.toSatisfy(isNotFound)
  })

  it('does not accept searchParams: the token lives in the fragment only', () => {
    const route = createContestConfirmRoute('nl')
    expect(route.Page.length).toBeLessThanOrEqual(1)
  })
})

describe('confirm page metadata (C1 v3 spec M3/M4, og tags)', () => {
  const landing = (description: string | null) => ({
    ...nlDoc,
    meta: { description },
  })

  it('uses the landing SEO description and mirrors title and description in og and twitter', async () => {
    for (const locale of ['nl', 'en'] as const) {
      const description = `Contest description ${locale}`
      docs({ nl: landing(description), en: { ...landing(description), layout: enOwn.layout } })
      const meta = await createContestConfirmRoute(locale).generateMetadata(params(locale))
      expect(meta.description).toBe(description)
      expect(meta.openGraph).toMatchObject({
        type: 'website',
        siteName: 'Rinsly',
        locale: locale === 'nl' ? 'nl_NL' : 'en_GB',
        description,
      })
      const socialTitle = `${meta.title as string} · Rinsly`
      expect((meta.openGraph as { title?: string }).title).toBe(socialTitle)
      expect(meta.twitter).toMatchObject({ card: 'summary_large_image', title: socialTitle, description })
      expect((meta.openGraph as { url?: string }).url).toBe(
        (meta.alternates as { canonical: string }).canonical,
      )
      expect(meta.robots).toEqual({ index: false, follow: false })
    }
  })

  it('falls back to the site description when the landing has none, never to an empty string', async () => {
    docs({ nl: landing(null) })
    const meta = await createContestConfirmRoute('nl').generateMetadata(params('nl'))
    expect(typeof meta.description).toBe('string')
    expect((meta.description ?? '').length).toBeGreaterThan(20)
    expect((meta.openGraph as { description?: string }).description).toBe(meta.description)
  })
})
