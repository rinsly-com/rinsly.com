import { describe, expect, it } from 'vitest'

import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import { emailDomainMismatch } from '../../src/lib/contestEmailDomain'
import { GOLIVE_ADDED, GOLIVE_SWAPS } from './helpers/contestGoLiveCopy'

// Lawyer go-live fix list of 15 Dec 2026 (G1: seed mirror of G5 to G12).
const seedText = JSON.stringify(CONTEST_SEED_COPY)
const escaped = (s: string) => JSON.stringify(s).slice(1, -1)

describe('contest seed carries the go-live copy (Lawyer G5 to G12)', () => {
  it('has every new text, verbatim', () => {
    for (const sw of GOLIVE_SWAPS) expect(seedText.includes(escaped(sw.to)), sw.to.slice(0, 60)).toBe(true)
    for (const p of GOLIVE_ADDED) expect(seedText.includes(escaped(p)), p.slice(0, 60)).toBe(true)
  })

  it('has none of the replaced old texts', () => {
    for (const sw of GOLIVE_SWAPS) expect(seedText.includes(escaped(sw.from)), sw.from.slice(0, 60)).toBe(false)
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
    expect(seedText).toContain("Winnaar van de prijsvraag 'Ouderwetste bedrijfswebsite': [bedrijfsnaam], [website].")
    expect(seedText).toContain("Winner of the contest 'Most old-fashioned business website': [business name], [website].")
    expect(seedText).toContain('**Medewerking aan extra publiciteit is vrijwillig.**')
    expect(seedText).toContain('**Cooperation with extra publicity is voluntary.**')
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
