import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * The pricing page leads with the "no build fee on 36 months of hosting" route
 * (Legal-safe wording, 27 Nov 2026: no "gratis", no "afkoop") and keeps the
 * paid build as the later, secondary route, using blocks that already exist.
 * Figures: 36 months minimum; or from €500. Monthly billing is cancellable
 * monthly with one month's notice; yearly billing is a one-year term.
 */
const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')

function prijzenLayoutSource(): string {
  const start = seed.indexOf('const prijzenLayout')
  const end = seed.indexOf('/* -------------------------------- /website')
  if (start < 0 || end < start) throw new Error('prijzenLayout slice not found')
  return seed.slice(start, end)
}

describe('pricing page build routes', () => {
  const layout = prijzenLayoutSource()
  const tiers = layout.indexOf("blockType: 'pricing'")

  it('puts the no-build-fee route before the paid alternative, and both before the plans', () => {
    const free = layout.indexOf("t(locale, 'Geen bouwkosten bij 36 maanden hosting', 'No build fee on 36 months of hosting')")
    const paid = layout.indexOf('betaal de bouw: vanaf €500')

    expect(free).toBeGreaterThan(-1)
    expect(paid).toBeGreaterThan(free)
    expect(paid).toBeLessThan(tiers)
    expect(layout.indexOf('Kiest u een hostingabonnement')).toBeLessThan(paid)
    expect(layout).not.toContain('buildRoutes')
  })

  it('states the build terms from the commercial table', () => {
    expect(layout).toContain('Route 1: geen bouwkosten bij 36 maanden hosting¹.')
    expect(layout).toContain('Route 1: no build fee on 36 months of hosting¹.')
    expect(layout).toContain('Daarna is het abonnement bij maandelijkse facturatie maandelijks opzegbaar, met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd.')
    expect(layout).toContain('Alleen voor zakelijke opdrachtgevers.')
    expect(layout).toContain('from €500')
    expect(layout).toContain('daarna bij maandelijkse facturatie doorlopend en maandelijks opzegbaar met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd.')
    expect(layout).toContain('then, if billed monthly, ongoing and cancellable monthly with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal.')
    expect(layout).toContain('Alle prijzen exclusief 21% btw.')
    expect(layout).toContain('All prices exclude 21% VAT.')
  })

  it('keeps the paid route on the quieter note, not a new block', () => {
    const note = layout.indexOf("blockType: 'note'")
    expect(note).toBeGreaterThan(-1)
    expect(note).toBeLessThan(tiers)
    expect(layout.slice(note, tiers)).toContain('betaal de bouw: vanaf €500')
    expect(layout).toContain('voor een bedrijfs- of brochuresite binnen de pakketgrenzen')
    expect(layout).toContain('business or brochure site within the plan limits')
    expect(layout).toContain('gespreid worden over het eerste jaar')
    expect(layout).toContain('spread over the first year')

    const lock = layout.indexOf('Zit ik ergens aan vast?')
    const lockIn = layout.slice(lock, lock + 3500)
    expect(lockIn.indexOf('dan betaalt u een uitstapbedrag')).toBeLessThan(
      lockIn.indexOf('Betaalt u de bouw'),
    )
    expect(lockIn.indexOf('you pay an exit amount')).toBeLessThan(
      lockIn.indexOf('If you pay for the build'),
    )
  })
})
