/**
 * Follow-up migration 20261224_130000: restores EN /voor-ontwerpstudios, skipped by
 * 20261224_120000 on accp. The stored EN layout there is empty (null); /en/voor-ontwerpstudios only
 * renders Dutch because Payload falls back to the NL layout.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'

import { type Obj, sameValue } from '../../src/lib/contentRefactor/edit'
import {
  decideRestore,
  restoredEnVoorOntwerpstudios,
  runRestoreEnVoorOntwerpstudios,
} from '../../src/lib/contentRefactor/restoreEnVoorOntwerpstudios'
import data from '../../src/lib/contentRefactor/phase1LegalG5Data.json'
import damagedStudiosEn from './fixtures/phase1-damaged-voor-ontwerpstudios-en.json'
import nlBeforeLayout from './fixtures/phase1-before-voor-ontwerpstudios-nl-layout.json'
import liveStored from './fixtures/accp-live-voor-ontwerpstudios-en-stored.json'
import { down, up } from '../../src/migrations/20261224_130000_restore_en_voor_ontwerpstudios'

const NAME = '20261224_130000_restore_en_voor_ontwerpstudios'
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

type Doc = { title?: string | null; layout: unknown; meta: unknown; [k: string]: unknown }
type RestoreEntry = { slug: string; locale: string; before: Doc; damaged: Doc; restored: Doc }
const ENTRY = (data as unknown as { restore: RestoreEntry[] }).restore.find(
  (r) => r.slug === 'voor-ontwerpstudios' && r.locale === 'en',
) as RestoreEntry
const G5_EN = (
  data as unknown as { g5: { id: string; blockId: string; field: string; to: unknown }[] }
).g5.find((g) => g.id === 'G5-ontwerpstudios-en')
if (!G5_EN) throw new Error('G5-ontwerpstudios-en')

const contentOf = (d: Doc) => ({ title: d.title ?? null, layout: d.layout ?? null, meta: d.meta })
const g5 = G5_EN
const target = restoredEnVoorOntwerpstudios() as Doc

type Stored = { published: Doc; draft: Doc }

function fakePayload(stored: Stored | null) {
  const statuses: Record<string, unknown>[] = []
  const update = vi.fn((args: { data: Doc & { _status?: string } } & Record<string, unknown>) => {
    if (!stored) throw new Error('no page')
    statuses.push({
      draft: args['draft'],
      locale: args['locale'],
      status: args.data._status,
      publishAllLocales: args['publishAllLocales'],
      publishSpecificLocale: args['publishSpecificLocale'],
    })
    const doc = clone({ title: args.data.title, layout: args.data.layout, meta: args.data.meta }) as Doc
    stored.published = doc
    stored.draft = clone(doc)
    return Promise.resolve({ id: 18 })
  })
  const payload = {
    collections: { pages: { config: { flattenedFields: [{ name: 'slug' }, { name: 'layout' }] } } },
    find: vi.fn(() => Promise.resolve({ docs: stored ? [{ id: 18, slug: 'voor-ontwerpstudios' }] : [] })),
    findByID: vi.fn(({ draft }: { draft: boolean }) => {
      if (!stored) throw new Error('no page')
      const doc = draft ? stored.draft : stored.published
      return Promise.resolve(
        clone({
          id: 18,
          slug: 'voor-ontwerpstudios',
          _status: draft ? 'draft' : 'published',
          updatedAt: draft ? 'b' : 'a',
          ...doc,
        }),
      )
    }),
    update,
    logger: { info: vi.fn(), warn: vi.fn() },
  } as unknown as Payload
  return { payload, update, statuses }
}

function state(published: Doc, draft?: Doc): Stored {
  return { published: clone(published), draft: clone(draft ?? published) }
}

const liveEmpty: Doc = { title: liveStored.title, layout: liveStored.layout, meta: liveStored.meta }
const dutchOverPostG5: Doc = { title: liveStored.title, layout: liveStored.nlLayout, meta: liveStored.meta }

function expectRestored(doc: Doc) {
  expect(contentOf(doc)).toEqual(contentOf(target))
  const text = JSON.stringify(doc)
  expect(text).not.toContain('ontwerpstudios-nl')
  expect(text).not.toContain('Jij ontwerpt')
  expect((doc.layout as Obj[]).map((b) => b['id'])).toEqual([
    'v1-20261212-en-ontwerpstudios-hero',
    'v1-20261212-en-ontwerpstudios-services',
    'v1-20261212-en-ontwerpstudios-note',
    'v1-20261212-en-ontwerpstudios-faq',
    'v1-20261212-en-ontwerpstudios-cta',
  ])
  const note = (doc.layout as Obj[]).filter(isObj).find((b) => b['id'] === g5.blockId)
  if (!note) throw new Error('note block')
  expect(sameValue(note[g5.field], g5.to)).toBe(true)
  expect(text).toContain('Rinsly invoices your client directly')
}

describe('restore EN /voor-ontwerpstudios matcher', () => {
  it('the live accp stored EN page has an empty layout with the English title and meta', () => {
    expect(liveEmpty.layout).toBeNull()
    expect(liveEmpty.title).toBe(ENTRY.before.title)
    expect(sameValue(liveEmpty.meta, ENTRY.before.meta)).toBe(true)
    expect(decideRestore(liveEmpty)).toBe('restore')
  })
})

describe(`migration ${NAME}`, () => {
  const starts: [string, Doc][] = [
    ['live accp stored state (empty EN layout, NL shown by fallback)', liveEmpty],
    ['empty EN layout stored as []', { ...liveEmpty, layout: [] }],
    ['Dutch-overwritten state, NL layout as of the post-Phase-1 snapshot', damagedStudiosEn],
    ['Dutch-overwritten state, NL layout after the NL G5 footnote (live NL)', dutchOverPostG5],
    ['Dutch-overwritten state, pre-batch NL layout', nlBeforeLayout],
    ['untouched pre-batch EN snapshot (prod)', ENTRY.before],
    ['restored EN page without the G5 footnote', ENTRY.restored],
  ]
  for (const [label, start] of starts) {
    it(`from the ${label}: restores the full English layout with Phase 1 writes and the EN G5 footnote, idempotent`, async () => {
      const stored = state(start)
      const { payload, update, statuses } = fakePayload(stored)
      const report = await runRestoreEnVoorOntwerpstudios({ payload })
      expect(report).toEqual({ written: ['voor-ontwerpstudios.en'], unchanged: [], skipped: [] })
      expectRestored(stored.published)
      expectRestored(stored.draft)
      expect(statuses).toEqual([
        {
          draft: false,
          locale: 'en',
          status: 'published',
          publishAllLocales: false,
          publishSpecificLocale: 'en',
        },
      ])
      update.mockClear()
      const second = await runRestoreEnVoorOntwerpstudios({ payload })
      expect(update).not.toHaveBeenCalled()
      expect(second).toEqual({ written: [], unchanged: ['voor-ontwerpstudios.en'], skipped: [] })
    })
  }

  it('leaves the restored page alone', async () => {
    const stored = state(target)
    const { payload, update } = fakePayload(stored)
    const report = await runRestoreEnVoorOntwerpstudios({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(report.unchanged).toEqual(['voor-ontwerpstudios.en'])
  })

  it('skips and logs a hand-edited English page', async () => {
    const edited = clone(ENTRY.before)
    const hero = (edited.layout as Obj[])[0]
    hero['header'] = { ...(hero['header'] as Obj), title: 'A hand-edited English headline' }
    const stored = state(edited)
    const { payload, update } = fakePayload(stored)
    const report = await runRestoreEnVoorOntwerpstudios({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(report.skipped).toEqual([
      'voor-ontwerpstudios.en: neither a known restorable state nor the restored page',
    ])
    expect(contentOf(stored.published)).toEqual(contentOf(edited))
  })

  it('skips an empty EN layout whose title was changed by hand', async () => {
    const stored = state({ ...liveEmpty, title: 'Hand-edited title' })
    const { payload, update } = fakePayload(stored)
    const report = await runRestoreEnVoorOntwerpstudios({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(report.skipped).toHaveLength(1)
  })

  it('skips and logs when the latest draft differs from the published version', async () => {
    const stored = state(liveEmpty, { ...liveEmpty, title: 'Draft title' })
    const { payload, update } = fakePayload(stored)
    const report = await runRestoreEnVoorOntwerpstudios({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(report.skipped).toEqual([
      'voor-ontwerpstudios.en: latest draft differs from the published version, not publishing it',
    ])
    expect(stored.published.layout).toBeNull()
  })

  it('skips a missing page without failing', async () => {
    const { payload, update } = fakePayload(null)
    const report = await runRestoreEnVoorOntwerpstudios({ payload })
    expect(update).not.toHaveBeenCalled()
    expect(report.skipped).toEqual(['voor-ontwerpstudios.en: page not found'])
  })

  it('up() restores; down() is a no-op that never writes a page', async () => {
    const stored = state(liveEmpty)
    const { payload, update } = fakePayload(stored)
    await up({ payload, req: undefined } as never)
    expect(update).toHaveBeenCalledTimes(1)
    expectRestored(stored.published)
    update.mockClear()
    await down({ payload, req: undefined } as never)
    expect(update).not.toHaveBeenCalled()
  })

  it('is registered last, in filename order, with a snapshot copied from the previous migration', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names).toEqual([...names].sort())
    expect(names.at(-1)).toBe(NAME)
    expect(index).toContain(`from './${NAME}'`)
    expect(readFileSync(`src/migrations/${NAME}.json`, 'utf8')).toBe(
      readFileSync('src/migrations/20261224_120000_phase1_legal_g5_and_contact_phone.json', 'utf8'),
    )
  })
})
