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
    expect(partnerProgrammeCopy('nl').hero.intro).toContain('Eigen branding is toegestaan')
    expect(partnerProgrammeCopy('en').hero.intro).toContain('Your own branding is allowed')
    expect(partnerProgrammeCopy('nl').hero.intro).toContain('hosting bij Rinsly')
    expect(partnerProgrammeCopy('en').hero.intro).toContain('hosting at Rinsly')
  })

  it('publishes the v3.3 ladder: base 10%, first line +10%, sales +10%, volume +5% from five clients, max 35%', () => {
    for (const locale of ['nl', 'en'] as const) {
      const copy = partnerProgrammeCopy(locale)
      expect(copy.ladder.rungs.map((rung) => rung.id)).toEqual(['base', 'firstLine', 'sales', 'volume'])
      expect(copy.ladder.rungs.map((rung) => rung.pct)).toEqual([10, 10, 10, 5])
      expect(copy.ladder.rungs.map((rung) => rung.title)).toEqual(
        locale === 'nl' ? ['Basis', 'Eerste lijn', 'Verkoop', 'Volume'] : ['Base', 'First line', 'Sales', 'Volume'],
      )
      const blob = JSON.stringify(copy)
      expect(blob).not.toMatch(/(^|[^0-9])0%|€1\.000|€5\.000|€25\.000|[Ee]xclusiv|[Rr]elatiebeheer|[Rr]elationship management/)
      expect(blob).toContain(locale === 'nl' ? 'van 10% tot 35%' : 'from 10% to 35%')
      expect(blob).toContain(locale === 'nl' ? 'De ladder, van 10% tot 35%' : 'The ladder, from 10% to 35%')
      expect(blob).toContain(locale === 'nl' ? '€31,96' : '€31.96')
      expect(blob).not.toContain('—')
      expect(blob).not.toContain('hostingcontract')
      expect(blob).not.toContain('binnen een week')
      expect(blob).not.toContain('partnerportaal')
    }

    const nl = partnerProgrammeCopy('nl').rules.paragraphs.join('\n')
    const en = partnerProgrammeCopy('en').rules.paragraphs.join('\n')
    expect(nl).toContain('De basis is 10% van de doorlopende abonnementsomzet exclusief btw')
    expect(nl).toContain('na aftrek van de kosten van de betaaldienstverlener')
    expect(nl).toContain('Eenmalige bouwkosten, meerwerk en uitkoopbedragen vallen buiten het aandeel')
    expect(nl).toContain('Volume telt vanaf vijf betalende toegeschreven eindklanten.')
    expect(en).toContain('The base is 10% of recurring subscription revenue excl. VAT')
    expect(en).toContain('after payment-provider fees')
    expect(en).toContain('One-off build fees, extra work and buy-outs fall outside the share')
    expect(en).toContain('Volume counts from five paying attributed end clients.')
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

describe('Phase 1 audit seed fixes (24 Dec 2026)', () => {
  const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')

  it('drops "Doorverkoop" from the /partnerprogramma reselling FAQ (SM-C03 / B-05)', () => {
    expect(seed).toContain("'Ja. Je mag je eigen naam en branding gebruiken. Rinsly factureert de eindklant.'")
    expect(seed).toContain("'Yes. You can use your own name and branding. Rinsly invoices the end client.'")
    expect(seed).not.toContain('Doorverkoop en eigen branding zijn toegestaan, en je mag')
    expect(seed).not.toContain('Reselling and your own branding are allowed, and you may')
  })

  it('seeds the 10% base in the /partnerprogramma FAQ "Wat kost het mij?" (SM-C06)', () => {
    expect(seed).toContain("'De basis van het aandeel is 10%. Eenmalige bouwkosten en meerwerk worden niet gedeeld.'")
    expect(seed).toContain("'The base of the share is 10%. One-off build fees and extra work are not shared.'")
    expect(seed).not.toMatch(/aandeel is 0%|share is 0%/)
  })

  it('seeds the pricelist v2 Care and Growth prices (SM-C10)', () => {
    expect(seed).toContain("price: t(locale, '€39,95', '€39.95')")
    expect(seed).toContain("'of €439,45 per jaar (1 maand gratis)', 'or €439.45 per year (1 month free)'")
    expect(seed).toContain("price: t(locale, '€99,95', '€99.95')")
    expect(seed).toContain("'of €1.099,45 per jaar (1 maand gratis)', 'or €1,099.45 per year (1 month free)'")
    expect(seed).not.toMatch(/€49'|€539|€249'|€2\.490|2 maanden gratis|2 months free/)
  })

  it('keeps the /prijzen seed hero and pricing intro consistent with the Care and Growth prices', () => {
    expect(seed).toContain('Care: 36 × €39,95 = €1.438,20 aan hostingkosten')
    expect(seed).toContain('Care: 36 × €39.95 = €1,438.20 in hosting fees')
    expect(seed).not.toMatch(/36 × €49|€1\.764|€1,764/)
    expect(seed).toContain('bij jaarbetaling krijgt u een maand korting. Alle prijzen')
    expect(seed).toContain('paying yearly gets you a month free. All prices')
    expect(seed).not.toMatch(/bij Growth twee|two on Growth/)
  })

  it('drops "Doorverkoop" / "Reselling" from the seeded partner programme copy (B-05)', () => {
    for (const locale of ['nl', 'en'] as const) {
      const blob = JSON.stringify(partnerProgrammeCopy(locale))
      expect(blob).not.toMatch(/Doorverkoop|[Rr]eselling|own branding are allowed/)
    }
    expect(partnerProgrammeCopy('nl').hero.intro).toContain('Eigen branding is toegestaan. Rinsly factureert de eindklant')
    expect(partnerProgrammeCopy('en').hero.intro).toContain('Your own branding is allowed. Rinsly invoices the end client')
  })

  it('the /prijzen seed intro no longer offers a studio-invoiced price', () => {
    expect(seed).not.toMatch(/factureert een ontwerpstudio u zelf|design studio invoices you/)
    expect(seed).toContain('Dit is de prijs die u bij Rinsly betaalt.')
    expect(seed).toContain('This is what you pay Rinsly.')
  })

  it('drops "of gefactureerd" from the /platform ownership FAQ seed (SM-M03)', () => {
    expect(seed).toContain('Heeft een ontwerpstudio de site ontworpen, dan verandert dat niets')
    expect(seed).toContain('If a design studio designed the site, that changes nothing')
    expect(seed).not.toMatch(/ontworpen of gefactureerd|designed or invoiced/)
  })

  it('seeds no phone contact item (SM-C08)', () => {
    expect(seed).not.toContain("kind: 'phone'")
    expect(seed).not.toContain('24118912')
  })
})
