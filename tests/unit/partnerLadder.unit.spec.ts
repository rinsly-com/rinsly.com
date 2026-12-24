import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  LADDER_V33,
  partnerRateV33,
  DUTY_PCT,
  EXAMPLE_PARTNER_PCT,
  EXAMPLE_PLAN_MONTHLY_CENTS,
  EXAMPLE_PLAN_NAME,
  EXAMPLE_RINSLY_KEEPS_CENTS,
  PARTNER_BASE_PCT,
  PARTNER_MAX_PCT,
  VOLUME_STEP_PCT,
  VOLUME_THRESHOLDS_EUR,
  partnerProgrammeCopy,
  partnerRatePct,
  volumeLevels,
} from '../../src/lib/partnerLadder'

const none = { exclusive: false, relation: false, marketing: false }
const all = { exclusive: true, relation: true, marketing: true }

describe('partner ladder numbers', () => {
  it('is 0% at the base and 35% at the top, with +5% on each cumulative volume level', () => {
    expect(PARTNER_BASE_PCT).toBe(0)
    expect(PARTNER_MAX_PCT).toBe(35)
    expect(VOLUME_STEP_PCT).toBe(5)
    expect(VOLUME_THRESHOLDS_EUR).toEqual([1_000, 5_000, 25_000])
    expect(DUTY_PCT).toEqual({ exclusive: 10, relation: 5, marketing: 5 })
    expect(
      DUTY_PCT.exclusive +
        DUTY_PCT.relation +
        DUTY_PCT.marketing +
        VOLUME_THRESHOLDS_EUR.length * VOLUME_STEP_PCT,
    ).toBe(PARTNER_MAX_PCT)

    // Thresholds are exclusive: sitting on the number has not reached the level.
    expect(volumeLevels(1_000)).toBe(0)
    expect(volumeLevels(1_001)).toBe(1)
    expect(volumeLevels(5_000)).toBe(1)
    expect(volumeLevels(5_001)).toBe(2)
    expect(volumeLevels(25_000)).toBe(2)
    expect(volumeLevels(25_001)).toBe(3)

    expect(partnerRatePct(none, 0)).toBe(0)
    expect(partnerRatePct(none, 25_001)).toBe(15)
    expect(partnerRatePct({ exclusive: true, relation: true, marketing: false }, 0)).toBe(15)
    expect(partnerRatePct(all, 25_001)).toBe(35)
  })

  it('keeps the worked 20% example at €31,96 of a €39,95 Care subscription (pricelist v2)', () => {
    expect(EXAMPLE_PARTNER_PCT).toBe(20)
    expect(EXAMPLE_PLAN_NAME).toBe('Care')
    expect(EXAMPLE_PLAN_MONTHLY_CENTS).toBe(3995)
    // 3995 cents * 80%, so the published €31,96 is the 20% case with no rounding.
    expect((EXAMPLE_PLAN_MONTHLY_CENTS * (100 - EXAMPLE_PARTNER_PCT)) / 100).toBe(EXAMPLE_RINSLY_KEEPS_CENTS)
    expect(JSON.stringify(partnerProgrammeCopy('nl'))).toContain('Rinsly houdt €31,96 over van een Care-abonnement van €39,95')
    expect(JSON.stringify(partnerProgrammeCopy('en'))).toContain('Rinsly keeps €31.96 of a €39.95 Care subscription')
  })
})

describe('partner programme copy', () => {
  it('headlines the design partnership without promising the partner an invoice', () => {
    expect(partnerProgrammeCopy('nl').hero.title).toBe('Jullie ontwerp, wij draaien de site.')
    expect(partnerProgrammeCopy('en').hero.title).toBe('Your design, we run the site.')
    expect(partnerProgrammeCopy('nl').hero.intro).toContain('Doorverkoop en eigen branding zijn toegestaan')
    expect(partnerProgrammeCopy('en').hero.intro).toContain('Reselling and your own branding are allowed')
    expect(partnerProgrammeCopy('nl').hero.intro).toContain('hosting bij Rinsly')
    expect(partnerProgrammeCopy('en').hero.intro).toContain('hosting at Rinsly')
  })

  it('publishes each volume rung as +5%, and the base as settled recurring revenue ex VAT', () => {
    for (const locale of ['nl', 'en'] as const) {
      const copy = partnerProgrammeCopy(locale)
      expect(copy.ladder.rungs.map((rung) => rung.pct)).toEqual([10, 5, 5, 5, 5, 5])
      expect(copy.ladder.rungs.filter((rung) => rung.kind === 'measured').map((rung) => rung.pct)).toEqual([
        5, 5, 5,
      ])
      const blob = JSON.stringify(copy)
      expect(blob).toContain('€1.000')
      expect(blob).toContain('€5.000')
      expect(blob).toContain('€25.000')
      expect(blob).toContain(locale === 'nl' ? '€31,96' : '€31.96')
      expect(blob).not.toContain('€5.000 +10%')
      expect(blob).not.toContain('€25.000 +15%')
      expect(blob).not.toContain('+15%, niet +5%')
      expect(blob).not.toContain('+15%, not +5%')
      expect(blob).not.toContain('—')
      expect(blob).not.toContain('hostingcontract')
      expect(blob).not.toContain('binnen een week')
      expect(blob).not.toContain('partnerportaal')
    }

    const nl = partnerProgrammeCopy('nl').rules.paragraphs.join('\n')
    const en = partnerProgrammeCopy('en').rules.paragraphs.join('\n')
    expect(nl).toContain('doorlopende abonnementsomzet exclusief btw, per factuur die betaald is')
    expect(nl).toContain('Eenmalige bouwkosten en meerwerk vallen buiten het aandeel')
    expect(nl).toContain('Een jaarplan telt als een twaalfde')
    expect(nl).toContain('één maand respijt')
    expect(en).toContain('recurring subscription revenue excluding VAT, per invoice settled')
    expect(en).toContain('One-off build fees and meerwerk fall outside the share')
    expect(en).toContain('A yearly plan counts as a twelfth')
    expect(en).toContain('one grace month')
  })

  it('is what the CMS seed writes onto /partnerprogramma', () => {
    const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')
    expect(seed).toContain('partnerProgrammeCopy')
    expect(seed).toContain("anchor: 'ladder'")
    expect(seed).toContain("slug: SLUG.partner")
    expect(seed).not.toContain('boven €5.000 +10%')
    expect(seed).not.toContain('above €5.000 +10%')
    expect(seed).not.toContain('partnerportaal')
    expect(seed).not.toContain('ongeveer €149')
    expect(seed).not.toContain('hostingcontract')
  })
})

describe('terms v3.3 art. 5 ladder (public calculator)', () => {
  it('has the v3.3 numbers: base 10, first line +10, sales +10, volume +5 from 5 clients, max 35', () => {
    expect(LADDER_V33).toEqual({ basePct: 10, firstLinePct: 10, salesPct: 10, volumePct: 5, volumeMinClients: 5, maxPct: 35 })
  })

  it('pays the 10% base on every attributed, paying site, with no rung ticked', () => {
    expect(partnerRateV33({ firstLine: false, sales: false }, 1).total).toBe(10)
  })

  it('adds first line and sales only while ticked', () => {
    expect(partnerRateV33({ firstLine: true, sales: false }, 2).total).toBe(20)
    expect(partnerRateV33({ firstLine: true, sales: true }, 2).total).toBe(30)
  })

  it('adds volume from five paying attributed clients, not four', () => {
    expect(partnerRateV33({ firstLine: false, sales: false }, 4).volume).toBe(0)
    expect(partnerRateV33({ firstLine: false, sales: false }, 5).volume).toBe(5)
  })

  it('tops out at 35% with every rung', () => {
    expect(partnerRateV33({ firstLine: true, sales: true }, 60)).toEqual({ base: 10, firstLine: 10, sales: 10, volume: 5, total: 35 })
  })

  it('pays nothing without a paying client', () => {
    expect(partnerRateV33({ firstLine: true, sales: true }, 0).total).toBe(0)
  })
})

describe('partner programme seed copy, single invoicing model', () => {
  const setupB =
    /Opzet [AB]|Setup [AB]|partner factureert de eigen|partner invoices their own|beide opzetten|both setups|factuurroute|invoice routes?|kiest wie|chooses who|zelf factureert|invoice the end client yourself|Factureer je zelf|If you invoice|eigen factuur|own invoice/i

  it.each(['nl', 'en'] as const)('partnerProgrammeCopy has no Setup B copy (%s)', (locale) => {
    const copy = partnerProgrammeCopy(locale)
    expect(JSON.stringify(copy)).not.toMatch(setupB)
    expect(JSON.stringify(copy.invoicing)).toContain(
      locale === 'nl' ? 'Rinsly factureert de eindklant altijd zelf.' : 'Rinsly always invoices the end client directly.',
    )
    expect(copy.asideFigma).toContain(locale === 'nl' ? 'tool is aan jullie' : 'tool is up to you')
    const handover = JSON.stringify(copy.invoicing)
    expect(handover).not.toMatch(/facturatie en de supportlijn|invoicing and the support line/)
    expect(handover).toContain(
      locale === 'nl'
        ? 'Rinsly neemt dan de supportlijn over; de facturatie blijft bij Rinsly, zoals daarvoor.'
        : 'Rinsly then picks up the support line; invoicing stays with Rinsly, as before.',
    )
  })

  it('the /partnerprogramma diagram caption and reselling FAQ in the seed describe only direct invoicing', () => {
    const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')
    expect(seed).not.toMatch(setupB)
    expect(seed).toContain(
      'Rinsly factureert de eindklant de lijstprijs en betaalt de commissie uit zodra die factuur betaald is. De overeenkomst loopt tussen Rinsly en de eindklant.',
    )
    expect(seed).toContain(
      'Rinsly invoices the end client at list and pays the commission once that invoice is settled. The agreement runs between Rinsly and the end client.',
    )
  })
})
