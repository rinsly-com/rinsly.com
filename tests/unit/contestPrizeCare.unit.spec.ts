/**
 * C1: contest prize "12 maanden Managed" → "12 maanden Care". Lawyer · Legal
 * wording GO, 9 Dec 2026 12:19 Europe/Amsterdam (verbatim paragraph for the
 * prize contents). The fixtures are the published accp contest pages of
 * 9 Dec 2026 12:19 (public pages API, depth 0).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  CONTEST_PRIZE_PLANS,
  CONTEST_PRIZE_SWAPS,
  runContestPrizeCare,
} from '../../src/lib/contentRefactor/contestPrizeCare'
import { EditLog, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import { applySwaps, countText } from '../../src/lib/contentRefactor/textSwaps'
import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijsvraag', 'prijsvraag-actievoorwaarden'] as const
const LOCALES: Locale[] = ['nl', 'en']
const fixture = (slug: string, l: Locale) =>
  JSON.parse(
    readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8'),
  ) as PageDoc & { id: number }
const doc = (slug: string, l: Locale): PageDoc => {
  const { layout, meta } = fixture(slug, l)
  return { layout, meta }
}
const seedText = JSON.stringify(CONTEST_SEED_COPY)

const CONTENTS_NL =
  'Het abonnement Care omvat, volgens het dan geldende pakket Care, in ieder geval: hosting, monitoring, updates, doorlopend puntherstel van de database (Cloudflare D1 Time Travel), een nachtelijke mediaback-up en ticketondersteuning, met de pakketlimieten van Care (in het huidige rekenvoorbeeld: 5 GB media, 250 MB database en 1 miljoen requests per maand). Wijzigingen door Rinsly zijn niet inbegrepen; die worden als meerwerk gerekend tegen de dan geldende normale tarieven. Verbruik boven de limieten wordt eveneens gerekend tegen de dan geldende normale tarieven.'
const CONTENTS_EN =
  'The Care plan includes, according to the then-current Care package, at least: hosting, monitoring, updates, continuous point-in-time database restore (Cloudflare D1 Time Travel), a nightly media backup and ticket support, with the Care package limits (in the current worked example: 5 GB of media, 250 MB database and 1 million requests a month). Changes by Rinsly are not included; they are charged as additional work at the then-current normal rates. Usage above the limits is also charged at the then-current normal rates.'

describe('contest prize swaps', () => {
  it('carry Lawyer’s prize-contents paragraph verbatim (NL + EN)', () => {
    expect(CONTEST_PRIZE_SWAPS['prijsvraag-actievoorwaarden'].nl.map((s) => s.to)).toContain(
      CONTENTS_NL,
    )
    expect(CONTEST_PRIZE_SWAPS['prijsvraag-actievoorwaarden'].en.map((s) => s.to)).toContain(
      CONTENTS_EN,
    )
  })

  it('are unambiguous: no old text inside its new text or the other way round', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES)
        for (const s of CONTEST_PRIZE_SWAPS[slug][l]) {
          expect(s.to.includes(s.from)).toBe(false)
          expect(s.from.includes(s.to)).toBe(false)
        }
  })

  it('turn every published contest page into Care, with no Managed and no included hours left', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const log = new EditLog()
        const out = applySwaps(
          doc(slug, l),
          CONTEST_PRIZE_SWAPS[slug][l],
          'up',
          log,
          `${slug}.${l}`,
        )
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        expect(countText(out, 'Managed'), `${slug}.${l}`).toBe(0)
        expect(countText(doc(slug, l), 'Managed'), `${slug}.${l} before`).toBeGreaterThan(0)
        expect(countText(out, l === 'nl' ? 'uur wijzigingen' : 'hour of changes')).toBe(0)
        // Only copy changed: same blocks and rows, same ids.
        expect(JSON.stringify(out).match(/"id":"[^"]+"/g)).toEqual(
          JSON.stringify(doc(slug, l)).match(/"id":"[^"]+"/g),
        )
      }
  })

  it('is idempotent and reversible', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const swaps = CONTEST_PRIZE_SWAPS[slug][l]
        const up = applySwaps(doc(slug, l), swaps, 'up', new EditLog(), 'x')
        const again = new EditLog()
        expect(sameValue(applySwaps(up, swaps, 'up', again, 'x'), up)).toBe(true)
        expect(again.applied).toEqual([])
        expect(again.conflicts).toEqual([])
        expect(sameValue(applySwaps(up, swaps, 'down', new EditLog(), 'x'), doc(slug, l))).toBe(
          true,
        )
      }
  })

  it('conflicts instead of overwriting a page that was edited since the snapshot', () => {
    const edited = JSON.parse(
      JSON.stringify(doc('prijsvraag', 'nl')).replace(
        '12 maanden het Managed-pakket, zonder kosten',
        '12 maanden Managed, zonder kosten',
      ),
    ) as PageDoc
    const log = new EditLog()
    applySwaps(edited, CONTEST_PRIZE_SWAPS.prijsvraag.nl, 'up', log, 'prijsvraag.nl')
    expect(log.conflicts.length).toBeGreaterThan(0)
  })
})

describe('seed copy (scripts/seed-contest-copy.ts)', () => {
  // The seed carries the end state (this migration, then contest_c1_v3, which rewrites the
  // prize text again; contestC1v3.unit.spec.ts checks that half), so only the old texts must be gone.
  it('has none of the old Managed texts and no Managed', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES)
        for (const s of CONTEST_PRIZE_SWAPS[slug][l]) {
          expect(seedText.includes(JSON.stringify(s.from).slice(1, -1)), s.from.slice(0, 60)).toBe(
            false,
          )
        }
    expect(seedText).not.toContain('Managed')
  })
})

describe('migration 20261209_130000_contest_prize_care (fake Payload)', () => {
  const pages = (): FakePage[] =>
    SLUGS.map((slug) => {
      const id = fixture(slug, 'nl').id
      const published = { nl: doc(slug, 'nl'), en: doc(slug, 'en') }
      return { id, slug, published, draft: { nl: doc(slug, 'nl'), en: doc(slug, 'en') } }
    })

  it('writes four drafts, publishes nothing, and a second run writes nothing', async () => {
    const state = pages()
    const { payload, update } = pagesFakePayload(state)
    const report = await runContestPrizeCare({ payload, direction: 'up' })
    expect(report.written.sort()).toEqual([
      'prijsvraag-actievoorwaarden.en (draft)',
      'prijsvraag-actievoorwaarden.nl (draft)',
      'prijsvraag.en (draft)',
      'prijsvraag.nl (draft)',
    ])
    expect(report.skipped).toEqual([])
    for (const call of update.mock.calls) {
      const arg = call[0] as unknown as { draft: boolean; data: { _status: string } }
      expect(arg.draft).toBe(true)
      expect(arg.data._status).toBe('draft')
    }
    for (const page of state)
      expect(countText(page.published.nl as PageDoc, 'Managed')).toBeGreaterThan(0)
    const again = await runContestPrizeCare({ payload, direction: 'up' })
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(4)
  })

  it('down restores the unpublished drafts, and skips a page whose draft was published', async () => {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    await runContestPrizeCare({ payload, direction: 'up' })
    state[0].published.nl = JSON.parse(JSON.stringify(state[0].draft.nl)) as PageDoc
    const down = await runContestPrizeCare({ payload, direction: 'down' })
    expect(down.written).toHaveLength(3)
    expect(down.skipped).toEqual([
      expect.stringContaining('prijsvraag.nl: the published page already holds the migrated text'),
    ])
    expect(sameValue(state[1].draft.en, doc('prijsvraag-actievoorwaarden', 'en'))).toBe(true)
  })

  it('Code Review 4856887175 / Bugbot / Security F1: publish Care, edit the nl drafts, down skips and leaves the newer drafts untouched', async () => {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    // 1. up, then publish the migrated drafts. Published is Care.
    await runContestPrizeCare({ payload, direction: 'up' })
    for (const page of state)
      page.published = JSON.parse(JSON.stringify(page.draft)) as typeof page.published
    // 2. Save a newer nl draft with a small meta edit on both contest pages.
    const newerDrafts: Record<string, PageDoc> = {}
    for (const page of state) {
      const newer = JSON.parse(JSON.stringify(page.draft.nl)) as PageDoc
      ;newer.meta.description = 'Nieuwe concepttekst'
      page.draft.nl = newer
      newerDrafts[page.slug] = JSON.parse(JSON.stringify(newer)) as PageDoc
    }
    // 3. down must skip all four (page, locale) pairs and write nothing.
    const down = await runContestPrizeCare({ payload, direction: 'down' })
    expect(down.written).toEqual([])
    expect(down.skipped.map((line) => line.split(':')[0]).sort()).toEqual([
      'prijsvraag-actievoorwaarden.en',
      'prijsvraag-actievoorwaarden.nl',
      'prijsvraag.en',
      'prijsvraag.nl',
    ])
    for (const line of down.skipped)
      expect(line).toContain('the published page already holds the migrated text')
    for (const page of state) {
      expect(sameValue(page.draft.nl, newerDrafts[page.slug]), `${page.slug}.nl draft`).toBe(true)
      expect(countText(page.draft.nl as PageDoc, 'Managed')).toBe(0)
      expect(countText(page.published.nl as PageDoc, 'Managed')).toBe(0)
    }
  })

  it('covers exactly the two contest pages in both locales (never privacy or other pages)', () => {
    expect(CONTEST_PRIZE_PLANS.map((p) => `${p.slug}.${p.locale}`)).toEqual([
      'prijsvraag.nl',
      'prijsvraag.en',
      'prijsvraag-actievoorwaarden.nl',
      'prijsvraag-actievoorwaarden.en',
    ])
  })

  it('is registered right after editor_drafts in index.ts, with a snapshot', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names.indexOf('20261209_130000_contest_prize_care')).toBe(
      names.indexOf('20261207_190000_editor_drafts') + 1,
    )
    expect(readFileSync('src/migrations/20261209_130000_contest_prize_care.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261207_190000_editor_drafts.json', 'utf8'),
    )
  })
})
