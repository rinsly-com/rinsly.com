// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { CHECK_COPY } from '../../src/components/check/checkCopy'
import { buildCheckPreviewModel } from '../../src/lib/checkPreview'
import { NICHE_PAGES } from '../../src/lib/contentRefactor/nichePagesCopy'
import { buildNichePage } from '../../src/lib/contentRefactor/nichePages'
import { editPhase1Page } from '../../src/lib/contentRefactor/phase1LegalG5'
import { decideRestore } from '../../src/lib/contentRefactor/restoreEnVoorOntwerpstudios'

const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')
const configurator = readFileSync(
  new URL('../../src/components/custom/product/PricingConfigurator.tsx', import.meta.url),
  'utf8',
)

describe('copy corrections 29 Dec 2026: code items 30-32', () => {
  it('labels the pricing design option as an own design and keeps the internal figma value', () => {
    expect(configurator).toContain("figma: 'Ik heb een eigen ontwerp'")
    expect(configurator).toContain("figma: 'I have my own design'")
    expect(configurator).not.toContain('Ik heb een Figma-ontwerp')
    expect(configurator).not.toContain("figma: 'I have Figma'")
    expect(configurator).toContain("value: 'figma'")
  })

  it('uses the approved formal /check feature cards', () => {
    const nl = buildCheckPreviewModel({ normalizedUrl: null, detected: null, locale: 'nl' })
    const en = buildCheckPreviewModel({ normalizedUrl: null, detected: null, locale: 'en' })
    expect(nl.platformFeatures.map((f) => [f.id, f.title, f.detail])).toEqual([
      ['edge', 'Een website die snel laadt', 'Uw pagina’s laden snel voor bezoekers, waar ze ook zijn.'],
      ['cms', 'Uw eigen overzichtelijke beheerscherm', 'U past zelf teksten en afbeeldingen aan. Wij zorgen voor het onderhoud.'],
      ['backups', 'Kopieën van uw inhoud en foto’s', 'We kunnen de inhoud van uw website terugzetten naar een eerder moment. Uw foto’s en bestanden kopiëren we elke nacht.'],
      ['staging', 'Een eigen testomgeving (vanaf Care)', 'U bekijkt en keurt wijzigingen eerst rustig goed op een aparte testomgeving voordat iets live gaat.'],
    ])
    expect(en.platformFeatures.map((f) => [f.id, f.title, f.detail])).toEqual([
      ['edge', 'A website that loads quickly', 'Your pages load quickly for visitors, wherever they are.'],
      ['cms', 'Your own clear dashboard', 'You edit text and images yourself. We take care of the maintenance.'],
      ['backups', 'Copies of your content and photos', 'We can restore your website’s content to an earlier moment. We copy your photos and files every night.'],
      ['staging', 'Your own test environment (from Care)', 'Review and approve every update on a private test environment before anything goes live.'],
    ])
    expect(nl.platformFeatures.map((f) => f.title + ' ' + f.detail).join(' ')).not.toMatch(/\b(je|jouw)\b/i)
  })

  it('uses the approved formal /check preview card bodies', () => {
    expect(CHECK_COPY.nl.preview.mockupCardLabels[1].body).toBe('U past teksten zelf aan via een overzichtelijk beheerscherm.')
    expect(CHECK_COPY.nl.preview.mockupCardLabels[2].body).toBe('Elke nacht een kopie van uw foto’s; inhoud kunt u terugzetten.')
    expect(CHECK_COPY.en.preview.mockupCardLabels[1].body).toBe('Edit text and images yourself in a clear dashboard.')
    expect(CHECK_COPY.en.preview.mockupCardLabels[2].body).toBe('Your photos are copied every night; you can restore your content.')
  })
})

describe('copy corrections 29 Dec 2026: seed and niche sources', () => {
  it('removes the Op maat bullet from the seed pricing tiers', () => {
    expect(seed).not.toContain('Alles uit Growth')
    expect(seed).not.toContain('Everything in Growth')
  })

  it('adds the approved pricing FAQ rows 17-19 to the seed', () => {
    expect(seed).toContain("'Wat zit er in je hosting?'")
    expect(seed).toContain("'What is included in your hosting?'")
    expect(seed).toContain("'Hoe lang zit je vast aan je abonnement?'")
    expect(seed).toContain("'How long is your subscription commitment?'")
    expect(seed).toContain("'Wat als je eerder stopt met het abonnement van 36 maanden?'")
    expect(seed).toContain("'What if you stop your 36-month subscription early?'")
  })

  it('syncs approved partner, platform, website and about wording in the seed', () => {
    expect(seed).toContain("'Wat verdien ik als partner?'")
    expect(seed).toContain("'Al onze websites draaien op dezelfde software voor één maandbedrag'")
    expect(seed).toContain("'Een eigen beheerscherm om je website aan te passen'")
    expect(seed).toContain('De kosten van één gewone domeinnaam voor je website zitten in je hosting.')
  })

  it('syncs niche source copy and drops the webshop sentences', () => {
    const text = JSON.stringify(NICHE_PAGES)
    expect(text.toLowerCase()).not.toContain('webshop')
    expect(text).not.toContain('€2.500')
    expect(text).not.toContain('€2,500')
    const cultuur = NICHE_PAGES.find((p) => p.key === 'cultuur')
    expect(cultuur?.copy.nl.cards[2]?.description).toContain('Kies je voor minimaal 36 maanden hosting, dan betaal je €0 voor de bouw.')
    expect(cultuur?.copy.en.faq[0]?.a).toContain('If you choose hosting for at least 36 months, you pay €0 for the build.')
  })

  it('does not let later exact-match migrations rewrite a fresh niche page', () => {
    for (const def of NICHE_PAGES) {
      for (const locale of ['nl', 'en'] as const) {
        const page = buildNichePage(def, locale)
        const doc = { title: page.title, layout: page.layout, meta: page.meta }
        const { doc: next, edit } = editPhase1Page(def.slug, locale, doc)
        expect(edit.changed, def.slug + ' ' + locale).toBe(false)
        expect(JSON.stringify(next.layout)).toBe(JSON.stringify(doc.layout))
      }
    }
    const studios = NICHE_PAGES.find((p) => p.key === 'ontwerpstudios')
    if (!studios) throw new Error('missing ontwerpstudios')
    const en = buildNichePage(studios, 'en')
    expect(decideRestore({ title: en.title, layout: en.layout, meta: en.meta })).toBe('skip')
  })
})
