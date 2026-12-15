/**
 * Marketeer's final contest copy, taken from
 * /home/box/Rinsly/marketing/contest-woerden/ (landing-copy-nl/en.md,
 * actievoorwaarden-nl/en.md, privacy-notice-nl/en.md, entry-form.md,
 * page-ui-copy.md). Editorial notes and HTML comments are not included.
 * The entry form's field labels, boxes, privacy line, submit label, field errors and share
 * block follow the 13 Dec 2026 form spec and live in src/lib/contestFormCopy.ts.
 * Visitor-facing only; lint-content.mjs scans this file for em dashes.
 */
export type ContestLocale = 'nl' | 'en'

export type ProseNode = { h: string } | { p: string } | { ul: readonly string[] } | { ol: readonly string[] }

export type CopySection = { title: string; prose: ProseNode[]; anchor?: string }

export const CONTEST_SEED_COPY = {
  "landing": {
    "nl": {
      "pageTitle": "Ouderwetste bedrijfswebsite",
      "hero": {
        "eyebrow": "Een prijsvraag van Rinsly uit Woerden.",
        "title": "Ouderwetste bedrijfswebsite",
        "intro": "Ken je een bedrijfswebsite die er gedateerd uitziet? Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Er zijn drie winnaars. De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care; de winnaar betaalt voor dat jaar niets. Jaar 2 en 3 betaal je de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. Je bent niet verplicht de prijs aan te nemen. Los van de prijs kan iedereen met een bevestigde inzending 30% deelnemerskorting krijgen op het abonnement van alle pakketten, voor het eerste contractjaar van het abonnement, bij een bestelling uiterlijk 31 mei 2027; dat is geen prijs. Meerwerk buiten het pakket en verbruik boven de limieten worden berekend tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs en de deelnemerskorting.\n\nDit is een actie van Rinsly, om ons lokaal bekend te maken. Rinsly bouwt en host websites. Alleen bedrijven kunnen meedoen."
      },
      "heroCta": "Doe mee met het formulier hieronder. Lees eerst de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden).",
      "sections": [
        {
          "title": "Hoe het werkt",
          "prose": [
            {
              "ol": [
                "Een bedrijf zendt zelf in, via het formulier op deze pagina. Deelname is gratis. Meedoen is geen overeenkomst voor het bouwen van een website.",
                "Na het verzenden sturen wij een e-mail naar het opgegeven adres. Een inzending telt pas mee na bevestiging via de link in die e-mail. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd.",
                "Ken je een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart je tip niet en neemt zelf geen contact op.",
                "Een jury beoordeelt de live website aan de hand van gepubliceerde criteria. Er wordt niet geloot. De drie hoogste scores winnen.",
                "Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website. Dat hoort bij meedoen. De tekst publiceren wij niet zonder je akkoord.",
                "Los van de prijs kan iedereen met een bevestigde inzending 30% korting krijgen op het abonnement van alle pakketten, voor het eerste contractjaar van het abonnement (geen prijs), bij een bestelling uiterlijk 31 mei 2027."
              ]
            }
          ]
        },
        {
          "title": "De prijs",
          "prose": [
            {
              "p": "Er zijn drie winnaars. Elke winnaar krijgt dezelfde prijs."
            },
            {
              "p": "**De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care; de winnaar betaalt voor dat jaar niets. Jaar 2 en 3 betaal je de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. Je bent niet verplicht de prijs aan te nemen.**"
            },
            {
              "p": "Meerwerk buiten het pakket en verbruik boven de limieten worden berekend tegen de dan geldende normale tarieven. De [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) beschrijven de prijs."
            },
            {
              "p": "De prijs is niet overdraagbaar en er is geen bedrag in plaats van de prijs. Een verwerkersovereenkomst hoort bij ieder pakket."
            },
            {
              "h": "Deelnemerskorting (geen prijs)"
            },
            {
              "p": "Los van de prijs kan iedereen met een bevestigde inzending 30% deelnemerskorting op het abonnement van alle pakketten krijgen, voor het eerste contractjaar van het abonnement. Is het eerste contractjaar gratis omdat je de prijsvraag wint, dan geldt de 30% niet voor jou. De korting geldt niet voor de bouw en niet voor meerwerk, en alleen bij een overeenkomst met Rinsly waarvan je schriftelijke aanvaarding uiterlijk 31 mei 2027 bij ons binnen is. De korting is geen prijs. De [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) beschrijven wie, waarop, hoe lang en hoe je de korting aanvraagt. De korting kan niet worden omgezet in geld."
            }
          ]
        },
        {
          "title": "De criteria",
          "prose": [
            {
              "ol": [
                "Uitstraling: hoe de huidige website van de deelnemer eruitziet.",
                "Vindbaarheid (SEO): hoe vindbaar de huidige website van de deelnemer is.",
                "Snelheid: hoe snel de huidige website van de deelnemer is.",
                "Kwaliteit/techniek: de kwaliteit en de techniek van de huidige website van de deelnemer.",
                "Verhaal: hoe de huidige website het verhaal van het bedrijf vertelt."
              ]
            },
            {
              "p": "De jury beoordeelt de huidige, live website van de deelnemer, niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            },
            {
              "p": "Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027."
            },
            {
              "p": "“Ouderwetst” betekent hier: de site ziet er gedateerd uit. Het is geen oordeel over je vak."
            }
          ]
        },
        {
          "title": "De jury",
          "prose": [
            {
              "p": "De jury bestaat uit Yaron (Rinsly, ontwikkelkant) en Sven de Boer (Up2Brand, ontwerpkant). Up2Brand is een partner van Rinsly. Dit is geen onafhankelijke jury."
            }
          ]
        },
        {
          "title": "Data",
          "prose": [
            {
              "ul": [
                "Inzendingen open: vanaf de publicatie van deze pagina",
                "Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)",
                "Beoordeling door de jury: 13 tot en met 23 april 2027",
                "Bericht aan de winnaars: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)",
                "Bekendmaking van de winnaars: uiterlijk vrijdag 7 mei 2027, tenzij een winnaar de tekst nog moet goedkeuren",
                "Deelnemerskorting: bestellen uiterlijk 31 mei 2027"
              ]
            },
            {
              "p": "Inzendingen die na de sluitingstijd binnenkomen, tellen niet mee. Rinsly kan de termijn alleen verlengen of eerder beëindigen om gewichtige redenen, en maakt dat bekend op de pagina van deze prijsvraag."
            }
          ]
        }
      ],
      "faq": {
        "title": "Veelgestelde vragen",
        "items": [
          {
            "q": "Wie mag meedoen?",
            "a": "Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden."
          },
          {
            "q": "Is meedoen gratis?",
            "a": "Ja. Je hoeft niets te kopen of aan te vragen om mee te doen. De prijs en de deelnemerskorting krijg je alleen bij een overeenkomst met Rinsly."
          },
          {
            "q": "Kan ik een ander bedrijf opgeven?",
            "a": "Je mag alleen zelf de link naar deze pagina doorsturen. Rinsly bewaart die tip niet en neemt geen contact op. Een bedrijf doet pas mee als het zelf inzendt."
          },
          {
            "q": "Wat kunnen de winnaars winnen?",
            "a": "Er zijn drie winnaars. Elke winnaar krijgt dezelfde prijs. De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care; de winnaar betaalt voor dat jaar niets. Jaar 2 en 3 betaal je de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. Je bent niet verplicht de prijs aan te nemen. Meerwerk buiten het pakket en verbruik boven de limieten worden berekend tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs."
          },
          {
            "q": "Wat betekent de bekendmaking voor winnaars?",
            "a": "De bekendmaking van de drie winnaars, met bedrijfsnaam en website, hoort bij meedoen; dat bevestig je bij het inschrijven. De tekst publiceren wij niet zonder je akkoord. Een interview, foto, testimonial of case is vrijwillig: daarvoor vragen wij apart toestemming. De prijs hangt daar niet van af."
          },
          {
            "q": "Wordt er een lijst van deelnemers gepubliceerd?",
            "a": "Nee. Alleen de drie winnaars, met bedrijfsnaam en website. De tekst laten wij je vooraf zien en publiceren wij niet zonder je akkoord. Komen we er samen niet uit, dan noemen we alleen je bedrijfsnaam en website."
          },
          {
            "q": "Hoe worden de drie winnaars gekozen?",
            "a": "Door de jury, op de vijf criteria hierboven, die even zwaar tellen, zonder loting. De drie inzendingen met de hoogste scores zijn de winnaars. Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027. De beslissing van de jury is bindend. Op verzoek krijg je een korte toelichting op de beoordeling van je inzending. Bij een gelijke totaalscore op de grens tussen plaats 3 en 4 beslissen de twee juryleden samen; zijn zij het niet eens, dan geeft Yaron de doorslag."
          },
          {
            "q": "Moet ik mijn inzending bevestigen?",
            "a": "Ja. Na het verzenden van het formulier sturen wij een e-mail naar het opgegeven adres. Een inzending telt pas mee na bevestiging via de link in die e-mail. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. De bevestigingsmail is een servicebericht, geen marketing."
          },
          {
            "q": "Tellen late inzendingen mee?",
            "a": "Nee. Inzendingen die na de sluitingstijd binnenkomen, tellen niet mee. Hetzelfde geldt voor inzendingen die niet op tijd zijn bevestigd. Rinsly kan de termijn alleen verlengen of eerder beëindigen om gewichtige redenen, en maakt dat bekend op deze pagina."
          },
          {
            "q": "Wat gebeurt er na het eerste contractjaar?",
            "a": "Je hebt een overeenkomst voor 36 maanden. Het eerste contractjaar van het pakket Care is gratis. Jaar 2 en 3 betaal je de dan geldende prijs van Care (met de jaarlijkse indexatie per 1 januari uit artikel 4 van de algemene voorwaarden). Na 36 maanden loopt de overeenkomst door voor onbepaalde tijd en is zij maandelijks opzegbaar. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs."
          },
          {
            "q": "Krijg ik als deelnemer ook iets?",
            "a": "Los van de prijs kan iedereen met een bevestigde inzending 30% deelnemerskorting op het abonnement van alle pakketten krijgen, voor het eerste contractjaar van het abonnement. Is het eerste contractjaar gratis omdat je de prijsvraag wint, dan geldt de 30% niet voor jou. De korting geldt niet voor de bouw en niet voor meerwerk, en alleen bij een overeenkomst met Rinsly waarvan je schriftelijke aanvaarding uiterlijk 31 mei 2027 bij ons binnen is. De korting is geen prijs. De actievoorwaarden beschrijven wie, waarop, hoe lang en hoe je de korting aanvraagt."
          }
        ]
      },
      "formLead": "Vul het [formulier](#inzending) in als je de eigenaar bent van het bedrijf dat je inschrijft. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat je verzendt. Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.",
      "form": {
        "title": "Doe mee",
        "intro": "Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden. Per bedrijf is één inzending mogelijk. Deelname is gratis.",
        "declineNote": "Wij kunnen een inzending weigeren als die niet aan de voorwaarden voldoet.",
        "organiser": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com",
        "messages": {
          "missing": "Niet alle verplichte velden zijn (geldig) ingevuld. Controleer de gemarkeerde velden en de verklaringen, en probeer het opnieuw.",
          "successTitle": "Controleer je e-mail om te bevestigen",
          "successText": "Dank je. Wij sturen een e-mail naar het opgegeven adres. Je inzending telt pas mee als je die via de link in de e-mail bevestigt. De link is 7 dagen geldig, en uiterlijk tot de sluiting.",
          "error": "Het verzenden is niet gelukt. Probeer het later opnieuw. Lukt het dan nog niet, dan kun je mailen naar contact@rinsly.com.",
          "notYetOpen": "Inzenden kan vanaf de publicatie van deze pagina.",
          "closed": "De inschrijving is gesloten. Nieuwe inzendingen worden niet meer in behandeling genomen.",
          "rateLimited": "Dit is nu even niet gelukt. Probeer het later opnieuw, of mail naar contact@rinsly.com.",
          "verifySent": {
            "title": "Controleer je e-mail om te bevestigen",
            "text": "Dank je. Wij sturen een e-mail naar het opgegeven adres. Je inzending telt pas mee als je die via de link in de e-mail bevestigt. De link is 7 dagen geldig, en uiterlijk tot de sluiting. De bevestigingsmail is een servicebericht, geen marketing.",
            "noMail": "Geen bevestigingsmail ontvangen? Kijk ook in de map ongewenste mail. Is de mail er dan nog niet, stuur dan een bericht naar contact@rinsly.com."
          },
          "verified": {
            "title": "Je inzending is bevestigd",
            "text": "Dank je. Je inzending is bevestigd. Als je de prijsvraag wint, nemen wij per e-mail contact met jou op. Alle deelnemers met een bevestigde inzending kunnen 30% korting krijgen op het abonnement van alle pakketten, voor het eerste contractjaar van het abonnement, bij een bestelling uiterlijk 31 mei 2027; zie de actievoorwaarden. Wij sturen je geen aparte actiemail."
          },
          "verifyExpired": {
            "title": "Deze link is niet geldig",
            "text": "Deze bevestigingslink is ongeldig of niet meer geldig. Is de termijn van 7 dagen verstreken, of is de inschrijving al gesloten, dan telt de inzending niet mee en verwijderen wij de gegevens."
          },
          "verifyConfirm": {
            "title": "Bevestig je inzending",
            "text": "Je bent bijna klaar. Klik op de knop hieronder om je e-mailadres en je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ te bevestigen.",
            "confirmLabel": "Inzending bevestigen"
          }
        },
        "verifyEmail": {
          "subject": "Bevestig je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’",
          "body": "Goedendag,\n\nJe ontvangt deze e-mail omdat er een inzending is gedaan voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly, met dit e-mailadres. Je inzending telt pas mee als je die bevestigt via de knop of de link hieronder. Je hebt daar 7 dagen de tijd voor, en uiterlijk tot de sluiting van de inschrijving.\n\nHeb je je niet aangemeld? Dan kun je dit bericht negeren. Zonder bevestiging verwijderen wij de gegevens.",
          "outro": "Dit is een servicebericht over je inzending, geen marketing.\n\nVragen? Mail naar contact@rinsly.com.\n\nMet vriendelijke groet,\nRinsly\n\nRinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835"
        }
      }
    },
    "en": {
      "pageTitle": "Most old-fashioned business website",
      "hero": {
        "eyebrow": "A contest by Rinsly from Woerden.",
        "title": "Most old-fashioned business website",
        "intro": "Know a business website that looks dated? Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. There are three winners. The prize is the first contract year of the Care plan (yearly subscription) free, under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription with the participant discount; the winner pays nothing for that year. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize. Separately from the prize, everyone with a confirmed entry can receive a 30% participant discount on the subscription of all plans, for the first contract year of the subscription, for an order by 31 May 2027; that is not a prize. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The contest terms describe the prize and the participant discount.\n\nThis is an action by Rinsly, to make ourselves known locally. Rinsly builds and hosts websites. Only businesses may enter."
      },
      "heroCta": "Enter with the form below. Please read the [contest terms](/en/contest/terms) first.",
      "sections": [
        {
          "title": "How it works",
          "prose": [
            {
              "ol": [
                "A business enters itself, through the form on this page. Entry is free. Entering is not a contract to build a website.",
                "After you send the form, we e-mail the address you gave. An entry counts only after you confirm it via the link in that e-mail. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed.",
                "Know a business whose website may qualify? Send the link to this page yourself. Rinsly does not store your tip and will not make contact.",
                "A jury scores the live website against published criteria. There is no draw. The three highest scores win.",
                "Only the three winners are announced, with business name and website. That is part of taking part. We do not publish the text without your approval.",
                "Separately from the prize, everyone with a confirmed entry can receive a 30% discount on the subscription of all plans, for the first contract year of the subscription (not a prize), for an order by 31 May 2027."
              ]
            }
          ]
        },
        {
          "title": "The prize",
          "prose": [
            {
              "p": "There are three winners. Each winner receives the same prize."
            },
            {
              "p": "**The prize is the first contract year of the Care plan (yearly subscription) free, under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription with the participant discount; the winner pays nothing for that year. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize.**"
            },
            {
              "p": "Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The [contest terms](/en/contest/terms) describe the prize."
            },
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
          "title": "The criteria",
          "prose": [
            {
              "ol": [
                "Look (uitstraling): how the entrant’s current website looks.",
                "Discoverability (SEO): how findable the entrant’s current website is.",
                "Speed (snelheid): how fast the entrant’s current website is.",
                "Quality/technique (kwaliteit/techniek): the quality and the technique of the entrant’s current website.",
                "Story (verhaal): how the current website tells the business’s story."
              ]
            },
            {
              "p": "The jury assesses the entrant’s current, live website, not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            },
            {
              "p": "Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027."
            },
            {
              "p": "“Ouderwetst” here means the site looks dated. It is not a judgment of your trade."
            }
          ]
        },
        {
          "title": "The jury",
          "prose": [
            {
              "p": "The jury is Yaron (Rinsly, development) and Sven de Boer (Up2Brand, design). Up2Brand is a Rinsly partner. This is not an independent jury."
            }
          ]
        },
        {
          "title": "Dates",
          "prose": [
            {
              "ul": [
                "Entries open: from the publication of this page",
                "Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)",
                "Judging: 13 to 23 April 2027",
                "Winners informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)",
                "Announcement of the winners: by Friday 7 May 2027, unless a winner still has to approve the text",
                "Participant discount: order by 31 May 2027 at the latest"
              ]
            },
            {
              "p": "Late entries are not counted. Rinsly may extend or end the entry period early only for serious reasons (gewichtige redenen), and will announce that on the action page."
            }
          ]
        }
      ],
      "faq": {
        "title": "FAQ",
        "items": [
          {
            "q": "Who may enter?",
            "a": "Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, when entries open, are clients of Rinsly or Up2Brand; and profiles on third-party platforms."
          },
          {
            "q": "Is entry free?",
            "a": "Yes. You do not need to buy anything or request a quote to enter. You receive the prize and the participant discount only under an agreement with Rinsly."
          },
          {
            "q": "Can I nominate another business?",
            "a": "You may only send them the link to this page yourself. Rinsly does not store that tip and will not make contact. A business takes part only when it enters itself."
          },
          {
            "q": "What do the winners receive?",
            "a": "There are three winners. Each winner receives the same prize. The prize is the first contract year of the Care plan (yearly subscription) free, under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription with the participant discount; the winner pays nothing for that year. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize. Additional work outside the plan and usage above the limits are charged at the then-current normal rates. The contest terms describe the prize."
          },
          {
            "q": "What does the announcement mean for winners?",
            "a": "The announcement of the three winners, with business name and website, is part of taking part; you confirm that when you enter. We do not publish the text without your approval. An interview, photo, testimonial or case study is voluntary: we ask for separate permission for that. The prize does not depend on it."
          },
          {
            "q": "Will you publish a list of entrants?",
            "a": "No. Only the three winners, with business name and website. We show you the text in advance and do not publish it without your approval. If we cannot agree, we only name your business and website."
          },
          {
            "q": "How are the three winners chosen?",
            "a": "By the jury, on the five criteria above, which carry equal weight, with no draw. The three entries with the highest scores are the winners. Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027. The jury’s decision is final. On request, you will receive a short explanation of the assessment of your entry. If entries have the same total score at the border between third and fourth place, the two jury members decide together; if they disagree, Yaron has the casting vote."
          },
          {
            "q": "Do I have to confirm my entry?",
            "a": "Yes. After you send the form, we e-mail the address you gave. An entry counts only after you confirm it via the link in that e-mail. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. The confirmation e-mail is a service message, not marketing."
          },
          {
            "q": "Do late entries count?",
            "a": "No. Late entries are not counted. The same applies to entries that are not confirmed in time. Rinsly may extend or end the entry period early only for serious reasons (gewichtige redenen), and will announce that on this page."
          },
          {
            "q": "What happens after the first contract year?",
            "a": "You have an agreement for 36 months. The first contract year of the Care plan is free. In years 2 and 3 you pay the then-current price of Care (with the yearly indexation on 1 January under article 4 of the general terms). After 36 months the agreement continues for an indefinite period and can be cancelled monthly. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize."
          },
          {
            "q": "Do I get something as a participant too?",
            "a": "Separately from the prize, everyone with a confirmed entry can receive a 30% participant discount on the subscription of all plans, for the first contract year of the subscription. If the first contract year is free because you won the contest, the 30% does not apply to you. The discount does not apply to the build or to additional work, and only under an agreement with Rinsly for which your written acceptance reaches us by 31 May 2027 at the latest. The discount is not a prize. The contest terms describe who, what, how long and how to claim."
          }
        ]
      },
      "formLead": "Fill in the [form](#inzending) if you are the owner of the business you are entering. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.",
      "form": {
        "title": "Enter",
        "intro": "Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, when entries open, are clients of Rinsly or Up2Brand; and profiles on third-party platforms. One entry per business. Entry is free.",
        "declineNote": "We may decline an entry that does not meet the terms.",
        "organiser": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com",
        "messages": {
          "missing": "Not all required fields have been completed (or are valid). Please check the marked fields and the declarations, and try again.",
          "successTitle": "Check your e-mail to confirm",
          "successText": "Thank you. We are sending an e-mail to the address you gave. Your entry counts only after you confirm it via the link in the e-mail. The link is valid for 7 days, and at the latest until the close.",
          "error": "Sending was not successful. Please try again later. If it still does not work, you can write to contact@rinsly.com.",
          "notYetOpen": "You can enter from the publication of this page.",
          "closed": "Entries are closed. New entries are no longer accepted.",
          "rateLimited": "This could not be completed just now. Please try again later, or mail contact@rinsly.com.",
          "verifySent": {
            "title": "Check your e-mail to confirm",
            "text": "Thank you. We are sending an e-mail to the address you gave. Your entry counts only after you confirm it via the link in the e-mail. The link is valid for 7 days, and at the latest until the close. The confirmation e-mail is a service message, not marketing.",
            "noMail": "No confirmation e-mail received? Please also check your spam folder. If it is still not there, mail contact@rinsly.com."
          },
          "verified": {
            "title": "Your entry has been confirmed",
            "text": "Thank you. Your entry has been confirmed. If you win the contest, we will contact you by e-mail. All participants with a confirmed entry can receive a 30% discount on the subscription of all plans, for the first contract year of the subscription, for an order by 31 May 2027; see the contest terms. We do not send you a separate promotional e-mail."
          },
          "verifyExpired": {
            "title": "This link is not valid",
            "text": "This confirmation link is invalid or no longer valid. If the 7-day period has passed, or if entries have already closed, the entry does not count and we delete the data."
          },
          "verifyConfirm": {
            "title": "Confirm your entry",
            "text": "You are almost done. Click the button below to confirm your e-mail address and your entry for the ‘Most old-fashioned business website’ contest.",
            "confirmLabel": "Confirm entry"
          }
        },
        "verifyEmail": {
          "subject": "Confirm your entry for the ‘Most old-fashioned business website’ contest",
          "body": "Hello,\n\nYou are receiving this e-mail because an entry was made for Rinsly’s ‘Most old-fashioned business website’ contest, using this e-mail address. Your entry counts only after you confirm it via the button or the link below. You have 7 days to do so, and at the latest until entries close.\n\nDid you not enter? Then you can ignore this message. Without confirmation we delete the data.",
          "outro": "This is a service message about your entry, not marketing.\n\nQuestions? Mail contact@rinsly.com.\n\nKind regards,\nRinsly\n\nRinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835"
        }
      }
    }
  },
  "terms": {
    "nl": {
      "pageTitle": "Actievoorwaarden",
      "sections": [
        {
          "title": "Actievoorwaarden",
          "prose": [
            {
              "h": "Organisator"
            },
            {
              "p": "Deze prijsvraag wordt georganiseerd door Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com. Rinsly bouwt en host websites; deze actie is mede bedoeld om Rinsly lokaal bekend te maken."
            },
            {
              "h": "Naam en doel"
            },
            {
              "p": "De prijsvraag heet **Ouderwetste bedrijfswebsite**. Het is een prijsvraag van Rinsly uit Woerden. “Ouderwetst” gaat over hoe de website eruitziet, niet over je bedrijf of over jou. Rinsly is een commerciële partij die websites bouwt en host."
            },
            {
              "h": "Periode"
            },
            {
              "ul": [
                "Inzendingen open: vanaf de publicatie van de pagina van deze prijsvraag",
                "Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)",
                "Beoordeling door de jury: 13 tot en met 23 april 2027",
                "Bericht aan de winnaars: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)",
                "Bekendmaking van de winnaars: uiterlijk vrijdag 7 mei 2027, tenzij een winnaar de tekst nog moet goedkeuren",
                "Deelnemerskorting: bestellen uiterlijk 31 mei 2027 (je schriftelijke aanvaarding moet dan binnen zijn)"
              ]
            },
            {
              "p": "Inzendingen die na de sluitingstijd binnenkomen, tellen niet mee. Rinsly kan de termijn alleen verlengen of eerder beëindigen om gewichtige redenen, en maakt dat bekend op de pagina van deze prijsvraag."
            },
            {
              "h": "Wie mag meedoen"
            },
            {
              "p": "Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname."
            },
            {
              "p": "Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden. Per bedrijf is één inzending mogelijk."
            },
            {
              "p": "Elke winnaar sluit de overeenkomst van 36 maanden met Rinsly als zakelijke opdrachtgever, onder de algemene voorwaarden van Rinsly en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt."
            },
            {
              "h": "Hoe meedoen"
            },
            {
              "p": "Je maakt zelf een inzending via het formulier op de pagina van deze prijsvraag. Je vult je e-mailadres, het KvK-nummer van je eigen bedrijf en het adres van de deelnemende website in. Een ander kan een bedrijf niet aanmelden of voordragen; nomineren is niet mogelijk. Een ander kan alleen via de knop “Tip een bedrijf” de link naar deze pagina delen. Daarbij slaat Rinsly niets op en neemt Rinsly zelf geen contact op met een bedrijf dat niet zelf heeft ingezonden. Je bent pas deelnemer als je zelf inzendt."
            },
            {
              "p": "Een inzending telt pas mee na bevestiging via de link die wij naar het opgegeven e-mailadres sturen. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. De bevestigingsmail is een servicebericht, geen marketing."
            },
            {
              "p": "Rinsly vergelijkt het domein van het opgegeven e-mailadres met het domein van de deelnemende website. Wijkt het domein af, of gebruik je een algemeen e-mailadres zoals Gmail of Outlook, dan is dat een signaal voor een handmatige controle door Rinsly. Je inzending wordt daardoor niet automatisch geweigerd. Rinsly controleert het KvK-nummer en de gegevens van het bedrijf handmatig, uiterlijk bij de winnaars voordat wij iets bekendmaken. Van deze vergelijking bewaren wij alleen de uitkomst (afwijking of geen afwijking)."
            },
            {
              "h": "Deelname is gratis"
            },
            {
              "p": "Je hoeft niets te kopen of aan te vragen om mee te doen. Meedoen is geen overeenkomst voor het bouwen van een website of voor een abonnement. De prijs en de deelnemerskorting krijg je alleen bij een overeenkomst met Rinsly. Rinsly kan een inzending weigeren als die niet aan deze voorwaarden voldoet."
            },
            {
              "h": "Hoe worden de drie winnaars bepaald"
            },
            {
              "ol": [
                "Uitstraling: hoe de huidige website van de deelnemer eruitziet.",
                "Vindbaarheid (SEO): hoe vindbaar de huidige website van de deelnemer is.",
                "Snelheid: hoe snel de huidige website van de deelnemer is.",
                "Kwaliteit/techniek: de kwaliteit en de techniek van de huidige website van de deelnemer.",
                "Verhaal: hoe de huidige website het verhaal van het bedrijf vertelt."
              ]
            },
            {
              "p": "Een jury van twee personen beoordeelt iedere inzending: Yaron (Rinsly, ontwikkelkant) en Sven de Boer (Up2Brand, ontwerpkant). Up2Brand is een partner van Rinsly. Dit is geen onafhankelijke jury."
            },
            {
              "p": "De jury beoordeelt de huidige, live website van de deelnemer, niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            },
            {
              "p": "Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027."
            },
            {
              "p": "De criteria gaan over de huidige website van de deelnemer, niet over je bedrijf of over jou, en niet over Rinsly. De jury legt de scores en de reden voor de drie winnaars schriftelijk vast. De drie inzendingen met de hoogste scores zijn de winnaars. De jury kijkt naar de live website. Rinsly mag voor de beoordeling interne schermafbeeldingen van de ingezonden website maken. Openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Interne schermafbeeldingen blijven in het beoordelingsdossier en worden met de inzending verwijderd. Er wordt niet geloot en er is geen publieksstem. Bij een gelijke totaalscore op de grens tussen plaats 3 en 4 beslissen de twee juryleden samen; zijn zij het niet eens, dan geeft Yaron de doorslag. Dat is hier bekendgemaakt."
            },
            {
              "p": "De beslissing van de jury is bindend voor deze prijsvraag, zonder afbreuk te doen aan dwingende wettelijke rechten. Op verzoek krijgt een deelnemer een korte toelichting op de beoordeling van diens inzending."
            },
            {
              "p": "Wil of kan een winnaar de prijs niet aanvaarden, of wordt een winnaar gediskwalificeerd, dan gaat die prijs naar de inzending met de volgende hoogste score die nog geen winnaar is, of vervalt die prijs. Er wordt niet geloot. Zijn er minder dan drie geldige inzendingen, dan wint elke geldige inzending. Staan meerdere inzendingen gelijk voor een vervangende plaats, dan geldt dezelfde regel. Een jurylid beoordeelt geen inzending waarbij hij een belang heeft."
            },
            {
              "h": "Wat je kunt winnen"
            },
            {
              "p": "**Belangrijk:** de prijs hoort bij een overeenkomst met Rinsly voor 36 maanden. Alleen het eerste contractjaar van het pakket Care is gratis. Jaar 2 en 3 betaal je de dan geldende prijs van Care."
            },
            {
              "p": "Er zijn drie winnaars. Elke winnaar krijgt dezelfde prijs."
            },
            {
              "p": "De prijs is het eerste contractjaar van het pakket Care (jaarabonnement) gratis, bij een overeenkomst voor 36 maanden. Een deelnemer die niet wint en uiterlijk 31 mei 2027 bestelt, betaalt voor dat jaar met de deelnemerskorting 70% van de lijstprijs van het jaarabonnement Care (zie Deelnemerskorting); de winnaar betaalt voor dat jaar niets. Jaar 2 en 3 betaal je de dan geldende prijs van Care. De bouw van de website is gratis, zoals voor elke klant die voor 36 maanden afneemt; die bouw hoort niet bij de prijs. Je bent niet verplicht de prijs aan te nemen. De prijs is niet overdraagbaar en er is geen contante uitkering."
            },
            {
              "p": "De winnaar sluit daarvoor de standaardovereenkomst van 36 maanden, op dezelfde voorwaarden als elke andere klant (artikel 9 lid 2 van de algemene voorwaarden). Rinsly legt de 36 maanden, het gratis eerste contractjaar en de afkoop bij tussentijdse beëindiging vast in het voorstel. De overeenkomst is gesloten zodra de schriftelijke aanvaarding van het voorstel bij Rinsly binnen is. De winnaar sluit de overeenkomst uiterlijk drie maanden nadat wij de winnaar over de uitslag hebben geïnformeerd; daarna vervalt de prijs. Zonder die overeenkomst is er geen prijs. Op de overeenkomst zijn de algemene voorwaarden van Rinsly van toepassing, en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt."
            },
            {
              "p": "Het abonnement Care omvat, volgens het dan geldende pakket Care, in ieder geval: hosting, monitoring, updates, doorlopend puntherstel van de database (Cloudflare D1 Time Travel), een nachtelijke mediaback-up en ticketondersteuning, met de pakketlimieten van Care (in het huidige rekenvoorbeeld: 5 GB media, 250 MB database en 1 miljoen requests per maand). Wijzigingen door Rinsly zijn niet inbegrepen; die worden als meerwerk gerekend tegen de dan geldende normale tarieven. Verbruik boven de limieten wordt eveneens gerekend tegen de dan geldende normale tarieven."
            },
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
              "p": "Vanaf het tweede contractjaar betaal je de dan geldende prijs van Care, volgens artikel 4 van de algemene voorwaarden (facturatie vooraf, per maand of per jaar naar je keuze; jaarlijkse aanpassing per 1 januari aan de consumentenprijsindex van het CBS). De overeenkomst heeft een minimumlooptijd van 36 maanden. Na afloop loopt zij door voor onbepaalde tijd en is zij maandelijks opzegbaar met een opzegtermijn van één maand (artikel 9 van de algemene voorwaarden)."
            },
            {
              "p": "Zegt een winnaar tijdens de 36 maanden op, dan betaalt de winnaar de afkoop die in het voorstel van de winnaar staat. Die afkoop is voor elke winnaar gelijk en volgt de regeling voor elke klant met gratis bouw: de winnaar betaalt de abonnementsvergoeding van Care voor elke resterende maand van de minimumlooptijd (artikel 9 lid 2 van de algemene voorwaarden), voor de maanden 13 tot en met 36. Het gratis eerste contractjaar telt niet als te betalen maanden mee. De winnaar behoudt de website."
            },
            {
              "p": "Stopt een winnaar tijdens het gratis eerste contractjaar, of beëindigt Rinsly de overeenkomst wegens een wezenlijke, niet-herstelde tekortkoming, dan vervalt het ongebruikte deel van de prijs. Daarvoor wordt geen bedrag uitbetaald. Afgifte van de website geschiedt volgens artikel 10 van de algemene voorwaarden, nadat eventuele openstaande facturen voor meerwerk, verbruik boven de limieten of betaalde maanden zijn voldaan."
            },
            {
              "h": "Deelnemerskorting (dit is geen prijs)"
            },
            {
              "p": "Iedere onderneming met een bevestigde inzending kan 30% korting krijgen op het abonnement. Dit is geen prijs: het is een aanbod aan alle deelnemers. De korting wordt niet verloot en niet beoordeeld. Voor de korting is een overeenkomst met Rinsly nodig, maar geen overeenkomst voor 36 maanden; meedoen verplicht je nergens toe."
            },
            {
              "ul": [
                "**Wie:** een onderneming die aan “Wie mag meedoen” voldoet en van wie vóór de sluiting een inzending is bevestigd. Alleen zakelijk.",
                "**Waarop:** alleen op de abonnementsprijs van alle pakketten, niet op de bouw en niet op meerwerk of verbruik boven de limieten.",
                "**Berekening:** 30% van de prijs uit de prijslijst van Rinsly die op de dag van je bestelling geldt, excl. btw.",
                "**Hoe lang:** het eerste contractjaar van het abonnement, voor iedereen gelijk. Is het eerste contractjaar gratis omdat je de prijsvraag wint, dan geldt de 30% niet voor jou.",
                "**Bestellen vóór:** uiterlijk 31 mei 2027. Je schriftelijke aanvaarding van ons voorstel moet dan bij Rinsly binnen zijn.",
                "**Aanvragen:** vermeld bij je bestelling dat je hebt meegedaan, met het KvK-nummer en het e-mailadres van je inzending. Wij sturen je geen aparte actiemail.",
                "**Niet overdraagbaar**, geen contante waarde, en niet te combineren met andere kortingen of acties van Rinsly, tenzij in deze voorwaarden of schriftelijk door Rinsly anders is bepaald.",
                "**Na de kortingsperiode** geldt de dan geldende prijs uit de prijslijst. Op de overeenkomst zijn de algemene voorwaarden van Rinsly van toepassing, met onder meer de jaarlijkse indexatie per 1 januari (artikel 4) en, bij een bouw zonder eenmalige bouwkosten, de minimumlooptijd van 36 maanden (artikel 9 lid 2)."
              ]
            },
            {
              "h": "Bekendmaking"
            },
            {
              "p": "Wij stellen elke winnaar per e-mail op de hoogte, op het adres van het inzendformulier. Wij vragen elke winnaar binnen 14 dagen te laten weten of de prijs wordt aanvaard."
            },
            {
              "p": "Als je een van de drie winnaars bent, tonen wij de bedrijfsnaam en de website van je inschrijving openbaar in de bekendmaking van de uitslag, op de pagina van deze prijsvraag. Dat is een voorwaarde voor deelname; met het tweede vinkje bij het inschrijven bevestig je dat je dit begrijpt. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Je bedrijfsnaam vragen wij niet in het formulier; wij nemen die over van je website of uit het Handelsregister en laten je de tekst vooraf zien. Tot de uitslag bekend is, kun je je zonder opgave van reden terugtrekken; dan tonen wij niets."
            },
            {
              "p": "Wij sturen elke winnaar de tekst van de bekendmaking vooraf. Feitelijke fouten passen wij aan en wij publiceren de tekst niet zonder je akkoord. Komen wij binnen 14 dagen niet tot een tekst waar je akkoord mee gaat, dan gebruiken wij alleen de standaardzin: \"Winnaar van de prijsvraag 'Ouderwetste bedrijfswebsite': [bedrijfsnaam], [website].\" Wil je helemaal niet genoemd worden, dan kun je de prijs weigeren; je bent niet verplicht de prijs aan te nemen. Wil je na de bekendmaking niet meer genoemd worden, mail dan naar contact@rinsly.com. Wij reageren binnen 14 dagen en halen de vermelding weg, tenzij wij een zwaarwegende reden hebben om haar te laten staan."
            },
            {
              "p": "**Medewerking aan extra publiciteit is vrijwillig.** Voor meer dan de bekendmaking hierboven, zoals een interview, foto, quote, testimonial, case, logo-gebruik, review of een bericht waarin een persoon wordt genoemd of getoond, vragen wij je apart en vooraf om toestemming. Je kunt dat weigeren of later intrekken. De prijs hangt daar niet van af."
            },
            {
              "p": "Naast de prijs voor de drie winnaars en de deelnemerskorting zijn er geen andere prijzen, ook niet via “like and win”, “deel en win” of “tag een vriend.”"
            },
            {
              "h": "Persoonsgegevens"
            },
            {
              "p": "Zie de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy), op een eigen pagina en bij het formulier. Rinsly is verantwoordelijk voor de verwerking van de gegevens die je invult: e-mailadres, KvK-nummer en het adres van de deelnemende website, dat je de actievoorwaarden hebt aanvaard (en daarmee hebt bevestigd dat je eigenaar bent) en dat je begrijpt dat de bedrijfsnaam en de website van de drie winnaars openbaar worden bekendgemaakt, met het tijdstip daarvan. Doel: het uitvoeren en beoordelen van de prijsvraag, je e-mailadres bevestigen, en het contact met de winnaars over de prijs en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting. Wij sturen geen aparte actiemail. Grondslag: de uitvoering van deze deelname (artikel 6 lid 1 onder b AVG). De bekendmaking van de drie winnaars, met bedrijfsnaam en website, hoort bij meedoen en is een voorwaarde voor deelname. Voor die bekendmaking gebruiken wij ons gerechtvaardigd belang (artikel 6 lid 1 onder f AVG); je kunt daartegen bezwaar maken (artikel 21 AVG). Een andere tekst dan de standaardzin hierboven publiceren wij niet zonder je akkoord. Andere deelnemers worden niet openbaar getoond. Extra publiciteit is vrijwillig en vraagt een aparte toestemming. Bewaartermijn: een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en je kunt bezwaar maken tegen het openbaar bekendmaken (artikel 21 AVG), en je kunt een klacht indienen bij de Autoriteit Persoonsgegevens. De jury ziet de inzending om te beoordelen. Rinsly mag daarvoor interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik niet zonder een apart schriftelijk akkoord. Gegevens gaan met Sven de Boer (Up2Brand) pas over nadat een verwerkersovereenkomst en een NDA zijn gesloten. Gegevens gaan niet naar andere derden, behalve naar onze verwerkers (hosting en e-mail) onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending); Cloudflare is daarbij onze verwerker. De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief."
            },
            {
              "h": "Klachten"
            },
            {
              "p": "Mail je klacht naar contact@rinsly.com. Wij reageren binnen 14 dagen."
            },
            {
              "h": "Wijzigen of stoppen"
            },
            {
              "p": "Rinsly kan de prijsvraag wijzigen of stoppen bij misbruik, te weinig geldige inzendingen, gebrek aan capaciteit of overmacht. De termijn van inzendingen kan Rinsly alleen verlengen of eerder beëindigen om gewichtige redenen, en maakt dat bekend op de pagina van deze prijsvraag. Wijzigingen na de opening zijn niet nadelig voor deelnemers. Stopt Rinsly de actie, dan laten wij het deelnemers weten via het e-mailadres dat zij hebben opgegeven en op de pagina van deze prijsvraag."
            },
            {
              "h": "Uitsluiting en diskwalificatie"
            },
            {
              "p": "Rinsly kan een inzending uitsluiten of een winnaar diskwalificeren bij onjuiste gegevens, als je niet de eigenaar was van het ingeschreven bedrijf, bij manipulatie, of als de inzending niet aan deze voorwaarden voldoet."
            },
            {
              "h": "Toepasselijk recht"
            },
            {
              "p": "Op deze voorwaarden is Nederlands recht van toepassing. Geschillen worden voorgelegd aan de bevoegde rechter van de Rechtbank Midden-Nederland. Bij strijdigheid gaat de Nederlandse tekst voor."
            }
          ]
        }
      ]
    },
    "en": {
      "pageTitle": "Contest terms",
      "sections": [
        {
          "title": "Contest terms",
          "prose": [
            {
              "h": "Organiser"
            },
            {
              "p": "This contest is organised by Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com. Rinsly builds and hosts websites; this action is also intended to make Rinsly known locally."
            },
            {
              "h": "Name and purpose"
            },
            {
              "p": "The contest is called **Ouderwetste bedrijfswebsite** (Most old-fashioned business website). It is a contest by Rinsly from Woerden. “Ouderwetst” refers to how the website looks, not to your business or to you. Rinsly is a commercial party that builds and hosts websites."
            },
            {
              "h": "Period"
            },
            {
              "ul": [
                "Entries open: from the publication of this contest’s page",
                "Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)",
                "Judging: 13 to 23 April 2027",
                "Winners informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)",
                "Announcement of the winners: by Friday 7 May 2027, unless a winner still has to approve the text",
                "Participant discount: order by 31 May 2027 at the latest (your written acceptance must have reached us)"
              ]
            },
            {
              "p": "Late entries are not counted. Rinsly may extend or end the entry period early only for serious reasons (gewichtige redenen), and will announce that on the action page."
            },
            {
              "h": "Who may enter"
            },
            {
              "p": "Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry."
            },
            {
              "p": "The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, when entries open, are clients of Rinsly or Up2Brand; and profiles on third-party platforms. One entry per business."
            },
            {
              "p": "Each winner enters into the 36-month agreement with Rinsly as a business client, under Rinsly’s general terms and a data-processing agreement where Rinsly processes personal data for the winner."
            },
            {
              "h": "How to enter"
            },
            {
              "p": "You submit an entry yourself through the form on this contest’s page. You enter your e-mail address, the KvK number of your own business and the address of the participating website. Someone else cannot sign up or nominate a business; nominations are not possible. Someone else can only share the link to this page with the “Tip a business” button. Rinsly stores nothing when the link is shared and will not itself contact a business that has not entered. You are a participant only when you enter yourself."
            },
            {
              "p": "An entry counts only after confirmation via the link we send to the e-mail address given. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. The confirmation e-mail is a service message, not marketing."
            },
            {
              "p": "Rinsly compares the domain of the e-mail address given with the domain of the participating website. If the domain differs, or if you use a general e-mail address such as Gmail or Outlook, that is a signal for a manual check by Rinsly. Your entry is not refused automatically because of it. Rinsly checks the KvK number and the business details manually, at the latest for the winners before we announce anything. Of this comparison we keep only the outcome (difference or no difference)."
            },
            {
              "h": "Entry is free"
            },
            {
              "p": "You do not need to buy anything or request anything in order to enter. Entering is not a contract to build a website or for a subscription. You receive the prize and the participant discount only under an agreement with Rinsly. Rinsly may decline an entry that does not meet these terms."
            },
            {
              "h": "How the three winners are chosen"
            },
            {
              "ol": [
                "Look (uitstraling): how the entrant’s current website looks.",
                "Discoverability (SEO): how findable the entrant’s current website is.",
                "Speed (snelheid): how fast the entrant’s current website is.",
                "Quality/technique (kwaliteit/techniek): the quality and the technique of the entrant’s current website.",
                "Story (verhaal): how the current website tells the business’s story."
              ]
            },
            {
              "p": "A jury of two people assesses each entry: Yaron (Rinsly, development) and Sven de Boer (Up2Brand, design). Up2Brand is a Rinsly partner. This is not an independent jury."
            },
            {
              "p": "The jury assesses the entrant’s current, live website, not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            },
            {
              "p": "Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027."
            },
            {
              "p": "The criteria concern the entrant’s current website, not your business or you, and not Rinsly. The jury keeps a written record of the scores and of the reason for the three winners. The three entries with the highest scores are the winners. The jury looks at the live website. Rinsly may make internal screenshots of the entered website for judging. There is no public use without a separate written OK. Internal screenshots stay in the judging file and are deleted with the entry. There is no draw and no public vote. If entries have the same total score at the border between third and fourth place, the two jury members decide together; if they disagree, Yaron has the casting vote. That is disclosed here."
            },
            {
              "p": "The jury’s decision is final for this contest, without prejudice to mandatory legal rights. On request, an entrant receives a short explanation of the assessment of that entry."
            },
            {
              "p": "If a winner is unwilling or unable to accept the prize, or is disqualified, that prize goes to the entry with the next-highest score that is not already a winner, or that prize lapses. There is no draw. If there are fewer than three valid entries, every valid entry wins. If several entries tie for a replacement place, the same rule applies. A jury member does not assess an entry in which he has an interest."
            },
            {
              "h": "What you can win"
            },
            {
              "p": "**Important:** the prize comes with an agreement with Rinsly for 36 months. Only the first contract year of the Care plan is free. In years 2 and 3 you pay the then-current price of Care."
            },
            {
              "p": "There are three winners. Each winner receives the same prize."
            },
            {
              "p": "The prize is the first contract year of the Care plan (yearly subscription) free, under an agreement for 36 months. A participant who does not win and orders by 31 May 2027 pays, for that year, 70% of the list price of the yearly Care subscription (see Participant discount) with the participant discount; the winner pays nothing for that year. In years 2 and 3 you pay the then-current price of Care. Building the website is free, as it is for every client who signs up for 36 months; that build is not part of the prize. You are not obliged to accept the prize. The prize is not transferable and there is no cash alternative."
            },
            {
              "p": "For this, the winner enters into the standard 36-month agreement, on the same terms as any other client (article 9 paragraph 2 of the general terms). Rinsly records the 36 months, the free first contract year and the buy-out on early termination in the proposal. The agreement is concluded once Rinsly has received the written acceptance of the proposal. The winner concludes the agreement no later than three months after we inform the winner of the result; after that the prize lapses. Without that agreement there is no prize. Rinsly’s general terms apply to the agreement, and a data-processing agreement where Rinsly processes personal data for the winner."
            },
            {
              "p": "The Care plan includes, according to the then-current Care package, at least: hosting, monitoring, updates, continuous point-in-time database restore (Cloudflare D1 Time Travel), a nightly media backup and ticket support, with the Care package limits (in the current worked example: 5 GB of media, 250 MB database and 1 million requests a month). Changes by Rinsly are not included; they are charged as additional work at the then-current normal rates. Usage above the limits is also charged at the then-current normal rates."
            },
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
              "p": "If a winner cancels during the 36 months, the winner pays the buy-out set out in the winner’s proposal. That buy-out is the same for every winner and follows the arrangement for every client with a free build: the winner pays the Care subscription fee for each remaining month of the minimum term (article 9 paragraph 2 of the general terms), for months 13 to 36. The free first contract year does not count as months to be paid. The winner keeps the website."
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
            },
            {
              "h": "Announcement"
            },
            {
              "p": "We inform each winner by e-mail, at the address on the entry form. We ask each winner to say within 14 days whether the prize is accepted."
            },
            {
              "p": "If you are one of the three winners, we show the business name and the website of your entry publicly in the announcement of the result, on this contest's page. This is a condition of taking part; with the second tick box when you enter, you confirm that you understand this. Other entrants are not named, shown or ranked. We do not ask for your business name in the form; we take it from your website or the Commercial Register (Handelsregister) and show you the text in advance. Until the result is announced, you may withdraw without giving a reason; we then show nothing."
            },
            {
              "p": "We send each winner the text of the announcement in advance. We correct factual errors and do not publish the text without your approval. If we do not agree on a text within 14 days, we use only the standard sentence: \"Winner of the contest 'Most old-fashioned business website': [business name], [website].\" If you do not want to be named at all, you may decline the prize; you are not obliged to accept it. If after the announcement you no longer want to be named, e-mail contact@rinsly.com. We reply within 14 days and remove the mention, unless we have a compelling reason to keep it."
            },
            {
              "p": "**Cooperation with extra publicity is voluntary.** For more than the announcement above, such as an interview, photo, quote, testimonial, case study, logo use, review or a post that names or shows a person, we ask you separately and in advance for permission. You may refuse or withdraw it later. The prize does not depend on it."
            },
            {
              "p": "Apart from the prize for the three winners and the participant discount, there are no other prizes, including through “like and win”, “share and win” or “tag a friend.”"
            },
            {
              "h": "Personal data"
            },
            {
              "p": "See the [privacy notice for this contest](/en/contest/privacy), on its own page and with the form. Rinsly is the controller for the data you enter: e-mail address, KvK number and the address of the participating website, that you accepted the contest terms (and so confirmed that you are the owner), and that you understand the business name and website of the three winners are announced publicly, with the time it was recorded. Purpose: running and judging the contest, confirming your e-mail address, contacting the winners about the prize and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Legal basis: performance of this entry (Article 6(1)(b) GDPR). Announcing the three winners, with business name and website, is part of taking part and a condition of entry. For that announcement we rely on our legitimate interest (Article 6(1)(f) GDPR); you may object to it (Article 21 GDPR). We do not publish any text other than the standard sentence above without your approval. Other entrants are not shown publicly. Extra publicity is voluntary and needs separate permission. Retention: an unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. You have the right of access, rectification, erasure, restriction and portability, and you may object to the public announcement (Article 21 GDPR), and you may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). The jury sees the entry in order to judge it. Rinsly may make internal screenshots of the entered website for that purpose; there is no public use without a separate written OK. Data are shared with Sven de Boer (Up2Brand) only after a data-processing agreement and an NDA have been signed. We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending); Cloudflare is our processor for this. The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter."
            },
            {
              "h": "Complaints"
            },
            {
              "p": "Mail your complaint to contact@rinsly.com. We reply within 14 days."
            },
            {
              "h": "Changes or stopping"
            },
            {
              "p": "Rinsly may change or stop the contest in case of misuse, too few valid entries, lack of capacity or force majeure. Rinsly may extend or end the entry period early only for serious reasons (gewichtige redenen), and will announce that on the action page. Changes after opening are not to the disadvantage of entrants. If Rinsly stops the action, we will tell entrants via the e-mail address they gave and on the action page."
            },
            {
              "h": "Exclusion and disqualification"
            },
            {
              "p": "Rinsly may exclude an entry or disqualify a winner in case of incorrect data, if you were not the owner of the business entered, in case of manipulation, or if the entry does not meet these terms."
            },
            {
              "h": "Applicable law"
            },
            {
              "p": "These terms are governed by Dutch law. Disputes are submitted to the competent court of the Rechtbank Midden-Nederland. In case of conflict, the Dutch text prevails."
            }
          ]
        }
      ]
    }
  },
  "privacy": {
    "nl": {
      "pageTitle": "Privacyverklaring bij de prijsvraag ‘Ouderwetste bedrijfswebsite’",
      "sections": [
        {
          "title": "Privacyverklaring bij de prijsvraag ‘Ouderwetste bedrijfswebsite’",
          "prose": [
            {
              "h": "Persoonsgegevens"
            },
            {
              "p": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die je in het inzendformulier invult."
            },
            {
              "p": "**Welke gegevens.** E-mailadres, KvK-nummer en het adres van de deelnemende website; die geef je zelf op. Ook leggen wij vast dat je de actievoorwaarden hebt aanvaard (en daarmee hebt bevestigd dat je eigenaar bent) en dat je begrijpt dat de winnaars openbaar worden bekendgemaakt, met het tijdstip daarvan. De bedrijfsnaam vragen wij niet aan je. Als je winnaar bent, nemen wij de bedrijfsnaam over van je website of uit het Handelsregister (openbare bronnen) en laten wij je de tekst vooraf zien. Het domein van je e-mailadres vergelijken wij met dat van je website voor een handmatige controle; wij bewaren alleen de uitkomst, en er volgt geen automatische afwijzing uit. Tegen misbruik en spam houden wij bij het verzenden een versleutelde code bij van je IP-adres en van het e-mailadres; die code verwijderen wij na 24 uur. Bij het formulier kan een spamcontrole van Cloudflare (Turnstile) worden gebruikt; Cloudflare ontvangt daarbij technische gegevens van je browser. Voor de beoordeling mag Rinsly interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Wij vragen geen telefoonnummer, geen naam van een contactpersoon en geen toelichting, en geen aanmelding voor een nieuwsbrief."
            },
            {
              "p": "**Doel.** Het uitvoeren en beoordelen van deze prijsvraag, het controleren dat je namens het bedrijf inschrijft, het bekendmaken van de winnaars (bedrijfsnaam en website) bij deze prijsvraag, je e-mailadres bevestigen, het contact over je inzending, het contact met de winnaars over de prijs, het voorkomen van misbruik en spam, en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting. Wij sturen geen aparte actiemail. Meedoen is geen overeenkomst voor het bouwen van een website."
            },
            {
              "p": "**Grondslag.** De uitvoering van je deelname (artikel 6 lid 1 onder b AVG), waaronder het controleren van je inschrijving. Voor het voorkomen van misbruik en spam gebruiken wij ons gerechtvaardigd belang bij een eerlijk verloop van de prijsvraag (artikel 6 lid 1 onder f AVG). Voor het bekendmaken van de winnaars (bedrijfsnaam en website) gebruiken wij ook ons gerechtvaardigd belang om de uitslag van een prijsvraag openbaar te maken (artikel 6 lid 1 onder f AVG); dit staat als voorwaarde voor deelname in de actievoorwaarden. Je kunt daartegen op elk moment bezwaar maken (artikel 21 AVG) met een e-mail naar contact@rinsly.com. De tekst van de bekendmaking publiceren wij niet zonder je akkoord, zoals in de actievoorwaarden staat. Extra publiciteit, zoals een interview, foto of testimonial, vraagt een aparte toestemming (artikel 6 lid 1 onder a AVG), die je kunt weigeren of intrekken. Je moet e-mailadres, KvK-nummer en website invullen om mee te doen; zonder die gegevens kunnen wij je inschrijving niet beoordelen."
            },
            {
              "p": "**Ontvangers.** De jury ziet je inzending om te beoordelen. De jury bestaat uit Yaron (Rinsly) en Sven de Boer (Up2Brand, een partner van Rinsly). Inzendingen worden met Sven pas gedeeld na een verwerkersovereenkomst en een NDA (Sven/Up2Brand is dan verwerker van Rinsly). Gegevens gaan verder niet naar derden, behalve naar onze verwerkers voor hosting en e-mail, onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending), vanaf noreply@rinsly.com; Cloudflare is daarbij onze verwerker. Cloudflare kan daarbij gegevens buiten de EER verwerken; dat gebeurt onder de waarborgen in de verwerkersovereenkomst van Cloudflare (standaardcontractbepalingen van de EU en/of het EU-VS Data Privacy Framework)."
            },
            {
              "p": "**Bewaartermijn.** Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaars bewaren wij onder de overeenkomst van 36 maanden. De bekendmaking van de winnaars blijft op de pagina staan tot je bezwaar maakt. De versleutelde codes tegen misbruik verwijderen wij na 24 uur."
            },
            {
              "p": "**Je rechten.** Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en je kunt bezwaar maken tegen het openbaar bekendmaken (artikel 21 AVG). Je kunt een klacht indienen bij de Autoriteit Persoonsgegevens. Mail daarvoor naar contact@rinsly.com."
            },
            {
              "p": "De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij je daar later zelf om vraagt."
            }
          ]
        }
      ]
    },
    "en": {
      "pageTitle": "Privacy notice for the ‘Most old-fashioned business website’ contest",
      "sections": [
        {
          "title": "Privacy notice for the contest ‘Ouderwetste bedrijfswebsite’",
          "prose": [
            {
              "h": "Personal data"
            },
            {
              "p": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is the controller for the data you enter on the entry form."
            },
            {
              "p": "**What we collect.** E-mail address, KvK number and the address of the participating website; you enter these yourself. We also record that you accepted the contest terms (and so confirmed that you are the owner) and that you understand the winners are announced publicly, with the time it was recorded. We do not ask you for the business name. If you are a winner, we take the business name from your website or the Commercial Register (public sources) and show you the text in advance. We compare the domain of your e-mail address with that of your website for a manual check; we keep only the outcome, and nothing is refused automatically because of it. To prevent abuse and spam, when you submit we keep an encrypted code of your IP address and of the e-mail address; we delete that code after 24 hours. The form may use a spam check by Cloudflare (Turnstile); Cloudflare then receives technical data from your browser. For judging, Rinsly may make internal screenshots of the entered website; there is no public use without a separate written OK. We do not ask for a phone number, a contact person’s name or a note, and we do not offer a newsletter sign-up on this form."
            },
            {
              "p": "**Purpose.** Running and judging this contest, checking that you enter on behalf of the business, announcing the winners (business name and website) at this contest, confirming your e-mail address, contacting you about your entry, contacting the winners about the prize, preventing abuse and spam, and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Entering is not a contract to build a website."
            },
            {
              "p": "**Legal basis.** Performance of your entry (Article 6(1)(b) GDPR), including checking your entry. To prevent abuse and spam we rely on our legitimate interest in a fair contest (Article 6(1)(f) GDPR). For announcing the winners (business name and website) we also rely on our legitimate interest in making the result of a contest public (Article 6(1)(f) GDPR); this is a condition of taking part in the contest terms. You may object to this at any time (Article 21 GDPR) by e-mail to contact@rinsly.com. We do not publish the text of the announcement without your approval, as the contest terms say. Extra publicity, such as an interview, photo or testimonial, needs separate permission (Article 6(1)(a) GDPR), which you may refuse or withdraw. You must fill in e-mail address, KvK number and website to take part; without them we cannot assess your entry."
            },
            {
              "p": "**Recipients.** The jury sees your entry in order to judge it. The jury is Yaron (Rinsly) and Sven de Boer (Up2Brand, a Rinsly partner). Entries are shared with Sven only after a data-processing agreement and an NDA (Sven/Up2Brand would then be Rinsly’s processor). We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending), from noreply@rinsly.com; Cloudflare is our processor for this. Cloudflare may process data outside the EEA; this happens under the safeguards in Cloudflare’s data processing addendum (EU standard contractual clauses and/or the EU-US Data Privacy Framework)."
            },
            {
              "p": "**Retention.** An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winners’ data is kept under the 36-month agreement. The announcement of the winners stays on the page until you object. We delete the encrypted codes against abuse after 24 hours."
            },
            {
              "p": "**Your rights.** You have the right of access, rectification, erasure, restriction and portability, and you may object to the public announcement (Article 21 GDPR). You may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). Write to contact@rinsly.com."
            },
            {
              "p": "The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter or other marketing, unless you later ask us to."
            }
          ]
        }
      ]
    }
  },
  "metaDescriptions": {
    "prijsvraag-actievoorwaarden": {
      "nl": "Actievoorwaarden van de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly.",
      "en": "Terms of the ‘Most old-fashioned business website’ contest by Rinsly."
    },
    "prijsvraag-privacy": {
      "nl": "Privacyverklaring bij de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly.",
      "en": "Privacy notice for the ‘Most old-fashioned business website’ contest by Rinsly."
    },
    "prijsvraag": {
      "nl": "Prijsvraag van Rinsly uit Woerden: 3 winnaars krijgen het eerste jaar Care gratis, bij een overeenkomst voor 36 maanden. Alleen met KvK-nummer.",
      "en": "A contest by Rinsly from Woerden: 3 winners get the first year of Care free, under a 36-month agreement. Only for undertakings with a KvK number."
    }
  }
} as const
