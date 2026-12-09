import { vi } from 'vitest'
import type { Payload } from 'payload'

/**
 * In-memory stand-in for the Payload local API calls that
 * src/lib/contentRefactor/textSwaps.ts makes on `pages`: find (slugs),
 * findByID (latest draft or published, per locale) and update (draft save).
 */
export type FakeDoc = { layout: unknown[]; meta: Record<string, unknown> }
export type FakePage = {
  id: number
  slug: string
  published: Record<string, FakeDoc>
  draft: Record<string, FakeDoc>
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function pagesFakePayload(pages: FakePage[]) {
  const update = vi.fn(
    ({
      id,
      locale,
      data,
    }: {
      id: number
      locale: string
      data: FakeDoc & { _status?: string }
    }) => {
      const page = pages.find((p) => p.id === id)
      if (!page) throw new Error(`no page ${id}`)
      page.draft[locale] = clone({ layout: data.layout, meta: data.meta })
      return Promise.resolve({ id })
    },
  )
  const payload = {
    collections: { pages: { config: { flattenedFields: [{ name: 'slug' }, { name: 'layout' }] } } },
    find: vi.fn(() => Promise.resolve({ docs: pages.map((p) => ({ id: p.id, slug: p.slug })) })),
    findByID: vi.fn(({ id, locale, draft }: { id: number; locale: string; draft: boolean }) => {
      const page = pages.find((p) => p.id === id)
      if (!page) throw new Error(`no page ${id}`)
      return Promise.resolve(
        clone((draft ? page.draft[locale] : undefined) ?? page.published[locale]),
      )
    }),
    update,
    logger: { info: vi.fn(), warn: vi.fn() },
  } as unknown as Payload
  return { payload, update }
}
