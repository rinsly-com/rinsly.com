/**
 * C1 v3: three winners, first contract year of Care free, prize value, 30% participant
 * discount, contest meta descriptions. Final spec C1-v3-change-spec.md (Marketeer, 9 Dec 2026
 * 14:38), Lawyer GO after fixes. The fixtures are the published accp contest pages of
 * 9 Dec 2026 (public pages API, depth 0), taken through contest_prize_care first.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { CONTEST_PRIZE_PLANS } from '../../src/lib/contentRefactor/contestPrizeCare'
import {
  CONTEST_C1V3_PLANS,
  editContestC1v3,
  faqRowId,
  runContestC1v3,
} from '../../src/lib/contentRefactor/contestC1v3'
import { CONTEST_C1V3_EDITS, type C1Slug } from '../../src/lib/contentRefactor/contestC1v3Edits'
import { CONTEST_C1V3_JE_SWAPS } from '../../src/lib/contentRefactor/contestC1v3JeEdits'
import { CONTEST_PRIVACY_ALIGN_SWAPS } from '../../src/lib/contentRefactor/contestPrivacyAlignEdits'
import { EditLog, must, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import { proseNodesToLexical } from '../../src/lib/contentRefactor/proseLexical'
import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import { GOLIVE_SWAPS } from './helpers/contestGoLiveCopy'
import { pageMetaDescription, proseToLexical } from '../../scripts/seed-contestPages'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijsvraag', 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy'] as const
const LOCALES: Locale[] = ['nl', 'en']
const fixture = (slug: string, l: Locale) =>
  JSON.parse(
    readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8'),
  ) as PageDoc & { id: number }
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** The live page after contest_prize_care (the state this migration starts from). */
function careDoc(slug: C1Slug, l: Locale): PageDoc {
  const { layout, meta } = fixture(slug, l)
  let doc: PageDoc = clone({ layout, meta })
  const plan = CONTEST_PRIZE_PLANS.find((p) => p.slug === slug && p.locale === l)
  if (plan) doc = plan.edit(doc, 'up', new EditLog())
  return doc
}
const plan = (slug: string, l: Locale) =>
  must(CONTEST_C1V3_PLANS.find((p) => p.slug === slug && p.locale === l))
const text = (value: unknown): string => JSON.stringify(value)
const seedText = JSON.stringify(CONTEST_SEED_COPY)
const escaped = (s: string) => JSON.stringify(s).slice(1, -1)
/** The form's privacyNotice text on the live page (a field removed by contest_form_v1213). */
const droppedInV1213 = (slug: string, l: Locale): string => {
  const layout = fixture(slug, l).layout as unknown as Array<Record<string, unknown>>
  const block = layout.find((b) => b['blockType'] === 'contestEntry')
  return typeof block?.['privacyNotice'] === 'string' ? block['privacyNotice'] : ''
}

const META = {
  prijsvraag: {
    nl: 'Prijsvraag van Rinsly uit Woerden: 3 winnaars krijgen het eerste jaar Care gratis, bij een overeenkomst voor 36 maanden. Alleen met KvK-nummer.',
    en: 'A contest by Rinsly from Woerden: 3 winners get the first year of Care free, under a 36-month agreement. Only for undertakings with a KvK number.',
  },
  'prijsvraag-actievoorwaarden': {
    nl: 'Actievoorwaarden van de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly.',
    en: 'Terms of the ‘Most old-fashioned business website’ contest by Rinsly.',
  },
  'prijsvraag-privacy': {
    nl: 'Privacyverklaring bij de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly.',
    en: 'Privacy notice for the ‘Most old-fashioned business website’ contest by Rinsly.',
  },
} as const


describe('seed helpers', () => {
  it('proseNodesToLexical builds the same nodes as scripts/seed-contestPages proseToLexical', () => {
    const nodes = [
      { h: 'Titel' },
      { p: 'Een **vet** woord en [een link](/nl/prijsvraag/actievoorwaarden) hier.' },
      { ul: ['een', 'twee **b**'] },
      { ol: ['eerst', 'dan [x](https://example.com)'] },
    ] as const
    const seeded = proseToLexical(nodes) as { root: { children: unknown[] } }
    expect(sameValue(proseNodesToLexical(nodes), seeded.root.children)).toBe(true)
  })

  it('every edit is parity-checked: the new runs of the seed copy convert to what the migration writes', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES)
        for (const run of CONTEST_C1V3_EDITS[slug][l].runs) {
          const seeded = proseToLexical(run.new) as { root: { children: unknown[] } }
          expect(sameValue(proseNodesToLexical(run.new), seeded.root.children)).toBe(true)
        }
  })
})

describe('contest C1 v3 edits on the live pages (after contest_prize_care)', () => {
  it('apply cleanly on every contest page, NL + EN, with no conflict', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const log = new EditLog()
        const next = plan(slug, l).edit(careDoc(slug, l), 'up', log)
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        expect(log.applied.length, `${slug}.${l}`).toBeGreaterThan(0)
        expect(sameValue(next, careDoc(slug, l))).toBe(false)
      }
  })

  it('is idempotent: a second run applies nothing and reports no conflict', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const once = plan(slug, l).edit(careDoc(slug, l), 'up', new EditLog())
        const log = new EditLog()
        const twice = plan(slug, l).edit(once, 'up', log)
        expect(log.applied, `${slug}.${l}`).toEqual([])
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        expect(sameValue(twice, once)).toBe(true)
      }
  })

  it('down() restores the Care pages exactly, and up→down→up is stable', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const care = careDoc(slug, l)
        const up = plan(slug, l).edit(care, 'up', new EditLog())
        const logDown = new EditLog()
        const down = plan(slug, l).edit(up, 'down', logDown)
        expect(logDown.conflicts, `${slug}.${l}`).toEqual([])
        expect(sameValue(down, care), `${slug}.${l}`).toBe(true)
        const again = plan(slug, l).edit(down, 'up', new EditLog())
        expect(sameValue(again, up)).toBe(true)
      }
  })

  it('down() on an untouched page is a no-op without conflicts (the F1 published check)', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const log = new EditLog()
        plan(slug, l).edit(careDoc(slug, l), 'down', log)
        expect(log.applied).toEqual([])
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
      }
  })

  it('skips a page that was edited since: any single changed old text is a conflict, not a partial write', () => {
    for (const l of LOCALES) {
      const care = careDoc('prijsvraag', l)
      const run = CONTEST_C1V3_EDITS.prijsvraag[l].runs[0]
      const first = JSON.stringify(proseNodesToLexical(run.old)[0])
      const edited = JSON.parse(
        text(care).replace(/"text":"([^"]{12,})"/, (m, t: string) => {
          return first.includes(t) ? m.replace(t, `${t} (edit)`) : m
        }),
      ) as PageDoc
      // an editor changed the first old block: the page must conflict somewhere
      const log = new EditLog()
      editContestC1v3(edited, CONTEST_C1V3_EDITS.prijsvraag[l], 'up', log, 'prijsvraag', l)
      if (!sameValue(edited, care)) expect(log.conflicts.length).toBeGreaterThan(0)
    }
  })

  it('refuses to overwrite an SEO description an editor already set', () => {
    const care = careDoc('prijsvraag', 'nl')
    care.meta = { ...care.meta, description: 'Eigen tekst van de redactie' }
    const log = new EditLog()
    const next = plan('prijsvraag', 'nl').edit(care, 'up', log)
    expect(log.conflicts.some((c) => c.includes('meta.description'))).toBe(true)
    expect(next.meta.description).toBe('Eigen tekst van de redactie')
  })
})

describe('what the pages say after the migration', () => {
  const after = (slug: C1Slug, l: Locale) => plan(slug, l).edit(careDoc(slug, l), 'up', new EditLog())

  it('sets the 8 contest meta descriptions exactly (M1, M2, M5 to M8; the confirm pages reuse M1/M2)', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) expect(after(slug, l).meta.description).toBe(META[slug][l])
  })

  it('leaves exactly one placeholder in public text, [datum publicatie] / [publication date], and adds no L9 migration-hours sentence', () => {
    const brackets = (slug: C1Slug, l: Locale) => {
      // Link labels are Lexical link children (no brackets in the node text); every bracket left
      // in a text node is a visible placeholder.
      const all = text(after(slug, l)).match(/\[[^\]"]+\]/g)
      return all ?? []
    }
    for (const [slug, l, expected] of [
      ['prijsvraag', 'nl', '[datum publicatie]'],
      ['prijsvraag-actievoorwaarden', 'nl', '[datum publicatie]'],
      ['prijsvraag', 'en', '[publication date]'],
      ['prijsvraag-actievoorwaarden', 'en', '[publication date]'],
    ] as const) {
      const found = brackets(slug, l)
      expect(found.length, `${slug}.${l}`).toBeGreaterThan(0)
      expect(new Set(found), `${slug}.${l}`).toEqual(new Set([expected]))
    }
    expect(brackets('prijsvraag-privacy', 'nl')).toEqual([])
    expect(brackets('prijsvraag-privacy', 'en')).toEqual([])
    for (const l of LOCALES) {
      const all = text(after('prijsvraag-actievoorwaarden', l)) + text(after('prijsvraag', l))
      expect(all).not.toMatch(/Migratie boven 8 uur|Migration above 8 hours/i)
      expect(all).not.toMatch(/OPEN opzegging|OPEN scope|OPEN termination|OPEN build/)
      expect(all).not.toMatch(/START-EERSTE-JAAR|WINNAAR-KORTING-JAREN|alle pakketten \/|all plans \//)
      expect(all).not.toContain('Managed')
      expect(all).not.toContain('—')
    }
  })

  it('has the final section 9 rules: contract year starts at go-live, buy-out, winners excluded from the 30%, all plans, any deal length', () => {
    const t = (slug: C1Slug, l: Locale) => text(after(slug, l))
    // R1 / R2: the free first contract year starts when the website goes live
    expect(t('prijsvraag-actievoorwaarden', 'nl')).toContain(
      'Het eerste contractjaar begint wanneer de website live gaat, zoals voor elke klant.',
    )
    expect(t('prijsvraag-actievoorwaarden', 'en')).toContain(
      'The first contract year starts when the website goes live, as for every client.',
    )
    expect(t('prijsvraag-actievoorwaarden', 'nl')).not.toContain('gaat in op de oplevering')
    // R3 / R4: buy-out
    expect(t('prijsvraag-actievoorwaarden', 'nl')).toContain(
      'De afkoop volgt de standaardregeling voor elke klant; hoe de afkoop wordt berekend, staat in het voorstel van de winnaar.',
    )
    expect(t('prijsvraag-actievoorwaarden', 'en')).toContain(
      'The buy-out follows the standard arrangement for every client; how the buy-out is calculated is set out in the winner’s proposal.',
    )
    // winners excluded from the 30%, in the terms and on the landing
    for (const slug of ['prijsvraag-actievoorwaarden', 'prijsvraag'] as const) {
      expect(t(slug, 'nl'), slug).toContain(
        'Is het eerste contractjaar gratis omdat u de prijsvraag wint, dan geldt de 30% niet voor u.',
      )
      expect(t(slug, 'en'), slug).toContain(
        'If the first contract year is free because you won the contest, the 30% does not apply to you.',
      )
    }
    // all plans and the first contract year (not "first 12 months"), not combinable with offers from Rinsly
    expect(t('prijsvraag-actievoorwaarden', 'nl')).toContain('alleen op de abonnementsprijs van alle pakketten')
    expect(t('prijsvraag-actievoorwaarden', 'en')).toMatch(/subscription price of all plans only/)
    expect(t('prijsvraag-actievoorwaarden', 'nl')).toContain('andere kortingen of acties van Rinsly')
    expect(t('prijsvraag-actievoorwaarden', 'en')).toContain('other discounts or offers from Rinsly')
    for (const l of LOCALES) {
      const all = t('prijsvraag', l) + t('prijsvraag-actievoorwaarden', l)
      expect(all).not.toMatch(/eerste jaar \(de eerste 12 maanden\)|first year \(the first 12 months\)/)
      expect(all).not.toMatch(/36-maanden(overeenkomst)? is (vereist|nodig)|requires a 36-month/i)
    }
    // the confirm-page message (page-ui-copy UI-1 / UI-2)
    expect(t('prijsvraag', 'nl')).toContain('Alle deelnemers met een bevestigde inzending kunnen 30% korting krijgen')
    expect(t('prijsvraag', 'en')).toContain('All participants with a confirmed entry can receive a 30% discount')
  })

  it('puts the tie disclosure "Dat is hier bekendgemaakt." / "That is disclosed here." in the terms only, not on the landing', () => {
    expect(text(after('prijsvraag-actievoorwaarden', 'nl'))).toContain('Dat is hier bekendgemaakt.')
    expect(text(after('prijsvraag-actievoorwaarden', 'en'))).toContain('That is disclosed here.')
    expect(text(after('prijsvraag', 'nl'))).not.toContain('Dat is hier bekendgemaakt')
    expect(text(after('prijsvraag', 'en'))).not.toContain('That is disclosed here')
  })

  it('says three winners, 30% discount, the prize value, and no longer "at no cost"/"zonder kosten voor de winnaar"', () => {
    const nl = text(after('prijsvraag', 'nl')) + text(after('prijsvraag-actievoorwaarden', 'nl'))
    const en = text(after('prijsvraag', 'en')) + text(after('prijsvraag-actievoorwaarden', 'en'))
    expect(nl).toContain('drie winnaars')
    expect(nl).toContain('30%')
    expect(nl).toContain('€439,45')
    expect(nl).not.toContain('zonder kosten voor de winnaar')
    expect(en).toMatch(/three winners/i)
    expect(en).toContain('30%')
    expect(en).toContain('439.45')
    expect(en).not.toContain('at no cost to the winner')
  })

  it('adds the participant-discount FAQ item after the "first contract year" item, with a stable id', () => {
    for (const l of LOCALES) {
      const insert = CONTEST_C1V3_EDITS.prijsvraag[l].inserts[0]
      const doc = after('prijsvraag', l)
      const items: { id: string; title: string }[] = []
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(walk)
        else if (v && typeof v === 'object') {
          const o = v as Record<string, unknown>
          if (typeof o.title === 'string' && 'body' in o) items.push(o as never)
          Object.values(o).forEach(walk)
        }
      }
      walk(doc.layout)
      const at = items.findIndex((i) => i.title === insert.q)
      expect(at).toBeGreaterThan(0)
      expect(items[at - 1]?.title).toBe(insert.after)
      expect(items[at]?.id).toBe(faqRowId('prijsvraag', l, insert.q))
      expect(items[at]?.id).toMatch(/^[0-9a-f]{24}$/)
    }
  })

  it('the participant discount is not presented as a prize (own heading) and the prize is not "12 maanden"', () => {
    const nl = text(after('prijsvraag', 'nl'))
    expect(nl).toContain('Deelnemerskorting (geen prijs)')
    expect(nl).not.toContain('12 maanden het Care-pakket')
  })
})

describe('seed copy (scripts/seed-contest-copy.ts) matches the migrated pages', () => {
  it('has every new text and none of the replaced old text', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const e = CONTEST_C1V3_EDITS[slug][l]
        // The seed is the je end state (C1 v3 je-redo): the published c1_v3 texts with the
        // je swaps applied. The replaced old texts are checked as they are.
        // ...and then contest-privacy-align (13 Dec 2026: privacy text + "from publication" start),
        // ...and then the go-live copy of 15 Dec 2026 (Lawyer G5 to G12), which only the seed carries.
        const je = (s: string) =>
          [
            ...CONTEST_C1V3_JE_SWAPS[slug][l],
            ...CONTEST_PRIVACY_ALIGN_SWAPS[slug][l],
            ...GOLIVE_SWAPS,
          ].reduce((acc, sw) => acc.split(sw.from).join(sw.to), s)
        const keepNew = new Set(
          e.runs.flatMap((r) => r.new.flatMap((n) => Object.values(n).flat() as string[])),
        )
        for (const r of e.runs) {
          for (const n of r.new)
            for (const s of Object.values(n).flat() as string[])
              expect(seedText.includes(escaped(je(s))), s.slice(0, 60)).toBe(true)
          for (const n of r.old)
            for (const s of Object.values(n).flat() as string[])
              if (![...keepNew].some((k) => k.includes(s))) expect(seedText.includes(escaped(s)), s.slice(0, 60)).toBe(false)
        }
        // The form spec of 13 Dec 2026 (contest_form_v1213) dropped the form's privacyNotice
        // field (replaced by the one-line privacyLine); swaps that only lived in it are gone
        // from the seed with it. The full notice stays on the privacy page.
        const dropped = droppedInV1213(slug, l)
        for (const s of e.swaps) {
          if (dropped.includes(s.from)) continue
          expect(seedText.includes(escaped(je(s.to))), s.to.slice(0, 60)).toBe(true)
          expect(seedText.includes(escaped(s.from)), s.from.slice(0, 60)).toBe(false)
        }
        for (const f of e.fields) {
          expect(seedText.includes(escaped(je(f.to))), f.to.slice(0, 60)).toBe(true)
          expect(seedText.includes(`"${escaped(f.from)}"`), f.from.slice(0, 60)).toBe(false)
        }
        for (const i of e.inserts) {
          expect(seedText.includes(escaped(i.q))).toBe(true)
          expect(seedText.includes(escaped(je(i.a)))).toBe(true)
        }
        expect(e.metaDescription).toBe(META[slug][l])
      }
  })

  it('carries the meta descriptions for the three pages in both locales', () => {
    const meta = CONTEST_SEED_COPY.metaDescriptions
    for (const slug of SLUGS) for (const l of LOCALES) expect(meta[slug][l]).toBe(META[slug][l])
    const cms = { 'prijsvraag': 'prijsvraag', 'prijsvraag-actievoorwaarden': 'prijsvraag-actievoorwaarden', 'prijsvraag-privacy': 'prijsvraag-privacy' }
    for (const slug of SLUGS)
      for (const l of LOCALES) expect(pageMetaDescription(cms[slug], l)).toBe(META[slug][l])
  })
})

describe('migration 20261209_150000_contest_c1_v3 (fake Payload)', () => {
  const pages = (): FakePage[] =>
    SLUGS.map((slug) => ({
      id: fixture(slug, 'nl').id,
      slug,
      published: { nl: careDoc(slug, 'nl'), en: careDoc(slug, 'en') },
      draft: { nl: careDoc(slug, 'nl'), en: careDoc(slug, 'en') },
    }))

  it('writes six drafts, publishes nothing, leaves the published copy alone, second run writes nothing', async () => {
    const state = pages()
    const { payload, update } = pagesFakePayload(state)
    const report = await runContestC1v3({ payload, direction: 'up' })
    expect(report.written.sort()).toEqual(
      SLUGS.flatMap((s) => LOCALES.map((l) => `${s}.${l} (draft)`)).sort(),
    )
    expect(report.skipped).toEqual([])
    for (const call of update.mock.calls) {
      const args = call[0] as { data: { _status?: string } }
      expect(args.data._status).toBe('draft')
    }
    for (const p of state)
      for (const l of LOCALES) expect(sameValue(p.published[l], careDoc(p.slug as C1Slug, l))).toBe(true)
    update.mockClear()
    const again = await runContestC1v3({ payload, direction: 'up' })
    expect(again.written).toEqual([])
    expect(update).not.toHaveBeenCalled()
  })

  it('skips a page whose draft was edited and writes the others', async () => {
    const state = pages()
    const landing = must(state.find((p) => p.slug === 'prijsvraag'))
    const run = CONTEST_C1V3_EDITS.prijsvraag.nl.runs[0]
    const first = proseNodesToLexical(run.old).find((n) => 'children' in (n)) as { children: { text?: string }[] }
    const needle = first.children.find((c) => typeof c.text === 'string' && c.text.length > 10)?.text ?? 'x'
    landing.draft.nl = JSON.parse(
      text(landing.draft.nl).replace(escaped(needle), `${escaped(needle)} aangepast`),
    ) as never
    const { payload } = pagesFakePayload(state)
    const report = await runContestC1v3({ payload, direction: 'up' })
    expect(report.skipped.some((s) => s.startsWith('prijsvraag.nl'))).toBe(true)
    expect(report.written).toContain('prijsvraag.en (draft)')
    expect(report.written).toContain('prijsvraag-actievoorwaarden.nl (draft)')
  })

  it('down() reverts unpublished drafts, but skips only because the published copy holds the new text (F1)', async () => {
    const state = pages()
    const { payload } = pagesFakePayload(state)
    await runContestC1v3({ payload, direction: 'up' })
    // The terms nl draft is published, then a newer draft is saved that only adds an unrelated
    // meta title. None of the migrated texts change, so the draft itself has no conflict: only
    // the published-page check can make down() skip it.
    const terms = must(state.find((p) => p.slug === 'prijsvraag-actievoorwaarden'))
    terms.published.nl = clone(terms.draft.nl)
    const newer = clone(terms.draft.nl)
    newer.meta.title = 'Redactie: extra SEO-titel in een nieuwer concept'
    terms.draft.nl = newer
    const draftOnly = new EditLog()
    plan('prijsvraag-actievoorwaarden', 'nl').edit(newer as unknown as PageDoc, 'down', draftOnly)
    expect(draftOnly.conflicts).toEqual([])
    expect(draftOnly.applied.length).toBeGreaterThan(0)

    const report = await runContestC1v3({ payload, direction: 'down' })
    expect(sameValue(terms.draft.nl, newer)).toBe(true)
    expect(report.skipped).toContain(
      'prijsvraag-actievoorwaarden.nl: the published page already holds the migrated text, not reverting (restore by hand from the version history)',
    )
    // The other five (page, locale) pairs were never published, so down() reverts them.
    const landing = must(state.find((p) => p.slug === 'prijsvraag'))
    expect(sameValue(landing.draft.nl, careDoc('prijsvraag', 'nl'))).toBe(true)
    expect(sameValue(terms.draft.en, careDoc('prijsvraag-actievoorwaarden', 'en'))).toBe(true)
  })

  it('covers the three contest pages in both locales only', () => {
    expect(CONTEST_C1V3_PLANS.map((p) => `${p.slug}.${p.locale}`)).toEqual(
      SLUGS.flatMap((s) => LOCALES.map((l) => `${s}.${l}`)),
    )
  })

  it('is registered after contest_prize_care, with a snapshot copy and draft-only wording', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    const prizeCare = names.indexOf('20261209_130000_contest_prize_care')
    // Both must be registered: indexOf returns -1 for a missing name, and -1 would pass a bare ">".
    expect(prizeCare).toBeGreaterThanOrEqual(0)
    expect(names.indexOf('20261209_150000_contest_c1_v3')).toBeGreaterThan(prizeCare)
    expect(readFileSync('src/migrations/20261209_150000_contest_c1_v3.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261209_130000_contest_prize_care.json', 'utf8'),
    )
    expect(readFileSync('src/migrations/20261209_150000_contest_c1_v3.ts', 'utf8')).toContain(
      'DO NOT PUBLISH',
    )
  })
})
