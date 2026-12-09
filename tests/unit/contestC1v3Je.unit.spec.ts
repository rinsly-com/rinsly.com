/**
 * C1 v3 je-redo: the NL contest copy switches from formal u/uw to informal je/jouw.
 * Marketeer's list C1-v3-je-redo.md, Lawyer GO 9 Dec 2026 17:33. The starting state is the
 * published accp contest pages (fixtures) taken through contest_prize_care and contest_c1_v3.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { CONTEST_PRIZE_PLANS } from '../../src/lib/contentRefactor/contestPrizeCare'
import { CONTEST_C1V3_PLANS } from '../../src/lib/contentRefactor/contestC1v3'
import {
  CONTEST_C1V3_JE_PLANS,
  runContestC1v3Je,
} from '../../src/lib/contentRefactor/contestC1v3Je'
import { CONTEST_C1V3_JE_SWAPS, type JeSlug } from '../../src/lib/contentRefactor/contestC1v3JeEdits'
import { EditLog, must, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import {
  CONTEST_MAIL_DEFAULT_INTRO,
  CONTEST_MAIL_DEFAULT_SUBJECT,
  CONTEST_MAIL_ENTERED_LABEL,
} from '../../src/lib/contestVerify'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijsvraag', 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy'] as const
const LOCALES: Locale[] = ['nl', 'en']
const U = /(?<![\w-])(u|uw|uzelf)(?!\w)/iu
const fixture = (slug: string, l: Locale) =>
  JSON.parse(
    readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8'),
  ) as PageDoc & { id: number }
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** The page after contest_prize_care and contest_c1_v3: the state this migration starts from. */
function c1v3Doc(slug: JeSlug, l: Locale): PageDoc {
  const { layout, meta } = fixture(slug, l)
  let doc: PageDoc = clone({ layout, meta })
  for (const plans of [CONTEST_PRIZE_PLANS, CONTEST_C1V3_PLANS]) {
    const plan = plans.find((p) => p.slug === slug && p.locale === l)
    if (plan) doc = plan.edit(doc, 'up', new EditLog())
  }
  return doc
}
const jePlan = (slug: string, l: Locale) =>
  must(CONTEST_C1V3_JE_PLANS.find((p) => p.slug === slug && p.locale === l))
const run = (slug: JeSlug, l: Locale, doc: PageDoc, direction: 'up' | 'down' = 'up') => {
  const log = new EditLog()
  return { out: jePlan(slug, l).edit(doc, direction, log), log }
}
/** Every string in a document (for the u/uw check). */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value)
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out))
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out))
  return out
}


/** An editor rewrote the sentence: one word inside it changed. */
function handEdit(doc: PageDoc, sentence: string): PageDoc {
  const words = sentence.split(' ')
  const at = Math.floor(words.length / 2)
  words[at] = 'gewijzigd'
  const changed = words.join(' ')
  const needle = JSON.stringify(sentence).slice(1, -1)
  const json = JSON.stringify(doc)
  expect(json.includes(needle)).toBe(true)
  return JSON.parse(json.split(needle).join(JSON.stringify(changed).slice(1, -1))) as PageDoc
}

describe('contest C1 v3 je-redo edits on the c1_v3 pages', () => {
  it('apply cleanly on the three NL pages, with no conflict, and change something', () => {
    for (const slug of SLUGS) {
      const start = c1v3Doc(slug, 'nl')
      const { out, log } = run(slug, 'nl', start)
      expect(log.conflicts, slug).toEqual([])
      expect(log.applied.length, slug).toBe(CONTEST_C1V3_JE_SWAPS[slug].nl.length)
      expect(sameValue(out, start)).toBe(false)
    }
  })

  it('leaves no u/uw/uzelf in the NL contest pages', () => {
    for (const slug of SLUGS) {
      const { out } = run(slug, 'nl', c1v3Doc(slug, 'nl'))
      const left = strings(out).filter((s) => U.test(s))
      expect(left, slug).toEqual([])
    }
  })

  it('does not touch the EN pages', () => {
    for (const slug of SLUGS) {
      const start = c1v3Doc(slug, 'en')
      const { out, log } = run(slug, 'en', start)
      expect(log.applied).toEqual([])
      expect(log.conflicts).toEqual([])
      expect(sameValue(out, start)).toBe(true)
    }
  })

  it('is idempotent: a second run applies nothing and reports no conflict', () => {
    for (const slug of SLUGS) {
      const once = run(slug, 'nl', c1v3Doc(slug, 'nl')).out
      const { out, log } = run(slug, 'nl', once)
      expect(log.applied, slug).toEqual([])
      expect(log.conflicts, slug).toEqual([])
      expect(sameValue(out, once)).toBe(true)
    }
  })

  it('down() restores the c1_v3 pages exactly, and up→down→up is stable', () => {
    for (const slug of SLUGS) {
      const start = c1v3Doc(slug, 'nl')
      const up = run(slug, 'nl', start).out
      const down = run(slug, 'nl', up, 'down')
      expect(down.log.conflicts, slug).toEqual([])
      expect(sameValue(down.out, start), slug).toBe(true)
      expect(sameValue(run(slug, 'nl', down.out).out, up)).toBe(true)
    }
  })

  it('skips a page whose text differs from the c1_v3 output (a hand edit), in both directions', () => {
    for (const slug of SLUGS) {
      const start = c1v3Doc(slug, 'nl')
      const swap = CONTEST_C1V3_JE_SWAPS[slug].nl[0]
      const edited = handEdit(start, swap.from)
      expect(sameValue(edited, start), slug).toBe(false)
      const up = run(slug, 'nl', edited)
      expect(up.log.conflicts.length, slug).toBeGreaterThan(0)

      const migrated = run(slug, 'nl', start).out
      const editedNew = handEdit(migrated, swap.to)
      const down = run(slug, 'nl', editedNew, 'down')
      expect(down.log.conflicts.length, `${slug} down`).toBeGreaterThan(0)
    }
  })
})

describe('seed copy is the je end state', () => {
  it('has no u/uw/uzelf in the NL contest seed, and no em dash', () => {
    const nl = {
      landing: CONTEST_SEED_COPY.landing.nl,
      terms: CONTEST_SEED_COPY.terms.nl,
      privacy: CONTEST_SEED_COPY.privacy.nl,
    }
    expect(strings(nl).filter((s) => U.test(s))).toEqual([])
    expect(strings(nl).filter((s) => s.includes('—'))).toEqual([])
  })

  it('only [datum publicatie] / [publication date] is left as a placeholder', () => {
    const all = strings(CONTEST_SEED_COPY).flatMap((s) => s.match(/\[[^\]]+\]/g) ?? [])
    const placeholders = all.filter((s) => /datum|date|OPEN|START|WINNAAR|pakket/i.test(s))
    expect(new Set(placeholders)).toEqual(new Set(['[datum publicatie]', '[publication date]']))
  })
})

describe('code-owned NL contest strings', () => {
  it('use je: mail label, mail subject, mail intro, and the CMS label of the verify-sent group', () => {
    expect(CONTEST_MAIL_ENTERED_LABEL.nl).toBe('Door jou ingevuld, niet gecontroleerd door Rinsly')
    expect(CONTEST_MAIL_DEFAULT_SUBJECT.nl).toBe(
      'Bevestig je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’',
    )
    expect(CONTEST_MAIL_DEFAULT_INTRO.nl).toContain('Je ontvangt deze e-mail')
    expect(CONTEST_MAIL_DEFAULT_INTRO.nl).toContain('Heb je je niet aangemeld? Dan kun je dit bericht negeren.')
    expect(U.test(CONTEST_MAIL_DEFAULT_INTRO.nl)).toBe(false)
    const block = readFileSync('src/blocks/ContestEntry.ts', 'utf8')
    expect(block).toContain("'Na verzenden: controleer je e-mail'")
  })
})

describe('migration 20261209_173000_contest_c1v3_je (fake Payload)', () => {
  const pages = (): FakePage[] =>
    SLUGS.map((slug) => ({
      id: fixture(slug, 'nl').id,
      slug,
      published: { nl: c1v3Doc(slug, 'nl'), en: c1v3Doc(slug, 'en') },
      draft: { nl: c1v3Doc(slug, 'nl'), en: c1v3Doc(slug, 'en') },
    }))

  it('writes the three NL drafts, publishes nothing, leaves the published copy alone, second run writes nothing', async () => {
    const state = pages()
    const { payload, update } = pagesFakePayload(state)
    const report = await runContestC1v3Je({ payload, direction: 'up' })
    expect(report.written.sort()).toEqual(SLUGS.map((s) => `${s}.nl (draft)`).sort())
    expect(report.skipped).toEqual([])
    for (const call of update.mock.calls) {
      const args = call[0] as { data: { _status?: string } }
      expect(args.data._status).toBe('draft')
    }
    for (const p of state)
      for (const l of LOCALES) expect(sameValue(p.published[l], c1v3Doc(p.slug as JeSlug, l))).toBe(true)
    update.mockClear()
    const again = await runContestC1v3Je({ payload, direction: 'up' })
    expect(again.written).toEqual([])
    expect(update).not.toHaveBeenCalled()
  })

  it('skips a page whose draft differs from the c1_v3 output and writes the others', async () => {
    const state = pages()
    const terms = must(state.find((p) => p.slug === 'prijsvraag-actievoorwaarden'))
    const swap = CONTEST_C1V3_JE_SWAPS['prijsvraag-actievoorwaarden'].nl[0]
    terms.draft.nl = handEdit(terms.draft.nl as unknown as PageDoc, swap.from)
    const before = clone(terms.draft.nl)
    const { payload } = pagesFakePayload(state)
    const report = await runContestC1v3Je({ payload, direction: 'up' })
    expect(report.skipped.some((s) => s.startsWith('prijsvraag-actievoorwaarden.nl'))).toBe(true)
    expect(sameValue(terms.draft.nl, before)).toBe(true)
    expect(report.written).toContain('prijsvraag.nl (draft)')
    expect(report.written).toContain('prijsvraag-privacy.nl (draft)')
  })

  it('down() reverts unpublished drafts, but skips only because the published copy holds the je text (F1)', async () => {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    await runContestC1v3Je({ payload, direction: 'up' })
    const terms = must(state.find((p) => p.slug === 'prijsvraag-actievoorwaarden'))
    terms.published.nl = clone(terms.draft.nl)
    const newer = clone(terms.draft.nl)
    newer.meta.title = 'Redactie: extra SEO-titel in een nieuwer concept'
    terms.draft.nl = newer
    const draftOnly = new EditLog()
    jePlan('prijsvraag-actievoorwaarden', 'nl').edit(newer as unknown as PageDoc, 'down', draftOnly)
    expect(draftOnly.conflicts).toEqual([])
    expect(draftOnly.applied.length).toBeGreaterThan(0)

    const report = await runContestC1v3Je({ payload, direction: 'down' })
    expect(sameValue(terms.draft.nl, newer)).toBe(true)
    expect(report.skipped).toContain(
      'prijsvraag-actievoorwaarden.nl: the published page already holds the migrated text, not reverting (restore by hand from the version history)',
    )
    const landing = must(state.find((p) => p.slug === 'prijsvraag'))
    expect(sameValue(landing.draft.nl, c1v3Doc('prijsvraag', 'nl'))).toBe(true)
  })

  it('Code Review 4860680849: down skips all three NL pages when the published page is je with one word hand-edited inside a swapped sentence and a newer draft exists', async () => {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    await runContestC1v3Je({ payload, direction: 'up' })
    const before = new Map<string, unknown>()
    for (const p of state) {
      const slug = p.slug as JeSlug
      const je = run(slug, 'nl', c1v3Doc(slug, 'nl')).out
      // Published = je, then one word inside a swapped sentence changed by hand.
      const swaps = CONTEST_C1V3_JE_SWAPS[slug].nl
      const sentence = must(swaps.find((x) => x.to.split(' ').length >= 6)).to
      p.published.nl = handEdit(clone(je), sentence)
      // Newer draft = je plus an unrelated meta.title edit.
      const draft = clone(je)
      draft.meta.title = 'Redactie: extra SEO-titel in een nieuwer concept'
      p.draft.nl = draft
      before.set(slug, clone(draft))
    }
    const report = await runContestC1v3Je({ payload, direction: 'down' })
    for (const p of state) {
      const slug = p.slug as JeSlug
      expect(report.written.some((x) => x.startsWith(`${slug}.nl`)), slug).toBe(false)
      expect(
        report.skipped.some(
          (x) => x.startsWith(`${slug}.nl`) && x.includes('already holds the migrated text'),
        ),
        `${slug}: ${report.skipped.join(' | ')}`,
      ).toBe(true)
      expect(sameValue(p.draft.nl, before.get(slug)), slug).toBe(true)
    }
  })

  it('down() still reverts the NL drafts when the published pages are pre-je (u)', async () => {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    await runContestC1v3Je({ payload, direction: 'up' })
    for (const p of state) expect(sameValue(p.published.nl, c1v3Doc(p.slug as JeSlug, 'nl'))).toBe(true)
    const report = await runContestC1v3Je({ payload, direction: 'down' })
    for (const p of state) {
      const slug = p.slug as JeSlug
      expect(report.written, slug).toContain(`${slug}.nl (draft)`)
      expect(sameValue(p.draft.nl, c1v3Doc(slug, 'nl')), slug).toBe(true)
    }
  })

  /** Replace every swapped sentence (u and je text) by unrelated text: neither is left on the page. */
  function removeAllSwappedText(doc: PageDoc, slug: JeSlug): PageDoc {
    let json = JSON.stringify(doc)
    CONTEST_C1V3_JE_SWAPS[slug].nl.forEach((swap, i) => {
      for (const text of [swap.from, swap.to]) {
        const needle = JSON.stringify(text).slice(1, -1)
        json = json.split(needle).join(`Redactie heeft deze zin vervangen ${i}.`)
      }
    })
    return JSON.parse(json) as PageDoc
  }

  async function downAfterUp(publishedFor: (slug: JeSlug, je: PageDoc) => PageDoc) {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    await runContestC1v3Je({ payload, direction: 'up' })
    for (const p of state) {
      const slug = p.slug as JeSlug
      const je = run(slug, 'nl', c1v3Doc(slug, 'nl')).out
      expect(sameValue(p.draft.nl, je), slug).toBe(true)
      p.published.nl = publishedFor(slug, je)
    }
    const report = await runContestC1v3Je({ payload, direction: 'down' })
    return { state, report }
  }

  it('Security Low on a50bb1f (a): published with neither u nor je text (every swapped sentence removed by hand), so down reverts the NL drafts', async () => {
    const { state, report } = await downAfterUp((slug, je) => removeAllSwappedText(clone(je), slug))
    for (const p of state) {
      const slug = p.slug as JeSlug
      expect(report.written, slug).toContain(`${slug}.nl (draft)`)
      expect(sameValue(p.draft.nl, c1v3Doc(slug, 'nl')), slug).toBe(true)
    }
  })

  it('Security Low on a50bb1f (b): empty published page, so down reverts the NL drafts', async () => {
    const { state, report } = await downAfterUp(() => ({ layout: [], meta: {} }))
    for (const p of state) {
      const slug = p.slug as JeSlug
      expect(report.written, slug).toContain(`${slug}.nl (draft)`)
      expect(sameValue(p.draft.nl, c1v3Doc(slug, 'nl')), slug).toBe(true)
    }
  })

  it('is registered after contest_c1_v3, with a snapshot copy', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    const c1v3 = names.indexOf('20261209_150000_contest_c1_v3')
    expect(c1v3).toBeGreaterThanOrEqual(0)
    expect(names.indexOf('20261209_173000_contest_c1v3_je')).toBe(c1v3 + 1)
    expect(names.at(-1)).toBe('20261209_173000_contest_c1v3_je')
    expect(readFileSync('src/migrations/20261209_173000_contest_c1v3_je.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261209_150000_contest_c1_v3.json', 'utf8'),
    )
  })
})
