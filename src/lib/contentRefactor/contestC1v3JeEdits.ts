/**
 * C1 v3 je-redo: the NL contest copy switches from formal u/uw to informal je/jouw (Yaron
 * 2 Dec 2026 11:06: je in all client texts). Source: Marketeer's list
 * /home/box/Rinsly/marketing/contest-woerden/C1-v3-je-redo.md (section 3 per file, section 4
 * for contestC1v3Edits.ts), Lawyer GO on the je-redo 9 Dec 2026 17:33 (final-go section 9), no tweaks.
 *
 * Runs after migration 20261209_150000_contest_c1_v3, so the `from` of every swap is the text
 * that migration writes (its published new/to/answer text). The match strings of c1_v3 itself are
 * not changed. Each swap is guarded by its exact current text and an exact count: a page whose
 * text differs is skipped as a whole and logged.
 *
 * Prize sentence (Yaron 9 Dec 2026 21:58: "drop the euro value from the pages"): the last swap of
 * the landing and of the terms, in NL and in EN, replaces the euro prize value and the
 * publication-date placeholder with the final text in Marketeer's builder block
 * (/home/box/Rinsly/marketing/contest-woerden/C1-v3-prize-final-builder.md, B1-B8; Lawyer GO 22:11).
 * The terms, in NL and in EN, also replace the buy-out paragraph (Lawyer follow-up B13/B14, which
 * supersedes B9/B10: the swap keeps the c1_v3 `from` and its `to` is the B13/B14 text).
 * The last swap of the terms, in NL and in EN, replaces the signing segment in the prize section
 * (Lawyer follow-up B11/B12).
 * The landing uses the standard variant, the terms the AV variant ("(zie Deelnemerskorting)" /
 * "(see Participant discount)"). EN changes too: the landing EN has the prize swap, the terms EN
 * the prize swap and the buy-out swap. EN privacy has no swaps. The find text is the
 * text as it stands in the c1_v3 output, with the placeholder instead of the date in Lawyer's file.
 * The prize swap ends with "Jaar 2 en 3" / "In years 2 and 3", which the je swaps that follow it in
 * the same sentence leave as they are, so the order of the swaps does not matter.
 */
import type { Swap } from './textSwaps'

export type JeSlug = 'prijsvraag' | 'prijsvraag-actievoorwaarden' | 'prijsvraag-privacy'

export const CONTEST_C1V3_JE_SWAPS: Record<JeSlug, Record<'nl' | 'en', readonly Swap[]>> = {
  "prijsvraag": {
    "nl": [
      {
        "from": "Kent u een bedrijfswebsite die er gedateerd uitziet?",
        "to": "Ken je een bedrijfswebsite die er gedateerd uitziet?",
        "count": 1
      },
      {
        "from": "Jaar 2 en 3 betaalt u de dan geldende prijs van Care.",
        "to": "Jaar 2 en 3 betaal je de dan geldende prijs van Care.",
        "count": 3
      },
      {
        "from": "U bent niet verplicht de prijs aan te nemen.",
        "to": "Je bent niet verplicht de prijs aan te nemen.",
        "count": 3
      },
      {
        "from": "Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com.",
        "to": "Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com.",
        "count": 3
      },
      {
        "from": "Kent u een bedrijf waarvan de website in aanmerking komt?",
        "to": "Ken je een bedrijf waarvan de website in aanmerking komt?",
        "count": 2
      },
      {
        "from": "Rinsly bewaart uw tip niet en neemt zelf geen contact op.",
        "to": "Rinsly bewaart je tip niet en neemt zelf geen contact op.",
        "count": 2
      },
      {
        "from": "Is het eerste contractjaar gratis omdat u de prijsvraag wint, dan geldt de 30% niet voor u.",
        "to": "Is het eerste contractjaar gratis omdat je de prijsvraag wint, dan geldt de 30% niet voor jou.",
        "count": 2
      },
      {
        "from": "De korting geldt niet voor de bouw en niet voor meerwerk, en alleen bij een overeenkomst met Rinsly waarvan uw schriftelijke aanvaarding uiterlijk 31 mei 2027 bij ons binnen is.",
        "to": "De korting geldt niet voor de bouw en niet voor meerwerk, en alleen bij een overeenkomst met Rinsly waarvan je schriftelijke aanvaarding uiterlijk 31 mei 2027 bij ons binnen is.",
        "count": 2
      },
      {
        "from": "beschrijven wie, waarop, hoe lang en hoe u de korting aanvraagt.",
        "to": "beschrijven wie, waarop, hoe lang en hoe je de korting aanvraagt.",
        "count": 2
      },
      {
        "from": "Het is geen oordeel over uw vak.",
        "to": "Het is geen oordeel over je vak.",
        "count": 1
      },
      {
        "from": "U hoeft niets te kopen of aan te vragen om mee te doen.",
        "to": "Je hoeft niets te kopen of aan te vragen om mee te doen.",
        "count": 1
      },
      {
        "from": "De prijs en de deelnemerskorting krijgt u alleen bij een overeenkomst met Rinsly.",
        "to": "De prijs en de deelnemerskorting krijg je alleen bij een overeenkomst met Rinsly.",
        "count": 1
      },
      {
        "from": "U mag alleen zelf de link naar deze pagina doorsturen.",
        "to": "Je mag alleen zelf de link naar deze pagina doorsturen.",
        "count": 1
      },
      {
        "from": "Op verzoek krijgt u een korte toelichting op de beoordeling van uw inzending.",
        "to": "Op verzoek krijg je een korte toelichting op de beoordeling van je inzending.",
        "count": 1
      },
      {
        "from": "U hebt een overeenkomst voor 36 maanden.",
        "to": "Je hebt een overeenkomst voor 36 maanden.",
        "count": 1
      },
      {
        "from": "Jaar 2 en 3 betaalt u de dan geldende prijs van Care (met de jaarlijkse indexatie per 1 januari uit artikel 4 van de algemene voorwaarden).",
        "to": "Jaar 2 en 3 betaal je de dan geldende prijs van Care (met de jaarlijkse indexatie per 1 januari uit artikel 4 van de algemene voorwaarden).",
        "count": 1
      },
      {
        "from": "Vul het formulier in als u bevoegd bent namens uw bedrijf.",
        "to": "Vul het formulier in als je bevoegd bent namens je bedrijf.",
        "count": 1
      },
      {
        "from": "voordat u verzendt.",
        "to": "voordat je verzendt.",
        "count": 1
      },
      {
        "from": "Na het verzenden vragen wij u uw inzending te bevestigen via de link in de e-mail.",
        "to": "Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.",
        "count": 1
      },
      {
        "from": "Wij sturen u geen aparte actiemail.",
        "to": "Wij sturen je geen aparte actiemail.",
        "count": 1
      },
      {
        "from": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die u in het inzendformulier invult.",
        "to": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die je in het inzendformulier invult.",
        "count": 1
      },
      {
        "from": "Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als u die invult, een korte toelichting.",
        "to": "Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als je die invult, een korte toelichting.",
        "count": 1
      },
      {
        "from": "Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, het contact met de winnaars over de prijs, en, alleen als u de deelnemerskorting aanvraagt, het controleren van uw deelname voor die korting.",
        "to": "Het uitvoeren en beoordelen van deze prijsvraag, je e-mailadres bevestigen, het contact over je inzending, het contact met de winnaars over de prijs, en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting.",
        "count": 1
      },
      {
        "from": "De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG).",
        "to": "De uitvoering van je deelname (artikel 6 lid 1 onder b AVG).",
        "count": 1
      },
      {
        "from": "De jury ziet uw inzending om te beoordelen.",
        "to": "De jury ziet je inzending om te beoordelen.",
        "count": 1
      },
      {
        "from": "Uw rechten.",
        "to": "Je rechten.",
        "count": 1
      },
      {
        "from": "U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid.",
        "to": "Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid.",
        "count": 1
      },
      {
        "from": "U kunt een klacht indienen bij de Autoriteit Persoonsgegevens.",
        "to": "Je kunt een klacht indienen bij de Autoriteit Persoonsgegevens.",
        "count": 1
      },
      {
        "from": "Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij u daar later zelf om vraagt.",
        "to": "Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij je daar later zelf om vraagt.",
        "count": 1
      },
      {
        "from": "U kunt inzenden vanaf dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam).",
        "to": "Je kunt inzenden vanaf dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam).",
        "count": 1
      },
      {
        "from": "Controleer uw e-mail om te bevestigen",
        "to": "Controleer je e-mail om te bevestigen",
        "count": 2
      },
      {
        "from": "Dank u.",
        "to": "Dank je.",
        "count": 3
      },
      {
        "from": "Uw inzending telt pas mee als u die via de link in de e-mail bevestigt.",
        "to": "Je inzending telt pas mee als je die via de link in de e-mail bevestigt.",
        "count": 2
      },
      {
        "from": "Uw inzending is bevestigd",
        "to": "Je inzending is bevestigd",
        "count": 2
      },
      {
        "from": "Als u de prijsvraag wint, nemen wij per e-mail contact met u op.",
        "to": "Als je de prijsvraag wint, nemen wij per e-mail contact met jou op.",
        "count": 1
      },
      {
        "from": "Bevestig uw inzending",
        "to": "Bevestig je inzending",
        "count": 2
      },
      {
        "from": "U bent bijna klaar.",
        "to": "Je bent bijna klaar.",
        "count": 1
      },
      {
        "from": "Klik op de knop hieronder om uw e-mailadres en uw inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ te bevestigen.",
        "to": "Klik op de knop hieronder om je e-mailadres en je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ te bevestigen.",
        "count": 1
      },
      {
        "from": "U ontvangt deze e-mail omdat er een inzending is gedaan voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly, met dit e-mailadres.",
        "to": "Je ontvangt deze e-mail omdat er een inzending is gedaan voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly, met dit e-mailadres.",
        "count": 1
      },
      {
        "from": "Uw inzending telt pas mee als u die bevestigt via de knop of de link hieronder.",
        "to": "Je inzending telt pas mee als je die bevestigt via de knop of de link hieronder.",
        "count": 1
      },
      {
        "from": "U hebt daar 7 dagen de tijd voor, en uiterlijk tot de sluiting van de inschrijving.",
        "to": "Je hebt daar 7 dagen de tijd voor, en uiterlijk tot de sluiting van de inschrijving.",
        "count": 1
      },
      {
        "from": "Hebt u zich niet aangemeld?",
        "to": "Heb je je niet aangemeld?",
        "count": 1
      },
      {
        "from": "Dan kunt u dit bericht negeren.",
        "to": "Dan kun je dit bericht negeren.",
        "count": 1
      },
      {
        "from": "Dit is een servicebericht over uw inzending, geen marketing.",
        "to": "Dit is een servicebericht over je inzending, geen marketing.",
        "count": 1
      },
      {
        "from": "Lukt het dan nog niet, dan kunt u mailen naar contact@rinsly.com.",
        "to": "Lukt het dan nog niet, dan kun je mailen naar contact@rinsly.com.",
        "count": 1
      },
      {
        "from": "Kent u een bedrijf dat in aanmerking komt?",
        "to": "Ken je een bedrijf dat in aanmerking komt?",
        "count": 1
      },
      {
        "from": "U mag toelichten waarom deze huidige website in aanmerking komt, bijvoorbeeld op uitstraling, vindbaarheid (SEO), snelheid, kwaliteit/techniek of verhaal.",
        "to": "Je mag toelichten waarom deze huidige website in aanmerking komt, bijvoorbeeld op uitstraling, vindbaarheid (SEO), snelheid, kwaliteit/techniek of verhaal.",
        "count": 1
      },
      {
        "from": ", ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3",
        "to": ", bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care; de winnaar betaalt voor dat jaar niets. Jaar 2 en 3",
        "count": 3
      }
    ],
    "en": [
      {
        "from": ", worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3",
        "to": ", under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription with the participant discount; the winner pays nothing for that year. In years 2 and 3",
        "count": 3
      }
    ]
  },
  "prijsvraag-actievoorwaarden": {
    "nl": [
      {
        "from": "Jaar 2 en 3 betaalt u de dan geldende prijs van Care.",
        "to": "Jaar 2 en 3 betaal je de dan geldende prijs van Care.",
        "count": 2
      },
      {
        "from": "U bent niet verplicht de prijs aan te nemen.",
        "to": "Je bent niet verplicht de prijs aan te nemen.",
        "count": 1
      },
      {
        "from": "Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com.",
        "to": "Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com.",
        "count": 2
      },
      {
        "from": "Is het eerste contractjaar gratis omdat u de prijsvraag wint, dan geldt de 30% niet voor u.",
        "to": "Is het eerste contractjaar gratis omdat je de prijsvraag wint, dan geldt de 30% niet voor jou.",
        "count": 1
      },
      {
        "from": "U hoeft niets te kopen of aan te vragen om mee te doen.",
        "to": "Je hoeft niets te kopen of aan te vragen om mee te doen.",
        "count": 1
      },
      {
        "from": "De prijs en de deelnemerskorting krijgt u alleen bij een overeenkomst met Rinsly.",
        "to": "De prijs en de deelnemerskorting krijg je alleen bij een overeenkomst met Rinsly.",
        "count": 1
      },
      {
        "from": "Deelnemerskorting: bestellen uiterlijk 31 mei 2027 (uw schriftelijke aanvaarding moet dan binnen zijn)",
        "to": "Deelnemerskorting: bestellen uiterlijk 31 mei 2027 (je schriftelijke aanvaarding moet dan binnen zijn)",
        "count": 1
      },
      {
        "from": "U maakt zelf een inzending via het formulier op de pagina van deze prijsvraag.",
        "to": "Je maakt zelf een inzending via het formulier op de pagina van deze prijsvraag.",
        "count": 1
      },
      {
        "from": "Een ander mag u alleen de link naar die pagina sturen.",
        "to": "Een ander mag jou alleen de link naar die pagina sturen.",
        "count": 1
      },
      {
        "from": "U bent pas deelnemer als u zelf inzendt.",
        "to": "Je bent pas deelnemer als je zelf inzendt.",
        "count": 1
      },
      {
        "from": "De criteria gaan over de huidige website van de deelnemer, niet over uw bedrijf of over u, en niet over Rinsly.",
        "to": "De criteria gaan over de huidige website van de deelnemer, niet over je bedrijf of over jou, en niet over Rinsly.",
        "count": 1
      },
      {
        "from": "Wat u kunt winnen",
        "to": "Wat je kunt winnen",
        "count": 1
      },
      {
        "from": "Vanaf het tweede contractjaar betaalt u de dan geldende prijs van Care, volgens artikel 4 van de algemene voorwaarden (facturatie vooraf, per maand of per jaar naar uw keuze; jaarlijkse aanpassing per 1 januari aan de consumentenprijsindex van het CBS).",
        "to": "Vanaf het tweede contractjaar betaal je de dan geldende prijs van Care, volgens artikel 4 van de algemene voorwaarden (facturatie vooraf, per maand of per jaar naar je keuze; jaarlijkse aanpassing per 1 januari aan de consumentenprijsindex van het CBS).",
        "count": 1
      },
      {
        "from": "Voor de korting is een overeenkomst met Rinsly nodig, maar geen overeenkomst voor 36 maanden; meedoen verplicht u nergens toe.",
        "to": "Voor de korting is een overeenkomst met Rinsly nodig, maar geen overeenkomst voor 36 maanden; meedoen verplicht je nergens toe.",
        "count": 1
      },
      {
        "from": "30% van de prijs uit de prijslijst van Rinsly die op de dag van uw bestelling geldt, excl.",
        "to": "30% van de prijs uit de prijslijst van Rinsly die op de dag van je bestelling geldt, excl.",
        "count": 1
      },
      {
        "from": "Uw schriftelijke aanvaarding van ons voorstel moet dan bij Rinsly binnen zijn.",
        "to": "Je schriftelijke aanvaarding van ons voorstel moet dan bij Rinsly binnen zijn.",
        "count": 1
      },
      {
        "from": "vermeld bij uw bestelling dat u hebt meegedaan, met het KvK-nummer en het e-mailadres van uw inzending.",
        "to": "vermeld bij je bestelling dat je hebt meegedaan, met het KvK-nummer en het e-mailadres van je inzending.",
        "count": 1
      },
      {
        "from": "Wij sturen u geen aparte actiemail.",
        "to": "Wij sturen je geen aparte actiemail.",
        "count": 1
      },
      {
        "from": "Wij sturen elke winnaar de tekst vooraf; zonder uw akkoord op die tekst publiceren wij niets.",
        "to": "Wij sturen elke winnaar de tekst vooraf; zonder je akkoord op die tekst publiceren wij niets.",
        "count": 1
      },
      {
        "from": "Tot de uitslag bekend is, kunt u zich zonder opgave van reden terugtrekken.",
        "to": "Tot de uitslag bekend is, kun je je zonder opgave van reden terugtrekken.",
        "count": 1
      },
      {
        "from": "Rinsly is verantwoordelijk voor de verwerking van de gegevens die u invult: bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en eventueel uw toelichting.",
        "to": "Rinsly is verantwoordelijk voor de verwerking van de gegevens die je invult: bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en eventueel je toelichting.",
        "count": 1
      },
      {
        "from": "Doel: het uitvoeren en beoordelen van de prijsvraag, uw e-mailadres bevestigen, en het contact met de winnaars over de prijs en, alleen als u de deelnemerskorting aanvraagt, het controleren van uw deelname voor die korting.",
        "to": "Doel: het uitvoeren en beoordelen van de prijsvraag, je e-mailadres bevestigen, en het contact met de winnaars over de prijs en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting.",
        "count": 1
      },
      {
        "from": "U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en u kunt een klacht indienen bij de Autoriteit Persoonsgegevens.",
        "to": "Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en je kunt een klacht indienen bij de Autoriteit Persoonsgegevens.",
        "count": 1
      },
      {
        "from": "Mail uw klacht naar contact@rinsly.com.",
        "to": "Mail je klacht naar contact@rinsly.com.",
        "count": 1
      },
      {
        "from": "Rinsly kan een inzending uitsluiten of een winnaar diskwalificeren bij onjuiste gegevens, als u niet bevoegd was de website in te zenden, bij manipulatie, of als de inzending niet aan deze voorwaarden voldoet.",
        "to": "Rinsly kan een inzending uitsluiten of een winnaar diskwalificeren bij onjuiste gegevens, als je niet bevoegd was de website in te zenden, bij manipulatie, of als de inzending niet aan deze voorwaarden voldoet.",
        "count": 1
      },
      {
        "from": "“Ouderwetst” gaat over hoe de website eruitziet, niet over uw bedrijf of over u.",
        "to": "“Ouderwetst” gaat over hoe de website eruitziet, niet over je bedrijf of over jou.",
        "count": 1
      },
      {
        "from": ", ter waarde van €439,45 excl. btw (lijstprijs jaarabonnement Care op [datum publicatie]), bij een overeenkomst voor 36 maanden. Jaar 2 en 3",
        "to": ", bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care (zie Deelnemerskorting); de winnaar betaalt voor dat jaar niets. Jaar 2 en 3",
        "count": 1
      },
      {
        "from": "Zegt een winnaar tijdens de 36 maanden op, dan geldt artikel 9 lid 2: tussentijdse opzegging is mogelijk via een afkoop, of de winnaar betaalt de resterende maanden van de minimumlooptijd en behoudt de website. Het gratis eerste contractjaar telt bij die berekening niet als te betalen maanden mee. De afkoop volgt de standaardregeling voor elke klant; hoe de afkoop wordt berekend, staat in het voorstel van de winnaar.",
        "to": "Zegt een winnaar tijdens de 36 maanden op, dan betaalt de winnaar de afkoop die in het voorstel van de winnaar staat. Die afkoop is voor elke winnaar gelijk en volgt de regeling voor elke klant met gratis bouw: de winnaar betaalt de abonnementsvergoeding van Care voor elke resterende maand van de minimumlooptijd (artikel 9 lid 2 van de algemene voorwaarden), voor de maanden 13 tot en met 36. Het gratis eerste contractjaar telt niet als te betalen maanden mee. De winnaar behoudt de website.",
        "count": 1
      },
      {
        "from": "Rinsly legt de 36 maanden en het gratis eerste contractjaar vast in het voorstel. Zonder die overeenkomst is er geen prijs.",
        "to": "Rinsly legt de 36 maanden, het gratis eerste contractjaar en de afkoop bij tussentijdse beëindiging vast in het voorstel. De overeenkomst is gesloten zodra de schriftelijke aanvaarding van het voorstel bij Rinsly binnen is. De winnaar sluit de overeenkomst uiterlijk drie maanden nadat wij de winnaar over de uitslag hebben geïnformeerd; daarna vervalt de prijs. Zonder die overeenkomst is er geen prijs.",
        "count": 1
      }
    ],
    "en": [
      {
        "from": ", worth €439.45 excl. VAT (list price of the yearly Care subscription on [publication date]), under an agreement for 36 months. In years 2 and 3",
        "to": ", under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription (see Participant discount) with the participant discount; the winner pays nothing for that year. In years 2 and 3",
        "count": 1
      },
      {
        "from": "If a winner cancels during the 36 months, article 9 paragraph 2 applies: early cancellation is possible through a buy-out, or the winner pays the remaining months of the minimum term and keeps the website. For that calculation, the free first contract year does not count as months to be paid. The buy-out follows the standard arrangement for every client; how the buy-out is calculated is set out in the winner’s proposal.",
        "to": "If a winner cancels during the 36 months, the winner pays the buy-out set out in the winner’s proposal. That buy-out is the same for every winner and follows the arrangement for every client with a free build: the winner pays the Care subscription fee for each remaining month of the minimum term (article 9 paragraph 2 of the general terms), for months 13 to 36. The free first contract year does not count as months to be paid. The winner keeps the website.",
        "count": 1
      },
      {
        "from": "Rinsly records the 36 months and the free first contract year in the proposal. Without that agreement there is no prize.",
        "to": "Rinsly records the 36 months, the free first contract year and the buy-out on early termination in the proposal. The agreement is concluded once Rinsly has received the written acceptance of the proposal. The winner concludes the agreement no later than three months after we inform the winner of the result; after that the prize lapses. Without that agreement there is no prize.",
        "count": 1
      }
    ]
  },
  "prijsvraag-privacy": {
    "nl": [
      {
        "from": "Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com.",
        "to": "Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com.",
        "count": 1
      },
      {
        "from": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die u in het inzendformulier invult.",
        "to": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die je in het inzendformulier invult.",
        "count": 1
      },
      {
        "from": "Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als u die invult, een korte toelichting.",
        "to": "Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als je die invult, een korte toelichting.",
        "count": 1
      },
      {
        "from": "Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, het contact met de winnaars over de prijs, en, alleen als u de deelnemerskorting aanvraagt, het controleren van uw deelname voor die korting.",
        "to": "Het uitvoeren en beoordelen van deze prijsvraag, je e-mailadres bevestigen, het contact over je inzending, het contact met de winnaars over de prijs, en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting.",
        "count": 1
      },
      {
        "from": "De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG).",
        "to": "De uitvoering van je deelname (artikel 6 lid 1 onder b AVG).",
        "count": 1
      },
      {
        "from": "De jury ziet uw inzending om te beoordelen.",
        "to": "De jury ziet je inzending om te beoordelen.",
        "count": 1
      },
      {
        "from": "Uw rechten.",
        "to": "Je rechten.",
        "count": 1
      },
      {
        "from": "U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid.",
        "to": "Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid.",
        "count": 1
      },
      {
        "from": "U kunt een klacht indienen bij de Autoriteit Persoonsgegevens.",
        "to": "Je kunt een klacht indienen bij de Autoriteit Persoonsgegevens.",
        "count": 1
      },
      {
        "from": "Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij u daar later zelf om vraagt.",
        "to": "Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij je daar later zelf om vraagt.",
        "count": 1
      }
    ],
    "en": []
  }
}
