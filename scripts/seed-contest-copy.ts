/**
 * Marketeer's final contest copy, taken from
 * /home/box/Rinsly/marketing/contest-woerden/ (landing-copy-nl/en.md,
 * actievoorwaarden-nl/en.md, privacy-notice-nl/en.md, entry-form.md,
 * page-ui-copy.md). Editorial notes and HTML comments are not included.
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
        "intro": "Kent u een bedrijfswebsite die er gedateerd uitziet? Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. De winnaar krijgt een nieuwe website plus 12 maanden het Managed-pakket, zonder kosten voor de winnaar. Meerwerk buiten het pakket en verbruik boven de limieten tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs.\n\nDit is een actie van Rinsly, om ons lokaal bekend te maken. Rinsly bouwt en host websites. Alleen bedrijven kunnen meedoen."
      },
      "heroCta": "Doe mee met het formulier hieronder. Lees eerst de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden).",
      "sections": [
        {
          "title": "Hoe het werkt",
          "prose": [
            {
              "ol": [
                "Een bedrijf zendt zelf in, via het formulier op deze pagina. Deelname is gratis. Meedoen is geen overeenkomst voor het bouwen van een website.",
                "Na het verzenden sturen wij een e-mail naar het opgegeven adres. Een inzending telt pas mee na bevestiging via de link in die e-mail. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd.",
                "Kent u een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart uw tip niet en neemt zelf geen contact op.",
                "Een jury beoordeelt de live website aan de hand van gepubliceerde criteria. Er wordt niet geloot.",
                "Alleen de winnaar wordt bekendgemaakt, en alleen met akkoord op de exacte tekst. **Medewerking aan publiciteit is vrijwillig.**"
              ]
            }
          ]
        },
        {
          "title": "De prijs",
          "prose": [
            {
              "p": "Een nieuwe website plus 12 maanden het Managed-pakket, zonder kosten voor de winnaar. Meerwerk buiten het pakket en verbruik boven de limieten tegen de dan geldende normale tarieven. De [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) beschrijven de prijs."
            },
            {
              "p": "Bij de nieuwe website hoort migratie van bestaande openbare content van de oude site, maximaal 8 uur, en alleen zoals die content nu is. Geen herschrijven, geen nieuwe teksten, geen nieuw ontwerp, geen loginsystemen en geen sites van derden. Werk boven die 8 uur alleen na uw instemming, tegen de dan geldende normale tarieven. Teksten, ontwerp en fotografie levert de winnaar (of diens ontwerper) aan; Rinsly bouwt. Een webshop zit niet in de prijs. De website wordt opgeleverd in het Nederlands en het Engels. De winnaar levert de Engelse tekst aan; Rinsly plaatst die. Vertaling is niet inbegrepen."
            },
            {
              "p": "De 12 maanden gaan in op de oplevering van de nieuwe website. Het Managed-abonnement eindigt dan van rechtswege; er is geen stilzwijgende verlenging. Uiterlijk één maand van tevoren schrijft Rinsly u aan, met de einddatum, de dan geldende lijstprijs, en hoe u kunt voortzetten of stoppen. Het loopt alleen door als u vóór de einddatum schriftelijk ja zegt. Anders eindigt het, met afgifte volgens artikel 10 van de algemene voorwaarden."
            },
            {
              "p": "De prijs is niet overdraagbaar en er is geen bedrag in plaats van de prijs. Een verwerkersovereenkomst hoort bij ieder pakket."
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
              "p": "De jury beoordeelt de huidige, live website van de deelnemer: niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            },
            {
              "p": "Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027."
            },
            {
              "p": "“Ouderwetst” betekent hier: de site ziet er gedateerd uit. Het is geen oordeel over uw vak."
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
              "p": "- Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)\n- Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)\n- Beoordeling door de jury: 13 tot en met 23 april 2027\n- Bericht aan de winnaar: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)\n- Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027\n- Start van de bouw: na ondertekening van de prijs-overeenkomst, beoogd mei 2027"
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
            "a": "Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden."
          },
          {
            "q": "Is meedoen gratis?",
            "a": "Ja. U hoeft niets te kopen of aan te vragen."
          },
          {
            "q": "Kan ik een ander bedrijf opgeven?",
            "a": "U mag alleen zelf de link naar deze pagina doorsturen. Rinsly bewaart die tip niet en neemt geen contact op. Een bedrijf doet pas mee als het zelf inzendt."
          },
          {
            "q": "Wat kan de winnaar winnen?",
            "a": "Een nieuwe website plus 12 maanden het Managed-pakket, zonder kosten voor de winnaar. Migratie van bestaande openbare content is inbegrepen, maximaal 8 uur, alleen zoals die content nu is (geen herschrijven, nieuwe teksten, nieuw ontwerp, loginsystemen of sites van derden). Meerwerk buiten het pakket, verbruik boven de limieten, en migratie boven 8 uur alleen na instemming, tegen de dan geldende normale tarieven. De website wordt opgeleverd in het Nederlands en het Engels. De winnaar levert de Engelse tekst aan; Rinsly plaatst die. Vertaling is niet inbegrepen. De actievoorwaarden beschrijven de prijs."
          },
          {
            "q": "Moet de winnaar meewerken aan publiciteit?",
            "a": "Nee. Medewerking aan publiciteit is vrijwillig. De prijs hangt daar niet van af."
          },
          {
            "q": "Wordt er een lijst van deelnemers gepubliceerd?",
            "a": "Nee. Alleen de winnaar, en alleen met akkoord op de exacte tekst."
          },
          {
            "q": "Hoe wordt de winnaar gekozen?",
            "a": "Door de jury, op de vijf criteria hierboven, die even zwaar tellen, zonder loting. Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027. De beslissing van de jury is bindend. Op verzoek krijgt u een korte toelichting op de beoordeling van uw inzending. Bij een gelijke stand beslist een stemming van de jury; bij staking van stemmen geeft Yaron de doorslag."
          },
          {
            "q": "Moet ik mijn inzending bevestigen?",
            "a": "Ja. Na het verzenden van het formulier sturen wij een e-mail naar het opgegeven adres. Een inzending telt pas mee na bevestiging via de link in die e-mail. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. De bevestigingsmail is een servicebericht, geen marketing."
          },
          {
            "q": "Tellen late inzendingen mee?",
            "a": "Nee. Inzendingen die na de sluitingstijd binnenkomen, tellen niet mee. Hetzelfde geldt voor inzendingen die niet op tijd zijn bevestigd. Rinsly kan de termijn alleen verlengen of eerder beëindigen om gewichtige redenen, en maakt dat bekend op deze pagina."
          },
          {
            "q": "Wat gebeurt er na de 12 maanden?",
            "a": "De 12 maanden gaan in op de oplevering. Het abonnement eindigt dan van rechtswege; er is geen stilzwijgende verlenging. Uiterlijk één maand van tevoren schrijft Rinsly u aan, met de einddatum, de dan geldende lijstprijs, en hoe u kunt voortzetten of stoppen. Het loopt alleen door als u vóór de einddatum schriftelijk ja zegt. Anders eindigt het, met afgifte volgens artikel 10 van de algemene voorwaarden."
          }
        ]
      },
      "formLead": "Vul het formulier in als u bevoegd bent namens uw bedrijf. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat u verzendt. Na het verzenden vragen wij u uw inzending te bevestigen via de link in de e-mail.",
      "form": {
        "title": "Doe mee",
        "intro": "Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden. Per bedrijf is één inzending mogelijk. Deelname is gratis.",
        "labels": {
          "bedrijfsnaam": "Bedrijfsnaam",
          "kvkNummer": "KvK-nummer",
          "website": "Website-URL",
          "contactNaam": "Naam contactpersoon",
          "email": "E-mailadres",
          "motivatie": "Korte toelichting (waarom deze site)",
          "motivatieHint": "Optioneel, maximaal ongeveer 500 tekens. U mag toelichten waarom deze huidige website in aanmerking komt, bijvoorbeeld op uitstraling, vindbaarheid (SEO), snelheid, kwaliteit/techniek of verhaal. De jury beoordeelt de live website van de deelnemer. Dit veld gaat niet over Rinsly."
        },
        "boxes": {
          "bevoegd": "Ik ben bevoegd om namens dit bedrijf deze website in te zenden en aan de jury te tonen.",
          "voorwaarden": "Ik heb de {link} gelezen en ga daarmee akkoord. Meedoen is geen overeenkomst voor het bouwen van een website.",
          "voorwaardenLinkLabel": "actievoorwaarden",
          "privacy": "Ik heb de {link} gelezen.",
          "privacyLinkLabel": "privacyverklaring bij deze prijsvraag"
        },
        "privacyNotice": "Persoonsgegevens.\n\nRinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die u in het inzendformulier invult.\n\nWelke gegevens.. Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als u die invult, een korte toelichting. Voor de beoordeling mag Rinsly interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Wij vragen geen telefoonnummer en geen aanmelding voor een nieuwsbrief. (*Mkt edit per Lawyer 14:08*)\n\nDoel.. Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, en het contact met de winnaar over de prijs. Meedoen is geen overeenkomst voor het bouwen van een website.\n\nGrondslag.. De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van de winnaar gebeurt alleen als de winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs.\n\nOntvangers.. De jury ziet uw inzending om te beoordelen. De jury bestaat uit Yaron (Rinsly) en Sven de Boer (Up2Brand, een partner van Rinsly). Inzendingen worden met Sven pas gedeeld na een verwerkersovereenkomst en een NDA (Sven/Up2Brand is dan verwerker van Rinsly). Gegevens gaan verder niet naar derden, behalve naar onze verwerkers voor hosting en e-mail, onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending), vanaf noreply@rinsly.com; Cloudflare is daarbij onze verwerker. Cloudflare kan daarbij gegevens buiten de EER verwerken; dat gebeurt onder de waarborgen in de verwerkersovereenkomst van Cloudflare (standaardcontractbepalingen van de EU en/of het EU-VS Data Privacy Framework).\n\nBewaartermijn.. Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaar bewaren wij onder de prijs-overeenkomst. (*Mkt edit per Builder #140 3 Dec*)\n\nUw rechten.. U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid. U kunt een klacht indienen bij de Autoriteit Persoonsgegevens. Mail daarvoor naar contact@rinsly.com.\n\nDe bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij u daar later zelf om vraagt.",
        "declineNote": "Wij kunnen een inzending weigeren als die niet aan de voorwaarden voldoet.",
        "submitLabel": "Inzenden",
        "organiser": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com",
        "messages": {
          "missing": "Niet alle verplichte velden zijn (geldig) ingevuld. Controleer de gemarkeerde velden en de verklaringen, en probeer het opnieuw.",
          "successTitle": "Controleer uw e-mail om te bevestigen",
          "successText": "Dank u. Wij sturen een e-mail naar het opgegeven adres. Uw inzending telt pas mee als u die via de link in de e-mail bevestigt. De link is 7 dagen geldig, en uiterlijk tot de sluiting.",
          "error": "Het verzenden is niet gelukt. Probeer het later opnieuw. Lukt het dan nog niet, dan kunt u mailen naar contact@rinsly.com.",
          "notYetOpen": "De inschrijving is nog niet open. U kunt inzenden vanaf dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam).",
          "closed": "De inschrijving is gesloten. Nieuwe inzendingen worden niet meer in behandeling genomen.",
          "rateLimited": "Dit is nu even niet gelukt. Probeer het later opnieuw, of mail naar contact@rinsly.com.",
          "verifySent": {
            "title": "Controleer uw e-mail om te bevestigen",
            "text": "Dank u. Wij sturen een e-mail naar het opgegeven adres. Uw inzending telt pas mee als u die via de link in de e-mail bevestigt. De link is 7 dagen geldig, en uiterlijk tot de sluiting. De bevestigingsmail is een servicebericht, geen marketing.",
            "noMail": "Geen bevestigingsmail ontvangen? Kijk ook in de map ongewenste mail. Is de mail er dan nog niet, stuur dan een bericht naar contact@rinsly.com."
          },
          "verified": {
            "title": "Uw inzending is bevestigd",
            "text": "Dank u. Uw inzending is bevestigd. Als u de prijsvraag wint, nemen wij per e-mail contact met u op."
          },
          "verifyExpired": {
            "title": "Deze link is niet geldig",
            "text": "Deze bevestigingslink is ongeldig of niet meer geldig. Is de termijn van 7 dagen verstreken, of is de inschrijving al gesloten, dan telt de inzending niet mee en verwijderen wij de gegevens."
          },
          "verifyConfirm": {
            "title": "Bevestig uw inzending",
            "text": "U bent bijna klaar. Klik op de knop hieronder om uw e-mailadres en uw inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ te bevestigen.",
            "confirmLabel": "Inzending bevestigen"
          }
        },
        "verifyEmail": {
          "subject": "Bevestig uw inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’",
          "body": "Goedendag,\n\nU ontvangt deze e-mail omdat er een inzending is gedaan voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly, met dit e-mailadres. Uw inzending telt pas mee als u die bevestigt via de knop of de link hieronder. U hebt daar 7 dagen de tijd voor, en uiterlijk tot de sluiting van de inschrijving.\n\nHebt u zich niet aangemeld? Dan kunt u dit bericht negeren. Zonder bevestiging verwijderen wij de gegevens.",
          "outro": "Dit is een servicebericht over uw inzending, geen marketing.\n\nVragen? Mail naar contact@rinsly.com.\n\nMet vriendelijke groet,\nRinsly\n\nRinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835"
        },
        "share": {
          "title": "Kent u een bedrijf dat in aanmerking komt?",
          "text": "Kent u een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart uw tip niet en neemt zelf geen contact op.",
          "copyLabel": "Kopieer de link",
          "copiedLabel": "Link gekopieerd"
        }
      }
    },
    "en": {
      "pageTitle": "Most old-fashioned business website",
      "hero": {
        "eyebrow": "A contest by Rinsly from Woerden.",
        "title": "Most old-fashioned business website",
        "intro": "Know a business website that looks dated? Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. The winner receives a new website plus 12 months of the Managed plan, at no cost to the winner. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The contest terms describe the prize.\n\nThis is an action by Rinsly, to make ourselves known locally. Rinsly builds and hosts websites. Only businesses may enter."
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
                "A jury scores the live website against published criteria. There is no draw.",
                "Only the winner is announced, and only with approval of the exact wording. **Cooperation with publicity is voluntary.**"
              ]
            }
          ]
        },
        {
          "title": "The prize",
          "prose": [
            {
              "p": "A new website plus 12 months of the Managed plan, at no cost to the winner. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The [contest terms](/en/contest/terms) describe the prize."
            },
            {
              "p": "The new website includes migration of existing public content from the old site, for a maximum of 8 hours, and only as that content stands. No rewriting, no new copy, no new design, no login systems and no third-party sites. Work beyond those 8 hours only with your consent, at the then-current normal rates. The winner (or their designer) supplies copy, design and photography; Rinsly builds. A webshop is not included in the prize. The website is delivered in Dutch and in English. The winner supplies the English text; Rinsly places it. Translation is not included."
            },
            {
              "p": "The 12 months start on handover (oplevering) of the new website. The Managed subscription then ends by operation of law; there is no tacit renewal. At least one month before, Rinsly will write to you with the end date, the then-current list price, and how to continue or stop. It continues only if you give a written yes before the end date. Otherwise it ends, with handover under article 10 of the general terms."
            },
            {
              "p": "The prize is not transferable and there is no cash alternative. A data-processing agreement comes with every plan."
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
              "p": "The jury assesses the entrant’s current, live website: not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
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
              "p": "- Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)\n- Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)\n- Judging: 13 to 23 April 2027\n- Winner informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)\n- Public announcement, only with approval of the exact wording: by Friday 7 May 2027\n- Build start: after the prize agreement is signed, planned for May 2027 (beoogd mei 2027)"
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
            "a": "Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand; and profiles on third-party platforms."
          },
          {
            "q": "Is entry free?",
            "a": "Yes. You do not need to buy anything or request a quote."
          },
          {
            "q": "Can I nominate another business?",
            "a": "You may only send them the link to this page yourself. Rinsly does not store that tip and will not make contact. A business takes part only when it enters itself."
          },
          {
            "q": "What does the winner receive?",
            "a": "A new website plus 12 months of the Managed plan, at no cost to the winner. Migration of existing public content is included, for a maximum of 8 hours, only as that content stands (no rewriting, new copy, new design, login systems or third-party sites). Additional work outside the plan, usage above the limits, and migration beyond 8 hours, only with your consent, at the then-current normal rates. The website is delivered in Dutch and in English. The winner supplies the English text; Rinsly places it. Translation is not included. The contest terms describe the prize."
          },
          {
            "q": "Does the winner have to take part in publicity?",
            "a": "No. Cooperation with publicity is voluntary. The prize does not depend on it."
          },
          {
            "q": "Will you publish a list of entrants?",
            "a": "No. Only the winner, and only with approval of the exact wording."
          },
          {
            "q": "How is the winner chosen?",
            "a": "By the jury, on the five criteria above, which carry equal weight, with no draw. Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027. The jury’s decision is final. On request, you will receive a short explanation of the assessment of your entry. A tie is broken by a jury vote; if the vote is tied, Yaron has the casting vote."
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
            "q": "What happens after the 12 months?",
            "a": "The 12 months start on handover (oplevering). The subscription then ends by operation of law; there is no tacit renewal. At least one month before, Rinsly will write to you with the end date, the then-current list price, and how to continue or stop. It continues only if you give a written yes before the end date. Otherwise it ends, with handover under article 10 of the general terms."
          }
        ]
      },
      "formLead": "Fill in the form if you are authorised to act for your business. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.",
      "form": {
        "title": "Enter",
        "intro": "Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand; and profiles on third-party platforms. One entry per business. Entry is free.",
        "labels": {
          "bedrijfsnaam": "Business name",
          "kvkNummer": "Chamber of Commerce (KvK) number / Dutch Commercial Register (Handelsregister)",
          "website": "Website URL",
          "contactNaam": "Contact name",
          "email": "E-mail address",
          "motivatie": "Short note (why this site)",
          "motivatieHint": "Optional, maximum about 500 characters. You may explain why this current website may qualify, for example on look, discoverability (SEO), speed, quality/technique or story. The jury assesses the entrant’s live website. This field is not about Rinsly."
        },
        "boxes": {
          "bevoegd": "I am authorised to enter this website on behalf of this business and to show it to the jury.",
          "voorwaarden": "I have read the {link} and I agree to them. Entering is not a contract to build a website.",
          "voorwaardenLinkLabel": "contest terms",
          "privacy": "I have read the {link}.",
          "privacyLinkLabel": "privacy notice for this contest"
        },
        "privacyNotice": "Personal data.\n\nRinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is the controller for the data you enter on the entry form.\n\nWhat we collect.. Business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address, and, if you add one, a short note. For judging, Rinsly may make internal screenshots of the entered website; there is no public use without a separate written OK. We do not ask for a phone number and we do not offer a newsletter sign-up on this form. (*Mkt edit per Lawyer 14:08*)\n\nPurpose.. Running and judging this contest, confirming your e-mail address, contacting you about your entry, and contacting the winner about the prize. Entering is not a contract to build a website.\n\nLegal basis.. Performance of your entry (Article 6(1)(b) GDPR). The winner is named only if they voluntarily approve the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize.\n\nRecipients.. The jury sees your entry in order to judge it. The jury is Yaron (Rinsly) and Sven de Boer (Up2Brand, a Rinsly partner). Entries are shared with Sven only after a data-processing agreement and an NDA (Sven/Up2Brand would then be Rinsly’s processor). We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending), from noreply@rinsly.com; Cloudflare is our processor for this. Cloudflare may process data outside the EEA; this happens under the safeguards in Cloudflare’s data processing addendum (EU standard contractual clauses and/or the EU-US Data Privacy Framework).\n\nRetention.. An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winner’s data is kept under the prize agreement. (*Mkt edit per Builder #140 3 Dec*)\n\nYour rights.. You have the right of access, rectification, erasure, restriction and portability. You may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). Write to contact@rinsly.com.\n\nThe confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter or other marketing, unless you later ask us to.",
        "declineNote": "We may decline an entry that does not meet the terms.",
        "submitLabel": "Submit",
        "organiser": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com",
        "messages": {
          "missing": "Not all required fields have been completed (or are valid). Please check the marked fields and the declarations, and try again.",
          "successTitle": "Check your e-mail to confirm",
          "successText": "Thank you. We are sending an e-mail to the address you gave. Your entry counts only after you confirm it via the link in the e-mail. The link is valid for 7 days, and at the latest until the close.",
          "error": "Sending was not successful. Please try again later. If it still does not work, you can write to contact@rinsly.com.",
          "notYetOpen": "Entries are not yet open. You may enter from Tuesday 12 January 2027, 09:00 (Europe/Amsterdam).",
          "closed": "Entries are closed. New entries are no longer accepted.",
          "rateLimited": "This could not be completed just now. Please try again later, or mail contact@rinsly.com.",
          "verifySent": {
            "title": "Check your e-mail to confirm",
            "text": "Thank you. We are sending an e-mail to the address you gave. Your entry counts only after you confirm it via the link in the e-mail. The link is valid for 7 days, and at the latest until the close. The confirmation e-mail is a service message, not marketing.",
            "noMail": "No confirmation e-mail received? Please also check your spam folder. If it is still not there, mail contact@rinsly.com."
          },
          "verified": {
            "title": "Your entry has been confirmed",
            "text": "Thank you. Your entry has been confirmed. If you win the contest, we will contact you by e-mail."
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
        },
        "share": {
          "title": "Know a business that may qualify?",
          "text": "Know a business whose website may qualify? Send the link to this page yourself. Rinsly does not store your tip and will not make contact.",
          "copyLabel": "Copy the link",
          "copiedLabel": "Link copied"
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
              "p": "De prijsvraag heet **Ouderwetste bedrijfswebsite**. Het is een prijsvraag van Rinsly uit Woerden. “Ouderwetst” gaat over hoe de website eruitziet, niet over uw bedrijf of over u. Rinsly is een commerciële partij die websites bouwt en host."
            },
            {
              "h": "Periode"
            },
            {
              "p": "- Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)\n- Inzendingen dicht: maandag 12 april 2027, 17:00 (Europe/Amsterdam)\n- Beoordeling door de jury: 13 tot en met 23 april 2027\n- Bericht aan de winnaar: in de week van 26 april 2027 (Koningsdag is dinsdag 27 april 2027)\n- Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027\n- Start van de bouw: na ondertekening van de prijs-overeenkomst, beoogd mei 2027"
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
              "p": "Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden. Per bedrijf is één inzending mogelijk. (*Mkt edit per Yaron 14:41, Lawyer 14:42, Yaron 14:48, Lawyer 14:50, Yaron 15:06, Lawyer 15:07*)"
            },
            {
              "p": "De winnaar sluit de prijs-overeenkomst met Rinsly als zakelijke opdrachtgever, onder de algemene voorwaarden van Rinsly en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt."
            },
            {
              "h": "Hoe meedoen"
            },
            {
              "p": "U maakt zelf een inzending via het formulier op de pagina van deze prijsvraag. Een ander mag u alleen de link naar die pagina sturen. Rinsly bewaart zo’n tip niet en neemt zelf geen contact op met een bedrijf dat niet zelf heeft ingezonden. U bent pas deelnemer als u zelf inzendt."
            },
            {
              "p": "Een inzending telt pas mee na bevestiging via de link die wij naar het opgegeven e-mailadres sturen. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. De bevestigingsmail is een servicebericht, geen marketing. (*Mkt edit per Builder #140 3 Dec*)"
            },
            {
              "h": "Deelname is gratis"
            },
            {
              "p": "U hoeft niets te kopen of aan te vragen om mee te doen. Meedoen is geen overeenkomst voor het bouwen van een website. Rinsly kan een inzending weigeren als die niet aan deze voorwaarden voldoet."
            },
            {
              "h": "Hoe wordt de winnaar bepaald"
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
              "p": "De jury beoordeelt de huidige, live website van de deelnemer: niet het bedrijf of de mensen erachter, en niet de websites of de dienst van Rinsly. De vijf criteria tellen even zwaar:"
            },
            {
              "p": "Uitstraling, kwaliteit/techniek en verhaal beoordeelt de jury. Vindbaarheid (SEO) en snelheid worden gemeten met Google PageSpeed Insights, mobiele meting, op dinsdag 13 april 2027."
            },
            {
              "p": "De criteria gaan over de huidige website van de deelnemer, niet over uw bedrijf of over u, en niet over Rinsly. De jury legt de scores en de reden voor de winnaar schriftelijk vast. De jury kijkt naar de live website. Rinsly mag voor de beoordeling interne schermafbeeldingen van de ingezonden website maken. Openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Interne schermafbeeldingen blijven in het beoordelingsdossier en worden met de inzending verwijderd. (*Mkt edit per Lawyer 14:08; R13, geen extra formulier-checkbox.*) Er wordt niet geloot en er is geen publieksstem. Bij een gelijke stand beslist een stemming van de jury; bij staking van stemmen geeft Yaron de doorslag. Dat is hier bekendgemaakt."
            },
            {
              "p": "De beslissing van de jury is bindend voor deze prijsvraag, zonder afbreuk te doen aan dwingende wettelijke rechten. Op verzoek krijgt een deelnemer een korte toelichting op de beoordeling van diens inzending."
            },
            {
              "p": "Wil of kan de winnaar de prijs niet aanvaarden, of wordt de winnaar gediskwalificeerd, dan gaat de prijs naar de inzending met de volgende hoogste score, of vervalt de prijs. Er wordt niet geloot. Een jurylid beoordeelt geen inzending waarbij hij een belang heeft."
            },
            {
              "h": "Wat u kunt winnen"
            },
            {
              "p": "De prijs is een nieuwe website plus 12 maanden het pakket Managed van Rinsly, zonder kosten voor de winnaar voor die bouw, voor de migratie binnen het uurplafond van 8 uur, en voor dat abonnement. De prijs is niet overdraagbaar en er is geen contante uitkering."
            },
            {
              "p": "Het abonnement Managed omvat, volgens het dan geldende pakket, in ieder geval: hosting, CMS- en beveiligingsupdates, 1 uur wijzigingen per maand, en de pakketlimieten (in het huidige rekenvoorbeeld: 25 GB media, 1 GB database en 5 miljoen requests). Niet-gebruikte inbegrepen uren vervallen aan het einde van de maand. Meerwerk buiten het pakket en verbruik boven de limieten worden gerekend tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs."
            },
            {
              "p": "Wat de nieuwe website wel en niet omvat:"
            },
            {
              "p": "- geen vast aantal pagina’s; de website blijft binnen de pakketlimieten hierboven;\n- geen webshop in de prijs;\n- migratie van bestaande openbare content van de oude website, maximaal 8 uur, en alleen zoals die content nu is; geen herschrijven, geen nieuwe teksten, geen nieuw ontwerp, geen loginsystemen en geen sites van derden. Werk boven die 8 uur alleen na instemming van de winnaar, tegen de dan geldende normale tarieven; (*Mkt edit per Lawyer 14:08*)\n- teksten, ontwerp en fotografie levert de winnaar (of diens ontwerper) aan; Rinsly bouwt;\n- De website wordt opgeleverd in het Nederlands en het Engels. De winnaar levert de Engelse tekst aan; Rinsly plaatst die. Vertaling is niet inbegrepen."
            },
            {
              "p": "De 12 maanden gaan in op de oplevering van de nieuwe website. (*Mkt edit per Yaron 14:13; start = oplevering / go-live [V]*)"
            },
            {
              "p": "De winnaar sluit voor de uitvoering een schriftelijke prijs-overeenkomst met Rinsly. Daarop zijn de algemene voorwaarden van Rinsly van toepassing, en een verwerkersovereenkomst waar Rinsly persoonsgegevens voor de winnaar verwerkt. Voor de bouw, de migratie binnen het uurplafond van 8 uur, en de 12 maanden Managed geldt de prijs als volledige betaling in de zin van artikel 10 van die voorwaarden."
            },
            {
              "h": "Na de 12 maanden"
            },
            {
              "p": "De 12 maanden gaan in op de oplevering van de nieuwe website. Het Managed-abonnement dat bij de prijs hoort, eindigt van rechtswege na 12 maanden, gerekend vanaf die oplevering. Er is geen stilzwijgende verlenging. Uiterlijk één maand voor die einddatum schrijft Rinsly u aan, met de einddatum, de dan geldende lijstprijs, en hoe u kunt voortzetten of stoppen. Het abonnement loopt alleen door als u vóór de einddatum schriftelijk instemt met voortzetting tegen die lijstprijs en onder de dan geldende algemene voorwaarden. Doet u dat niet, dan eindigt het abonnement op de einddatum en geldt artikel 10 van de algemene voorwaarden (afgifte van data, website en broncode; de omgeving blijft nog dertig dagen beschikbaar). (*Mkt edit per Lawyer 14:08*)"
            },
            {
              "p": "Stopt de winnaar tijdens de 12 maanden, of beëindigt Rinsly de overeenkomst wegens een wezenlijke, niet-herstelde tekortkoming, dan vervalt het ongebruikte deel van de prijs. Daarvoor wordt geen bedrag uitbetaald. Afgifte van de website geschiedt volgens artikel 10 van de algemene voorwaarden, nadat eventuele openstaande facturen voor meerwerk of verbruik boven de limieten zijn voldaan."
            },
            {
              "h": "Bekendmaking"
            },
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
            },
            {
              "h": "Persoonsgegevens"
            },
            {
              "p": "Zie de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy), op een eigen pagina en bij het formulier. Rinsly is verantwoordelijk voor de verwerking van de gegevens die u invult: bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en eventueel uw toelichting. Doel: het uitvoeren en beoordelen van de prijsvraag, uw e-mailadres bevestigen, en het contact met de winnaar. Grondslag: de uitvoering van deze deelname (artikel 6 lid 1 onder b AVG). Bekendmaking alleen met vrijwillig akkoord op de exacte tekst. Bewaartermijn: een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en u kunt een klacht indienen bij de Autoriteit Persoonsgegevens. De jury ziet de inzending om te beoordelen. Rinsly mag daarvoor interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik niet zonder een apart schriftelijk akkoord. Gegevens gaan met Sven de Boer (Up2Brand) pas over nadat een verwerkersovereenkomst en een NDA zijn gesloten. Gegevens gaan niet naar andere derden, behalve naar onze verwerkers (hosting en e-mail) onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending); Cloudflare is daarbij onze verwerker. De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief."
            },
            {
              "h": "Klachten"
            },
            {
              "p": "Mail uw klacht naar contact@rinsly.com. Wij reageren binnen 14 dagen."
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
              "p": "Rinsly kan een inzending uitsluiten of een winnaar diskwalificeren bij onjuiste gegevens, als u niet bevoegd was de website in te zenden, bij manipulatie, of als de inzending niet aan deze voorwaarden voldoet."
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
              "p": "- Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)\n- Entries close: Monday 12 April 2027, 17:00 (Europe/Amsterdam)\n- Judging: 13 to 23 April 2027\n- Winner informed: week of 26 April 2027 (King’s Day is Tuesday 27 April 2027)\n- Public announcement, only with approval of the exact wording: by Friday 7 May 2027\n- Build start: after the prize agreement is signed, planned for May 2027 (beoogd mei 2027)"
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
              "p": "The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand; and profiles on third-party platforms. One entry per business. (*Mkt edit per Yaron 14:41, Lawyer 14:42, Yaron 14:48, Lawyer 14:50, Yaron 15:06, Lawyer 15:07*)"
            },
            {
              "p": "The winner enters into the prize agreement with Rinsly as a business client, under Rinsly’s general terms and a data-processing agreement where Rinsly processes personal data for the winner."
            },
            {
              "h": "How to enter"
            },
            {
              "p": "You submit an entry yourself through the form on this contest’s page. Someone else may only send you the link to that page. Rinsly does not store such a tip and will not itself contact a business that has not entered. You are a participant only when you enter yourself."
            },
            {
              "p": "An entry counts only after confirmation via the link we send to the e-mail address given. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. The confirmation e-mail is a service message, not marketing. (*Mkt edit per Builder #140 3 Dec*)"
            },
            {
              "h": "Entry is free"
            },
            {
              "p": "You do not need to buy anything or request anything in order to enter. Entering is not a contract to build a website. Rinsly may decline an entry that does not meet these terms."
            },
            {
              "h": "How the winner is chosen"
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
              "p": "The jury assesses the entrant’s current, live website: not the business or the people behind it, and not Rinsly’s websites or service. The five criteria carry equal weight:"
            },
            {
              "p": "Look, quality/technique and story are assessed by the jury. Discoverability (SEO) and speed are measured with Google PageSpeed Insights, mobile measurement, on Tuesday 13 April 2027."
            },
            {
              "p": "The criteria concern the entrant’s current website, not your business or you, and not Rinsly. The jury keeps a written record of the scores and of the reason for the winner. The jury looks at the live website. Rinsly may make internal screenshots of the entered website for judging. There is no public use without a separate written OK. Internal screenshots stay in the judging file and are deleted with the entry. (*Mkt edit per Lawyer 14:08; R13, no extra form checkbox.*) There is no draw and no public vote. A tie is broken by a jury vote; if the vote is tied, Yaron has the casting vote. That is disclosed here."
            },
            {
              "p": "The jury’s decision is final for this contest, without prejudice to mandatory legal rights. On request, an entrant receives a short explanation of the assessment of that entry."
            },
            {
              "p": "If the winner is unwilling or unable to accept the prize, or is disqualified, the prize goes to the entry with the next-highest score, or the prize lapses. There is no draw. A jury member does not assess an entry in which he has an interest."
            },
            {
              "h": "What you can win"
            },
            {
              "p": "The prize is a new website plus 12 months of Rinsly’s Managed plan, at no cost to the winner for that build, for migration within the cap of 8 hours, and for that subscription. The prize is not transferable and there is no cash alternative."
            },
            {
              "p": "The Managed plan includes, according to the then-current package, at least: hosting, CMS and security updates, 1 hour of changes per month, and the package limits (in the current worked example: 25 GB of media, 1 GB database and 5 million requests). Unused included hours expire at the end of the month. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The contest terms describe the prize."
            },
            {
              "p": "What the new website does and does not include:"
            },
            {
              "p": "- no fixed number of pages; the website stays within the package limits above;\n- no webshop in the prize;\n- migration of existing public content from the old website, for a maximum of 8 hours, and only as that content stands; no rewriting, no new copy, no new design, no login systems and no third-party sites. Work beyond those 8 hours only with the winner’s consent, at the then-current normal rates; (*Mkt edit per Lawyer 14:08*)\n- the winner (or their designer) supplies copy, design and photography; Rinsly builds;\n- The website is delivered in Dutch and in English. The winner supplies the English text; Rinsly places it. Translation is not included."
            },
            {
              "p": "The 12 months start on handover (oplevering) of the new website. (*Mkt edit per Yaron 14:13; start = oplevering / go-live [V]*)"
            },
            {
              "p": "For the work, the winner enters into a written prize agreement with Rinsly. Rinsly’s general terms apply to it, and a data-processing agreement where Rinsly processes personal data for the winner. For the build, migration within the 8-hour cap, and the 12 months of Managed, the prize counts as full payment within the meaning of article 10 of those terms."
            },
            {
              "h": "After the 12 months"
            },
            {
              "p": "The 12 months start on handover (oplevering) of the new website. The Managed subscription that comes with the prize then ends by operation of law after 12 months, counted from that handover. There is no tacit renewal. At least one month before that end date, Rinsly will write to you with the end date, the then-current list price, and how you can continue or stop. The subscription continues only if, before the end date, you give written consent to continue at that list price and under the then-current general terms. If you do not, the subscription ends on the end date and article 10 of the general terms applies (handover of data, website and source code; the environment remains available for a further thirty days). (*Mkt edit per Lawyer 14:08*)"
            },
            {
              "p": "If the winner stops during the 12 months, or Rinsly ends the agreement because of a material, unremedied breach, the unused part of the prize lapses. No amount is paid out for that. Handover of the website takes place under article 10 of the general terms, after any outstanding invoices for additional work or usage above the limits have been paid."
            },
            {
              "h": "Announcement"
            },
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
            },
            {
              "h": "Personal data"
            },
            {
              "p": "See the [privacy notice for this contest](/en/contest/privacy), on its own page and with the form. Rinsly is the controller for the data you enter: business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address and, if you add one, a short note. Purpose: running and judging the contest, confirming your e-mail address, and contacting the winner. Legal basis: performance of this entry (Article 6(1)(b) GDPR). Announcement only with voluntary approval of the exact wording. Retention: an unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. You have the right of access, rectification, erasure, restriction and portability, and you may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). The jury sees the entry in order to judge it. Rinsly may make internal screenshots of the entered website for that purpose; there is no public use without a separate written OK. Data are shared with Sven de Boer (Up2Brand) only after a data-processing agreement and an NDA have been signed. We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending); Cloudflare is our processor for this. The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter."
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
              "p": "Rinsly may exclude an entry or disqualify a winner in case of incorrect data, if you were not authorised to enter the website, in case of manipulation, or if the entry does not meet these terms."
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
              "p": "Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com, is verantwoordelijk voor de verwerking van de gegevens die u in het inzendformulier invult."
            },
            {
              "p": "**Welke gegevens.** Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als u die invult, een korte toelichting. Voor de beoordeling mag Rinsly interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Wij vragen geen telefoonnummer en geen aanmelding voor een nieuwsbrief. (*Mkt edit per Lawyer 14:08*)"
            },
            {
              "p": "**Doel.** Het uitvoeren en beoordelen van deze prijsvraag, uw e-mailadres bevestigen, het contact over uw inzending, en het contact met de winnaar over de prijs. Meedoen is geen overeenkomst voor het bouwen van een website."
            },
            {
              "p": "**Grondslag.** De uitvoering van uw deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van de winnaar gebeurt alleen als de winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs."
            },
            {
              "p": "**Ontvangers.** De jury ziet uw inzending om te beoordelen. De jury bestaat uit Yaron (Rinsly) en Sven de Boer (Up2Brand, een partner van Rinsly). Inzendingen worden met Sven pas gedeeld na een verwerkersovereenkomst en een NDA (Sven/Up2Brand is dan verwerker van Rinsly). Gegevens gaan verder niet naar derden, behalve naar onze verwerkers voor hosting en e-mail, onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending), vanaf noreply@rinsly.com; Cloudflare is daarbij onze verwerker. Cloudflare kan daarbij gegevens buiten de EER verwerken; dat gebeurt onder de waarborgen in de verwerkersovereenkomst van Cloudflare (standaardcontractbepalingen van de EU en/of het EU-VS Data Privacy Framework)."
            },
            {
              "p": "**Bewaartermijn.** Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij u alsnog een bevestigingslink kunnen sturen of u kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaar bewaren wij onder de prijs-overeenkomst. (*Mkt edit per Builder #140 3 Dec*)"
            },
            {
              "p": "**Uw rechten.** U hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid. U kunt een klacht indienen bij de Autoriteit Persoonsgegevens. Mail daarvoor naar contact@rinsly.com."
            },
            {
              "p": "De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief of andere marketing, tenzij u daar later zelf om vraagt."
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
              "p": "**What we collect.** Business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address, and, if you add one, a short note. For judging, Rinsly may make internal screenshots of the entered website; there is no public use without a separate written OK. We do not ask for a phone number and we do not offer a newsletter sign-up on this form. (*Mkt edit per Lawyer 14:08*)"
            },
            {
              "p": "**Purpose.** Running and judging this contest, confirming your e-mail address, contacting you about your entry, and contacting the winner about the prize. Entering is not a contract to build a website."
            },
            {
              "p": "**Legal basis.** Performance of your entry (Article 6(1)(b) GDPR). The winner is named only if they voluntarily approve the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize."
            },
            {
              "p": "**Recipients.** The jury sees your entry in order to judge it. The jury is Yaron (Rinsly) and Sven de Boer (Up2Brand, a Rinsly partner). Entries are shared with Sven only after a data-processing agreement and an NDA (Sven/Up2Brand would then be Rinsly’s processor). We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending), from noreply@rinsly.com; Cloudflare is our processor for this. Cloudflare may process data outside the EEA; this happens under the safeguards in Cloudflare’s data processing addendum (EU standard contractual clauses and/or the EU-US Data Privacy Framework)."
            },
            {
              "p": "**Retention.** An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winner’s data is kept under the prize agreement. (*Mkt edit per Builder #140 3 Dec*)"
            },
            {
              "p": "**Your rights.** You have the right of access, rectification, erasure, restriction and portability. You may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). Write to contact@rinsly.com."
            },
            {
              "p": "The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter or other marketing, unless you later ask us to."
            }
          ]
        }
      ]
    }
  }
} as const
