/**
 * Contest Woerden privacy + start-date alignment (Lawyer · Legal, privacy-align-2026-12-13.md,
 * 13 Dec 2026; Yaron 13 Dec 01:49 "Accept signups right away, before 12 Jan").
 * Every swap names the exact text it replaces (the current seed/je text) and how often.
 * The same swaps were applied to scripts/seed-contest-copy.ts; the unit spec keeps them in step.
 */
import type { Swap } from './textSwaps'

export type AlignSlug = 'prijsvraag' | 'prijsvraag-actievoorwaarden' | 'prijsvraag-privacy'

export const CONTEST_PRIVACY_ALIGN_SWAPS: Record<AlignSlug, Record<'nl' | 'en', readonly Swap[]>> = {
  "prijsvraag": {
    "nl": [
      {
        "from": "Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)",
        "to": "Inzendingen open: vanaf de publicatie van deze pagina",
        "count": 1
      },
      {
        "from": "De inschrijving is nog niet open. Je kunt inzenden vanaf dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam).",
        "to": "Inzenden kan vanaf de publicatie van deze pagina.",
        "count": 1
      }
    ],
    "en": [
      {
        "from": "Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)",
        "to": "Entries open: from the publication of this page",
        "count": 1
      },
      {
        "from": "Entries are not yet open. You may enter from Tuesday 12 January 2027, 09:00 (Europe/Amsterdam).",
        "to": "You can enter from the publication of this page.",
        "count": 1
      }
    ]
  },
  "prijsvraag-actievoorwaarden": {
    "nl": [
      {
        "from": "Inzendingen open: dinsdag 12 januari 2027, 09:00 (Europe/Amsterdam)",
        "to": "Inzendingen open: vanaf de publicatie van de pagina van deze prijsvraag",
        "count": 1
      },
      {
        "from": "die je invult: bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en eventueel je toelichting. Doel: het uitvoeren en beoordelen van de prijsvraag, je e-mailadres bevestigen, en het contact met de winnaars over de prijs en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting. Wij sturen geen aparte actiemail. Grondslag: de uitvoering van deze deelname (artikel 6 lid 1 onder b AVG). Bekendmaking alleen met vrijwillig akkoord op de exacte tekst. Bewaartermijn: een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en je kunt een klacht indienen bij de Autoriteit Persoonsgegevens. De jury ziet de inzending om te beoordelen. Rinsly mag daarvoor interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik niet zonder een apart schriftelijk akkoord. Gegevens gaan met Sven de Boer (Up2Brand) pas over nadat een verwerkersovereenkomst en een NDA zijn gesloten. Gegevens gaan niet naar andere derden, behalve naar onze verwerkers (hosting en e-mail) onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending); Cloudflare is daarbij onze verwerker. De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief.",
        "to": "die je invult: e-mailadres, KvK-nummer en het adres van de deelnemende website, dat je de actievoorwaarden hebt aanvaard (en daarmee hebt bevestigd dat je eigenaar bent) en dat je begrijpt dat de bedrijfsnaam en de website van de drie winnaars openbaar worden bekendgemaakt, met het tijdstip daarvan. Doel: het uitvoeren en beoordelen van de prijsvraag, je e-mailadres bevestigen, en het contact met de winnaars over de prijs en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting. Wij sturen geen aparte actiemail. Grondslag: de uitvoering van deze deelname (artikel 6 lid 1 onder b AVG). De bekendmaking van de drie winnaars, met bedrijfsnaam en website, hoort bij meedoen en is een voorwaarde voor deelname. Voor die bekendmaking gebruiken wij ons gerechtvaardigd belang (artikel 6 lid 1 onder f AVG); je kunt daartegen bezwaar maken (artikel 21 AVG). Een andere tekst dan de standaardzin hierboven publiceren wij niet zonder je akkoord. Andere deelnemers worden niet openbaar getoond. Extra publiciteit is vrijwillig en vraagt een aparte toestemming. Bewaartermijn: een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en je kunt bezwaar maken tegen het openbaar bekendmaken (artikel 21 AVG), en je kunt een klacht indienen bij de Autoriteit Persoonsgegevens. De jury ziet de inzending om te beoordelen. Rinsly mag daarvoor interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik niet zonder een apart schriftelijk akkoord. Gegevens gaan met Sven de Boer (Up2Brand) pas over nadat een verwerkersovereenkomst en een NDA zijn gesloten. Gegevens gaan niet naar andere derden, behalve naar onze verwerkers (hosting en e-mail) onder een verwerkersovereenkomst. De bevestigingsmail wordt verzonden via Cloudflare (Cloudflare Email Sending); Cloudflare is daarbij onze verwerker. De bevestigingsmail is een servicebericht, geen marketing. Wij gebruiken deze gegevens niet voor een nieuwsbrief.",
        "count": 1
      }
    ],
    "en": [
      {
        "from": "Entries open: Tuesday 12 January 2027, 09:00 (Europe/Amsterdam)",
        "to": "Entries open: from the publication of this contest’s page",
        "count": 1
      },
      {
        "from": "the data you enter: business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address and, if you add one, a short note. Purpose: running and judging the contest, confirming your e-mail address, contacting the winners about the prize and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Legal basis: performance of this entry (Article 6(1)(b) GDPR). Announcement only with voluntary approval of the exact wording. Retention: an unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. You have the right of access, rectification, erasure, restriction and portability, and you may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). The jury sees the entry in order to judge it. Rinsly may make internal screenshots of the entered website for that purpose; there is no public use without a separate written OK. Data are shared with Sven de Boer (Up2Brand) only after a data-processing agreement and an NDA have been signed. We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending); Cloudflare is our processor for this. The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter.",
        "to": "the data you enter: e-mail address, KvK number and the address of the participating website, that you accepted the contest terms (and so confirmed that you are the owner), and that you understand the business name and website of the three winners are announced publicly, with the time it was recorded. Purpose: running and judging the contest, confirming your e-mail address, contacting the winners about the prize and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Legal basis: performance of this entry (Article 6(1)(b) GDPR). Announcing the three winners, with business name and website, is part of taking part and a condition of entry. For that announcement we rely on our legitimate interest (Article 6(1)(f) GDPR); you may object to it (Article 21 GDPR). We do not publish any text other than the standard sentence above without your approval. Other entrants are not shown publicly. Extra publicity is voluntary and needs separate permission. Retention: an unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. You have the right of access, rectification, erasure, restriction and portability, and you may object to the public announcement (Article 21 GDPR), and you may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). The jury sees the entry in order to judge it. Rinsly may make internal screenshots of the entered website for that purpose; there is no public use without a separate written OK. Data are shared with Sven de Boer (Up2Brand) only after a data-processing agreement and an NDA have been signed. We do not give the data to other third parties, except to our processors for hosting and e-mail, under a data-processing agreement. The confirmation e-mail is sent through Cloudflare (Cloudflare Email Sending); Cloudflare is our processor for this. The confirmation e-mail is a service message, not marketing. We do not use this data for a newsletter.",
        "count": 1
      }
    ]
  },
  "prijsvraag-privacy": {
    "nl": [
      {
        "from": "Bedrijfsnaam, KvK-nummer, websiteadres, naam van de contactpersoon, e-mailadres en, als je die invult, een korte toelichting. Voor de beoordeling mag Rinsly interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Wij vragen geen telefoonnummer en geen aanmelding voor een nieuwsbrief.",
        "to": "E-mailadres, KvK-nummer en het adres van de deelnemende website; die geef je zelf op. Ook leggen wij vast dat je de actievoorwaarden hebt aanvaard (en daarmee hebt bevestigd dat je eigenaar bent) en dat je begrijpt dat de winnaars openbaar worden bekendgemaakt, met het tijdstip daarvan. De bedrijfsnaam vragen wij niet aan je. Als je winnaar bent, nemen wij de bedrijfsnaam over van je website of uit het Handelsregister (openbare bronnen) en laten wij je de tekst vooraf zien. Het domein van je e-mailadres vergelijken wij met dat van je website voor een handmatige controle; wij bewaren alleen de uitkomst, en er volgt geen automatische afwijzing uit. Tegen misbruik en spam houden wij bij het verzenden een versleutelde code bij van je IP-adres en van het e-mailadres; die code verwijderen wij na 24 uur. Bij het formulier kan een spamcontrole van Cloudflare (Turnstile) worden gebruikt; Cloudflare ontvangt daarbij technische gegevens van je browser. Voor de beoordeling mag Rinsly interne schermafbeeldingen van de ingezonden website maken; openbaar gebruik daarvan gebeurt niet zonder een apart schriftelijk akkoord. Wij vragen geen telefoonnummer, geen naam van een contactpersoon en geen toelichting, en geen aanmelding voor een nieuwsbrief.",
        "count": 1
      },
      {
        "from": "Het uitvoeren en beoordelen van deze prijsvraag, je e-mailadres bevestigen, het contact over je inzending, het contact met de winnaars over de prijs, en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting. Wij sturen geen aparte actiemail. Meedoen is geen overeenkomst voor het bouwen van een website.",
        "to": "Het uitvoeren en beoordelen van deze prijsvraag, het controleren dat je namens het bedrijf inschrijft, het bekendmaken van de winnaars (bedrijfsnaam en website) bij deze prijsvraag, je e-mailadres bevestigen, het contact over je inzending, het contact met de winnaars over de prijs, het voorkomen van misbruik en spam, en, alleen als je de deelnemerskorting aanvraagt, het controleren van je deelname voor die korting. Wij sturen geen aparte actiemail. Meedoen is geen overeenkomst voor het bouwen van een website.",
        "count": 1
      },
      {
        "from": "De uitvoering van je deelname (artikel 6 lid 1 onder b AVG). Bekendmaking van een winnaar gebeurt alleen als die winnaar vrijwillig akkoord gaat met de exacte tekst. Medewerking aan publiciteit is vrijwillig en is geen voorwaarde voor de prijs.",
        "to": "De uitvoering van je deelname (artikel 6 lid 1 onder b AVG), waaronder het controleren van je inschrijving. Voor het voorkomen van misbruik en spam gebruiken wij ons gerechtvaardigd belang bij een eerlijk verloop van de prijsvraag (artikel 6 lid 1 onder f AVG). Voor het bekendmaken van de winnaars (bedrijfsnaam en website) gebruiken wij ook ons gerechtvaardigd belang om de uitslag van een prijsvraag openbaar te maken (artikel 6 lid 1 onder f AVG); dit staat als voorwaarde voor deelname in de actievoorwaarden. Je kunt daartegen op elk moment bezwaar maken (artikel 21 AVG) met een e-mail naar contact@rinsly.com. De tekst van de bekendmaking publiceren wij niet zonder je akkoord, zoals in de actievoorwaarden staat. Extra publiciteit, zoals een interview, foto of testimonial, vraagt een aparte toestemming (artikel 6 lid 1 onder a AVG), die je kunt weigeren of intrekken. Je moet e-mailadres, KvK-nummer en website invullen om mee te doen; zonder die gegevens kunnen wij je inschrijving niet beoordelen.",
        "count": 1
      },
      {
        "from": "Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaars bewaren wij onder de overeenkomst van 36 maanden.",
        "to": "Een niet bevestigde inzending verwijderen wij in beginsel na 7 dagen, of eerder als de inschrijving dan al is gesloten. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. Inzendingen die niet winnen, verwijderen wij 3 maanden na de uitslag. Gegevens van de winnaars bewaren wij onder de overeenkomst van 36 maanden. De bekendmaking van de winnaars blijft op de pagina staan tot je bezwaar maakt. De versleutelde codes tegen misbruik verwijderen wij na 24 uur.",
        "count": 1
      },
      {
        "from": "Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid. Je kunt een klacht indienen bij de Autoriteit Persoonsgegevens. Mail daarvoor naar contact@rinsly.com.",
        "to": "Je hebt recht op inzage, correctie, verwijdering, beperking en overdraagbaarheid, en je kunt bezwaar maken tegen het openbaar bekendmaken (artikel 21 AVG). Je kunt een klacht indienen bij de Autoriteit Persoonsgegevens. Mail daarvoor naar contact@rinsly.com.",
        "count": 1
      }
    ],
    "en": [
      {
        "from": "Business name, Chamber of Commerce (KvK) number, website address, contact person’s name, e-mail address, and, if you add one, a short note. For judging, Rinsly may make internal screenshots of the entered website; there is no public use without a separate written OK. We do not ask for a phone number and we do not offer a newsletter sign-up on this form.",
        "to": "E-mail address, KvK number and the address of the participating website; you enter these yourself. We also record that you accepted the contest terms (and so confirmed that you are the owner) and that you understand the winners are announced publicly, with the time it was recorded. We do not ask you for the business name. If you are a winner, we take the business name from your website or the Commercial Register (public sources) and show you the text in advance. We compare the domain of your e-mail address with that of your website for a manual check; we keep only the outcome, and nothing is refused automatically because of it. To prevent abuse and spam, when you submit we keep an encrypted code of your IP address and of the e-mail address; we delete that code after 24 hours. The form may use a spam check by Cloudflare (Turnstile); Cloudflare then receives technical data from your browser. For judging, Rinsly may make internal screenshots of the entered website; there is no public use without a separate written OK. We do not ask for a phone number, a contact person’s name or a note, and we do not offer a newsletter sign-up on this form.",
        "count": 1
      },
      {
        "from": "Running and judging this contest, confirming your e-mail address, contacting you about your entry, contacting the winners about the prize, and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Entering is not a contract to build a website.",
        "to": "Running and judging this contest, checking that you enter on behalf of the business, announcing the winners (business name and website) at this contest, confirming your e-mail address, contacting you about your entry, contacting the winners about the prize, preventing abuse and spam, and, only if you claim the participant discount, checking your entry for that discount. We do not send a separate promotional e-mail. Entering is not a contract to build a website.",
        "count": 1
      },
      {
        "from": "Performance of your entry (Article 6(1)(b) GDPR). A winner is named only if that winner voluntarily approves the exact wording. Cooperation with publicity is voluntary and is not a condition of the prize.",
        "to": "Performance of your entry (Article 6(1)(b) GDPR), including checking your entry. To prevent abuse and spam we rely on our legitimate interest in a fair contest (Article 6(1)(f) GDPR). For announcing the winners (business name and website) we also rely on our legitimate interest in making the result of a contest public (Article 6(1)(f) GDPR); this is a condition of taking part in the contest terms. You may object to this at any time (Article 21 GDPR) by e-mail to contact@rinsly.com. We do not publish the text of the announcement without your approval, as the contest terms say. Extra publicity, such as an interview, photo or testimonial, needs separate permission (Article 6(1)(a) GDPR), which you may refuse or withdraw. You must fill in e-mail address, KvK number and website to take part; without them we cannot assess your entry.",
        "count": 1
      },
      {
        "from": "An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winners’ data is kept under the 36-month agreement.",
        "to": "An unconfirmed entry is deleted, as a rule, after 7 days, or earlier if the entry window has already closed. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. Entries that do not win are deleted 3 months after the result is announced. The winners’ data is kept under the 36-month agreement. The announcement of the winners stays on the page until you object. We delete the encrypted codes against abuse after 24 hours.",
        "count": 1
      },
      {
        "from": "You have the right of access, rectification, erasure, restriction and portability. You may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). Write to contact@rinsly.com.",
        "to": "You have the right of access, rectification, erasure, restriction and portability, and you may object to the public announcement (Article 21 GDPR). You may complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens). Write to contact@rinsly.com.",
        "count": 1
      }
    ]
  }
}
