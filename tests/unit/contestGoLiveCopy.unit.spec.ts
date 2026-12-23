import { describe, expect, it } from 'vitest'

import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import { emailDomainMismatch } from '../../src/lib/contestEmailDomain'
import { GOLIVE_ADDED, GOLIVE_G11_SUPERSEDED, GOLIVE_SWAPS } from './helpers/contestGoLiveCopy'

// Lawyer go-live fix list of 15 Dec 2026 (G1: seed mirror of G5 to G12).
const seedText = JSON.stringify(CONTEST_SEED_COPY)
const escaped = (s: string) => JSON.stringify(s).slice(1, -1)

describe('contest seed carries the go-live copy (Lawyer G5 to G12)', () => {
  it('has every new text, verbatim', () => {
    for (const sw of GOLIVE_SWAPS)
      expect(seedText.includes(escaped(sw.to)), sw.to.slice(0, 60)).toBe(true)
    for (const p of GOLIVE_ADDED) expect(seedText.includes(escaped(p)), p.slice(0, 60)).toBe(true)
  })

  it('has none of the replaced old texts', () => {
    for (const sw of GOLIVE_SWAPS)
      expect(seedText.includes(escaped(sw.from)), sw.from.slice(0, 60)).toBe(false)
  })

  it('has no old publicity wording left (exacte tekst, bevoegd, openingsdatum, 12 januari)', () => {
    const copy = seedText
    for (const old of [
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
      '12 januari',
      '12 January',
    ]) {
      expect(copy.includes(old), old).toBe(false)
    }
  })

  it('keeps the template brackets and the bold lead-ins of the standard sentence and the extra-publicity paragraph', () => {
    expect(seedText).toContain(
      "Winnaar van de prijsvraag 'Ouderwetste bedrijfswebsite': [bedrijfsnaam], [website].",
    )
    expect(seedText).toContain(
      "Winner of the contest 'Most old-fashioned business website': [business name], [website].",
    )
    expect(seedText).toContain('**Medewerking aan extra publiciteit is vrijwillig.**')
    expect(seedText).toContain('**Cooperation with extra publicity is voluntary.**')
  })
})

describe('contest seed carries the closed-state copy (Lawyer K5 to K9, entries stay closed)', () => {
  const landing = (l: 'nl' | 'en') => CONTEST_SEED_COPY.landing[l]

  it('K6: the form lead says entries open soon, with no #inzending link, and G11 is not in the seed', () => {
    expect(landing('nl').formLead).toBe(
      'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees alvast de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy).',
    )
    expect(landing('en').formLead).toBe(
      'Entries open soon. We will announce the opening on this page. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) in the meantime.',
    )
    for (const sw of GOLIVE_G11_SUPERSEDED) expect(seedText.includes(escaped(sw.to))).toBe(false)
  })

  it('K5: messages.notYetOpen says entries open soon; messages.closed is unchanged', () => {
    expect(landing('nl').form.messages.notYetOpen).toBe(
      'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees ondertussen de actievoorwaarden.',
    )
    expect(landing('en').form.messages.notYetOpen).toBe(
      'Entries open soon. We will announce the opening on this page. Read the contest terms in the meantime.',
    )
    expect(landing('nl').form.messages.closed).toBe(
      'De inschrijving is gesloten. Nieuwe inzendingen worden niet meer in behandeling genomen.',
    )
    expect(landing('en').form.messages.closed).toBe(
      'Entries are closed. New entries are no longer accepted.',
    )
  })

  it('K7 to K9: the opening is "the moment we open entries", nothing is "the publication of the page"', () => {
    for (const t of [
      'Inzendingen open: vanaf het moment dat wij de inschrijving op deze pagina openen',
      'Entries open: from the moment we open entries on this page',
      'Inzendingen open: vanaf het moment dat wij de inschrijving op de pagina van deze prijsvraag openen',
      'Entries open: from the moment we open entries on this contest’s page',
      'Wijzigingen na de start van de inschrijving zijn niet nadelig voor deelnemers.',
      'Changes after entries open are not to the disadvantage of entrants.',
    ])
      expect(seedText.includes(escaped(t)), t).toBe(true)
    for (const old of [
      'de publicatie van',
      'the publication of',
      'Wijzigingen na de opening',
      'Changes after opening',
    ])
      expect(seedText.includes(old), old).toBe(false)
  })

  it('Lawyer NO CHANGE list: G10 "bij de start van de inschrijving", the dates and the heroCta key stay', () => {
    expect(seedText).toContain(
      'bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand',
    )
    expect(seedText).toContain('maandag 12 april 2027, 17:00')
    expect(seedText).not.toMatch(/12 januari|12 January/)
    expect(landing('nl').heroCta).toBe(
      'Doe mee met het formulier hieronder. Lees eerst de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden).',
    )
  })
})

describe('contest e-mail domain comparison matches the terms (Lawyer G12 code condition)', () => {
  it('flags a differing domain and a general address, and does not flag the own domain', () => {
    expect(emailDomainMismatch('jan@bakker.nl', 'https://www.bakker.nl')).toBe(false)
    expect(emailDomainMismatch('jan@mail.bakker.nl', 'bakker.nl')).toBe(false)
    expect(emailDomainMismatch('jan@other.nl', 'https://bakker.nl')).toBe(true)
    expect(emailDomainMismatch('jan@gmail.com', 'https://gmail.com')).toBe(true)
    expect(emailDomainMismatch('jan@outlook.com', 'https://bakker.nl')).toBe(true)
  })

  it('returns one boolean from strings only (no promise, no lookup)', () => {
    const out = emailDomainMismatch('jan@bakker.nl', 'https://bakker.nl')
    expect(typeof out).toBe('boolean')
  })
})
