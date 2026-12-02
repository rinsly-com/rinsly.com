/* eslint-disable @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unsafe-assignment -- test file */
import { vi } from 'vitest'
import type { PayloadRequest } from 'payload'

import { ActieInzendingen } from '../../../src/collections/ActieInzendingen'

/**
 * In-memory stand-in for the Payload local API, just enough for the contest
 * endpoints: two collections (`actie-inzendingen`, `actie-inzending-pogingen`),
 * the `where` operators the endpoints use, the unique index
 * (actie, kvkNummer, email) and the collection's beforeChange hook (so the
 * "verified rows keep their consent fields" lock is the real one).
 */
export type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export type Mail = { to: string; subject: string; text: string }

type Cond = Record<string, unknown>

function matches(row: Row, where: unknown): boolean {
  if (!where || typeof where !== 'object') return true
  const w = where as Record<string, unknown>
  if (Array.isArray(w['and'])) return w['and'].every((part) => matches(row, part))
  if (Array.isArray(w['or'])) return w['or'].some((part) => matches(row, part))
  return Object.entries(w).every(([key, raw]) => {
    const cond = raw as Cond
    const value = row[key]
    if ('equals' in cond) return value === cond['equals']
    if ('not_equals' in cond) return value !== cond['not_equals']
    if ('greater_than' in cond) return value != null && value > (cond['greater_than'] as string)
    if ('less_than' in cond) return value != null && value < (cond['less_than'] as string)
    if ('less_than_equal' in cond)
      return value != null && value <= (cond['less_than_equal'] as string)
    if ('exists' in cond) return cond['exists'] ? value != null : value == null
    if ('in' in cond) return (cond['in'] as unknown[]).includes(value)
    throw new Error('unsupported where operator ' + JSON.stringify(cond))
  })
}

/**
 * `jitter` makes every DB call yield a few microtasks (pseudo-random but
 * repeatable), so parallel requests interleave the way they would on D1.
 */
/**
 * A published landing page with an (empty) contest block in both locales: the submit
 * endpoint fails closed without one (round 9). Distinct block ids so EN is accepted
 * as its own layout, not the Dutch fallback (round 10). Pass `pages: []` for "no
 * published landing page"; a page with only `layout` (no `layouts`) is NL-only.
 */
const defaultLandingPage: Row = {
  id: 9000,
  slug: 'prijsvraag',
  _status: 'published',
  layouts: {
    nl: [{ id: 'contest-nl', blockType: 'contestEntry' }],
    en: [{ id: 'contest-en', blockType: 'contestEntry' }],
  },
}

/**
 * The layout Payload would return for `locale` on this page. A `layouts` map is
 * per-locale (own EN translation). A plain `layout` is the Dutch (or only) view:
 * with `fallbackLocale: false` an EN read still returns that same layout — the
 * adapter behaviour L-1 defends against — and `hasOwnLocaleLayout` rejects it.
 */
export function pageForLocale(
  row: Row,
  locale: string | undefined,
  fallbackLocale: unknown,
): Row {
  const layouts = row['layouts'] as Record<string, unknown> | undefined
  if (!layouts || typeof layouts !== 'object') return { ...row }
  const pick = (loc: string) => (Array.isArray(layouts[loc]) ? (layouts[loc] as Row[]) : undefined)
  if (!locale) return { ...row, layout: pick('nl') ?? row['layout'] }
  const own = pick(locale)
  if (own) return { ...row, layout: own }
  if (fallbackLocale === false) return { ...row, layout: [] }
  return { ...row, layout: pick('nl') ?? row['layout'] ?? [] }
}

export function createFakePayload(options: { jitter?: boolean; pages?: Row[] } = {}) {
  let seed = 7
  const tick = async () => {
    if (!options.jitter) return
    seed = (seed * 1103515245 + 12345) % 2147483648
    for (let i = 0; i < seed % 6; i++) await Promise.resolve()
  }
  const tables: Record<string, Row[]> = {
    'actie-inzendingen': [],
    'actie-inzending-pogingen': [],
  }
  const mails: Mail[] = []
  const ops: string[] = []
  const nextIds: Record<string, number> = {}
  const hook = ActieInzendingen.hooks?.beforeChange?.[0] as unknown as (a: {
    operation: string
    data: Row
    originalDoc: Row
    req?: unknown
  }) => Row
  const afterHook = ActieInzendingen.hooks?.afterChange?.[0] as unknown as (a: {
    doc: Row
    previousDoc: Row
    operation: string
    req: unknown
  }) => Promise<Row>
  const rowsOf = (collection: string) => tables[collection] ?? []
  const logger = { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  // Deferred work (everything after the first count + the submit-log create)
  // waits on this gate, so a test can prove what the handler itself awaits.
  let gate: Promise<void> = Promise.resolve()
  const hold = () => {
    let release!: () => void
    gate = new Promise<void>((resolve) => {
      release = resolve
    })
    return () => {
      release()
      gate = Promise.resolve()
    }
  }

  const payload = {
    logger,
    count: vi.fn(async ({ collection, where }: { collection: string; where?: unknown }) => {
      await tick()
      ops.push('count:' + collection)
      return { totalDocs: rowsOf(collection).filter((r) => matches(r, where)).length }
    }),
    find: vi.fn(
      async ({
        collection,
        where,
        limit,
        locale,
        fallbackLocale,
      }: {
        collection: string
        where?: unknown
        limit?: number
        locale?: string
        fallbackLocale?: unknown
      }) => {
        // The landing-page read is part of the synchronous answer (fail closed, round 9),
        // so it never waits for the held deferred work.
        if (collection !== 'pages') await gate
        await tick()
        ops.push('find:' + collection)
        if (collection === 'pages') {
          const docs = (options.pages ?? [defaultLandingPage])
            .filter((r) => matches(r, where))
            .map((r) => pageForLocale(r, locale, fallbackLocale))
          return { docs, totalDocs: docs.length }
        }
        const all = rowsOf(collection)
          .filter((r) => matches(r, where))
          .map((r) => ({ ...r }))
        return { docs: limit ? all.slice(0, limit) : all, totalDocs: all.length }
      },
    ),
    create: vi.fn(async ({ collection, data }: { collection: string; data: Row }) => {
      if (collection !== 'actie-inzending-pogingen') await gate
      await tick()
      ops.push('create:' + collection)
      const rows = rowsOf(collection)
      if (
        collection === 'actie-inzendingen' &&
        rows.some(
          (r) => r['actie'] === data['actie'] && r['kvkNummer'] === data['kvkNummer'] && r['email'] === data['email'],
        )
      ) {
        throw new Error(
          'D1_ERROR: UNIQUE constraint failed: actie_inzendingen.actie, actie_inzendingen.kvk_nummer, actie_inzendingen.email: SQLITE_CONSTRAINT',
        )
      }
      const at = new Date().toISOString()
      const row: Row = { id: (nextIds[collection] = (nextIds[collection] ?? 0) + 1), ...data, createdAt: at, updatedAt: at }
      rows.push(row)
      return { ...row }
    }),
    update: vi.fn(
      async ({
        collection,
        id,
        where,
        data,
        req,
      }: {
        collection: string
        id?: number | string
        where?: unknown
        data: Row
        req?: unknown
      }) => {
        await gate
        await tick()
        ops.push('update:' + collection)
        const rows = rowsOf(collection)
        const targets =
          id !== undefined ? rows.filter((r) => r['id'] === id) : rows.filter((r) => matches(r, where))
        for (const row of targets) {
          const next =
            collection === 'actie-inzendingen'
              ? hook({ operation: 'update', data: { ...data }, originalDoc: { ...row }, req })
              : { ...data }
          const previousDoc = { ...row }
          Object.assign(row, next, { updatedAt: new Date().toISOString() })
          if (collection === 'actie-inzendingen') {
            await afterHook({
              doc: { ...row },
              previousDoc,
              operation: 'update',
              req: { ...((req as object | undefined) ?? {}), payload },
            })
          }
        }
        return id !== undefined ? { ...targets[0] } : { docs: targets.map((r) => ({ ...r })), errors: [] }
      },
    ),
    delete: vi.fn(async ({ collection, id, where }: { collection: string; id?: number | string; where?: unknown }) => {
      await gate
      ops.push('delete:' + collection)
      const rows = rowsOf(collection)
      const gone = id !== undefined ? rows.filter((r) => r['id'] === id) : rows.filter((r) => matches(r, where))
      tables[collection] = rows.filter((r) => !gone.includes(r))
      return { docs: gone.map((r) => ({ ...r })), errors: [] }
    }),
    sendEmail: vi.fn(async (mail: Mail) => {
      await gate
      ops.push('mail:' + mail.to)
      mails.push(mail)
    }),
  }
  return {
    payload,
    hold,
    mails,
    ops,
    logger,
    entries: () => tables['actie-inzendingen'] as Row[],
    attempts: () => tables['actie-inzending-pogingen'] as Row[],
  }
}

export type FakePayload = ReturnType<typeof createFakePayload>

export function fakeRequest(
  fake: FakePayload,
  json: unknown,
  headers: Record<string, string> = { 'cf-connecting-ip': '203.0.113.7' },
): PayloadRequest {
  const text = JSON.stringify(json)
  return {
    json: () => Promise.resolve(json),
    text: () => Promise.resolve(text),
    headers: new Headers({ 'content-type': 'application/json', ...headers }),
    payload: fake.payload,
  } as unknown as PayloadRequest
}

/** The token in a confirm mail (fragment form `#token=…`). */
export function tokenFromMail(mail: { text: string }): string {
  const found = /#token=([^\s&]+)/.exec(mail.text)
  if (!found?.[1]) throw new Error('no token in mail')
  return decodeURIComponent(found[1])
}
