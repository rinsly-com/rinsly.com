/**
 * Contest privacy + start-date alignment (Lawyer privacy-align-2026-12-13.md; Yaron 13 Dec 01:49).
 * Start state: the published accp contest pages (fixtures) taken through contest_prize_care,
 * contest_c1_v3 and contest_c1_v3_je, i.e. the latest drafts on accp before this PR.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { CONTEST_PRIZE_PLANS } from '../../src/lib/contentRefactor/contestPrizeCare'
import { CONTEST_C1V3_PLANS } from '../../src/lib/contentRefactor/contestC1v3'
import { CONTEST_C1V3_JE_PLANS } from '../../src/lib/contentRefactor/contestC1v3Je'
import {
  CONTEST_PRIVACY_ALIGN_PLANS,
  runContestPrivacyAlign,
} from '../../src/lib/contentRefactor/contestPrivacyAlign'
import { CONTEST_PRIVACY_ALIGN_SWAPS, type AlignSlug } from '../../src/lib/contentRefactor/contestPrivacyAlignEdits'
import { EditLog, must, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import { countText } from '../../src/lib/contentRefactor/textSwaps'
import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import { down, up } from '../../src/migrations/20261213_010100_contest_form_v1213_copy'
import { GOLIVE_SWAPS } from './helpers/contestGoLiveCopy'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijsvraag', 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy'] as const satisfies readonly AlignSlug[]
const LOCALES: Locale[] = ['nl', 'en']
const fixture = (slug: string, l: Locale) =>
  JSON.parse(readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8')) as PageDoc & {
    id: number
  }
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const seedText = JSON.stringify(CONTEST_SEED_COPY)
const inSeed = (text: string) => seedText.includes(JSON.stringify(text).slice(1, -1))

function jeDoc(slug: AlignSlug, l: Locale): PageDoc {
  const { layout, meta } = fixture(slug, l)
  let doc: PageDoc = clone({ layout, meta })
  for (const plans of [CONTEST_PRIZE_PLANS, CONTEST_C1V3_PLANS, CONTEST_C1V3_JE_PLANS]) {
    const plan = plans.find((p) => p.slug === slug && p.locale === l)
    if (plan) doc = plan.edit(doc, 'up', new EditLog())
  }
  return doc
}
const plan = (slug: string, l: Locale) =>
  must(CONTEST_PRIVACY_ALIGN_PLANS.find((p) => p.slug === slug && p.locale === l))

describe('contest privacy alignment swaps', () => {
  it('are unambiguous (no old text inside its new text or the other way round)', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES)
        for (const s of CONTEST_PRIVACY_ALIGN_SWAPS[slug][l]) {
          expect(s.from.includes(s.to)).toBe(false)
          // Only the retention paragraphs append to the old text (handled by pendingSwaps).
          if (s.to.includes(s.from)) expect(s.from.startsWith(l === 'nl' ? 'Een niet bevestigde' : 'An unconfirmed')).toBe(true)
        }
  })

  it('apply on the current accp drafts (after the je-redo) without a conflict, on all 6 pages', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const log = new EditLog()
        const out = plan(slug, l).edit(jeDoc(slug, l), 'up', log)
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        expect(log.applied.length, `${slug}.${l}`).toBe(CONTEST_PRIVACY_ALIGN_SWAPS[slug][l].length)
        for (const old of ['12 januari 2027', '12 January 2027'])
          expect(countText(out, old), `${slug}.${l} ${old}`).toBe(0)
        expect(JSON.stringify(out).match(/"id":"[^"]+"/g)).toEqual(JSON.stringify(jeDoc(slug, l)).match(/"id":"[^"]+"/g))
      }
  })

  it('leaves no old data category on the privacy pages and the terms', () => {
    const nl = ['Bedrijfsnaam, KvK-nummer, websiteadres', 'naam van de contactpersoon, e-mailadres', 'eventueel je toelichting']
    const en = ['Business name, Chamber of Commerce', 'contact person’s name, e-mail address', 'if you add one, a short note']
    for (const slug of ['prijsvraag-privacy', 'prijsvraag-actievoorwaarden'] as const) {
      const outNl = plan(slug, 'nl').edit(jeDoc(slug, 'nl'), 'up', new EditLog())
      const outEn = plan(slug, 'en').edit(jeDoc(slug, 'en'), 'up', new EditLog())
      for (const t of nl) expect(countText(outNl, t), `${slug} ${t}`).toBe(0)
      for (const t of en) expect(countText(outEn, t), `${slug} ${t}`).toBe(0)
    }
    const privNl = plan('prijsvraag-privacy', 'nl').edit(jeDoc('prijsvraag-privacy', 'nl'), 'up', new EditLog())
    expect(countText(privNl, 'Wij vragen geen telefoonnummer, geen naam van een contactpersoon en geen toelichting')).toBe(1)
    expect(countText(privNl, 'Cloudflare (Turnstile)')).toBe(1)
  })

  it('uses the start wording from Lawyer: publication of the page', () => {
    const terms = CONTEST_PRIVACY_ALIGN_SWAPS['prijsvraag-actievoorwaarden']
    expect(terms.nl.map((s) => s.to)).toContain('Inzendingen open: vanaf de publicatie van de pagina van deze prijsvraag')
    expect(terms.en.map((s) => s.to)).toContain('Entries open: from the publication of this contest’s page')
    const landing = CONTEST_PRIVACY_ALIGN_SWAPS.prijsvraag
    expect(landing.nl.map((s) => s.to)).toContain('Inzendingen open: vanaf de publicatie van deze pagina')
    expect(landing.en.map((s) => s.to)).toContain('Entries open: from the publication of this page')
  })

  it('is idempotent, and a hand-edited sentence is a conflict (page skipped, not overwritten)', () => {
    const start = jeDoc('prijsvraag-privacy', 'nl')
    const once = plan('prijsvraag-privacy', 'nl').edit(start, 'up', new EditLog())
    const again = new EditLog()
    expect(sameValue(plan('prijsvraag-privacy', 'nl').edit(once, 'up', again), once)).toBe(true)
    expect(again.applied).toEqual([])
    expect(again.conflicts).toEqual([])
    const edited = JSON.parse(JSON.stringify(start).replace('Bedrijfsnaam, KvK-nummer', 'Bedrijfsnaam en KvK-nummer')) as PageDoc
    const log = new EditLog()
    plan('prijsvraag-privacy', 'nl').edit(edited, 'up', log)
    expect(log.conflicts.length).toBeGreaterThan(0)
  })
})

describe('seed copy (scripts/seed-contest-copy.ts) is in step', () => {
  it('holds every new text and none of the old ones', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES)
        for (const s of CONTEST_PRIVACY_ALIGN_SWAPS[slug][l]) {
          // The date lines were reworded for the closed state (Lawyer K7/K8, 15 Dec 2026): the seed holds the newer text.
          if (GOLIVE_SWAPS.some((g) => g.from === s.to)) continue
          expect(inSeed(s.to), s.to.slice(0, 60)).toBe(true)
          if (!s.to.includes(s.from)) expect(inSeed(s.from), s.from.slice(0, 60)).toBe(false)
        }
    expect(seedText).not.toMatch(/12 januari 2027|12 January 2027/)
  })
})

describe('runner (fake Payload)', () => {
  const pages = (): FakePage[] =>
    SLUGS.map((slug) => ({
      id: fixture(slug, 'nl').id,
      slug,
      published: { nl: fixture(slug, 'nl'), en: fixture(slug, 'en') },
      draft: { nl: jeDoc(slug, 'nl'), en: jeDoc(slug, 'en') },
    }))

  it('writes 6 drafts, publishes nothing, leaves the published pages alone, second run writes nothing', async () => {
    const state = pages()
    const publishedBefore = clone(state.map((p) => p.published))
    const { payload, update } = pagesFakePayload(state)
    const report = await runContestPrivacyAlign({ payload })
    expect(report.skipped).toEqual([])
    expect(report.written).toHaveLength(6)
    for (const call of update.mock.calls) {
      const arg = call[0] as unknown as { draft: boolean; data: { _status: string } }
      expect(arg.draft).toBe(true)
      expect(arg.data._status).toBe('draft')
    }
    expect(state.map((p) => p.published)).toEqual(publishedBefore)
    const again = await runContestPrivacyAlign({ payload })
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(6)
  })

  it('migration 20261213_010100 runs it on up() and its down() never writes the privacy pages back', async () => {
    const state = pages()
    const { payload, update } = pagesFakePayload(state)
    const quiet = Object.assign(payload, { logger: { info: () => undefined, warn: () => undefined, error: () => undefined } })
    await up({ payload: quiet, req: undefined } as never)
    const privacyAfterUp = clone(must(state.find((p) => p.slug === 'prijsvraag-privacy')).draft)
    expect(countText(privacyAfterUp.nl as PageDoc, 'Bedrijfsnaam, KvK-nummer')).toBe(0)
    update.mockClear()
    await down({ payload: quiet, req: undefined } as never)
    const privacyIds = new Set([must(state.find((p) => p.slug === 'prijsvraag-privacy')).id])
    for (const call of update.mock.calls) expect(privacyIds.has((call[0] as { id: number }).id)).toBe(false)
    expect(must(state.find((p) => p.slug === 'prijsvraag-privacy')).draft).toEqual(privacyAfterUp)
  })
})
