/**
 * Pricelist v2 content migration (B2, B4, B5 and Lawyer's staging / ticket
 * lines). Fixtures: published accp pages, 9 Dec 2026 12:19 (public pages API).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { EditLog, plainText, sameValue } from '../../src/lib/contentRefactor/edit'
import type { Locale, PageDoc } from '../../src/lib/contentRefactor/pages'
import {
  PRICELIST_V2_PLANS,
  runPricelistV2Content,
} from '../../src/lib/contentRefactor/pricelistV2Content'
import { countText } from '../../src/lib/contentRefactor/textSwaps'
import { type FakePage, pagesFakePayload } from './helpers/pagesFakePayload'

const SLUGS = ['prijzen', 'platform', 'website'] as const
type Slug = (typeof SLUGS)[number]
const LOCALES: Locale[] = ['nl', 'en']
const raw = (slug: Slug, l: Locale) =>
  JSON.parse(
    readFileSync(`tests/unit/fixtures/pricelist-v2/accp-${slug}-${l}.json`, 'utf8'),
  ) as PageDoc & { id: number }
const doc = (slug: Slug, l: Locale): PageDoc => ({
  layout: raw(slug, l).layout,
  meta: raw(slug, l).meta,
})
const plan = (slug: Slug, l: Locale) => {
  const found = PRICELIST_V2_PLANS.find((p) => p.slug === slug && p.locale === l)
  if (!found) throw new Error(`no plan for ${slug}.${l}`)
  return found
}
const run = (slug: Slug, l: Locale, d: PageDoc, direction: 'up' | 'down' = 'up') => {
  const log = new EditLog()
  return { out: plan(slug, l).edit(d, direction, log), log }
}
type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const FAQ_BLOCK_FOR_TEST: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b089',
  en: '6b087167bb5dd40a0f68b0b4',
}
const FAQ_SUPPORT_FOR_TEST: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b088',
  en: '6b087167bb5dd40a0f68b0b3',
}
const FAQ_OUTSIDE_FOR_TEST: Record<Locale, string> = {
  nl: '6b087164bb5dd40a0f68b087',
  en: '6b087167bb5dd40a0f68b0b2',
}
const block = (d: PageDoc, id: string) => (d.layout as Any[]).find((b) => b.id === id) as Any
const card = (d: PageDoc, l: Locale, n: number) =>
  (block(d, `v5-20261127-${l}-prijzen-plans`).plans as Any[]).find(
    (p) => p.id === `v5-20261127-${l}-prijzen-plan-${n}`,
  ) as Any
const texts = (c: Any) => (c.features as Any[]).map((f) => f.text as string)

const pagesForRunner = (): FakePage[] =>
  SLUGS.map((slug) => ({
    id: raw(slug, 'nl').id,
    slug,
    published: { nl: doc(slug, 'nl'), en: doc(slug, 'en') },
    draft: { nl: doc(slug, 'nl'), en: doc(slug, 'en') },
  }))
const outsideChildren = (d: PageDoc, l: Locale): Any[] => {
  const items = block(d, FAQ_BLOCK_FOR_TEST[l]).items as Any[]
  const item = items.find((i) => i.id === FAQ_OUTSIDE_FOR_TEST[l])
  if (!item) throw new Error(`outside-work FAQ item missing (${l})`)
  const root = (item.body as Any).root as Any
  return (root.children as Any[])[0].children as Any[]
}

describe('pricelist v2 content edits on the accp snapshot', () => {
  it('apply cleanly to every page and locale, and only touch copy (no conflicts)', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const { log } = run(slug, l, doc(slug, l))
        expect(log.conflicts, `${slug}.${l}`).toEqual([])
        expect(log.applied.length, `${slug}.${l}`).toBeGreaterThan(0)
      }
  })

  it('B2: removes One-pager staging and "not included", and Growth quarterly review; other rows stay in order', () => {
    const nl = run('prijzen', 'nl', doc('prijzen', 'nl')).out
    expect(texts(card(nl, 'nl', 1))).toEqual(texts(card(doc('prijzen', 'nl'), 'nl', 1)).slice(0, 7))
    expect(texts(card(nl, 'nl', 1))).not.toContain('Staging-omgeving')
    expect(texts(card(nl, 'nl', 1))).not.toContain('Wijzigingen niet inbegrepen')
    expect(texts(card(nl, 'nl', 3))).toEqual(texts(card(doc('prijzen', 'nl'), 'nl', 3)).slice(0, 6))
    const en = run('prijzen', 'en', doc('prijzen', 'en')).out
    expect(texts(card(en, 'en', 1))).not.toContain('Staging environment')
    expect(texts(card(en, 'en', 1))).not.toContain('Changes not included')
    expect(texts(card(en, 'en', 3))).not.toContain('Quarterly review & roadmap')
    expect(texts(card(en, 'en', 2))).toEqual(texts(card(doc('prijzen', 'en'), 'en', 2)))
  })

  it('B3: the Aanbevolen tag and highlight stay on card 2, which becomes Care in the v2 mapping', () => {
    for (const l of LOCALES) {
      const out = run('prijzen', l, doc('prijzen', l)).out
      expect([1, 2, 3, 4].map((n) => card(out, l, n).featured === true)).toEqual([
        false,
        true,
        false,
        false,
      ])
      expect(card(out, l, 2).tag).toBe(l === 'nl' ? 'Aanbevolen' : 'Recommended')
    }
  })

  it('B4: Op maat has no price and no period, and a contact button to the same page', () => {
    for (const l of LOCALES) {
      const before = card(doc('prijzen', l), l, 4)
      const after = card(run('prijzen', l, doc('prijzen', l)).out, l, 4)
      expect(after.price).toBe('')
      expect(after.period).toBe('')
      expect((after.button as Any).label).toBe(l === 'nl' ? 'Neem contact op' : 'Get in contact')
      expect((after.button as Any).page).toBe((before.button as Any).page)
      expect(after.priceNote).toBe(before.priceNote)
    }
  })

  it('B5 + Lawyer: FAQ answers and question on /prijzen, bold tier names kept', () => {
    const nl = run('prijzen', 'nl', doc('prijzen', 'nl')).out
    const faq = block(nl, '6b087164bb5dd40a0f68b089').items as Any[]
    const changes = faq.find((i) => i.id === '6b087164bb5dd40a0f68b086') as Any
    expect(plainText(changes.body)).toBe(
      'Bij Growth zit 1 uur per maand voor klein layout- en bugfixwerk door ons. Teksten, foto’s en pagina’s beheert u zelf in het CMS; dat is de bedoeling. Wilt u dat wij content aanpassen, dan kan dat binnen dat uur, maar het komt uit dezelfde pot. Ongebruikte uren vervallen aan het eind van de maand. Bij One-pager en Care zit geen inbegrepen tijd: u doet content zelf, en technisch werk offreren we apart.',
    )
    const root = (changes.body as Any).root as Any
    const bold = ((root.children as Any[])[0].children as Any[])
      .filter((n) => n.format === 1)
      .map((n) => n.text as string)
    expect(bold).toEqual(['Growth', 'One-pager', 'Care'])
    expect((faq.find((i) => i.id === '6b087164bb5dd40a0f68b088') as Any).title).toBe(
      'Wat houdt ticketondersteuning bij Care in?',
    )
    const en = run('prijzen', 'en', doc('prijzen', 'en')).out
    const enFaq = block(en, '6b087167bb5dd40a0f68b0b4').items as Any[]
    expect(
      plainText((enFaq.find((i) => i.id === '6b087167bb5dd40a0f68b0b1') as Any).body),
    ).toContain('One-pager and Care have no included time')
    expect((enFaq.find((i) => i.id === '6b087167bb5dd40a0f68b0b3') as Any).title).toBe(
      'What does ticket support on Care include?',
    )
  })

  it('/platform: backups on every plan with no distinction, staging from Care; JSON-LD follows the same answer', () => {
    const nl = run('platform', 'nl', doc('platform', 'nl')).out
    expect(countText(nl, 'Dagelijkse back-ups horen bij elk pakket, zonder onderscheid')).toBe(1)
    expect(countText(nl, 'vanaf Care, zonder onderscheid')).toBe(0)
    expect(countText(nl, 'Vanaf Care krijgt elke site daarnaast een staging-omgeving')).toBe(1)
    const en = run('platform', 'en', doc('platform', 'en')).out
    expect(countText(en, 'Daily backups come with every plan, with no distinction')).toBe(1)
    expect(countText(en, 'From Care, each site also gets a staging environment')).toBe(1)
  })

  it('/website: staging feature says from Care', () => {
    expect(
      countText(
        run('website', 'nl', doc('website', 'nl')).out,
        'Staging vóór elke livegang (vanaf Care)',
      ),
    ).toBe(1)
    expect(
      countText(
        run('website', 'en', doc('website', 'en')).out,
        'Staging before every go-live (from Care)',
      ),
    ).toBe(1)
  })

  it('leaves the 36-month free-build line, prices and endpoint fields alone (those are Yaron / the endpoint)', () => {
    for (const l of LOCALES) {
      const site = run('website', l, doc('website', l)).out
      expect(
        countText(
          site,
          l === 'nl'
            ? 'gratis bouw als u zich drie jaar vastlegt'
            : 'a free build if you commit to three years',
        ),
      ).toBe(1)
      const prijzen = run('prijzen', l, doc('prijzen', l)).out
      expect(card(prijzen, l, 1).price).toBe('€49')
      // Lawyer L4: "Alleen voor zakelijke opdrachtgevers" stays next to the prices.
      expect(block(prijzen, `v5-20261127-${l}-prijzen-plans`).sharedLine).toBe(
        block(doc('prijzen', l), `v5-20261127-${l}-prijzen-plans`).sharedLine,
      )
      if (l === 'nl')
        expect(block(prijzen, 'v5-20261127-nl-prijzen-plans').sharedLine).toContain(
          'Alleen voor zakelijke opdrachtgevers',
        )
      expect(
        countText(prijzen, 'tot nieuwe verlenging') + countText(prijzen, 'until renewal'),
      ).toBe(0)
    }
  })

  it('Marketeer 13:26 / Lawyer 13:27: two /prijzen FAQ answer sentences, nothing else in them', () => {
    const faqItem = (d: PageDoc, l: Locale, id: string): Any => {
      const items = block(d, FAQ_BLOCK_FOR_TEST[l]).items as Any[]
      return items.find((i) => i.id === id) ?? {}
    }
    const paragraph = (item: Any): Any => {
      const root = (item.body as Any).root as Any
      return (root.children as Any[])[0]
    }
    const expected: Record<Locale, { support: string; outside: string }> = {
      nl: {
        support:
          'Bij One-pager en Care beantwoorden we gewone vragen via een ticket. Voor storingen is geen vaste reactietijd afgesproken. Een SLA met vastgelegde reactietijden is alleen mogelijk bij Op maat, en alleen als die is overeengekomen.',
        outside:
          'Alles buiten de inbegrepen uren, en al het werk op One-pager en Care, is meerwerk tegen €95 per uur (excl. btw), vooraf afgestemd. Grote uitbreidingen of nieuwe functionaliteit offreren we apart, met een heldere scope.',
      },
      en: {
        support:
          'On One-pager and Care we answer ordinary questions through a support ticket. No fixed response time has been agreed for outages. An SLA with specified response times is only possible on Custom, and only if agreed.',
        outside:
          'Anything beyond the included hours, and all work on One-pager and Care, is additional work at €95 an hour (excl. VAT), agreed up front. Larger extensions or new functionality we quote separately, with a clear scope.',
      },
    }
    for (const l of LOCALES) {
      const out = run('prijzen', l, doc('prijzen', l)).out
      const support = faqItem(out, l, FAQ_SUPPORT_FOR_TEST[l])
      const outside = faqItem(out, l, FAQ_OUTSIDE_FOR_TEST[l])
      expect(plainText(support.body)).toBe(expected[l].support)
      expect(plainText(outside.body)).toBe(expected[l].outside)
      // Formatting: the bold "Care" and "meerwerk" / "additional work" nodes are unchanged,
      // and the inserted "One-pager en " / "One-pager and " is plain.
      const children = paragraph(outside).children as Any[]
      const nodes = children.map((n: Any) => [n.text as string, n.format as number])
      expect(nodes.slice(0, 4)).toEqual([
        [
          l === 'nl'
            ? 'Alles buiten de inbegrepen uren, en al het werk op '
            : 'Anything beyond the included hours, and all work on ',
          0,
        ],
        [l === 'nl' ? 'One-pager en ' : 'One-pager and ', 0],
        ['Care', 1],
        [', is ', 0],
      ])
    }
  })

  it('Bugbot / Security F2: a merged "One-pager en " prefix is detected by text, so up does not insert it twice and down removes it', () => {
    const outside = (d: PageDoc, l: Locale): Any => {
      const items = block(d, FAQ_BLOCK_FOR_TEST[l]).items as Any[]
      return items.find((i) => i.id === FAQ_OUTSIDE_FOR_TEST[l]) ?? {}
    }
    const childrenOf = (item: Any): Any[] => {
      const root = (item.body as Any).root as Any
      const first = (root.children as Any[])[0]
      const children = first.children as Any[]
      return children
    }
    for (const l of LOCALES) {
      const prefix = l === 'nl' ? 'One-pager en ' : 'One-pager and '
      const original = doc('prijzen', l)
      const up = run('prijzen', l, original).out
      // The admin editor merges the inserted plain node into the plain node before it.
      const merged = JSON.parse(JSON.stringify(up)) as PageDoc
      const children = childrenOf(outside(merged, l))
      const careIndex = children.findIndex((n) => n.text === 'Care' && n.format === 1)
      const prefixNode = children[careIndex - 1]
      const before = children[careIndex - 2]
      expect(prefixNode.text).toBe(prefix)
      expect(before.format ?? 0).toBe(0)
      before.text = `${before.text as string}${prefix}`
      children.splice(careIndex - 1, 1)

      // up again: no second prefix.
      const again = run('prijzen', l, merged)
      expect(again.log.conflicts, l).toEqual([])
      expect(plainText(outside(again.out, l).body), l).toBe(plainText(outside(up, l).body))
      expect(plainText(outside(again.out, l).body).split(prefix).length - 1, l).toBe(1)

      // down: the merged prefix is removed, so the answer is the original text again.
      const down = run('prijzen', l, merged, 'down')
      expect(down.log.conflicts, l).toEqual([])
      expect(plainText(outside(down.out, l).body), l).toBe(plainText(outside(original, l).body))
    }
  })

  it('Bugbot Medium 4859795850: a hand-edited outside-work answer is a conflict, so up skips the whole prijzen page and writes nothing', async () => {
    for (const l of LOCALES) {
      const edited = doc('prijzen', l)
      const children = outsideChildren(edited, l)
      const last = children[children.length - 1]
      last.text =
        l === 'nl'
          ? ' (excl. btw), vooraf afgestemd. Grote uitbreidingen offreren we apart.'
          : ' (excl. VAT), agreed up front. Larger extensions we quote separately.'
      const { log } = run('prijzen', l, edited)
      expect(log.conflicts.length, l).toBeGreaterThan(0)
      expect(log.conflicts.join(' '), l).toContain('outside-work answer no longer matches the snapshot')
    }
    // Through the runner: the prijzen drafts (nl and en) are skipped and nothing is written for them.
    const state = pagesForRunner()
    const children = outsideChildren(state[0].draft.nl as unknown as PageDoc, 'nl')
    children[children.length - 1].text = ' (excl. btw), vooraf afgestemd. Anders.'
    const before = structuredClone(state[0].draft.nl)
    const { payload } = pagesFakePayload(state)
    const report = await runPricelistV2Content({ payload, direction: 'up' })
    expect(report.skipped.some((x) => x.startsWith('prijzen.nl'))).toBe(true)
    expect(report.written.some((x) => x.startsWith('prijzen.nl'))).toBe(false)
    expect(sameValue(state[0].draft.nl, before)).toBe(true)
  })

  it('Bugbot Medium 4859795850: on down, a migrated prijzen draft whose outside-work answer was hand-edited is skipped whole (not half-reverted)', async () => {
    for (const l of LOCALES) {
      const migrated = run('prijzen', l, doc('prijzen', l)).out
      // The editor removed the prefix and appended a sentence.
      const edited = JSON.parse(JSON.stringify(migrated)) as PageDoc
      const children = outsideChildren(edited, l)
      const prefix = l === 'nl' ? 'One-pager en ' : 'One-pager and '
      const careIndex = children.findIndex((n) => n.text === 'Care' && n.format === 1)
      expect((children[careIndex - 1].text as string) === prefix, l).toBe(true)
      children.splice(careIndex - 1, 1)
      children[children.length - 1].text = `${children[children.length - 1].text as string} Extra zin.`
      const down = run('prijzen', l, edited, 'down')
      expect(down.log.conflicts.length, l).toBeGreaterThan(0)
      expect(down.log.conflicts.join(' '), l).toContain('outside-work answer no longer matches the snapshot')
    }
    // Runner: nothing is written for the hand-edited prijzen nl draft.
    const state = pagesForRunner()
    const migrated = run('prijzen', 'nl', doc('prijzen', 'nl')).out
    const edited = structuredClone(migrated)
    const children = outsideChildren(edited, 'nl')
    const careIndex = children.findIndex((n) => n.text === 'Care' && n.format === 1)
    children.splice(careIndex - 1, 1)
    children[children.length - 1].text = `${children[children.length - 1].text as string} Extra zin.`
    state[0].draft.nl = edited
    state[0].published.nl = doc('prijzen', 'nl')
    const before = structuredClone(state[0].draft.nl)
    const { payload } = pagesFakePayload(state)
    const report = await runPricelistV2Content({ payload, direction: 'down' })
    expect(report.skipped.some((x) => x.startsWith('prijzen.nl'))).toBe(true)
    expect(report.written.some((x) => x.startsWith('prijzen.nl'))).toBe(false)
    expect(sameValue(state[0].draft.nl, before)).toBe(true)
  })

  it('Bugbot Medium 4860182091: down skips when the published prijzen page is migrated with the outside-work answer hand-edited later and the draft is migrated plus a meta.title edit', async () => {
    for (const l of LOCALES) {
      const migrated = run('prijzen', l, doc('prijzen', l)).out
      // Published = migrated, then the outside-work answer was edited by hand.
      const published = structuredClone(migrated)
      const children = outsideChildren(published, l)
      children[children.length - 1].text = `${children[children.length - 1].text} Extra zin.`
      // Latest draft = migrated plus a meta.title edit.
      const draft = structuredClone(migrated)
      const title = draft.meta.title
      if (typeof title !== 'string') throw new Error('meta.title is not a string')
      draft.meta.title = `${title} (redactie)`

      const state = pagesForRunner()
      const page = state[0]
      expect(page.slug).toBe('prijzen')
      page.published[l] = published
      page.draft[l] = draft
      const before = structuredClone(draft)
      const { payload } = pagesFakePayload(state)
      const report = await runPricelistV2Content({ payload, direction: 'down' })
      expect(report.written.some((x) => x.startsWith(`prijzen.${l}`)), l).toBe(false)
      expect(
        report.skipped.some(
          (x) => x.startsWith(`prijzen.${l}`) && x.includes('already holds the migrated text'),
        ),
        `${l}: ${report.skipped.join(' | ')}`,
      ).toBe(true)
      expect(sameValue(page.draft[l], before), l).toBe(true)
      expect(sameValue(page.published[l], published), l).toBe(true)
    }
  })

  it('is idempotent, reversible, and conflicts on a page edited since the snapshot', () => {
    for (const slug of SLUGS)
      for (const l of LOCALES) {
        const { out } = run(slug, l, doc(slug, l))
        const again = run(slug, l, out)
        expect(again.log.applied, `${slug}.${l}`).toEqual([])
        expect(again.log.conflicts).toEqual([])
        const down = run(slug, l, out, 'down')
        expect(down.log.conflicts).toEqual([])
        expect(sameValue(down.out, doc(slug, l)), `${slug}.${l} down`).toBe(true)
      }
    const edited = doc('prijzen', 'nl')
    card(edited, 'nl', 4).price = 'vanaf €599'
    expect(run('prijzen', 'nl', edited).log.conflicts.length).toBeGreaterThan(0)
  })
})

describe('migration 20261209_140000_pricelist_v2_content (fake Payload)', () => {

  it('writes six drafts, never publishes, and a second run writes nothing', async () => {
    const state = pagesForRunner()
    const { payload, update } = pagesFakePayload(state)
    const report = await runPricelistV2Content({ payload, direction: 'up' })
    expect(report.written).toHaveLength(6)
    expect(report.skipped).toEqual([])
    for (const call of update.mock.calls) {
      const arg = call[0] as unknown as { draft: boolean; data: { _status: string } }
      expect(arg.draft).toBe(true)
      expect(arg.data._status).toBe('draft')
    }
    expect(sameValue(state[0].published.nl, doc('prijzen', 'nl'))).toBe(true)
    expect((await runPricelistV2Content({ payload, direction: 'up' })).written).toEqual([])
  })

  it('only plans prijzen, platform and website', () => {
    expect([...new Set(PRICELIST_V2_PLANS.map((p) => p.slug))]).toEqual([
      'prijzen',
      'platform',
      'website',
    ])
  })

  it('is registered after the contest prize migration, with a snapshot', () => {
    const index = readFileSync('src/migrations/index.ts', 'utf8')
    const names = [...index.matchAll(/name: '([^']+)'/g)].map((m) => m[1])
    expect(names.indexOf('20261209_140000_pricelist_v2_content')).toBe(
      names.indexOf('20261209_130000_contest_prize_care') + 1,
    )
    expect(readFileSync('src/migrations/20261209_140000_pricelist_v2_content.json', 'utf8')).toBe(
      readFileSync('src/migrations/20261207_190000_editor_drafts.json', 'utf8'),
    )
  })
})
