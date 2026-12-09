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

  it('EN: only the landing and the terms change (prize sentence; terms also the buy-out paragraph and the signing segment); privacy EN is untouched', () => {
    for (const slug of SLUGS) {
      const start = c1v3Doc(slug, 'en')
      const { out, log } = run(slug, 'en', start)
      expect(log.conflicts, slug).toEqual([])
      if (slug === 'prijsvraag-privacy') {
        expect(log.applied).toEqual([])
        expect(sameValue(out, start)).toBe(true)
      } else {
        const swaps = slug === 'prijsvraag' ? 1 : 3
        expect(log.applied.length, slug).toBe(swaps)
        expect(CONTEST_C1V3_JE_SWAPS[slug].en.length, slug).toBe(swaps)
      }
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

  it('has no placeholder left: no [datum publicatie] / [publication date]', () => {
    const all = strings(CONTEST_SEED_COPY).flatMap((s) => s.match(/\[[^\]]+\]/g) ?? [])
    const placeholders = all.filter((s) => /datum|date|OPEN|START|WINNAAR|pakket/i.test(s))
    expect(placeholders).toEqual([])
  })
})

describe('prize sentence without the euro value (Yaron 9 Dec 2026 21:58, Lawyer prize-text-final)', () => {
  // Copied character for character from prize-text-final-2026-12-09.md section 1; the find text is
  // the one as it stands in the c1_v3 output (placeholder instead of the date).
  const NL_OLD = ", ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3"
  const NL_LANDING = ", bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care; de winnaar betaalt voor dat jaar niets. Jaar 2 en 3"
  const NL_TERMS = ", bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care (zie Deelnemerskorting); de winnaar betaalt voor dat jaar niets. Jaar 2 en 3"
  const EN_OLD = ", worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3"
  const EN_LANDING = ", under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription with the participant discount; the winner pays nothing for that year. In years 2 and 3"
  const EN_TERMS = ", under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription (see Participant discount) with the participant discount; the winner pays nothing for that year. In years 2 and 3"
  const BANNED = ['€439', '439,45', '439.45', '[datum publicatie]', '[publication date]', '1 januari 2027', '1 January 2027']
  const pageText = (doc: PageDoc) => strings(doc).join('\n')
  const occurrences = (haystack: string, needle: string) => haystack.split(needle).length - 1
  const expected = (slug: JeSlug, l: Locale) =>
    l === 'nl'
      ? slug === 'prijsvraag-actievoorwaarden'
        ? NL_TERMS
        : NL_LANDING
      : slug === 'prijsvraag-actievoorwaarden'
        ? EN_TERMS
        : EN_LANDING
  const old = (l: Locale) => (l === 'nl' ? NL_OLD : EN_OLD)
  const pagesWithPrize: JeSlug[] = ['prijsvraag', 'prijsvraag-actievoorwaarden']

  it('the je swaps hold exactly Lawyer\'s strings', () => {
    for (const slug of pagesWithPrize)
      for (const l of LOCALES) {
        const prize = CONTEST_C1V3_JE_SWAPS[slug][l].filter((x) => x.from === old(l))
        expect(prize.length, `${slug}.${l}`).toBe(1)
        expect(prize[0].to, `${slug}.${l}`).toBe(expected(slug, l))
      }
  })

  it('the je end state of the pages has the exact new sentence (NL+EN, landing and terms variants), no euro value and no placeholder', () => {
    for (const slug of pagesWithPrize)
      for (const l of LOCALES) {
        const start = c1v3Doc(slug, l)
        const before = occurrences(pageText(start), old(l))
        expect(before, `${slug}.${l} start`).toBe(slug === 'prijsvraag' ? 3 : 1)
        const { out, log } = run(slug, l, start)
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        const text = pageText(out)
        expect(occurrences(text, expected(slug, l)), `${slug}.${l}`).toBe(before)
        expect(text.includes(old(l)), `${slug}.${l}`).toBe(false)
        for (const banned of BANNED) expect(text.includes(banned), `${slug}.${l} ${banned}`).toBe(false)
      }
  })

  it('the seed has the exact new sentence (NL+EN, landing and terms variants), no euro value and no placeholder', () => {
    const seed = (part: unknown) => strings(part).join('\n')
    expect(occurrences(seed(CONTEST_SEED_COPY.landing.nl), NL_LANDING)).toBe(3)
    expect(occurrences(seed(CONTEST_SEED_COPY.terms.nl), NL_TERMS)).toBe(1)
    expect(occurrences(seed(CONTEST_SEED_COPY.landing.en), EN_LANDING)).toBe(3)
    expect(occurrences(seed(CONTEST_SEED_COPY.terms.en), EN_TERMS)).toBe(1)
    const all = seed(CONTEST_SEED_COPY)
    for (const banned of BANNED) expect(all.includes(banned), banned).toBe(false)
  })

  it('down() restores the c1_v3 pages exactly, in NL and EN', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const start = c1v3Doc(slug, l)
        const up = run(slug, l, start).out
        const down = run(slug, l, up, 'down')
        expect(down.log.conflicts, `${slug}.${l}`).toEqual([])
        expect(sameValue(down.out, start), `${slug}.${l} down`).toBe(true)
      }
  })
})

describe('buy-out paragraph and signing segment in the terms (Lawyer follow-up B11-B14, /workspace/legal/contest-woerden/v3-2026-12-09/builder-followup-strings-2026-12-09.md)', () => {
  // Copied character for character from builder-followup-strings-2026-12-09.md (B11-B14).
  // OLD = the text in the c1_v3 output, which is the `from` of the je swap; NEW = the end state.
  // The buy-out swap keeps the c1_v3 `from` and its `to` is now B13/B14 (it replaces B9/B10), so
  // down() still restores c1_v3 in one step. The signing swap is new and is the last swap of the
  // terms lists. To change a string later (for example the "31 mei 2027" deadline elsewhere), edit
  // the constant here, the matching swap in contestC1v3JeEdits.ts and the seed line.
  const BUYOUT_NL_OLD = "Zegt een winnaar tijdens de 36 maanden op, dan geldt artikel 9 lid 2: tussentijdse opzegging is mogelijk via een afkoop, of de winnaar betaalt de resterende maanden van de minimumlooptijd en behoudt de website. Het gratis eerste contractjaar telt bij die berekening niet als te betalen maanden mee. De afkoop volgt de standaardregeling voor elke klant; hoe de afkoop wordt berekend, staat in het voorstel van de winnaar."
  const BUYOUT_NL_NEW = "Zegt een winnaar tijdens de 36 maanden op, dan betaalt de winnaar de afkoop die in het voorstel van de winnaar staat. Die afkoop is voor elke winnaar gelijk en volgt de regeling voor elke klant met gratis bouw: de winnaar betaalt de abonnementsvergoeding van Care voor elke resterende maand van de minimumlooptijd (artikel 9 lid 2 van de algemene voorwaarden), voor de maanden 13 tot en met 36. Het gratis eerste contractjaar telt niet als te betalen maanden mee. De winnaar behoudt de website."
  const BUYOUT_EN_OLD = "If a winner cancels during the 36 months, article 9 paragraph 2 applies: early cancellation is possible through a buy-out, or the winner pays the remaining months of the minimum term and keeps the website. For that calculation, the free first contract year does not count as months to be paid. The buy-out follows the standard arrangement for every client; how the buy-out is calculated is set out in the winner’s proposal."
  const BUYOUT_EN_NEW = "If a winner cancels during the 36 months, the winner pays the buy-out set out in the winner’s proposal. That buy-out is the same for every winner and follows the arrangement for every client with a free build: the winner pays the Care subscription fee for each remaining month of the minimum term (article 9 paragraph 2 of the general terms), for months 13 to 36. The free first contract year does not count as months to be paid. The winner keeps the website."
  // B9/B10 (the earlier buy-out text, superseded by B13/B14): must not be left anywhere.
  const B9 = "Zegt een winnaar tijdens de 36 maanden op, dan geldt artikel 9 lid 2: tussentijdse opzegging is mogelijk via een afkoop, of de winnaar betaalt de resterende maanden van de minimumlooptijd en behoudt de website. Het gratis eerste contractjaar telt bij die berekening niet als te betalen maanden mee. De afkoop volgt de standaardregeling voor elke klant met gratis bouw: de winnaar betaalt de abonnementsvergoeding voor elke resterende maand van de minimumlooptijd na het gratis eerste contractjaar (maand 13 tot en met 36). De berekening staat in het voorstel van de winnaar."
  const B10 = "If a winner cancels during the 36 months, article 9 paragraph 2 applies: early cancellation is possible through a buy-out, or the winner pays the remaining months of the minimum term and keeps the website. For that calculation, the free first contract year does not count as months to be paid. The buy-out follows the standard arrangement for every client with a free build: the winner pays the subscription fee for each remaining month of the minimum term after the free first contract year (months 13 to 36). The calculation is set out in the winner’s proposal."
  const SIGN_NL_OLD = "Rinsly legt de 36 maanden en het gratis eerste contractjaar vast in het voorstel. Zonder die overeenkomst is er geen prijs."
  const SIGN_NL_NEW = "Rinsly legt de 36 maanden, het gratis eerste contractjaar en de afkoop bij tussentijdse beëindiging vast in het voorstel. De overeenkomst is gesloten zodra de schriftelijke aanvaarding van het voorstel bij Rinsly binnen is. De winnaar sluit de overeenkomst uiterlijk drie maanden nadat wij de winnaar over de uitslag hebben geïnformeerd; daarna vervalt de prijs. Zonder die overeenkomst is er geen prijs."
  const SIGN_EN_OLD = "Rinsly records the 36 months and the free first contract year in the proposal. Without that agreement there is no prize."
  const SIGN_EN_NEW = "Rinsly records the 36 months, the free first contract year and the buy-out on early termination in the proposal. The agreement is concluded once Rinsly has received the written acceptance of the proposal. The winner concludes the agreement no later than three months after we inform the winner of the result; after that the prize lapses. Without that agreement there is no prize."
  const buyout = [
    ['nl', BUYOUT_NL_OLD, BUYOUT_NL_NEW, B9],
    ['en', BUYOUT_EN_OLD, BUYOUT_EN_NEW, B10],
  ] as const
  const signing = [
    ['nl', SIGN_NL_OLD, SIGN_NL_NEW],
    ['en', SIGN_EN_OLD, SIGN_EN_NEW],
  ] as const

  it('the je swaps hold exactly the c1_v3 buy-out old text and the B13/B14 new text', () => {
    for (const [l, old, neu] of buyout) {
      const swaps = CONTEST_C1V3_JE_SWAPS['prijsvraag-actievoorwaarden'][l]
      const found = swaps.filter((x) => x.from === old)
      expect(found.length, l).toBe(1)
      expect(found[0].to, l).toBe(neu)
      expect(found[0].count, l).toBe(1)
    }
  })

  it('the je swaps hold exactly the B11/B12 signing segment, as the last swap of the terms', () => {
    for (const [l, old, neu] of signing) {
      const swaps = CONTEST_C1V3_JE_SWAPS['prijsvraag-actievoorwaarden'][l]
      const last = swaps[swaps.length - 1]
      expect(last.from, l).toBe(old)
      expect(last.to, l).toBe(neu)
      expect(last.count, l).toBe(1)
    }
  })

  it('the je end state of the terms and the seed have B11-B14 exactly, and not the old text or B9/B10', () => {
    for (const [l, old, neu, superseded] of buyout) {
      const start = c1v3Doc('prijsvraag-actievoorwaarden', l)
      expect(strings(start).join('\n').includes(old), l).toBe(true)
      const { out, log } = run('prijsvraag-actievoorwaarden', l, start)
      expect(log.conflicts, l).toEqual([])
      const text = strings(out).join('\n')
      expect(text.includes(neu), l).toBe(true)
      expect(text.includes(old), l).toBe(false)
      expect(text.includes(superseded), l).toBe(false)
      const seed = strings(CONTEST_SEED_COPY.terms[l]).join('\n')
      expect(seed.includes(neu), l).toBe(true)
      expect(seed.includes(old), l).toBe(false)
      expect(seed.includes(superseded), l).toBe(false)
    }
    for (const [l, old, neu] of signing) {
      const start = c1v3Doc('prijsvraag-actievoorwaarden', l)
      expect(strings(start).join('\n').includes(old), l).toBe(true)
      const { out, log } = run('prijsvraag-actievoorwaarden', l, start)
      expect(log.conflicts, l).toEqual([])
      const text = strings(out).join('\n')
      expect(text.includes(neu), l).toBe(true)
      expect(text.includes(old), l).toBe(false)
      const seed = strings(CONTEST_SEED_COPY.terms[l]).join('\n')
      expect(seed.includes(neu), l).toBe(true)
      expect(seed.includes(old), l).toBe(false)
    }
  })

  it('down() restores the c1_v3 terms exactly, including the old buy-out and signing text, in NL and EN', () => {
    for (const l of LOCALES) {
      const start = c1v3Doc('prijsvraag-actievoorwaarden', l)
      const up = run('prijsvraag-actievoorwaarden', l, start).out
      const down = run('prijsvraag-actievoorwaarden', l, up, 'down')
      expect(down.log.conflicts, l).toEqual([])
      expect(sameValue(down.out, start), l).toBe(true)
    }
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
    expect(report.written.sort()).toEqual(
      [
        ...SLUGS.map((s) => `${s}.nl (draft)`),
        'prijsvraag.en (draft)',
        'prijsvraag-actievoorwaarden.en (draft)',
      ].sort(),
    )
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

  it('EN prize and buy-out swaps: down() reverts the EN landing and terms drafts when published is the c1_v3 (euro) text, and skips them when published holds the new prize sentence', async () => {
    const enPages: JeSlug[] = ['prijsvraag', 'prijsvraag-actievoorwaarden']
    // published = c1_v3 (euro value) -> down reverts the EN drafts
    {
      const state = pages()
      const { payload } = pagesFakePayload(state)
      await runContestC1v3Je({ payload, direction: 'up' })
      const report = await runContestC1v3Je({ payload, direction: 'down' })
      for (const slug of enPages) {
        const p = must(state.find((x) => x.slug === slug))
        expect(report.written, slug).toContain(`${slug}.en (draft)`)
        expect(sameValue(p.draft.en, c1v3Doc(slug, 'en')), slug).toBe(true)
      }
    }
    // published = migrated (new prize sentence), newer draft = migrated + meta.title edit -> down skips
    {
      const state = pages()
      const { payload } = pagesFakePayload(state)
      await runContestC1v3Je({ payload, direction: 'up' })
      const before = new Map<string, unknown>()
      for (const slug of enPages) {
        const p = must(state.find((x) => x.slug === slug))
        p.published.en = clone(p.draft.en)
        const newer = clone(p.draft.en) as PageDoc
        newer.meta.title = 'Editorial: extra SEO title in a newer draft'
        p.draft.en = newer
        before.set(slug, clone(newer))
      }
      const report = await runContestC1v3Je({ payload, direction: 'down' })
      for (const slug of enPages) {
        const p = must(state.find((x) => x.slug === slug))
        expect(report.written.some((x) => x.startsWith(`${slug}.en`)), slug).toBe(false)
        expect(
          report.skipped.some(
            (x) => x.startsWith(`${slug}.en`) && x.includes('already holds the migrated text'),
          ),
          `${slug}: ${report.skipped.join(' | ')}`,
        ).toBe(true)
        expect(sameValue(p.draft.en, before.get(slug)), slug).toBe(true)
      }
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
