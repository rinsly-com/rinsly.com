import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * BD-18: Yaron 1 Dec 18:50 Amsterdam, "yes, one PR with the terms rollout".
 * Name/eenmanszaak removals follow Lawyer memo
 * /workspace/legal/name-and-insurance-2026-12-01.md §1.f verbatim.
 * Art. 9 and 10 follow site-claims-check.md §9.2–§9.3 verbatim
 * (Yaron approved §7.6 on 27 Nov 2026).
 */
const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')

describe('AV name line and art. 9/10 seed (Lawyer verbatim)', () => {
  it('drops the personal name and eenmanszaak from AV art. 1, Over ons and both privacy pages', () => {
    expect(seed).toContain(
      '**Rinsly:** Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, gebruiker van deze algemene voorwaarden.',
    )
    expect(seed).toContain(
      '**Rinsly:** Rinsly, Kazernestraat 6, 3441 BB Woerden, the Netherlands, KvK 85578835, user of these terms.',
    )
    expect(seed).not.toContain('de eenmanszaak Rinsly (Yaron Schaeffer)')
    expect(seed).not.toContain('the sole proprietorship Rinsly (Yaron Schaeffer)')

    expect(seed).toContain("'Rinsly, webontwikkeling & hosting.'")
    expect(seed).toContain("'Rinsly, web development & hosting.'")
    expect(seed).not.toContain('Rinsly: Rinse Yaron Schaeffer, webontwikkeling & hosting. Gevestigd in Woerden.')
    expect(seed).not.toContain(
      'Rinsly: Rinse Yaron Schaeffer, web development & hosting. Based in Woerden, the Netherlands.',
    )

    expect(seed).toContain(
      'Rinsly, Kazernestraat 6, 3441 BB Woerden. KvK 85578835. E-mail: contact@rinsly.com. Rinsly is de verwerkingsverantwoordelijke voor de in deze verklaring beschreven verwerkingen van persoonsgegevens.',
    )
    expect(seed).toContain(
      'Rinsly, Kazernestraat 6, 3441 BB Woerden, the Netherlands. Chamber of Commerce (KvK) 85578835. Email: contact@rinsly.com. Rinsly is the controller for the processing of personal data described in this policy.',
    )
    expect(seed).not.toContain('Rinsly (Yaron Schaeffer), Kazernestraat 6, 3441 BB Woerden. KvK 85578835. E-mail:')
    expect(seed).not.toContain(
      'Rinsly (Yaron Schaeffer), Kazernestraat 6, 3441 BB Woerden, the Netherlands. Chamber of Commerce',
    )
  })

  it('names the owner of Rinsly, not a person, in the art. 7 absence notice, and keeps the measured-company eenmanszaak line', () => {
    expect(seed).toContain(
      'Afwezigheid van de eigenaar van Rinsly wordt vooraf aangekondigd, zoals bij vakantie, enkele dagen van tevoren. Waar nodig wordt een geschikte vervanger aangesteld.',
    )
    expect(seed).toContain(
      'Absences of the owner of Rinsly are announced in advance, as with a holiday, a few days ahead. Where needed, a suitable replacement is appointed.',
    )
    expect(seed).toContain('bij een eenmanszaak of zzp')
  })

  it('pins Lawyer art. 9 and 10 verbatim, including the new art. 10 heading and the date line', () => {
    expect(seed).toContain("{ p: 'Laatst bijgewerkt: 1 december 2026.' }")
    expect(seed).toContain("{ p: 'Last updated: 1 December 2026.' }")
    expect(seed).not.toContain("{ p: 'Laatst bijgewerkt: 29 oktober 2026.' }")
    expect(seed).not.toContain("{ p: 'Last updated: 29 October 2026.' }")

    expect(seed).toContain("{ h: 'Artikel 9: Looptijd en opzegging' }")
    expect(seed).toContain("{ h: 'Article 9: Term and termination' }")
    expect(seed).toContain(
      'Is de website zonder eenmalige bouwkosten opgeleverd omdat opdrachtgever zich voor een minimumlooptijd heeft verbonden, dan geldt die minimumlooptijd van 36 maanden, tenzij de offerte uitdrukkelijk een andere termijn vermeldt. De minimumlooptijd gaat in op de startdatum die in de offerte staat. De offerte vermeldt ook de bouwwaarde. Na afloop van de minimumlooptijd loopt de overeenkomst door voor onbepaalde tijd en geldt lid 1.',
    )
    expect(seed).toContain(
      'Zegt opdrachtgever de overeenkomst op zodat zij eindigt vóór het einde van de minimumlooptijd, dan betaalt opdrachtgever een uitstapbedrag. Het uitstapbedrag is de bouwwaarde uit de offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de hostingvergoedingen voor die resterende maanden. Resterende maanden zijn de volledige en aangebroken maanden tussen de einddatum van de overeenkomst en het einde van de minimumlooptijd. Het uitstapbedrag is 14 dagen na factuurdatum verschuldigd en wordt gefactureerd bij de beëindiging.',
    )
    expect(seed).toContain(
      'Het uitstapbedrag is niet verschuldigd (a) als de overeenkomst eindigt door ontbinding op grond van lid 6 wegens een tekortkoming van Rinsly, en (b) als opdrachtgever opzegt op grond van artikel 4 lid 4 tegen de ingangsdatum van een verdergaande prijsverhoging.',
    )
    expect(seed).toContain(
      'Where the website was delivered without a one-off build fee because the client committed to a minimum term, that minimum term of 36 months applies, unless the quote expressly states another period. The minimum term starts on the start date stated in the quote. The quote also states the build value. After the minimum term the agreement continues for an indefinite period and paragraph 1 applies.',
    )
    expect(seed).toContain(
      'If the client terminates the agreement so that it ends before the end of the minimum term, the client pays an exit amount. The exit amount is the build value in the quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the hosting fees for those remaining months. Remaining months are the full and started months between the end date of the agreement and the end of the minimum term. The exit amount is due 14 days after the invoice date and is invoiced on termination.',
    )
    expect(seed).toContain(
      'The exit amount is not due (a) if the agreement ends by dissolution under paragraph 6 because of a breach by Rinsly, and (b) if the client terminates under article 4 paragraph 4, effective on the date of a further price increase.',
    )

    expect(seed).toContain("{ h: 'Artikel 10: Intellectueel eigendom en overdracht bij beëindiging' }")
    expect(seed).toContain("{ h: 'Article 10: Intellectual property and transfer on termination' }")
    expect(seed).not.toContain("{ h: 'Artikel 10: Intellectueel eigendom en eigendom' }")
    expect(seed).not.toContain("{ h: 'Article 10: Intellectual property and ownership' }")
    expect(seed).toContain(
      'De gegevens van opdrachtgever (de inhoud van de website en de bijbehorende data) blijven van opdrachtgever. Rinsly geeft deze bij beëindiging altijd mee, ook als er nog een betaling openstaat, in een gangbaar en machineleesbaar formaat.',
    )
    expect(seed).toContain(
      'Zodra opdrachtgever alle openstaande facturen heeft betaald en, bij beëindiging vóór het einde van de minimumlooptijd, ook het uitstapbedrag (artikel 9 lid 3), draagt Rinsly de website en de broncode over aan opdrachtgever. Rinsly draagt dan de auteursrechten over op het voor opdrachtgever gemaakte maatwerk (de specifieke code, inrichting en teksten van de website), met alle bevoegdheden daarvan, waaronder verveelvoudigen, openbaar maken, wijzigen en door derden laten hosten en onderhouden. Deze overdracht geschiedt onder de opschortende voorwaarde van die betaling. Partijen beschouwen dit artikel als de akte voor de levering als bedoeld in artikel 3:95 BW; Rinsly tekent op verzoek van opdrachtgever een afzonderlijke akte.',
    )
    expect(seed).toContain(
      "The client's data (the content of the website and the associated data) remain the client's. On termination Rinsly always hands them over, even if a payment is still outstanding, in a common, machine-readable format.",
    )
    expect(seed).toContain(
      "Once the client has paid all outstanding invoices and, on termination before the end of the minimum term, also the exit amount (article 9 paragraph 3), Rinsly transfers the website and the source code to the client. Rinsly then transfers the copyright in the work made for the client (the specific code, set-up and texts of the website), with all the powers it carries, including reproducing, making public, modifying and having third parties host and maintain it. This transfer is made under the suspensive condition of that payment. The parties regard this article as the deed of delivery within the meaning of article 3:95 of the Dutch Civil Code; at the client's request Rinsly signs a separate deed.",
    )
    // Old live lid 2 of art. 9 must be gone from the seed.
    expect(seed).not.toContain(
      'Tussentijdse opzegging is mogelijk via een afkoop, of opdrachtgever betaalt de resterende maanden van de minimumlooptijd van 36 maanden en behoudt de website.',
    )
    expect(seed).not.toContain(
      'Early termination is possible through a buy-out, or the client pays the remaining months of the 36-month term and keeps the website.',
    )
  })
})


describe('legal follow-ups of 29 Dec 2026 (Lawyer wording)', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

  it('names the owner of Rinsly in the /platform absence FAQ, NL and EN', () => {
    expect(seed).toContain(
      'Afwezigheid van de eigenaar van Rinsly wordt vooraf aangekondigd, zoals bij vakantie, enkele dagen van tevoren. Waar nodig wordt een geschikte vervanger aangesteld.',
    )
    expect(seed).toContain(
      'Absences of the owner of Rinsly are announced in advance, like a holiday, a few days ahead. Where needed, a suitable replacement is appointed.',
    )
    expect(seed).not.toContain('Afwezigheid van Yaron')
    expect(seed).not.toContain('Absences of Yaron Schaeffer')
  })

  it('dates the T&C and privacy statement 29 december 2026 / 29 December 2026, NL and EN', () => {
    expect(seed.split("{ p: 'Laatst bijgewerkt: 29 december 2026.' }")).toHaveLength(3)
    expect(seed.split("{ p: 'Last updated: 29 December 2026.' }")).toHaveLength(3)
    expect(seed).not.toContain('bijgewerkt: 24 december 2026.')
    expect(seed).not.toContain('Last updated: 24 December 2026.')
  })

  it('lists the /check follow-up name and telephone number in privacy section 2', () => {
    expect(seed).toContain(
      'Uw volledige IP-adres slaan we niet op. Vraagt u via de websitecheck om een persoonlijk voorstel, dan verwerken we ook uw naam en telefoonnummer, alleen om contact met u op te nemen over uw websitecheck.',
    )
    expect(seed).toContain(
      'We do not store your full IP address. If you ask for a personal proposal through the website check, we also process your name and telephone number, only to contact you about your website check.',
    )
  })

  it('matches the Lawyer opt-out sentence in privacy section 9', () => {
    expect(seed).toContain('naar contact@rinsly.com of antwoord op ons bericht.')
    expect(seed).toContain('to contact@rinsly.com or reply to our message.')
    expect(seed).not.toContain('contact@rinsly.com, of antwoord')
    expect(seed).not.toContain('contact@rinsly.com, or reply')
  })

  it('qualifies the paid-build hint in the pricing configurator by billing period', () => {
    const configurator = read('../../src/components/custom/product/PricingConfigurator.tsx')
    expect(configurator).toContain("buildPaidHint: 'Maandelijks opzegbaar bij maandbetaling'")
    expect(configurator).toContain("buildPaidHint: 'Cancel monthly if you pay monthly'")
    expect(configurator).not.toContain('opzegbaar na livegang')
    expect(configurator).not.toContain('cancelable after launch')
  })

  it('syncs the niche page source: yearly billing split and the live /voor-ontwerpstudios invoicing card', () => {
    const niche = read('../../src/lib/contentRefactor/nichePagesCopy.ts')
    expect(niche.split('bij jaarlijkse facturatie geldt een looptijd van één jaar')).toHaveLength(6)
    expect(niche.split('if billed yearly, the term is one year')).toHaveLength(6)
    expect(niche).not.toMatch(/Doorverkoop|Reselling/)
    expect(niche).toContain("title: 'Rinsly factureert je klant rechtstreeks'")
    expect(niche).toContain(
      'Rinsly factureert je klant altijd rechtstreeks en betaalt jouw aandeel uit zodra die factuur betaald is.',
    )
    expect(niche).toContain("title: 'Rinsly invoices your client directly'")
    expect(niche).toContain(
      'Rinsly always invoices your client directly and pays your share once that invoice is settled.',
    )
  })
})
