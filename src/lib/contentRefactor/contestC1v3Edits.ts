/**
 * C1 v3 contest copy edits (Yaron 9 Dec 2026 14:14 to 14:23; Lawyer final GO 16:05 on
 * Marketeer's FINAL spec C1-v3-change-spec.md section 9): three winners, the first contract
 * year of Care free under a 36-month agreement that starts when the website goes live, the
 * prize value shown, a 30% participant discount (all plans, any deal length, winners excluded),
 * the contest meta descriptions. Generated from the final copy files against the pre-v3 seed,
 * so the texts are Marketeer's verbatim; the tie line "Dat is hier bekendgemaakt." is in the
 * terms only. The one placeholder left in public text is [datum publicatie] / [publication
 * date] (the date of the list price of the prize value).
 *
 * Runs replace consecutive blocks (headings, paragraphs, lists) of rich text; swaps replace
 * strings (hero intro, FAQ titles, the short privacy notice on the form); fields replace a whole
 * string field; inserts add a FAQ item; metaDescription fills the page's SEO description when it
 * is still empty. Nothing here touches ids, block types, links or other structure.
 */
import type { Swap } from './textSwaps'
import type { ProseNode } from './proseLexical'

export type C1Run = { old: readonly ProseNode[]; new: readonly ProseNode[] }
export type C1Insert = { after: string; q: string; a: string }
export type C1Page = {
  runs: readonly C1Run[]
  swaps: readonly Swap[]
  fields: readonly { from: string; to: string }[]
  inserts: readonly C1Insert[]
  metaDescription: string
}
export type C1Slug = 'prijsvraag' | 'prijsvraag-actievoorwaarden' | 'prijsvraag-privacy'

export const CONTEST_C1V3_EDITS: Record<C1Slug, Record<'nl' | 'en', C1Page>> = {
  "prijsvraag-actievoorwaarden": {
    "nl": {
      "runs": [
        {
          "old": [
            {
              "ul": [
                "Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)",
                "Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)",
                "Beoordeling door de jury: 13 tot en met 23 april 2027",
                "Bericht aan de winnaar: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)",
                "Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027",
                "Start van de bouw: na ondertekening van de prijs-overeenkomst, beoogd mei 2027"
              ]
            }
          ],
          "new": [
            {
              "ul": [
                "Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)",
                "Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)",
                "Beoordeling door de jury: 13 tot en met 23 april 2027",
                "Bericht aan de winnaars: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)",
                "Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027",
                "Deelnemerskorting: bestellen uiterlijk 31 mei 2027 (uw schriftelijke aanvaarding moet dan binnen zijn)"
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "De winnaar sluit de prijs-overeenkomst met Rinsly als zakelijke opdrachtgever, onder de algemene voorwaarden van Rinsly en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt."
            }
          ],
          "new": [
            {
              "p": "Elke winnaar sluit de overeenkomst van 36 maanden met Rinsly als zakelijke opdrachtgever, onder de algemene voorwaarden van Rinsly en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt."
            }
          ]
        },
        {
          "old": [
            {
              "p": "U hoeft niets te kopen of aan te vragen om mee te doen. Meedoen is geen overeenkomst voor het bouwen van een website. Rinsly kan een inzending weigeren als die niet aan deze voorwaarden voldoet."
            },
            {
              "h": "Hoe wordt de winnaar bepaald"
            }
          ],
          "new": [
            {
              "p": "U hoeft niets te kopen of aan te vragen om mee te doen. Meedoen is geen overeenkomst voor het bouwen van een website of voor een abonnement. De prijs en de deelnemerskorting krijgt u alleen bij een overeenkomst met Rinsly. Rinsly kan een inzending weigeren als die niet aan deze voorwaarden voldoet."
            },
            {
              "h": "Hoe worden de drie winnaars bepaald"
            }
          ]
        },
        {
          "old": [
            {
              "p": "De jury beoordeelt de huidige, live website van de deelnemer: niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            }
          ],
          "new": [
            {
              "p": "De jury beoordeelt de huidige, live website van de deelnemer, niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            }
          ]
        },
        {
          "old": [
            {
              "p": "De criteria gaan over de huidige website van de deelnemer, niet over uw bedrijf of over u, en niet over Rinsly. De jury legt de scores en de reden voor de winnaar schriftelijk vast. De jury kijkt naar de live website. Rinsly mag voor de beoordeling interne schermafbeeldingen van de ingezonden website maken. Openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Interne schermafbeeldingen blijven in het beoordelingsdossier en worden met de inzending verwijderd. Er wordt niet geloot en er is geen publieksstem. Bij een gelijke stand beslist een stemming van de jury; bij staking van stemmen geeft Yaron de doorslag. Dat is hier bekendgemaakt."
            }
          ],
          "new": [
            {
              "p": "De criteria gaan over de huidige website van de deelnemer, niet over uw bedrijf of over u, en niet over Rinsly. De jury legt de scores en de reden voor de drie winnaars schriftelijk vast. De drie inzendingen met de hoogste scores zijn de winnaars. De jury kijkt naar de live website. Rinsly mag voor de beoordeling interne schermafbeeldingen van de ingezonden website maken. Openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Interne schermafbeeldingen blijven in het beoordelingsdossier en worden met de inzending verwijderd. Er wordt niet geloot en er is geen publieksstem. Bij een gelijke totaalscore op de grens tussen plaats 3 en 4 beslissen de twee juryleden samen; zijn zij het niet eens, dan geeft Yaron de doorslag. Dat is hier bekendgemaakt."
            }
          ]
        },
        {
          "old": [
            {
              "p": "Wil of kan de winnaar de prijs niet aanvaarden, of wordt de winnaar gediskwalificeerd, dan gaat de prijs naar de inzending met de volgende hoogste score, of vervalt de prijs. Er wordt niet geloot. Een jurylid beoordeelt geen inzending waarbij hij een belang heeft."
            }
          ],
          "new": [
            {
              "p": "Wil of kan een winnaar de prijs niet aanvaarden, of wordt een winnaar gediskwalificeerd, dan gaat die prijs naar de inzending met de volgende hoogste score die nog geen winnaar is, of vervalt die prijs. Er wordt niet geloot. Zijn er minder dan drie geldige inzendingen, dan wint elke geldige inzending. Staan meerdere inzendingen gelijk voor een vervangende plaats, dan geldt dezelfde regel. Een jurylid beoordeelt geen inzending waarbij hij een belang heeft."
            }
          ]
        },
        {
          "old": [
            {
              "p": "De prijs is een nieuwe website plus 12 maanden het pakket Care van Rinsly, zonder kosten voor de winnaar voor die bouw, voor de migratie binnen het uurplafond van 8 uur, en voor dat abonnement. De prijs is niet overdraagbaar en er is geen contante uitkering."
            }
          ],
          "new": [
            {
              "p": "**Belangrijk:** de prijs hoort bij een overeenkomst met Rinsly voor 36 maanden. Alleen het eerste contractjaar van het pakket Care is gratis. Jaar 2 en 3 betaalt u de dan geldende prijs van Care."
            },
            {
              "p": "Er zijn drie winnaars. Elke winnaar krijgt dezelfde prijs."
            },
            {
              "p": "De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3 betaalt u de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. U bent niet verplicht de prijs aan te nemen. De prijs is niet overdraagbaar en er is geen contante uitkering."
            },
            {
              "p": "De winnaar sluit daarvoor de standaardovereenkomst van 36 maanden, op dezelfde voorwaarden als elke andere klant (artikel 9 lid 2 van de algemene voorwaarden). Rinsly legt de 36 maanden en het gratis eerste contractjaar vast in het voorstel. Zonder die overeenkomst is er geen prijs. Op de overeenkomst zijn de algemene voorwaarden van Rinsly van toepassing, en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt."
            }
          ]
        },
        {
          "old": [
            {
              "p": "Wat de nieuwe website wel en niet omvat:"
            },
            {
              "ul": [
                "geen vast aantal pagina’s; de website blijft binnen de pakketlimieten hierboven;",
                "geen webshop in de prijs;",
                "migratie van bestaande openbare content van de oude website, maximaal 8 uur, en alleen zoals die content nu is; geen herschrijven, geen nieuwe teksten, geen nieuw ontwerp, geen loginsystemen en geen sites van derden. Werk boven die 8 uur alleen na instemming van de winnaar, tegen de dan geldende normale tarieven;",
                "teksten, ontwerp en fotografie levert de winnaar (of diens ontwerper) aan; Rinsly bouwt;",
                "De website wordt opgeleverd in het Nederlands en het Engels. De winnaar levert de Engelse tekst aan; Rinsly plaatst die. Vertaling is niet inbegrepen."
              ]
            },
            {
              "p": "De winnaar sluit voor de uitvoering een schriftelijke prijs-overeenkomst met Rinsly. Daarop zijn de algemene voorwaarden van Rinsly van toepassing, en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt. Voor de bouw, de migratie binnen het uurplafond van 8 uur, en de 12 maanden Care geldt de prijs als volledige betaling in de zin van artikel 10 van die voorwaarden."
            },
            {
              "h": "Na de 12 maanden"
            },
            {
              "p": "De 12 maanden gaan in op de oplevering van de nieuwe website. Het Care-abonnement dat bij de prijs hoort, eindigt van rechtswege na 12 maanden, gerekend vanaf die oplevering. Er is geen stilzwijgende verlenging. Uiterlijk één maand voor die einddatum schrijft Rinsly u aan, met de einddatum, de dan geldende lijstprijs van het pakket Care, en hoe u kunt voortzetten of stoppen. Het abonnement loopt alleen door als u vóór de einddatum schriftelijk instemt met voortzetting tegen die lijstprijs en onder de dan geldende algemene voorwaarden. Doet u dat niet, dan eindigt het abonnement op de einddatum en geldt artikel 10 van de algemene voorwaarden (afgifte van data, website en broncode; de omgeving blijft nog dertig dagen beschikbaar)."
            },
            {
              "p": "Stopt de winnaar tijdens de 12 maanden, of beëindigt Rinsly de overeenkomst wegens een wezenlijke, niet-herstelde tekortkoming, dan vervalt het ongebruikte deel van de prijs. Daarvoor wordt geen bedrag uitbetaald. Afgifte van de website geschiedt volgens artikel 10 van de algemene voorwaarden, nadat eventuele openstaande facturen voor meerwerk of verbruik boven de limieten zijn voldaan."
            }
          ],
          "new": [
            {
              "p": "Wat de bouw van de website omvat, staat in het voorstel, zoals voor elke klant."
            },
            {
              "p": "Het eerste contractjaar begint wanneer de website live gaat, zoals voor elke klant."
            },
            {
              "h": "Na het eerste contractjaar"
            },
            {
              "p": "Vanaf het tweede contractjaar betaalt u de dan geldende prijs van Care, volgens artikel 4 van de algemene voorwaarden (facturatie vooraf, per maand of per jaar naar uw keuze; jaarlijkse aanpassing per 1 januari aan de consumentenprijsindex van het CBS). De overeenkomst heeft een minimumlooptijd van 36 maanden. Na afloop loopt zij door voor onbepaalde tijd en is zij maandelijks opzegbaar met een opzegtermijn van één maand (artikel 9 van de algemene voorwaarden)."
            },
            {
              "p": "Zegt een winnaar tijdens de 36 maanden op, dan geldt artikel 9 lid 2: tussentijdse opzegging is mogelijk via een afkoop, of de winnaar betaalt de resterende maanden van de minimumlooptijd en behoudt de website. Het gratis eerste contractjaar telt bij die berekening niet als te betalen maanden mee. De afkoop volgt de standaardregeling voor elke klant; hoe de afkoop wordt berekend, staat in het voorstel van de winnaar."
            },
            {
              "p": "Stopt een winnaar tijdens het gratis eerste contractjaar, of beëindigt Rinsly de overeenkomst wegens een wezenlijke, niet-herstelde tekortkoming, dan vervalt het ongebruikte deel van de prijs. Daarvoor wordt geen bedrag uitbetaald. Afgifte van de website geschiedt volgens artikel 10 van de algemene voorwaarden, nadat eventuele openstaande facturen voor meerwerk, verbruik boven de limieten of betaalde maanden zijn voldaan."
            },
            {
              "h": "Deelnemerskorting (dit is geen prijs)"
            },
            {
              "p": "Iedere onderneming met een bevestigde inzending kan 30% korting krijgen op het abonnement. Dit is geen prijs: het is een aanbod aan alle deelnemers. De korting wordt niet verloot en niet beoordeeld. Voor de korting is een overeenkomst met Rinsly nodig, maar geen overeenkomst voor 36 maanden; meedoen verplicht u nergens toe."
            },
            {
              "ul": [
                "**Wie:** een onderneming die aan “Wie mag meedoen” voldoet en van wie vóór de sluiting een inzending is bevestigd. Alleen zakelijk.",
                "**Waarop:** alleen op de abonnementsprijs van alle pakketten, niet op de bouw en niet op meerwerk of verbruik boven de limieten.",
                "**Berekening:** 30% van de prijs uit de prijslijst van Rinsly die op de dag van uw bestelling geldt, excl. btw.",
                "**Hoe lang:** het eerste contractjaar van het abonnement, voor iedereen gelijk. Is het eerste contractjaar gratis omdat u de prijsvraag wint, dan geldt de 30% niet voor u.",
                "**Bestellen vóór:** uiterlijk 31 mei 2027. Uw schriftelijke aanvaarding van ons voorstel moet dan bij Rinsly binnen zijn.",
                "**Aanvragen:** vermeld bij uw bestelling dat u hebt meegedaan, met het KvK-nummer en het e-mailadres van uw inzending. Wij sturen u geen aparte actiemail.",
                "**Niet overdraagbaar**, geen contante waarde, en niet te combineren met andere kortingen of acties van Rinsly, tenzij in deze voorwaarden of schriftelijk door Rinsly anders is bepaald.",
                "**Na de kortingsperiode** geldt de dan geldende prijs uit de prijslijst. Op de overeenkomst zijn de algemene voorwaarden van Rinsly van toepassing, met onder meer de jaarlijkse indexatie per 1 januari (artikel 4) en, bij een bouw zonder eenmalige bouwkosten, de minimumlooptijd van 36 maanden (artikel 9 lid 2)."
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "Wij stellen de winnaar per e-mail op de hoogte, op het adres van het inzendformulier. Wij vragen de winnaar binnen 14 dagen te laten weten of de prijs wordt aanvaard."
            },
            {
              "p": "Alleen de winnaar wordt bekendgemaakt, met bedrijfsnaam en website. Wij sturen de winnaar de tekst vooraf; zonder uw akkoord op die tekst publiceren wij niets. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Tot de uitslag bekend is, kunt u zich zonder opgave van reden terugtrekken."
            },
            {
              "p": "**Medewerking aan publiciteit is vrijwillig.** De prijs hangt niet af van bekendmaking, een testimonial, een case, logo-gebruik of een review. Weigert de winnaar bekendmaking, dan blijft de prijs gewoon staan en maakt Rinsly niets bekend."
            },
            {
              "p": "Er is geen tweede prijs en geen extra prijs via “like and win”, “deel en win” of “tag een vriend.”"
            }
          ],
          "new": [
            {
              "p": "Wij stellen elke winnaar per e-mail op de hoogte, op het adres van het inzendformulier. Wij vragen elke winnaar binnen 14 dagen te laten weten of de prijs wordt aanvaard."
            },
            {
              "p": "Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website. Wij sturen elke winnaar de tekst vooraf; zonder uw akkoord op die tekst publiceren wij niets. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Tot de uitslag bekend is, kunt u zich zonder opgave van reden terugtrekken."
            },
            {
              "p": "**Medewerking aan publiciteit is vrijwillig.** De prijs hangt niet af van bekendmaking, een testimonial, een case, logo-gebruik of een review. Weigert een winnaar bekendmaking, dan blijft de prijs gewoon staan en maakt Rinsly die winnaar niet bekend."
            },
            {
              "p": "Naast de prijs voor de drie winnaars en de deelnemerskorting zijn er geen andere prijzen, ook niet via “like and win”, “deel en win” of “tag een vriend.”"
            }
          ]
        },
        {
          "old": [
            {
              "p": "Zie de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy), op een eigen pagina en bij het formulier. Rinsly is verantwoordelijk voor de verwerking van de gegevens die u invult: bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en eventueel uw toelichting. Doel: het uitvoeren en beoordelen van de prijsvraag, uw e-mailadres bevestigen, en het contact met de winnaar. Grondslag: de uitvoering van deze deelname (artikel 6 lid 1 onder b AVG). Bekendmaking alleen met vrijwillig akkoord op de exacte tekst. Bewaartermijn: een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en u kunt een klacht indienen bij de Autoriteit Persoonsgegevens. De jury ziet de inzending om te beoordelen. Rinsly mag daarvoor interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik niet zonder een apart schriftelijk akkoord. Gegevens gaan met Sven de Boer (Up2Brand) pas over nadat een verwerkersovereenkomst en een NDA zijn gesloten. Gegevens gaan niet naar andere derden, behalve naar onze verwerkers (hosting en e-mail) onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending); Cloudflare is daarbij onze verwerker. De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief."
            }
          ],
          "new": [
            {
              "p": "Zie de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy), op een eigen pagina en bij het formulier. Rinsly is verantwoordelijk voor de verwerking van de gegevens die u invult: bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en eventueel uw toelichting. Doel: het uitvoeren en beoordelen van de prijsvraag, uw e-mailadres bevestigen, en het contact met de winnaars over de prijs en, alleen als u de deelnemerskorting aanvraagt, het controleren van uw deelname voor die korting. Wij sturen geen aparte actiemail. Grondslag: de uitvoering van deze deelname (artikel 6 lid 1 onder b AVG). Bekendmaking alleen met vrijwillig akkoord op de exacte tekst. Bewaartermijn: een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en u kunt een klacht indienen bij de Autoriteit Persoonsgegevens. De jury ziet de inzending om te beoordelen. Rinsly mag daarvoor interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik niet zonder een apart schriftelijk akkoord. Gegevens gaan met Sven de Boer (Up2Brand) pas over nadat een verwerkersovereenkomst en een NDA zijn gesloten. Gegevens gaan niet naar andere derden, behalve naar onze verwerkers (hosting en e-mail) onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending); Cloudflare is daarbij onze verwerker. De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief."
            }
          ]
        }
      ],
      "swaps": [],
      "fields": [],
      "inserts": [],
      "metaDescription": "Actievoorwaarden van de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly."
    },
    "en": {
      "runs": [
        {
          "old": [
            {
              "ul": [
                "Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)",
                "Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)",
                "Judging: 13 to 23 April 2027",
                "Winner informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)",
                "Public announcement, only with approval of the exact wording: by Friday 7 May 2027",
                "Build start: after the prize agreement is signed, planned for May 2027 (beoogd mei 2027)"
              ]
            }
          ],
          "new": [
            {
              "ul": [
                "Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)",
                "Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)",
                "Judging: 13 to 23 April 2027",
                "Winners informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)",
                "Public announcement, only with approval of the exact wording: by Friday 7 May 2027",
                "Participant discount: order by 31 May 2027 at the latest (your written acceptance must have reached us)"
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "The winner enters into the prize agreement with Rinsly as a business client, under Rinsly’s general terms and a data-processing agreement where Rinsly processes personal data for the winner."
            }
          ],
          "new": [
            {
              "p": "Each winner enters into the 36-month agreement with Rinsly as a business client, under Rinsly’s general terms and a data-processing agreement where Rinsly processes personal data for the winner."
            }
          ]
        },
        {
          "old": [
            {
              "p": "You do not need to buy anything or request anything in order to enter. Entering is not a contract to build a website. Rinsly may decline an entry that does not meet these terms."
            },
            {
              "h": "How the winner is chosen"
            }
          ],
          "new": [
            {
              "p": "You do not need to buy anything or request anything in order to enter. Entering is not a contract to build a website or for a subscription. You receive the prize and the participant discount only under an agreement with Rinsly. Rinsly may decline an entry that does not meet these terms."
            },
            {
              "h": "How the three winners are chosen"
            }
          ]
        },
        {
          "old": [
            {
              "p": "The jury assesses the entrant’s current, live website: not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            }
          ],
          "new": [
            {
              "p": "The jury assesses the entrant’s current, live website, not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            }
          ]
        },
        {
          "old": [
            {
              "p": "The criteria concern the entrant’s current website, not your business or you, and not Rinsly. The jury keeps a written record of the scores and of the reason for the winner. The jury looks at the live website. Rinsly may make internal screenshots of the entered website for judging. There is no public use without a separate written OK. Internal screenshots stay in the judging file and are deleted with the entry. There is no draw and no public vote. A tie is broken by a jury vote; if the vote is tied, Yaron has the casting vote. That is disclosed here."
            }
          ],
          "new": [
            {
              "p": "The criteria concern the entrant’s current website, not your business or you, and not Rinsly. The jury keeps a written record of the scores and of the reason for the three winners. The three entries with the highest scores are the winners. The jury looks at the live website. Rinsly may make internal screenshots of the entered website for judging. There is no public use without a separate written OK. Internal screenshots stay in the judging file and are deleted with the entry. There is no draw and no public vote. If entries have the same total score at the border between third and fourth place, the two jury members decide together; if they disagree, Yaron has the casting vote. That is disclosed here."
            }
          ]
        },
        {
          "old": [
            {
              "p": "If the winner is unwilling or unable to accept the prize, or is disqualified, the prize goes to the entry with the next-highest score, or the prize lapses. There is no draw. A jury member does not assess an entry in which he has an interest."
            }
          ],
          "new": [
            {
              "p": "If a winner is unwilling or unable to accept the prize, or is disqualified, that prize goes to the entry with the next-highest score that is not already a winner, or that prize lapses. There is no draw. If there are fewer than three valid entries, every valid entry wins. If several entries tie for a replacement place, the same rule applies. A jury member does not assess an entry in which he has an interest."
            }
          ]
        },
        {
          "old": [
            {
              "p": "The prize is a new website plus 12 months of Rinsly’s Care plan, at no cost to the winner for that build, for migration within the cap of 8 hours, and for that subscription. The prize is not transferable and there is no cash alternative."
            }
          ],
          "new": [
            {
              "p": "**Important:** the prize comes with an agreement with Rinsly for 36 months. Only the first contract year of the Care plan is free. In years 2 and 3 you pay the then-current price of Care."
            },
            {
              "p": "There are three winners. Each winner receives the same prize."
            },
            {
              "p": "The prize is the first contract year of the Care plan (yearly subscription) free, worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize. The prize is not transferable and there is no cash alternative."
            },
            {
              "p": "For this, the winner enters into the standard 36-month agreement, on the same terms as any other client (article 9 paragraph 2 of the general terms). Rinsly records the 36 months and the free first contract year in the proposal. Without that agreement there is no prize. Rinsly’s general terms apply to the agreement, and a data-processing agreement where Rinsly processes personal data for the winner."
            }
          ]
        },
        {
          "old": [
            {
              "p": "What the new website does and does not include:"
            },
            {
              "ul": [
                "no fixed number of pages; the website stays within the package limits above;",
                "no webshop in the prize;",
                "migration of existing public content from the old website, for a maximum of 8 hours, and only as that content stands; no rewriting, no new copy, no new design, no login systems and no third-party sites. Work beyond those 8 hours only with the winner’s consent, at the then-current normal rates;",
                "the winner (or their designer) supplies copy, design and photography; Rinsly builds;",
                "The website is delivered in Dutch and in English. The winner supplies the English text; Rinsly places it. Translation is not included."
              ]
            },
            {
              "p": "For the work, the winner enters into a written prize agreement with Rinsly. Rinsly’s general terms apply to it, and a data-processing agreement where Rinsly processes personal data for the winner. For the build, migration within the 8-hour cap, and the 12 months of Care, the prize counts as full payment within the meaning of article 10 of those terms."
            },
            {
              "h": "After the 12 months"
            },
            {
              "p": "The 12 months start on handover (oplevering) of the new website. The Care subscription that comes with the prize then ends by operation of law after 12 months, counted from that handover. There is no tacit renewal. At least one month before that end date, Rinsly will write to you with the end date, the then-current list price of the Care plan, and how you can continue or stop. The subscription continues only if, before the end date, you give written consent to continue at that list price and under the then-current general terms. If you do not, the subscription ends on the end date and article 10 of the general terms applies (handover of data, website and source code; the environment remains available for a further thirty days)."
            },
            {
              "p": "If the winner stops during the 12 months, or Rinsly ends the agreement because of a material, unremedied breach, the unused part of the prize lapses. No amount is paid out for that. Handover of the website takes place under article 10 of the general terms, after any outstanding invoices for additional work or usage above the limits have been paid."
            }
          ],
          "new": [
            {
              "p": "What the build of the website includes is set out in the proposal, as for every client."
            },
            {
              "p": "The first contract year starts when the website goes live, as for every client."
            },
            {
              "h": "After the first contract year"
            },
            {
              "p": "From the second contract year you pay the then-current price of Care, under article 4 of the general terms (invoicing in advance, monthly or yearly at your choice; yearly adjustment on 1 January to the CBS consumer price index). The agreement has a minimum term of 36 months. After that it continues for an indefinite period and can be cancelled monthly with one month’s notice (article 9 of the general terms)."
            },
            {
              "p": "If a winner cancels during the 36 months, article 9 paragraph 2 applies: early cancellation is possible through a buy-out, or the winner pays the remaining months of the minimum term and keeps the website. For that calculation, the free first contract year does not count as months to be paid. The buy-out follows the standard arrangement for every client; how the buy-out is calculated is set out in the winner’s proposal."
            },
            {
              "p": "If a winner stops during the free first contract year, or Rinsly ends the agreement because of a material, unremedied breach, the unused part of the prize lapses. No amount is paid out for that. Handover of the website takes place under article 10 of the general terms, after any outstanding invoices for additional work, usage above the limits or paid months have been paid."
            },
            {
              "h": "Participant discount (this is not a prize)"
            },
            {
              "p": "Every business with a confirmed entry can receive a 30% discount on the subscription. This is not a prize: it is an offer to all participants. The discount is not drawn and not judged. The discount requires an agreement with Rinsly, but not an agreement for 36 months; entering does not oblige you to anything."
            },
            {
              "ul": [
                "**Who:** a business that meets “Who may enter” and whose entry was confirmed before the close. Business customers only.",
                "**What it applies to:** the subscription price of all plans only, not the build and not additional work or usage above the limits.",
                "**Calculation:** 30% of the price in Rinsly’s price list in force on the day of your order, excl. VAT.",
                "**How long:** the first contract year of the subscription, the same for everyone. If the first contract year is free because you won the contest, the 30% does not apply to you.",
                "**Order by:** 31 May 2027 at the latest. Your written acceptance of our proposal must have reached Rinsly by then.",
                "**How to claim:** state when you order that you took part, with the KvK number and the e-mail address of your entry. We do not send you a separate promotional e-mail.",
                "**Not transferable**, no cash value, and not combinable with other discounts or offers from Rinsly, unless these terms or Rinsly in writing say otherwise.",
                "**After the discount period** the price in the price list then in force applies. Rinsly’s general terms apply to the agreement, including the yearly indexation on 1 January (article 4) and, for a build without a one-off build fee, the 36-month minimum term (article 9 paragraph 2)."
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "We inform the winner by e-mail, at the address on the entry form. We ask the winner to say within 14 days whether the prize is accepted."
            },
            {
              "p": "Only the winner is announced, with business name and website. We send the winner the wording in advance; we publish nothing without your approval of that wording. Other entrants are not named, shown or ranked. Until the result is announced, you may withdraw without giving a reason."
            },
            {
              "p": "**Cooperation with publicity is voluntary.** The prize does not depend on an announcement, a testimonial, a case study, logo use or a review. If the winner declines to be announced, the prize still stands and Rinsly announces nothing."
            },
            {
              "p": "There is no second prize and no extra prize through “like and win”, “share and win” or “tag a friend.”"
            }
          ],
          "new": [
            {
              "p": "We inform each winner by e-mail, at the address on the entry form. We ask each winner to say within 14 days whether the prize is accepted."
            },
            {
              "p": "Only the three winners are announced, with business name and website. We send each winner the wording in advance; we publish nothing without your approval of that wording. Other entrants are not named, shown or ranked. Until the result is announced, you may withdraw without giving a reason."
            },
            {
              "p": "**Cooperation with publicity is voluntary.** The prize does not depend on an announcement, a testimonial, a case study, logo use or a review. If a winner declines to be announced, the prize still stands and Rinsly does not announce that winner."
            },
            {
              "p": "Apart from the prize for the three winners and the participant discount, there are no other prizes, including through “like and win”, “share and win” or “tag a friend.”"
            }
          ]
        },
        {
          "old": [
            {
              "p": "See the [privacy notice for this contest](/en/contest/privacy), on its own page and with the form. Rinsly is the controller for the data you enter: business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address and, if you add one, a short note. Purpose: running and judging the contest, confirming your e-mail address, and contacting the winner. Legal basis: performance of this entry (Article 6(1)(b) GDPR). Announcement only with voluntary approval of the exact wording. Retention: an unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. You have the right of access, rectification, erasure, restriction and portability, and you may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). The jury sees the entry in order to judge it. Rinsly may make internal screenshots of the entered website for that purpose; there is no public use without a separate written OK. Data are shared with Sven de Boer (Up2Brand) only after a data-processing agreement and an NDA have been signed. We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending); Cloudflare is our processor for this. The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter."
            }
          ],
          "new": [
            {
              "p": "See the [privacy notice for this contest](/en/contest/privacy), on its own page and with the form. Rinsly is the controller for the data you enter: business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address and, if you add one, a short note. Purpose: running and judging the contest, confirming your e-mail address, contacting the winners about the prize and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Legal basis: performance of this entry (Article 6(1)(b) GDPR). Announcement only with voluntary approval of the exact wording. Retention: an unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. You have the right of access, rectification, erasure, restriction and portability, and you may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). The jury sees the entry in order to judge it. Rinsly may make internal screenshots of the entered website for that purpose; there is no public use without a separate written OK. Data are shared with Sven de Boer (Up2Brand) only after a data-processing agreement and an NDA have been signed. We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending); Cloudflare is our processor for this. The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter."
            }
          ]
        }
      ],
      "swaps": [],
      "fields": [],
      "inserts": [],
      "metaDescription": "Terms of the ‘Most old-fashioned business website’ contest by Rinsly."
    }
  },
  "prijsvraag-privacy": {
    "nl": {
      "runs": [
        {
          "old": [
            {
              "p": "**Doel.** Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, en het contact met de winnaar over de prijs. Meedoen is geen overeenkomst voor het bouwen van een website."
            },
            {
              "p": "**Grondslag.** De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van de winnaar gebeurt alleen als de winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs."
            }
          ],
          "new": [
            {
              "p": "**Doel.** Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, het contact met de winnaars over de prijs, en, alleen als u de deelnemerskorting aanvraagt, het controleren van uw deelname voor die korting. Wij sturen geen aparte actiemail. Meedoen is geen overeenkomst voor het bouwen van een website."
            },
            {
              "p": "**Grondslag.** De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van een winnaar gebeurt alleen als die winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs."
            }
          ]
        },
        {
          "old": [
            {
              "p": "**Bewaartermijn.** Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaar bewaren wij onder de prijs-overeenkomst."
            }
          ],
          "new": [
            {
              "p": "**Bewaartermijn.** Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaars bewaren wij onder de overeenkomst van 36 maanden."
            }
          ]
        }
      ],
      "swaps": [],
      "fields": [],
      "inserts": [],
      "metaDescription": "Privacyverklaring bij de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly."
    },
    "en": {
      "runs": [
        {
          "old": [
            {
              "p": "**Purpose.** Running and judging this contest, confirming your e-mail address, contacting you about your entry, and contacting the winner about the prize. Entering is not a contract to build a website."
            },
            {
              "p": "**Legal basis.** Performance of your entry (Article 6(1)(b) GDPR). The winner is named only if they voluntarily approve the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize."
            }
          ],
          "new": [
            {
              "p": "**Purpose.** Running and judging this contest, confirming your e-mail address, contacting you about your entry, contacting the winners about the prize, and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Entering is not a contract to build a website."
            },
            {
              "p": "**Legal basis.** Performance of your entry (Article 6(1)(b) GDPR). A winner is named only if that winner voluntarily approves the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize."
            }
          ]
        },
        {
          "old": [
            {
              "p": "**Retention.** An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winner’s data is kept under the prize agreement."
            }
          ],
          "new": [
            {
              "p": "**Retention.** An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winners’ data is kept under the 36-month agreement."
            }
          ]
        }
      ],
      "swaps": [],
      "fields": [],
      "inserts": [],
      "metaDescription": "Privacy notice for the ‘Most old-fashioned business website’ contest by Rinsly."
    }
  },
  "prijsvraag": {
    "nl": {
      "runs": [
        {
          "old": [
            {
              "ol": [
                "Een bedrijf zendt zelf in, via het formulier op deze pagina. Deelname is gratis. Meedoen is geen overeenkomst voor het bouwen van een website.",
                "Na het verzenden sturen wij een e-mail naar het opgegeven adres. Een inzending telt pas mee na bevestiging via de link in die e-mail. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd.",
                "Kent u een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart uw tip niet en neemt zelf geen contact op.",
                "Een jury beoordeelt de live website aan de hand van gepubliceerde criteria. Er wordt niet geloot.",
                "Alleen de winnaar wordt bekendgemaakt, en alleen met akkoord op de exacte tekst. **Medewerking aan publiciteit is vrijwillig.**"
              ]
            }
          ],
          "new": [
            {
              "ol": [
                "Een bedrijf zendt zelf in, via het formulier op deze pagina. Deelname is gratis. Meedoen is geen overeenkomst voor het bouwen van een website.",
                "Na het verzenden sturen wij een e-mail naar het opgegeven adres. Een inzending telt pas mee na bevestiging via de link in die e-mail. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd.",
                "Kent u een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart uw tip niet en neemt zelf geen contact op.",
                "Een jury beoordeelt de live website aan de hand van gepubliceerde criteria. Er wordt niet geloot. De drie hoogste scores winnen.",
                "Alleen de drie winnaars worden bekendgemaakt, en alleen met akkoord op de exacte tekst. **Medewerking aan publiciteit is vrijwillig.**",
                "Los van de prijs kan iedereen met een bevestigde inzending 30% korting krijgen op het abonnement van alle pakketten, voor het eerste contractjaar van het abonnement (geen prijs), bij een bestelling uiterlijk 31 mei 2027."
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "Een nieuwe website plus 12 maanden het Care-pakket, zonder kosten voor de winnaar. Meerwerk buiten het pakket en verbruik boven de limieten tegen de dan geldende normale tarieven. De [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) beschrijven de prijs."
            },
            {
              "p": "Bij de nieuwe website hoort migratie van bestaande openbare content van de oude site, maximaal 8 uur, en alleen zoals die content nu is. Geen herschrijven, geen nieuwe teksten, geen nieuw ontwerp, geen loginsystemen en geen sites van derden. Werk boven die 8 uur alleen na uw instemming, tegen de dan geldende normale tarieven. Teksten, ontwerp en fotografie levert de winnaar (of diens ontwerper) aan; Rinsly bouwt. Een webshop zit niet in de prijs. De website wordt opgeleverd in het Nederlands en het Engels. De winnaar levert de Engelse tekst aan; Rinsly plaatst die. Vertaling is niet inbegrepen."
            },
            {
              "p": "De 12 maanden gaan in op de oplevering van de nieuwe website. Het Care-abonnement eindigt dan van rechtswege; er is geen stilzwijgende verlenging. Uiterlijk één maand van tevoren schrijft Rinsly u aan, met de einddatum, de dan geldende lijstprijs van het pakket Care, en hoe u kunt voortzetten of stoppen. Het loopt alleen door als u vóór de einddatum schriftelijk ja zegt. Anders eindigt het, met afgifte volgens artikel 10 van de algemene voorwaarden."
            }
          ],
          "new": [
            {
              "p": "Er zijn drie winnaars. Elke winnaar krijgt dezelfde prijs."
            },
            {
              "p": "**De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3 betaalt u de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. U bent niet verplicht de prijs aan te nemen.**"
            },
            {
              "p": "Meerwerk buiten het pakket en verbruik boven de limieten worden berekend tegen de dan geldende normale tarieven. De [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) beschrijven de prijs."
            }
          ]
        },
        {
          "old": [
            {
              "p": "De prijs is niet overdraagbaar en er is geen bedrag in plaats van de prijs. Een verwerkersovereenkomst hoort bij ieder pakket."
            }
          ],
          "new": [
            {
              "p": "De prijs is niet overdraagbaar en er is geen bedrag in plaats van de prijs. Een verwerkersovereenkomst hoort bij ieder pakket."
            },
            {
              "h": "Deelnemerskorting (geen prijs)"
            },
            {
              "p": "Los van de prijs kan iedereen met een bevestigde inzending 30% deelnemerskorting op het abonnement van alle pakketten krijgen, voor het eerste contractjaar van het abonnement. Is het eerste contractjaar gratis omdat u de prijsvraag wint, dan geldt de 30% niet voor u. De korting geldt niet voor de bouw en niet voor meerwerk, en alleen bij een overeenkomst met Rinsly waarvan uw schriftelijke aanvaarding uiterlijk 31 mei 2027 bij ons binnen is. De korting is geen prijs. De [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) beschrijven wie, waarop, hoe lang en hoe u de korting aanvraagt. De korting kan niet worden omgezet in geld."
            }
          ]
        },
        {
          "old": [
            {
              "p": "De jury beoordeelt de huidige, live website van de deelnemer: niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            }
          ],
          "new": [
            {
              "p": "De jury beoordeelt de huidige, live website van de deelnemer, niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            }
          ]
        },
        {
          "old": [
            {
              "ul": [
                "Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)",
                "Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)",
                "Beoordeling door de jury: 13 tot en met 23 april 2027",
                "Bericht aan de winnaar: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)",
                "Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027",
                "Start van de bouw: na ondertekening van de prijs-overeenkomst, beoogd mei 2027"
              ]
            }
          ],
          "new": [
            {
              "ul": [
                "Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)",
                "Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)",
                "Beoordeling door de jury: 13 tot en met 23 april 2027",
                "Bericht aan de winnaars: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)",
                "Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027",
                "Deelnemerskorting: bestellen uiterlijk 31 mei 2027"
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "Ja. U hoeft niets te kopen of aan te vragen."
            }
          ],
          "new": [
            {
              "p": "Ja. U hoeft niets te kopen of aan te vragen om mee te doen. De prijs en de deelnemerskorting krijgt u alleen bij een overeenkomst met Rinsly."
            }
          ]
        },
        {
          "old": [
            {
              "p": "Een nieuwe website plus 12 maanden het Care-pakket, zonder kosten voor de winnaar. Migratie van bestaande openbare content is inbegrepen, maximaal 8 uur, alleen zoals die content nu is (geen herschrijven, nieuwe teksten, nieuw ontwerp, loginsystemen of sites van derden). Meerwerk buiten het pakket, verbruik boven de limieten, en migratie boven 8 uur alleen na instemming, tegen de dan geldende normale tarieven. De website wordt opgeleverd in het Nederlands en het Engels. De winnaar levert de Engelse tekst aan; Rinsly plaatst die. Vertaling is niet inbegrepen. De actievoorwaarden beschrijven de prijs."
            }
          ],
          "new": [
            {
              "p": "Er zijn drie winnaars. Elke winnaar krijgt dezelfde prijs. De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3 betaalt u de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. U bent niet verplicht de prijs aan te nemen. Meerwerk buiten het pakket en verbruik boven de limieten worden berekend tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs."
            }
          ]
        },
        {
          "old": [
            {
              "p": "Nee. Alleen de winnaar, en alleen met akkoord op de exacte tekst."
            }
          ],
          "new": [
            {
              "p": "Nee. Alleen de drie winnaars, en alleen met akkoord op de exacte tekst."
            }
          ]
        },
        {
          "old": [
            {
              "p": "Door de jury, op de vijf criteria hierboven, die even zwaar tellen, zonder loting. Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027. De beslissing van de jury is bindend. Op verzoek krijgt u een korte toelichting op de beoordeling van uw inzending. Bij een gelijke stand beslist een stemming van de jury; bij staking van stemmen geeft Yaron de doorslag."
            }
          ],
          "new": [
            {
              "p": "Door de jury, op de vijf criteria hierboven, die even zwaar tellen, zonder loting. De drie inzendingen met de hoogste scores zijn de winnaars. Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027. De beslissing van de jury is bindend. Op verzoek krijgt u een korte toelichting op de beoordeling van uw inzending. Bij een gelijke totaalscore op de grens tussen plaats 3 en 4 beslissen de twee juryleden samen; zijn zij het niet eens, dan geeft Yaron de doorslag."
            }
          ]
        },
        {
          "old": [
            {
              "p": "De 12 maanden gaan in op de oplevering. Het abonnement eindigt dan van rechtswege; er is geen stilzwijgende verlenging. Uiterlijk één maand van tevoren schrijft Rinsly u aan, met de einddatum, de dan geldende lijstprijs van het pakket Care, en hoe u kunt voortzetten of stoppen. Het loopt alleen door als u vóór de einddatum schriftelijk ja zegt. Anders eindigt het, met afgifte volgens artikel 10 van de algemene voorwaarden."
            }
          ],
          "new": [
            {
              "p": "U hebt een overeenkomst voor 36 maanden. Het eerste contractjaar van het pakket Care is gratis. Jaar 2 en 3 betaalt u de dan geldende prijs van Care (met de jaarlijkse indexatie per 1 januari uit artikel 4 van de algemene voorwaarden). Na 36 maanden loopt de overeenkomst door voor onbepaalde tijd en is zij maandelijks opzegbaar. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs."
            }
          ]
        }
      ],
      "swaps": [
        {
          "from": "Kent u een bedrijfswebsite die er gedateerd uitziet? Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. De winnaar krijgt een nieuwe website plus 12 maanden het Care-pakket, zonder kosten voor de winnaar. Meerwerk buiten het pakket en verbruik boven de limieten tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs.",
          "to": "Kent u een bedrijfswebsite die er gedateerd uitziet? Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Er zijn drie winnaars. De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3 betaalt u de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. U bent niet verplicht de prijs aan te nemen. Los van de prijs kan iedereen met een bevestigde inzending 30% deelnemerskorting krijgen op het abonnement van alle pakketten, voor het eerste contractjaar van het abonnement, bij een bestelling uiterlijk 31 mei 2027; dat is geen prijs. Meerwerk buiten het pakket en verbruik boven de limieten worden berekend tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs en de deelnemerskorting.",
          "count": 1
        },
        {
          "from": "Wat kan de winnaar winnen?",
          "to": "Wat kunnen de winnaars winnen?",
          "count": 1
        },
        {
          "from": "Moet de winnaar meewerken aan publiciteit?",
          "to": "Moeten de winnaars meewerken aan publiciteit?",
          "count": 1
        },
        {
          "from": "Hoe wordt de winnaar gekozen?",
          "to": "Hoe worden de drie winnaars gekozen?",
          "count": 1
        },
        {
          "from": "Wat gebeurt er na de 12 maanden?",
          "to": "Wat gebeurt er na het eerste contractjaar?",
          "count": 1
        },
        {
          "from": "Doel.. Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, en het contact met de winnaar over de prijs. Meedoen is geen overeenkomst voor het bouwen van een website.",
          "to": "Doel.. Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, het contact met de winnaars over de prijs, en, alleen als u de deelnemerskorting aanvraagt, het controleren van uw deelname voor die korting. Wij sturen geen aparte actiemail. Meedoen is geen overeenkomst voor het bouwen van een website.",
          "count": 1
        },
        {
          "from": "Grondslag.. De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van de winnaar gebeurt alleen als de winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs.",
          "to": "Grondslag.. De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van een winnaar gebeurt alleen als die winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs.",
          "count": 1
        },
        {
          "from": "Bewaartermijn.. Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaar bewaren wij onder de prijs-overeenkomst.",
          "to": "Bewaartermijn.. Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaars bewaren wij onder de overeenkomst van 36 maanden.",
          "count": 1
        }
      ],
      "fields": [
        {
          "from": "Dank u. Uw inzending is bevestigd. Als u de prijsvraag wint, nemen wij per e-mail contact met u op.",
          "to": "Dank u. Uw inzending is bevestigd. Als u de prijsvraag wint, nemen wij per e-mail contact met u op. Alle deelnemers met een bevestigde inzending kunnen 30% korting krijgen op het abonnement van alle pakketten, voor het eerste contractjaar van het abonnement, bij een bestelling uiterlijk 31 mei 2027; zie de actievoorwaarden. Wij sturen u geen aparte actiemail."
        }
      ],
      "inserts": [
        {
          "after": "Wat gebeurt er na het eerste contractjaar?",
          "q": "Krijg ik als deelnemer ook iets?",
          "a": "Los van de prijs kan iedereen met een bevestigde inzending 30% deelnemerskorting op het abonnement van alle pakketten krijgen, voor het eerste contractjaar van het abonnement. Is het eerste contractjaar gratis omdat u de prijsvraag wint, dan geldt de 30% niet voor u. De korting geldt niet voor de bouw en niet voor meerwerk, en alleen bij een overeenkomst met Rinsly waarvan uw schriftelijke aanvaarding uiterlijk 31 mei 2027 bij ons binnen is. De korting is geen prijs. De actievoorwaarden beschrijven wie, waarop, hoe lang en hoe u de korting aanvraagt."
        }
      ],
      "metaDescription": "Prijsvraag van Rinsly uit Woerden: 3 winnaars krijgen het eerste jaar Care gratis, bij een overeenkomst voor 36 maanden. Alleen met KvK-nummer."
    },
    "en": {
      "runs": [
        {
          "old": [
            {
              "ol": [
                "A business enters itself, through the form on this page. Entry is free. Entering is not a contract to build a website.",
                "After you send the form, we e-mail the address you gave. An entry counts only after you confirm it via the link in that e-mail. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed.",
                "Know a business whose website may qualify? Send the link to this page yourself. Rinsly does not store your tip and will not make contact.",
                "A jury scores the live website against published criteria. There is no draw.",
                "Only the winner is announced, and only with approval of the exact wording. **Cooperation with publicity is voluntary.**"
              ]
            }
          ],
          "new": [
            {
              "ol": [
                "A business enters itself, through the form on this page. Entry is free. Entering is not a contract to build a website.",
                "After you send the form, we e-mail the address you gave. An entry counts only after you confirm it via the link in that e-mail. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed.",
                "Know a business whose website may qualify? Send the link to this page yourself. Rinsly does not store your tip and will not make contact.",
                "A jury scores the live website against published criteria. There is no draw. The three highest scores win.",
                "Only the three winners are announced, and only with approval of the exact wording. **Cooperation with publicity is voluntary.**",
                "Separately from the prize, everyone with a confirmed entry can receive a 30% discount on the subscription of all plans, for the first contract year of the subscription (not a prize), for an order by 31 May 2027."
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "A new website plus 12 months of the Care plan, at no cost to the winner. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The [contest terms](/en/contest/terms) describe the prize."
            },
            {
              "p": "The new website includes migration of existing public content from the old site, for a maximum of 8 hours, and only as that content stands. No rewriting, no new copy, no new design, no login systems and no third-party sites. Work beyond those 8 hours only with your consent, at the then-current normal rates. The winner (or their designer) supplies copy, design and photography; Rinsly builds. A webshop is not included in the prize. The website is delivered in Dutch and in English. The winner supplies the English text; Rinsly places it. Translation is not included."
            },
            {
              "p": "The 12 months start on handover (oplevering) of the new website. The Care subscription then ends by operation of law; there is no tacit renewal. At least one month before, Rinsly will write to you with the end date, the then-current list price of the Care plan, and how to continue or stop. It continues only if you give a written yes before the end date. Otherwise it ends, with handover under article 10 of the general terms."
            }
          ],
          "new": [
            {
              "p": "There are three winners. Each winner receives the same prize."
            },
            {
              "p": "**The prize is the first contract year of the Care plan (yearly subscription) free, worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize.**"
            },
            {
              "p": "Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The [contest terms](/en/contest/terms) describe the prize."
            }
          ]
        },
        {
          "old": [
            {
              "p": "The prize is not transferable and there is no cash alternative. A data-processing agreement comes with every plan."
            }
          ],
          "new": [
            {
              "p": "The prize is not transferable and there is no cash alternative. A data-processing agreement comes with every plan."
            },
            {
              "h": "Participant discount (not a prize)"
            },
            {
              "p": "Separately from the prize, everyone with a confirmed entry can receive a 30% participant discount on the subscription of all plans, for the first contract year of the subscription. If the first contract year is free because you won the contest, the 30% does not apply to you. The discount does not apply to the build or to additional work, and only under an agreement with Rinsly for which your written acceptance reaches us by 31 May 2027 at the latest. The discount is not a prize. The [contest terms](/en/contest/terms) describe who, what, how long and how to claim. The discount cannot be exchanged for cash."
            }
          ]
        },
        {
          "old": [
            {
              "p": "The jury assesses the entrant’s current, live website: not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            }
          ],
          "new": [
            {
              "p": "The jury assesses the entrant’s current, live website, not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            }
          ]
        },
        {
          "old": [
            {
              "ul": [
                "Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)",
                "Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)",
                "Judging: 13 to 23 April 2027",
                "Winner informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)",
                "Public announcement, only with approval of the exact wording: by Friday 7 May 2027",
                "Build start: after the prize agreement is signed, planned for May 2027 (beoogd mei 2027)"
              ]
            }
          ],
          "new": [
            {
              "ul": [
                "Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)",
                "Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)",
                "Judging: 13 to 23 April 2027",
                "Winners informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)",
                "Public announcement, only with approval of the exact wording: by Friday 7 May 2027",
                "Participant discount: order by 31 May 2027 at the latest"
              ]
            }
          ]
        },
        {
          "old": [
            {
              "p": "Yes. You do not need to buy anything or request a quote."
            }
          ],
          "new": [
            {
              "p": "Yes. You do not need to buy anything or request a quote to enter. You receive the prize and the participant discount only under an agreement with Rinsly."
            }
          ]
        },
        {
          "old": [
            {
              "p": "A new website plus 12 months of the Care plan, at no cost to the winner. Migration of existing public content is included, for a maximum of 8 hours, only as that content stands (no rewriting, new copy, new design, login systems or third-party sites). Additional work outside the plan, usage above the limits, and migration beyond 8 hours, only with your consent, at the then-current normal rates. The website is delivered in Dutch and in English. The winner supplies the English text; Rinsly places it. Translation is not included. The contest terms describe the prize."
            }
          ],
          "new": [
            {
              "p": "There are three winners. Each winner receives the same prize. The prize is the first contract year of the Care plan (yearly subscription) free, worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize. Additional work outside the plan and usage above the limits are charged at the then-current normal rates. The contest terms describe the prize."
            }
          ]
        },
        {
          "old": [
            {
              "p": "No. Only the winner, and only with approval of the exact wording."
            }
          ],
          "new": [
            {
              "p": "No. Only the three winners, and only with approval of the exact wording."
            }
          ]
        },
        {
          "old": [
            {
              "p": "By the jury, on the five criteria above, which carry equal weight, with no draw. Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027. The jury’s decision is final. On request, you will receive a short explanation of the assessment of your entry. A tie is broken by a jury vote; if the vote is tied, Yaron has the casting vote."
            }
          ],
          "new": [
            {
              "p": "By the jury, on the five criteria above, which carry equal weight, with no draw. The three entries with the highest scores are the winners. Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027. The jury’s decision is final. On request, you will receive a short explanation of the assessment of your entry. If entries have the same total score at the border between third and fourth place, the two jury members decide together; if they disagree, Yaron has the casting vote."
            }
          ]
        },
        {
          "old": [
            {
              "p": "The 12 months start on handover (oplevering). The subscription then ends by operation of law; there is no tacit renewal. At least one month before, Rinsly will write to you with the end date, the then-current list price of the Care plan, and how to continue or stop. It continues only if you give a written yes before the end date. Otherwise it ends, with handover under article 10 of the general terms."
            }
          ],
          "new": [
            {
              "p": "You have an agreement for 36 months. The first contract year of the Care plan is free. In years 2 and 3 you pay the then-current price of Care (with the yearly indexation on 1 January under article 4 of the general terms). After 36 months the agreement continues for an indefinite period and can be cancelled monthly. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize."
            }
          ]
        }
      ],
      "swaps": [
        {
          "from": "Know a business website that looks dated? Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. The winner receives a new website plus 12 months of the Care plan, at no cost to the winner. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The contest terms describe the prize.",
          "to": "Know a business website that looks dated? Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. There are three winners. The prize is the first contract year of the Care plan (yearly subscription) free, worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize. Separately from the prize, everyone with a confirmed entry can receive a 30% participant discount on the subscription of all plans, for the first contract year of the subscription, for an order by 31 May 2027; that is not a prize. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The contest terms describe the prize and the participant discount.",
          "count": 1
        },
        {
          "from": "What does the winner receive?",
          "to": "What do the winners receive?",
          "count": 1
        },
        {
          "from": "Does the winner have to take part in publicity?",
          "to": "Do the winners have to take part in publicity?",
          "count": 1
        },
        {
          "from": "How is the winner chosen?",
          "to": "How are the three winners chosen?",
          "count": 1
        },
        {
          "from": "What happens after the 12 months?",
          "to": "What happens after the first contract year?",
          "count": 1
        },
        {
          "from": "Purpose.. Running and judging this contest, confirming your e-mail address, contacting you about your entry, and contacting the winner about the prize. Entering is not a contract to build a website.",
          "to": "Purpose.. Running and judging this contest, confirming your e-mail address, contacting you about your entry, contacting the winners about the prize, and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Entering is not a contract to build a website.",
          "count": 1
        },
        {
          "from": "Legal basis.. Performance of your entry (Article 6(1)(b) GDPR). The winner is named only if they voluntarily approve the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize.",
          "to": "Legal basis.. Performance of your entry (Article 6(1)(b) GDPR). A winner is named only if that winner voluntarily approves the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize.",
          "count": 1
        },
        {
          "from": "Retention.. An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winner’s data is kept under the prize agreement.",
          "to": "Retention.. An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winners’ data is kept under the 36-month agreement.",
          "count": 1
        }
      ],
      "fields": [
        {
          "from": "Thank you. Your entry has been confirmed. If you win the contest, we will contact you by e-mail.",
          "to": "Thank you. Your entry has been confirmed. If you win the contest, we will contact you by e-mail. All participants with a confirmed entry can receive a 30% discount on the subscription of all plans, for the first contract year of the subscription, for an order by 31 May 2027; see the contest terms. We do not send you a separate promotional e-mail."
        }
      ],
      "inserts": [
        {
          "after": "What happens after the first contract year?",
          "q": "Do I get something as a participant too?",
          "a": "Separately from the prize, everyone with a confirmed entry can receive a 30% participant discount on the subscription of all plans, for the first contract year of the subscription. If the first contract year is free because you won the contest, the 30% does not apply to you. The discount does not apply to the build or to additional work, and only under an agreement with Rinsly for which your written acceptance reaches us by 31 May 2027 at the latest. The discount is not a prize. The contest terms describe who, what, how long and how to claim."
        }
      ],
      "metaDescription": "A contest by Rinsly from Woerden: 3 winners get the first year of Care free, under a 36-month agreement. Only for undertakings with a KvK number."
    }
  }
}
