/**
 * Contest go-live copy (Lawyer · Legal, golive-fixlist-2026-12-15.md, G5 to G12; Yaron 15 Dec 2026
 * 16:09 "Contest go-live prep" and 16:58 "Builder preps them as drafts, I review and publish").
 *
 * Every edit names the exact text it replaces: the text the page holds now (the seed text of
 * develop ee854c5, which is the end state of the C1 v3, je and privacy-align migrations and equals
 * what Lawyer copied from the live accp pages on 15 Dec 16:14). The same new texts are in
 * scripts/seed-contest-copy.ts; tests/unit/contestGoLive*.spec.ts keeps both in step.
 *
 * - swaps: text inside one string or text node (plain string swap, must occur `count` times)
 * - items: one list item of a list on the page (the whole item, bold lead-in included)
 * - runs: whole paragraphs, built like the seeded nodes (proseLexical.ts); one paragraph can
 *   become two, or get a new paragraph after it.
 *
 * K6 note: on accp the lead's word "formulier"/"form" is plain text (the #inzending link of the seed is not stored
 * there), so the plain-text paragraph is the old text; the linked and G11 variants are also accepted.
 * - fields: the form's own intro (G10 "bevoegd"/"openingsdatum"; only the seed holds it, Lawyer saw it already
 *   replaced on accp), swapped only where it is present exactly as the old text, silent when absent.
 *
 * Closed state (Lawyer closed-state-2026-12-15.md, K1/K2/K5 to K9): entries stay closed until Johan's
 * KSB opinion. K6 replaces the G11 form lead, K1/K2 the home bar (see CONTEST_HOME_BAR below), K5 the
 * notYetOpen message, K7 to K9 the date wording. The open-state texts are kept below to swap back.
 */
import type { ProseNode } from './proseLexical'
import type { Swap } from './textSwaps'

export type GoLiveSlug = 'prijsvraag' | 'prijsvraag-actievoorwaarden'
export type GoLiveItem = { list: 'ol' | 'ul'; index: number; old: string; new: string }
export type GoLiveRun = {
  old: readonly ProseNode[]
  /** Other known states that also count as old (e.g. the G11 text when K6 replaces it). */
  alsoOld?: readonly (readonly ProseNode[])[]
  new: readonly ProseNode[]
}
export type GoLivePage = {
  swaps: readonly Swap[]
  items: readonly GoLiveItem[]
  runs: readonly GoLiveRun[]
  /** Whole string fields, edited only where present exactly as `from`; absent is fine, not a conflict. */
  fields: readonly { from: string; to: string }[]
}

export const CONTEST_GOLIVE_EDITS: Record<GoLiveSlug, Record<'nl' | 'en', GoLivePage>> = {
  prijsvraag: {
    nl: {
      swaps: [
        {
          from: 'Inzenden kan vanaf de publicatie van deze pagina.',
          to: 'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees ondertussen de actievoorwaarden.',
          count: 1,
        },
        {
          from: 'Inzendingen open: vanaf de publicatie van deze pagina',
          to: 'Inzendingen open: vanaf het moment dat wij de inschrijving op deze pagina openen',
          count: 1,
        },
        {
          from: 'Moeten de winnaars meewerken aan publiciteit?',
          to: 'Wat betekent de bekendmaking voor winnaars?',
          count: 1,
        },
        {
          from: 'Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027',
          to: 'Bekendmaking van de winnaars: uiterlijk vrijdag 7 mei 2027, tenzij een winnaar de tekst nog moet goedkeuren',
          count: 1,
        },
      ],
      items: [
        {
          list: 'ol',
          index: 4,
          old: 'Alleen de drie winnaars worden bekendgemaakt, en alleen met akkoord op de exacte tekst. **Medewerking aan publiciteit is vrijwillig.**',
          new: 'Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website. Dat hoort bij meedoen. De tekst publiceren wij niet zonder je akkoord.',
        },
      ],
      runs: [
        {
          old: [
            {
              p: 'Vul het formulier in als je bevoegd bent namens je bedrijf. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat je verzendt. Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.',
            },
          ],
          alsoOld: [
            [
              {
                p: 'Vul het [formulier](#inzending) in als je bevoegd bent namens je bedrijf. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat je verzendt. Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.',
              },
            ],
            [
              {
                p: 'Vul het formulier in als je de eigenaar bent van het bedrijf dat je inschrijft. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat je verzendt. Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.',
              },
            ],
            [
              {
                p: 'Vul het [formulier](#inzending) in als je de eigenaar bent van het bedrijf dat je inschrijft. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat je verzendt. Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.',
              },
            ],
          ],
          new: [
            {
              p: 'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees alvast de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy).',
            },
          ],
        },
        {
          old: [
            {
              p: 'Nee. Medewerking aan publiciteit is vrijwillig. De prijs hangt daar niet van af.',
            },
          ],
          new: [
            {
              p: 'De bekendmaking van de drie winnaars, met bedrijfsnaam en website, hoort bij meedoen; dat bevestig je bij het inschrijven. De tekst publiceren wij niet zonder je akkoord. Een interview, foto, testimonial of case is vrijwillig: daarvoor vragen wij apart toestemming. De prijs hangt daar niet van af.',
            },
          ],
        },
        {
          old: [
            {
              p: 'Nee. Alleen de drie winnaars, en alleen met akkoord op de exacte tekst.',
            },
          ],
          new: [
            {
              p: 'Nee. Alleen de drie winnaars, met bedrijfsnaam en website. De tekst laten wij je vooraf zien en publiceren wij niet zonder je akkoord. Komen we er samen niet uit, dan noemen we alleen je bedrijfsnaam en website.',
            },
          ],
        },
        {
          old: [
            {
              p: 'Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden.',
            },
          ],
          new: [
            {
              p: 'Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden.',
            },
          ],
        },
      ],
      fields: [
        {
          from: 'Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden. Per bedrijf is één inzending mogelijk. Deelname is gratis.',
          to: 'Alleen een onderneming met een inschrijving en KvK-nummer in het Nederlandse Handelsregister kan meedoen. Een stichting of vereniging mag alleen meedoen als zij een onderneming drijft. De campagne in en rond Woerden is geen voorwaarde voor deelname. Niet deelnemen kunnen: consumenten, hobbysites, webbureaus en zelfstandige websitebouwers; Rinsly, de juryleden en hun directe bloed- of aanverwanten; Up2Brand en Buro J.A.Z.Z., en hun medewerkers en eigenaren; bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand; en profielen op platforms van derden. Per bedrijf is één inzending mogelijk. Deelname is gratis.',
        },
      ],
    },
    en: {
      swaps: [
        {
          from: 'You can enter from the publication of this page.',
          to: 'Entries open soon. We will announce the opening on this page. Read the contest terms in the meantime.',
          count: 1,
        },
        {
          from: 'Entries open: from the publication of this page',
          to: 'Entries open: from the moment we open entries on this page',
          count: 1,
        },
        {
          from: 'Do the winners have to take part in publicity?',
          to: 'What does the announcement mean for winners?',
          count: 1,
        },
        {
          from: 'Public announcement, only with approval of the exact wording: by Friday 7 May 2027',
          to: 'Announcement of the winners: by Friday 7 May 2027, unless a winner still has to approve the text',
          count: 1,
        },
      ],
      items: [
        {
          list: 'ol',
          index: 4,
          old: 'Only the three winners are announced, and only with approval of the exact wording. **Cooperation with publicity is voluntary.**',
          new: 'Only the three winners are announced, with business name and website. That is part of taking part. We do not publish the text without your approval.',
        },
      ],
      runs: [
        {
          old: [
            {
              p: 'Fill in the form if you are authorised to act for your business. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.',
            },
          ],
          alsoOld: [
            [
              {
                p: 'Fill in the [form](#inzending) if you are authorised to act for your business. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.',
              },
            ],
            [
              {
                p: 'Fill in the form if you are the owner of the business you are entering. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.',
              },
            ],
            [
              {
                p: 'Fill in the [form](#inzending) if you are the owner of the business you are entering. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.',
              },
            ],
          ],
          new: [
            {
              p: 'Entries open soon. We will announce the opening on this page. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) in the meantime.',
            },
          ],
        },
        {
          old: [
            {
              p: 'No. Cooperation with publicity is voluntary. The prize does not depend on it.',
            },
          ],
          new: [
            {
              p: 'The announcement of the three winners, with business name and website, is part of taking part; you confirm that when you enter. We do not publish the text without your approval. An interview, photo, testimonial or case study is voluntary: we ask for separate permission for that. The prize does not depend on it.',
            },
          ],
        },
        {
          old: [
            {
              p: 'No. Only the three winners, and only with approval of the exact wording.',
            },
          ],
          new: [
            {
              p: 'No. Only the three winners, with business name and website. We show you the text in advance and do not publish it without your approval. If we cannot agree, we only name your business and website.',
            },
          ],
        },
        {
          old: [
            {
              p: 'Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand; and profiles on third-party platforms.',
            },
          ],
          new: [
            {
              p: 'Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, when entries open, are clients of Rinsly or Up2Brand; and profiles on third-party platforms.',
            },
          ],
        },
      ],
      fields: [
        {
          from: 'Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand; and profiles on third-party platforms. One entry per business. Entry is free.',
          to: 'Only an undertaking with a registration and Chamber of Commerce (KvK) number in the Dutch Commercial Register (Handelsregister) may enter. A foundation or association may enter only if it runs a business. The campaign in and around Woerden is not a condition of entry. The following may not enter: consumers, hobby sites, web agencies and freelance site builders; Rinsly, the jury members and their direct blood or in-law relatives; Up2Brand and Buro J.A.Z.Z., and their employees and owners; businesses that, when entries open, are clients of Rinsly or Up2Brand; and profiles on third-party platforms. One entry per business. Entry is free.',
        },
      ],
    },
  },
  'prijsvraag-actievoorwaarden': {
    nl: {
      swaps: [
        {
          from: 'Inzendingen open: vanaf de publicatie van de pagina van deze prijsvraag',
          to: 'Inzendingen open: vanaf het moment dat wij de inschrijving op de pagina van deze prijsvraag openen',
          count: 1,
        },
        {
          from: 'Wijzigingen na de opening zijn niet nadelig voor deelnemers.',
          to: 'Wijzigingen na de start van de inschrijving zijn niet nadelig voor deelnemers.',
          count: 1,
        },
        {
          from: 'Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027',
          to: 'Bekendmaking van de winnaars: uiterlijk vrijdag 7 mei 2027, tenzij een winnaar de tekst nog moet goedkeuren',
          count: 1,
        },
        {
          from: 'bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand',
          to: 'bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand',
          count: 1,
        },
        {
          from: 'als je niet bevoegd was de website in te zenden',
          to: 'als je niet de eigenaar was van het ingeschreven bedrijf',
          count: 1,
        },
      ],
      items: [],
      runs: [
        {
          old: [
            {
              p: 'Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website. Wij sturen elke winnaar de tekst vooraf; zonder je akkoord op die tekst publiceren wij niets. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Tot de uitslag bekend is, kun je je zonder opgave van reden terugtrekken.',
            },
          ],
          new: [
            {
              p: 'Als je een van de drie winnaars bent, tonen wij de bedrijfsnaam en de website van je inschrijving openbaar in de bekendmaking van de uitslag, op de pagina van deze prijsvraag. Dat is een voorwaarde voor deelname; met het tweede vinkje bij het inschrijven bevestig je dat je dit begrijpt. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Je bedrijfsnaam vragen wij niet in het formulier; wij nemen die over van je website of uit het Handelsregister en laten je de tekst vooraf zien. Tot de uitslag bekend is, kun je je zonder opgave van reden terugtrekken; dan tonen wij niets.',
            },
            {
              p: 'Wij sturen elke winnaar de tekst van de bekendmaking vooraf. Feitelijke fouten passen wij aan en wij publiceren de tekst niet zonder je akkoord. Komen wij binnen 14 dagen niet tot een tekst waar je akkoord mee gaat, dan gebruiken wij alleen de standaardzin: "Winnaar van de prijsvraag \'Ouderwetste bedrijfswebsite\': [bedrijfsnaam], [website]." Wil je helemaal niet genoemd worden, dan kun je de prijs weigeren; je bent niet verplicht de prijs aan te nemen. Wil je na de bekendmaking niet meer genoemd worden, mail dan naar contact@rinsly.com. Wij reageren binnen 14 dagen en halen de vermelding weg, tenzij wij een zwaarwegende reden hebben om haar te laten staan.',
            },
          ],
        },
        {
          old: [
            {
              p: '**Medewerking aan publiciteit is vrijwillig.** De prijs hangt niet af van bekendmaking, een testimonial, een case, logo-gebruik of een review. Weigert een winnaar bekendmaking, dan blijft de prijs gewoon staan en maakt Rinsly die winnaar niet bekend.',
            },
          ],
          new: [
            {
              p: '**Medewerking aan extra publiciteit is vrijwillig.** Voor meer dan de bekendmaking hierboven, zoals een interview, foto, quote, testimonial, case, logo-gebruik, review of een bericht waarin een persoon wordt genoemd of getoond, vragen wij je apart en vooraf om toestemming. Je kunt dat weigeren of later intrekken. De prijs hangt daar niet van af.',
            },
          ],
        },
        {
          old: [
            {
              p: 'Je maakt zelf een inzending via het formulier op de pagina van deze prijsvraag. Een ander mag jou alleen de link naar die pagina sturen. Rinsly bewaart zo’n tip niet en neemt zelf geen contact op met een bedrijf dat niet zelf heeft ingezonden. Je bent pas deelnemer als je zelf inzendt.',
            },
          ],
          new: [
            {
              p: 'Je maakt zelf een inzending via het formulier op de pagina van deze prijsvraag. Je vult je e-mailadres, het KvK-nummer van je eigen bedrijf en het adres van de deelnemende website in. Een ander kan een bedrijf niet aanmelden of voordragen; nomineren is niet mogelijk. Een ander kan alleen via de knop “Tip een bedrijf” de link naar deze pagina delen. Daarbij slaat Rinsly niets op en neemt Rinsly zelf geen contact op met een bedrijf dat niet zelf heeft ingezonden. Je bent pas deelnemer als je zelf inzendt.',
            },
          ],
        },
        {
          old: [
            {
              p: 'Een inzending telt pas mee na bevestiging via de link die wij naar het opgegeven e-mailadres sturen. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. De bevestigingsmail is een servicebericht, geen marketing.',
            },
          ],
          new: [
            {
              p: 'Een inzending telt pas mee na bevestiging via de link die wij naar het opgegeven e-mailadres sturen. Is de inzending niet binnen 7 dagen, en uiterlijk bij sluiting, bevestigd, dan is zij niet geldig en verwijderen wij de gegevens. Kon de bevestigingsmail door verzendlimieten niet worden verstuurd, dan blijft de inzending onbevestigd staan tot de sluiting, maandag 12 april 2027, 17:00 (Europe/Amsterdam), zodat wij je alsnog een bevestigingslink kunnen sturen of je kunt bevestigen door vanaf het opgegeven e-mailadres te mailen naar contact@rinsly.com. Daarna verwijderen wij de gegevens als de inzending dan nog niet is bevestigd. De bevestigingsmail is een servicebericht, geen marketing.',
            },
            {
              p: 'Rinsly vergelijkt het domein van het opgegeven e-mailadres met het domein van de deelnemende website. Wijkt het domein af, of gebruik je een algemeen e-mailadres zoals Gmail of Outlook, dan is dat een signaal voor een handmatige controle door Rinsly. Je inzending wordt daardoor niet automatisch geweigerd. Rinsly controleert het KvK-nummer en de gegevens van het bedrijf handmatig, uiterlijk bij de winnaars voordat wij iets bekendmaken. Van deze vergelijking bewaren wij alleen de uitkomst (afwijking of geen afwijking).',
            },
          ],
        },
      ],
      fields: [],
    },
    en: {
      swaps: [
        {
          from: 'Entries open: from the publication of this contest’s page',
          to: 'Entries open: from the moment we open entries on this contest’s page',
          count: 1,
        },
        {
          from: 'Changes after opening are not to the disadvantage of entrants.',
          to: 'Changes after entries open are not to the disadvantage of entrants.',
          count: 1,
        },
        {
          from: 'Public announcement, only with approval of the exact wording: by Friday 7 May 2027',
          to: 'Announcement of the winners: by Friday 7 May 2027, unless a winner still has to approve the text',
          count: 1,
        },
        {
          from: 'businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand',
          to: 'businesses that, when entries open, are clients of Rinsly or Up2Brand',
          count: 1,
        },
        {
          from: 'if you were not authorised to enter the website',
          to: 'if you were not the owner of the business entered',
          count: 1,
        },
      ],
      items: [],
      runs: [
        {
          old: [
            {
              p: 'Only the three winners are announced, with business name and website. We send each winner the wording in advance; we publish nothing without your approval of that wording. Other entrants are not named, shown or ranked. Until the result is announced, you may withdraw without giving a reason.',
            },
          ],
          new: [
            {
              p: "If you are one of the three winners, we show the business name and the website of your entry publicly in the announcement of the result, on this contest's page. This is a condition of taking part; with the second tick box when you enter, you confirm that you understand this. Other entrants are not named, shown or ranked. We do not ask for your business name in the form; we take it from your website or the Commercial Register (Handelsregister) and show you the text in advance. Until the result is announced, you may withdraw without giving a reason; we then show nothing.",
            },
            {
              p: 'We send each winner the text of the announcement in advance. We correct factual errors and do not publish the text without your approval. If we do not agree on a text within 14 days, we use only the standard sentence: "Winner of the contest \'Most old-fashioned business website\': [business name], [website]." If you do not want to be named at all, you may decline the prize; you are not obliged to accept it. If after the announcement you no longer want to be named, e-mail contact@rinsly.com. We reply within 14 days and remove the mention, unless we have a compelling reason to keep it.',
            },
          ],
        },
        {
          old: [
            {
              p: '**Cooperation with publicity is voluntary.** The prize does not depend on an announcement, a testimonial, a case study, logo use or a review. If a winner declines to be announced, the prize still stands and Rinsly does not announce that winner.',
            },
          ],
          new: [
            {
              p: '**Cooperation with extra publicity is voluntary.** For more than the announcement above, such as an interview, photo, quote, testimonial, case study, logo use, review or a post that names or shows a person, we ask you separately and in advance for permission. You may refuse or withdraw it later. The prize does not depend on it.',
            },
          ],
        },
        {
          old: [
            {
              p: 'You submit an entry yourself through the form on this contest’s page. Someone else may only send you the link to that page. Rinsly does not store such a tip and will not itself contact a business that has not entered. You are a participant only when you enter yourself.',
            },
          ],
          new: [
            {
              p: 'You submit an entry yourself through the form on this contest’s page. You enter your e-mail address, the KvK number of your own business and the address of the participating website. Someone else cannot sign up or nominate a business; nominations are not possible. Someone else can only share the link to this page with the “Tip a business” button. Rinsly stores nothing when the link is shared and will not itself contact a business that has not entered. You are a participant only when you enter yourself.',
            },
          ],
        },
        {
          old: [
            {
              p: 'An entry counts only after confirmation via the link we send to the e-mail address given. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. The confirmation e-mail is a service message, not marketing.',
            },
          ],
          new: [
            {
              p: 'An entry counts only after confirmation via the link we send to the e-mail address given. If the entry is not confirmed within 7 days, and at the latest by the close, it is not valid and we delete the data. If the confirmation e-mail could not be sent because of send limits, the entry stays unconfirmed until the close, Monday 12 April 2027, 17:00 (Europe/Amsterdam), so that we can still send you a confirmation link, or you can confirm by e-mailing contact@rinsly.com from the address you gave. After that we delete the data if the entry is still unconfirmed. The confirmation e-mail is a service message, not marketing.',
            },
            {
              p: 'Rinsly compares the domain of the e-mail address given with the domain of the participating website. If the domain differs, or if you use a general e-mail address such as Gmail or Outlook, that is a signal for a manual check by Rinsly. Your entry is not refused automatically because of it. Rinsly checks the KvK number and the business details manually, at the latest for the winners before we announce anything. Of this comparison we keep only the outcome (difference or no difference).',
            },
          ],
        },
      ],
      fields: [],
    },
  },
}

/** K6: the landing lead as long as entries are closed, and G11 (approved, open state) to swap back to. */
export const CONTEST_FORM_LEAD = {
  closed: {
    nl: 'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees alvast de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy).',
    en: 'Entries open soon. We will announce the opening on this page. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) in the meantime.',
  },
  open: {
    nl: 'Vul het [formulier](#inzending) in als je de eigenaar bent van het bedrijf dat je inschrijft. Lees de [actievoorwaarden](/nl/prijsvraag/actievoorwaarden) en de [privacyverklaring bij deze prijsvraag](/nl/prijsvraag/privacy) voordat je verzendt. Na het verzenden vragen wij je om je inzending te bevestigen via de link in de e-mail.',
    en: 'Fill in the [form](#inzending) if you are the owner of the business you are entering. Please read the [contest terms](/en/contest/terms) and the [privacy notice for this contest](/en/contest/privacy) before you send. After you send, we will ask you to confirm your entry via the link in the e-mail.',
  },
} as const

/**
 * K1/K2: the contestBar on the home page (Regel = detail, Knop = buttonLabel).
 * closed: what Lawyer gave for the closed state. open: the G4 text (approved 13 Dec, re-stated in
 * golive-fixlist G4) and the code default button, to swap back when entries open (not a migration).
 * known: the values a bar can hold today and that may be replaced: never set (absent), the code defaults
 * of ContestBar.tsx at several commits, and the rendered accp/prod text of 15 Dec ("maak kans op een
 * nieuwe website"). Anything else (an edit by hand, including a cleared field) is a conflict: skipped, logged.
 */
export const CONTEST_HOME_BAR = {
  closed: {
    nl: {
      detail:
        'Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst voor 36 maanden. De inschrijving opent binnenkort.',
      button: 'Lees meer',
    },
    en: {
      detail:
        'Three winners get the first contract year of the Care plan free, under an agreement for 36 months. Entries open soon.',
      button: 'Read more',
    },
  },
  open: {
    nl: {
      detail:
        'Meld je bedrijf gratis aan. Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst voor 36 maanden. Meedoen duurt een minuut.',
      button: 'Doe gratis mee',
    },
    en: {
      detail:
        'Register your business for free. Three winners get the first contract year of the Care plan free, under an agreement for 36 months. Entering takes a minute.',
      button: 'Enter for free',
    },
  },
  knownDetail: {
    nl: [
      'Meld je bedrijf gratis aan en maak kans op een nieuwe website. Meedoen duurt een minuut.',
      'Meld je bedrijf gratis aan. Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst van 36 maanden. Meedoen duurt een minuut.',
      'Meld je bedrijf gratis aan. Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst voor 36 maanden. Meedoen duurt een minuut.',
    ],
    en: [
      'Register your business for free and stand a chance of a new website. Entering takes a minute.',
      'Register your business for free. Three winners get the first contract year of the Care plan free, with a 36-month agreement. Entering takes a minute.',
      'Register your business for free. Three winners get the first contract year of the Care plan free, under an agreement for 36 months. Entering takes a minute.',
    ],
  },
  knownButton: { nl: ['Doe gratis mee'], en: ['Enter for free'] },
} as const
