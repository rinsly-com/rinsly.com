import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * BD-18 / D-3: Yaron 1 Dec 19:04 Amsterdam, "yes" (Cbw reseller texts),
 * bundled with the AV art. 9/10 + C1 name PR. Verbatim from
 * /workspace/legal/cbw-reseller/builder-handoff-2026-12-01.md.
 */
const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')

describe('Cbw / OpenSRS reseller texts in the seed (Lawyer verbatim)', () => {
  it('updates the AV Diensten / Services bullet and inserts art. 6a with all seven leden', () => {
    expect(seed).toContain(
      '**Diensten:** het bouwen van websites en/of het verzorgen van hosting en technisch onderhoud, en, indien overeengekomen, het registreren van domeinnamen als wederverkoper, zoals nader omschreven in de offerte of overeenkomst.',
    )
    expect(seed).toContain(
      '**Services:** building websites and/or providing hosting and technical maintenance and, where agreed, registering domain names as a reseller, as further described in the quote or agreement.',
    )
    expect(seed).toContain("{ h: 'Artikel 6a: Domeinnamen en DNS' }")
    expect(seed).toContain("{ h: 'Article 6a: Domain names and DNS' }")
    expect(seed).toContain('binnen 72 uur toegang tot specifieke gegevens')
    expect(seed).toContain('contact@rinsly.com')
    expect(seed).toContain('TransIP, Cloudflare of OpenSRS/Tucows')
    expect(seed).toContain('Rinsly exploiteert zelf geen naamservers en geen openbare DNS-resolver.')
    expect(seed).toContain('artikel 11 is hierop niet van toepassing')
    expect(seed).toContain('artikel 10 is van overeenkomstige toepassing op die medewerking')
    expect(seed).toContain('Rinsly does not itself operate name servers or a public DNS resolver.')
    expect(seed).toContain('article 11 does not apply to this processing')
  })

  it('adds the public policy page and footer link, with Lawyer\'s TransIP/OpenSRS intro and no verify-block', () => {
    expect(seed).toContain("slug: 'domeinnaamregistratie'")
    expect(seed).toContain('Domeinnaamregistratie: beleid en procedures')
    expect(seed).toContain('Domain name registration: policy and procedures')
    expect(seed).toContain(
      'Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835. Dit beleid geldt ook voor domeinnamen die wij via TransIP voor opdrachtgevers registreren of beheren. Registraties via OpenSRS zijn nog niet gestart. Op grond van de artikelen 49 en 50 van de Cyberbeveiligingswet houden wij registratiegegevens bij en verlenen wij toegang aan legitieme partijen.',
    )
    expect(seed).toContain(
      'Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835. This policy also applies to domain names that we register or manage via TransIP for clients. Registrations via OpenSRS have not started yet. Under articles 49 and 50 of the Cyberbeveiligingswet we keep registration data and grant access to legitimate parties.',
    )
    expect(seed).not.toContain(
      'is wederverkoper (reseller) van Tucows (OpenSRS) voor de registratie van domeinnamen',
    )
    expect(seed).not.toContain('is a reseller of Tucows (OpenSRS) for the registration of domain names')
    expect(seed).toContain(
      'OpenSRS (Tucows). Registraties via OpenSRS zijn nog niet gestart. De vermeldingen die de OpenSRS-overeenkomst op de website verlangt (wederverkoper van Tucows Services, links naar de ICANN-informatie voor houders, verlengings- en herstelkosten, en de kennisgevingen vóór en na expiratie) publiceren wij hier voordat via OpenSRS een eerste domeinnaam wordt geregistreerd of verhuisd.',
    )
    expect(seed).toContain(
      'OpenSRS (Tucows). Registrations via OpenSRS have not started yet. The statements the OpenSRS agreement requires on the website (reseller of Tucows Services, links to the ICANN information for registrants, renewal and restore fees, and the notices before and after expiration) we will publish here before a first domain name is registered or transferred via OpenSRS.',
    )
    expect(seed).not.toContain('[VERIFY VS OPENSRS AGREEMENT]')
    expect(seed).not.toContain('Nog te verifiëren tegen de OpenSRS-overeenkomst')
    expect(seed).toContain('uiterlijk binnen 72 uur na ontvangst')
    expect(seed).toContain('zolang de domeinnaam loopt en daarna drie jaar')
    expect(seed).toContain('waaronder die van eenmanszaken, publiceren wij niet')
    expect(seed).toContain("`/${locale}/domeinnaamregistratie`")
    expect(seed).not.toMatch(/OpenSRS[\s\S]{0,200}€/)
  })

  it('inserts privacy art. 8, renumbers 8–12 to 9–13, and points rights at art. 11', () => {
    expect(seed).toContain("{ h: '8. Domeinnaamregistratie' }")
    expect(seed).toContain("{ h: '8. Domain name registration' }")
    expect(seed).toContain("{ h: '9. Zakelijke benadering (acquisitie)' }")
    expect(seed).toContain("{ h: '13. Wijzigingen' }")
    expect(seed).toContain("{ h: '13. Changes' }")
    expect(seed).not.toContain("{ h: '8. Zakelijke benadering (acquisitie)' }")
    expect(seed).toContain('U kunt uw rechten uit artikel 11 uitoefenen via contact@rinsly.com')
    expect(seed).toContain('You may exercise your rights in section 11 via contact@rinsly.com')
    expect(seed).toContain(
      'Het registreren en beheren van domeinnamen en het voldoen aan de daarvoor geldende wettelijke verplichtingen, zoals beschreven in artikel 8.',
    )
    // Tucows is named as registrar, not as a verwerker, in the new article.
    const from = seed.indexOf("{ h: '8. Domeinnaamregistratie' }")
    const to = seed.indexOf("{ h: '9. Zakelijke benadering (acquisitie)' }")
    const art8 = seed.slice(from, to)
    expect(art8).toContain('Tucows (OpenSRS) als registrar')
    expect(art8).not.toMatch(/Tucows[^.]*verwerker/)
  })
})
