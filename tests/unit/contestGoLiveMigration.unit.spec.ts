/**
 * Contest go-live copy as drafts (Lawyer fix list of 15 Dec 2026, G5 to G12; Yaron 16:58 "Builder
 * preps them as drafts, I review and publish"). Start state: the published accp contest pages
 * (fixtures) taken through contest_prize_care, contest_c1_v3, contest_c1_v3_je,
 * contest_form_v1213_copy (form block + privacy align), i.e. the latest drafts on accp before this migration.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { CONTEST_C1V3_PLANS } from '../../src/lib/contentRefactor/contestC1v3'
import { CONTEST_C1V3_JE_PLANS } from '../../src/lib/contentRefactor/contestC1v3Je'
import { CONTEST_FORM_V1213_PLANS } from '../../src/lib/contentRefactor/contestFormV1213'
import {
  CONTEST_GOLIVE_PLANS,
  editContestHomeBar,
  listItemNode,
  runContestGoLive,
} from '../../src/lib/contentRefactor/contestGoLive'
import {
  CONTEST_FORM_LEAD,
  CONTEST_GOLIVE_EDITS,
  CONTEST_HOME_BAR,
  type GoLiveSlug,
} from '../../src/lib/contentRefactor/contestGoLiveEdits'
import { CONTEST_PRIVACY_ALIGN_PLANS } from '../../src/lib/contentRefactor/contestPrivacyAlign'
import { CONTEST_PRIZE_PLANS } from '../../src/lib/contentRefactor/contestPrizeCare'
import { EditLog, must, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import { countText } from '../../src/lib/contentRefactor/textSwaps'
import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import { down, up } from '../../src/migrations/20261215_170000_contest_golive_copy'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijsvraag', 'prijsvraag-actievoorwaarden'] as const satisfies readonly GoLiveSlug[]
const LOCALES: Locale[] = ['nl', 'en']
const fixture = (slug: string, l: Locale) =>
  JSON.parse(
    readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8'),
  ) as PageDoc & {
    id: number
  }
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const seedText = JSON.stringify(CONTEST_SEED_COPY)
const inSeed = (text: string) => seedText.includes(JSON.stringify(text).slice(1, -1))

/** The latest accp draft before this migration. */
function currentDoc(slug: GoLiveSlug, l: Locale): PageDoc {
  const { layout, meta } = fixture(slug, l)
  let doc: PageDoc = clone({ layout, meta })
  for (const plans of [
    CONTEST_PRIZE_PLANS,
    CONTEST_C1V3_PLANS,
    CONTEST_C1V3_JE_PLANS,
    CONTEST_FORM_V1213_PLANS([]),
    CONTEST_PRIVACY_ALIGN_PLANS,
  ]) {
    const plan = plans.find((p) => p.slug === slug && p.locale === l)
    if (plan) doc = plan.edit(doc, 'up', new EditLog())
  }
  // contest_form_v1213 (the schema step) drops the form's privacyNotice column; the fixture still has it.
  for (const block of doc.layout as unknown as Record<string, unknown>[])
    if (block['blockType'] === 'contestEntry') {
      delete block['privacyNotice']
      // The fixture also still holds the form's old declaration boxes (boxes.bevoegd, "I am authorised
      // ..."): the form v1213 schema step moves them, and they are not part of Lawyer's go-live list.
      delete block['boxes']
    }
  return doc
}
const plan = (slug: string, l: Locale) =>
  must(CONTEST_GOLIVE_PLANS.find((p) => p.slug === slug && p.locale === l))
/** The home page: the NL one has a contest bar (stored as rendered on accp 15 Dec), the EN one has none. */
const homeDoc = (l: Locale, bar?: Record<string, unknown>): PageDoc => ({
  layout: [
    { id: 'h1', blockType: 'hero', title: 'Home' },
    ...(l === 'nl'
      ? [
          {
            id: 'b1',
            blockType: 'contestBar',
            detail:
              'Meld je bedrijf gratis aan en maak kans op een nieuwe website. Meedoen duurt een minuut.',
            ...bar,
          },
        ]
      : []),
  ],
  meta: {},
})
const pages = (): FakePage[] => [
  ...SLUGS.map((slug, i) => ({
    id: 100 + i,
    slug,
    published: { nl: fixture(slug, 'nl'), en: fixture(slug, 'en') },
    draft: { nl: currentDoc(slug, 'nl'), en: currentDoc(slug, 'en') },
  })),
  {
    id: 200,
    slug: 'home',
    published: { nl: homeDoc('nl'), en: homeDoc('en') },
    draft: { nl: homeDoc('nl'), en: homeDoc('en') },
  },
]
const seedLead = (l: Locale) => CONTEST_SEED_COPY.landing[l].formLead
const quietLogger = { info: () => undefined, warn: () => undefined, error: () => undefined }

describe('contest go-live copy: the edits', () => {
  it('cover the two contest pages and the home bar, in both locales, and nothing else', () => {
    expect(CONTEST_GOLIVE_PLANS.map((p) => `${p.slug}.${p.locale}`)).toEqual([
      ...SLUGS.flatMap((s) => LOCALES.map((l) => `${s}.${l}`)),
      'home.nl',
      'home.en',
    ])
  })

  it('apply on the current accp drafts without a conflict, every edit once', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const log = new EditLog()
        const out = plan(slug, l).edit(currentDoc(slug, l), 'up', log)
        const e = CONTEST_GOLIVE_EDITS[slug][l]
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        expect(log.applied.length, `${slug}.${l}`).toBeGreaterThanOrEqual(
          e.swaps.length + e.items.length + e.runs.length,
        )
        for (const s of e.swaps) {
          expect(countText(out, s.from), s.from.slice(0, 50)).toBe(0)
          expect(countText(out, s.to), s.to.slice(0, 50)).toBe(s.count)
        }
        // ids, block types and every other structural key stay as they were
        expect(JSON.stringify(out).match(/"id":"[^"]+"/g)).toEqual(
          JSON.stringify(currentDoc(slug, l)).match(/"id":"[^"]+"/g),
        )
      }
  })

  it('leave none of the old publicity, date, opening and bevoegd wording on the two pages', () => {
    const old = [
      'exacte tekst',
      'exact wording',
      'Medewerking aan publiciteit',
      'Cooperation with publicity',
      'openingsdatum',
      'opening date',
      'bevoegd bent',
      'bevoegd was',
      'authorised to',
      'were not authorised',
      'Weigert een winnaar',
      'declines to be announced',
      'Moeten de winnaars meewerken aan publiciteit',
      'Do the winners have to take part in publicity',
    ]
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const out = plan(slug, l).edit(currentDoc(slug, l), 'up', new EditLog())
        const text = JSON.stringify(out)
        // the form's own intro still holds "openingsdatum" in the seed only; on accp it is gone
        for (const t of old) expect(text.includes(t), `${slug}.${l} ${t}`).toBe(false)
      }
  })

  it('make the new wording appear, with bold lead-in and template brackets', () => {
    const terms = (l: Locale) =>
      plan('prijsvraag-actievoorwaarden', l).edit(
        currentDoc('prijsvraag-actievoorwaarden', l),
        'up',
        new EditLog(),
      )
    expect(
      countText(
        terms('nl'),
        "Winnaar van de prijsvraag 'Ouderwetste bedrijfswebsite': [bedrijfsnaam], [website].",
      ),
    ).toBe(1)
    expect(
      countText(
        terms('en'),
        "Winner of the contest 'Most old-fashioned business website': [business name], [website].",
      ),
    ).toBe(1)
    expect(countText(terms('nl'), 'Medewerking aan extra publiciteit is vrijwillig.')).toBe(1)
    expect(countText(terms('en'), 'Cooperation with extra publicity is voluntary.')).toBe(1)
    expect(JSON.stringify(terms('nl'))).toContain(
      '"text":"Medewerking aan extra publiciteit is vrijwillig.","format":1',
    )
    expect(
      countText(terms('nl'), 'Rinsly vergelijkt het domein van het opgegeven e-mailadres'),
    ).toBe(1)
    expect(countText(terms('en'), 'Rinsly compares the domain of the e-mail address given')).toBe(1)
  })

  it('build the list item like the seeded list (value = position, bold kept)', () => {
    const node = listItemNode('ol', 4, 'a **b**') as {
      value: number
      children: { format: number; text: string }[]
    }
    expect(node.value).toBe(5)
    expect(node.children.map((c) => [c.text, c.format])).toEqual([
      ['a ', 0],
      ['b', 1],
    ])
  })

  it('are in step with the seed: every new text is there, none of the old ones', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const e = CONTEST_GOLIVE_EDITS[slug][l]
        for (const s of e.swaps) {
          expect(inSeed(s.to), s.to.slice(0, 50)).toBe(true)
          expect(inSeed(s.from), s.from.slice(0, 50)).toBe(false)
        }
        for (const i of e.items) {
          expect(inSeed(i.new), i.new.slice(0, 50)).toBe(true)
          expect(inSeed(i.old), i.old.slice(0, 50)).toBe(false)
        }
        for (const r of e.runs) {
          for (const n of r.new)
            expect(inSeed((n as { p: string }).p), (n as { p: string }).p.slice(0, 50)).toBe(true)
          for (const n of r.old)
            if (!r.new.some((m) => sameValue(m, n)))
              expect(inSeed((n as { p: string }).p), (n as { p: string }).p.slice(0, 50)).toBe(
                false,
              )
        }
      }
  })
})

describe('contest go-live copy: guard, idempotence, drafts only (fake Payload)', () => {
  it('writes 5 drafts (4 contest pages + the NL home bar), publishes nothing, leaves the published pages alone, second run writes nothing', async () => {
    const state = pages()
    const publishedBefore = clone(state.map((p) => p.published))
    const { payload, update } = pagesFakePayload(state)
    const report = await runContestGoLive({ payload })
    expect(report.skipped).toEqual([])
    expect(report.written.sort()).toEqual(
      [...SLUGS.flatMap((s) => LOCALES.map((l) => `${s}.${l} (draft)`)), 'home.nl (draft)'].sort(),
    )
    for (const call of update.mock.calls) {
      const arg = call[0] as unknown as { draft: boolean; data: { _status: string } }
      expect(arg.draft).toBe(true)
      expect(arg.data._status).toBe('draft')
    }
    expect(state.map((p) => p.published)).toEqual(publishedBefore)
    const terms = must(state.find((p) => p.slug === 'prijsvraag-actievoorwaarden'))
    expect(countText(terms.draft.nl as PageDoc, 'standaardzin')).toBeGreaterThan(0)
    expect(countText(terms.published.nl as PageDoc, 'standaardzin')).toBe(0)
    const again = await runContestGoLive({ payload })
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(6)
  })

  it('skips a page whose text was edited (any single old text), logs it, and still writes the others', async () => {
    const state = pages()
    const terms = must(state.find((p) => p.slug === 'prijsvraag-actievoorwaarden'))
    const edited = clone(terms.draft.nl as PageDoc)
    const hand = JSON.parse(
      JSON.stringify(edited).replace(
        'Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website.',
        'Alleen de drie winnaars worden bekendgemaakt.',
      ),
    ) as PageDoc
    expect(sameValue(hand, edited)).toBe(false)
    terms.draft.nl = hand
    const before = clone(terms.draft.nl)
    const { payload, update } = pagesFakePayload(state)
    const warn = payload.logger.warn as unknown as { mock: { calls: string[][] } }
    const report = await runContestGoLive({ payload })
    expect(report.skipped).toHaveLength(1)
    expect(report.skipped[0]).toContain('prijsvraag-actievoorwaarden.nl')
    expect(report.written.sort()).toEqual(
      [
        'prijsvraag.en (draft)',
        'prijsvraag.nl (draft)',
        'prijsvraag-actievoorwaarden.en (draft)',
        'home.nl (draft)',
      ].sort(),
    )
    expect(terms.draft.nl).toEqual(before)
    expect(update).toHaveBeenCalledTimes(4)
    expect(warn.mock.calls.flat().join(' ')).toContain('SKIPPED prijsvraag-actievoorwaarden.nl')
  })

  it('a page that already holds the new text counts as done (partial earlier run: nothing written, no conflict)', () => {
    const once = plan('prijsvraag', 'nl').edit(currentDoc('prijsvraag', 'nl'), 'up', new EditLog())
    const log = new EditLog()
    const twice = plan('prijsvraag', 'nl').edit(once, 'up', log)
    expect(log.applied).toEqual([])
    expect(log.conflicts).toEqual([])
    expect(sameValue(twice, once)).toBe(true)
  })

  it('skips a page that is missing', async () => {
    const state = pages().filter((p) => p.slug !== 'prijsvraag')
    const { payload } = pagesFakePayload(state)
    const report = await runContestGoLive({ payload })
    expect(report.skipped.filter((s) => s.includes('page not found'))).toHaveLength(2)
    expect(report.written).toHaveLength(3)
  })
})

describe('migration 20261215_170000_contest_golive_copy', () => {
  it('up() writes drafts through the runner; down() is a no-op that never writes a page', async () => {
    const state = pages()
    const { payload, update } = pagesFakePayload(state)
    Object.assign(payload, { logger: quietLogger })
    await up({ payload, req: undefined } as never)
    expect(update).toHaveBeenCalledTimes(5)
    const after = clone(state.map((p) => p.draft))
    update.mockClear()
    await down({ payload, req: undefined } as never)
    expect(update).not.toHaveBeenCalled()
    expect(state.map((p) => p.draft)).toEqual(after)
  })

  it('is registered last, in filename order, with a snapshot copy and draft-only wording', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    // Filename order, not "registered last": a later migration may be added after this one.
    expect(names).toEqual([...names].sort())
    const at = names.indexOf('20261215_170000_contest_golive_copy')
    expect(at).toBeGreaterThanOrEqual(0)
    expect(names.indexOf('20261213_020000_remove_eyebrows')).toBeGreaterThanOrEqual(0)
    expect(at).toBeGreaterThan(names.indexOf('20261213_020000_remove_eyebrows'))
    // The opening is an env flag now: no schema migration came with it (the entriesOpen column is gone).
    expect(names.filter((n) => n.startsWith('20261215'))).toEqual([
      '20261215_170000_contest_golive_copy',
    ])
    expect(index).toContain("from './20261215_170000_contest_golive_copy'")
    expect(readFileSync('src/migrations/20261215_170000_contest_golive_copy.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261213_020000_remove_eyebrows.json', 'utf8'),
    )
    const src = readFileSync('src/migrations/20261215_170000_contest_golive_copy.ts', 'utf8')
    expect(src).toContain('DO NOT PUBLISH')
    expect(src).not.toMatch(/_status: 'published'|publishedAt|PUBLISH_PAGES = true/)
  })
})

describe('closed state (Lawyer K1 to K9, entries stay closed)', () => {
  const landing = (l: Locale) =>
    plan('prijsvraag', l).edit(currentDoc('prijsvraag', l), 'up', new EditLog())
  const terms = (l: Locale) =>
    plan('prijsvraag-actievoorwaarden', l).edit(
      currentDoc('prijsvraag-actievoorwaarden', l),
      'up',
      new EditLog(),
    )

  it('K5: notYetOpen says "opens soon"; K7, K8, K9: no date depends on a page publication', () => {
    expect(
      countText(
        landing('nl'),
        'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees ondertussen de actievoorwaarden.',
      ),
    ).toBe(1)
    expect(
      countText(
        landing('en'),
        'Entries open soon. We will announce the opening on this page. Read the contest terms in the meantime.',
      ),
    ).toBe(1)
    expect(
      countText(
        landing('nl'),
        'Inzendingen open: vanaf het moment dat wij de inschrijving op deze pagina openen',
      ),
    ).toBe(1)
    expect(
      countText(landing('en'), 'Entries open: from the moment we open entries on this page'),
    ).toBe(1)
    expect(
      countText(
        terms('nl'),
        'Inzendingen open: vanaf het moment dat wij de inschrijving op de pagina van deze prijsvraag openen',
      ),
    ).toBe(1)
    expect(
      countText(
        terms('en'),
        'Entries open: from the moment we open entries on this contest’s page',
      ),
    ).toBe(1)
    expect(
      countText(
        terms('nl'),
        'Wijzigingen na de start van de inschrijving zijn niet nadelig voor deelnemers.',
      ),
    ).toBe(1)
    expect(
      countText(terms('en'), 'Changes after entries open are not to the disadvantage of entrants.'),
    ).toBe(1)
    for (const l of LOCALES)
      for (const doc of [landing(l), terms(l)]) {
        const text = JSON.stringify(doc)
        for (const old of [
          'publicatie van deze pagina',
          'publicatie van de pagina',
          'publication of this',
          'publication of this contest',
          'Wijzigingen na de opening',
          'Changes after opening',
          'You can enter from',
          'Inzenden kan vanaf',
        ])
          expect(text.includes(old), `${l} ${old}`).toBe(false)
      }
  })

  it('K6: the landing lead says entries open soon, has no #inzending link and replaces G11 (kept as the open-state text)', () => {
    for (const l of LOCALES) {
      const text = JSON.stringify(landing(l))
      expect(text).toContain(
        l === 'nl'
          ? 'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees alvast de '
          : 'Entries open soon. We will announce the opening on this page. Please read the ',
      )
      expect(text).not.toContain('#inzending')
      expect(text).not.toContain(
        l === 'nl'
          ? 'eigenaar bent van het bedrijf dat je inschrijft'
          : 'owner of the business you are entering',
      )
      expect(text).toContain(l === 'nl' ? '/nl/prijsvraag/actievoorwaarden' : '/en/contest/terms')
      expect(text).toContain(l === 'nl' ? '/nl/prijsvraag/privacy' : '/en/contest/privacy')
    }
    expect(CONTEST_FORM_LEAD.open.nl).toContain(
      'als je de eigenaar bent van het bedrijf dat je inschrijft',
    )
    expect(CONTEST_FORM_LEAD.open.en).toContain(
      'if you are the owner of the business you are entering',
    )
    expect(CONTEST_FORM_LEAD.closed.nl).toBe(seedLead('nl'))
    expect(CONTEST_FORM_LEAD.closed.en).toBe(seedLead('en'))
  })

  it('K6: a page whose lead already has the G11 text (or the linked variant) is migrated too', () => {
    const l: Locale = 'nl'
    const g11Plain = JSON.parse(
      JSON.stringify(currentDoc('prijsvraag', l)).replace(
        'als je bevoegd bent namens je bedrijf.',
        'als je de eigenaar bent van het bedrijf dat je inschrijft.',
      ),
    ) as PageDoc
    const log = new EditLog()
    const out = plan('prijsvraag', l).edit(g11Plain, 'up', log)
    expect(log.conflicts).toEqual([])
    expect(JSON.stringify(out)).toContain('De inschrijving opent binnenkort. Wij maken de opening')
  })

  it('K1/K2: the NL home bar gets the closed line and button; its other fields stay', () => {
    const log = new EditLog()
    const out = editContestHomeBar(homeDoc('nl', { eyebrow: 'E', title: 'T' }), 'nl', log)
    expect(log.conflicts).toEqual([])
    const bar = (out.layout as unknown as Record<string, unknown>[]).find(
      (b) => b['blockType'] === 'contestBar',
    )
    expect(bar).toMatchObject({
      id: 'b1',
      eyebrow: 'E',
      title: 'T',
      detail: CONTEST_HOME_BAR.closed.nl.detail,
      buttonLabel: 'Lees meer',
    })
    expect(CONTEST_HOME_BAR.closed.nl.detail).toBe(
      'Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst voor 36 maanden. De inschrijving opent binnenkort.',
    )
    expect(CONTEST_HOME_BAR.closed.en).toEqual({
      detail:
        'Three winners get the first contract year of the Care plan free, under an agreement for 36 months. Entries open soon.',
      button: 'Read more',
    })
    expect(JSON.stringify(out)).not.toMatch(/nieuwe website|Meld je bedrijf|Doe gratis mee/)
  })

  it('K1/K2: the bar does NOT get the open-state (G4) text', () => {
    const out = JSON.stringify(editContestHomeBar(homeDoc('nl'), 'nl', new EditLog()))
    expect(out).not.toContain(CONTEST_HOME_BAR.open.nl.detail)
    expect(out).not.toContain('Meedoen duurt een minuut')
  })

  it('K1/K2: a never-set field and every known earlier text are replaced; the G4 text counts as known', () => {
    for (const detail of [undefined, null, ...CONTEST_HOME_BAR.knownDetail.nl]) {
      const log = new EditLog()
      editContestHomeBar(homeDoc('nl', { detail, buttonLabel: undefined }), 'nl', log)
      expect(log.conflicts, String(detail)).toEqual([])
      expect(log.applied).toHaveLength(2)
    }
    const log = new EditLog()
    editContestHomeBar(homeDoc('nl', { buttonLabel: 'Doe gratis mee' }), 'nl', log)
    expect(log.conflicts).toEqual([])
  })

  it('K1/K2: an edited or cleared field is a conflict (the page is skipped), a finished bar is done', () => {
    for (const bar of [
      { detail: 'Een eigen tekst van Yaron.' },
      { detail: '' },
      { buttonLabel: 'Inschrijven' },
    ]) {
      const log = new EditLog()
      const doc = homeDoc('nl', bar)
      editContestHomeBar(doc, 'nl', log)
      expect(log.conflicts, JSON.stringify(bar)).toHaveLength(1)
    }
    const once = editContestHomeBar(homeDoc('nl'), 'nl', new EditLog())
    const log = new EditLog()
    const twice = editContestHomeBar(once, 'nl', log)
    expect(log.applied).toEqual([])
    expect(log.conflicts).toEqual([])
    expect(sameValue(once, twice)).toBe(true)
  })

  it('K1/K2: a page without a bar (EN home) is left alone, silently', () => {
    const log = new EditLog()
    const doc = homeDoc('en')
    const out = editContestHomeBar(doc, 'en', log)
    expect(log.applied).toEqual([])
    expect(log.conflicts).toEqual([])
    expect(sameValue(out, doc)).toBe(true)
  })

  it('a hand-edited home bar skips the home page only; the contest pages are still written', async () => {
    const state = pages()
    const home = must(state.find((p) => p.slug === 'home'))
    home.draft.nl = homeDoc('nl', { detail: 'Een eigen tekst van Yaron.' })
    const { payload } = pagesFakePayload(state)
    const report = await runContestGoLive({ payload })
    expect(report.skipped).toHaveLength(1)
    expect(report.skipped[0]).toContain('home.nl')
    expect(report.written).toHaveLength(4)
    expect(
      (home.draft.nl as unknown as { layout: Record<string, unknown>[] }).layout[1]?.['detail'],
    ).toBe('Een eigen tekst van Yaron.')
  })

  it('an edited published home page is never touched: the migration reads the latest draft and writes a draft', async () => {
    const state = pages()
    const publishedBefore = clone(must(state.find((p) => p.slug === 'home')).published)
    const { payload } = pagesFakePayload(state)
    await runContestGoLive({ payload })
    expect(must(state.find((p) => p.slug === 'home')).published).toEqual(publishedBefore)
  })
})
