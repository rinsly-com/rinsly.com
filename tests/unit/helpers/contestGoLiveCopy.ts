/**
 * Contest go-live copy (Lawyer fix list of 15 Dec 2026, G5 to G12): the seed
 * (scripts/seed-contest-copy.ts) now carries these texts. The CMS pages and the
 * migrated history (contestC1v3*Edits, contestPrivacyAlignEdits) are not touched,
 * so the seed-vs-history test applies these swaps after the older ones.
 *
 * Closed-state texts (K5, K7, K8, K9 of closed-state-2026-12-15.md) are in GOLIVE_SWAPS as well; K6 (the landing lead)
 * replaced G11, so the G11 swaps are in GOLIVE_G11_SUPERSEDED and the seed holds the K6 text.
 *
 * GOLIVE_SWAPS: old seed text -> new seed text, applied as a plain substring swap.
 * GOLIVE_ADDED: paragraphs that are new in the seed (second Bekendmaking paragraph,
 * the domain-comparison paragraph); they have no old text.
 */
export const GOLIVE_SWAPS: { from: string; to: string }[] = [
  {
    from: 'Inzendingen open: vanaf de publicatie van deze pagina',
    to: 'Inzendingen open: vanaf het moment dat wij de inschrijving op deze pagina openen',
  },
  {
    from: 'Inzendingen open: vanaf de publicatie van de pagina van deze prijsvraag',
    to: 'Inzendingen open: vanaf het moment dat wij de inschrijving op de pagina van deze prijsvraag openen',
  },
  {
    from: 'Wijzigingen na de opening zijn niet nadelig voor deelnemers.',
    to: 'Wijzigingen na de start van de inschrijving zijn niet nadelig voor deelnemers.',
  },
  {
    from: 'Inzenden kan vanaf de publicatie van deze pagina.',
    to: 'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees ondertussen de actievoorwaarden.',
  },
  {
    from: 'Entries open: from the publication of this page',
    to: 'Entries open: from the moment we open entries on this page',
  },
  {
    from: 'Entries open: from the publication of this contest’s page',
    to: 'Entries open: from the moment we open entries on this contest’s page',
  },
  {
    from: 'Changes after opening are not to the disadvantage of entrants.',
    to: 'Changes after entries open are not to the disadvantage of entrants.',
  },
  {
    from: 'You can enter from the publication of this page.',
    to: 'Entries open soon. We will announce the opening on this page. Read the contest terms in the meantime.',
  },
  {
    from: 'Alleen de drie winnaars worden bekendgemaakt, en alleen met akkoord op de exacte tekst. **Medewerking aan publiciteit is vrijwillig.**',
    to: 'Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website. Dat hoort bij meedoen. De tekst publiceren wij niet zonder je akkoord.',
  },
  {
    from: 'Only the three winners are announced, and only with approval of the exact wording. **Cooperation with publicity is voluntary.**',
    to: 'Only the three winners are announced, with business name and website. That is part of taking part. We do not publish the text without your approval.',
  },
  {
    from: 'Moeten de winnaars meewerken aan publiciteit?',
    to: 'Wat betekent de bekendmaking voor winnaars?',
  },
  {
    from: 'Nee. Medewerking aan publiciteit is vrijwillig. De prijs hangt daar niet van af.',
    to: 'De bekendmaking van de drie winnaars, met bedrijfsnaam en website, hoort bij meedoen; dat bevestig je bij het inschrijven. De tekst publiceren wij niet zonder je akkoord. Een interview, foto, testimonial of case is vrijwillig: daarvoor vragen wij apart toestemming. De prijs hangt daar niet van af.',
  },
  {
    from: 'Do the winners have to take part in publicity?',
    to: 'What does the announcement mean for winners?',
  },
  {
    from: 'No. Cooperation with publicity is voluntary. The prize does not depend on it.',
    to: 'The announcement of the three winners, with business name and website, is part of taking part; you confirm that when you enter. We do not publish the text without your approval. An interview, photo, testimonial or case study is voluntary: we ask for separate permission for that. The prize does not depend on it.',
  },
  {
    from: 'Nee. Alleen de drie winnaars, en alleen met akkoord op de exacte tekst.',
    to: 'Nee. Alleen de drie winnaars, met bedrijfsnaam en website. De tekst laten wij je vooraf zien en publiceren wij niet zonder je akkoord. Komen we er samen niet uit, dan noemen we alleen je bedrijfsnaam en website.',
  },
  {
    from: 'No. Only the three winners, and only with approval of the exact wording.',
    to: 'No. Only the three winners, with business name and website. We show you the text in advance and do not publish it without your approval. If we cannot agree, we only name your business and website.',
  },
  {
    from: 'Bekendmaking, alleen met akkoord op de exacte tekst: uiterlijk vrijdag 7 mei 2027',
    to: 'Bekendmaking van de winnaars: uiterlijk vrijdag 7 mei 2027, tenzij een winnaar de tekst nog moet goedkeuren',
  },
  {
    from: 'Public announcement, only with approval of the exact wording: by Friday 7 May 2027',
    to: 'Announcement of the winners: by Friday 7 May 2027, unless a winner still has to approve the text',
  },
  {
    from: 'bedrijven die op de openingsdatum van de actie klant zijn van Rinsly of Up2Brand',
    to: 'bedrijven die bij de start van de inschrijving klant zijn van Rinsly of Up2Brand',
  },
  {
    from: 'businesses that, on the opening date of the action, are clients of Rinsly or Up2Brand',
    to: 'businesses that, when entries open, are clients of Rinsly or Up2Brand',
  },
  {
    from: 'als je niet bevoegd was de website in te zenden',
    to: 'als je niet de eigenaar was van het ingeschreven bedrijf',
  },
  {
    from: 'if you were not authorised to enter the website',
    to: 'if you were not the owner of the business entered',
  },
  {
    from: 'Je maakt zelf een inzending via het formulier op de pagina van deze prijsvraag. Een ander mag jou alleen de link naar die pagina sturen. Rinsly bewaart zo’n tip niet en neemt zelf geen contact op met een bedrijf dat niet zelf heeft ingezonden. Je bent pas deelnemer als je zelf inzendt.',
    to: 'Je maakt zelf een inzending via het formulier op de pagina van deze prijsvraag. Je vult je e-mailadres, het KvK-nummer van je eigen bedrijf en het adres van de deelnemende website in. Een ander kan een bedrijf niet aanmelden of voordragen; nomineren is niet mogelijk. Een ander kan alleen via de knop “Tip een bedrijf” de link naar deze pagina delen. Daarbij slaat Rinsly niets op en neemt Rinsly zelf geen contact op met een bedrijf dat niet zelf heeft ingezonden. Je bent pas deelnemer als je zelf inzendt.',
  },
  {
    from: 'You submit an entry yourself through the form on this contest’s page. Someone else may only send you the link to that page. Rinsly does not store such a tip and will not itself contact a business that has not entered. You are a participant only when you enter yourself.',
    to: 'You submit an entry yourself through the form on this contest’s page. You enter your e-mail address, the KvK number of your own business and the address of the participating website. Someone else cannot sign up or nominate a business; nominations are not possible. Someone else can only share the link to this page with the “Tip a business” button. Rinsly stores nothing when the link is shared and will not itself contact a business that has not entered. You are a participant only when you enter yourself.',
  },
  {
    from: '**Medewerking aan publiciteit is vrijwillig.** De prijs hangt niet af van bekendmaking, een testimonial, een case, logo-gebruik of een review. Weigert een winnaar bekendmaking, dan blijft de prijs gewoon staan en maakt Rinsly die winnaar niet bekend.',
    to: '**Medewerking aan extra publiciteit is vrijwillig.** Voor meer dan de bekendmaking hierboven, zoals een interview, foto, quote, testimonial, case, logo-gebruik, review of een bericht waarin een persoon wordt genoemd of getoond, vragen wij je apart en vooraf om toestemming. Je kunt dat weigeren of later intrekken. De prijs hangt daar niet van af.',
  },
  {
    from: '**Cooperation with publicity is voluntary.** The prize does not depend on an announcement, a testimonial, a case study, logo use or a review. If a winner declines to be announced, the prize still stands and Rinsly does not announce that winner.',
    to: '**Cooperation with extra publicity is voluntary.** For more than the announcement above, such as an interview, photo, quote, testimonial, case study, logo use, review or a post that names or shows a person, we ask you separately and in advance for permission. You may refuse or withdraw it later. The prize does not depend on it.',
  },
  {
    from: 'Alleen de drie winnaars worden bekendgemaakt, met bedrijfsnaam en website. Wij sturen elke winnaar de tekst vooraf; zonder je akkoord op die tekst publiceren wij niets. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Tot de uitslag bekend is, kun je je zonder opgave van reden terugtrekken.',
    to: 'Als je een van de drie winnaars bent, tonen wij de bedrijfsnaam en de website van je inschrijving openbaar in de bekendmaking van de uitslag, op de pagina van deze prijsvraag. Dat is een voorwaarde voor deelname; met het tweede vinkje bij het inschrijven bevestig je dat je dit begrijpt. Andere deelnemers worden niet genoemd, niet getoond en niet gerangschikt. Je bedrijfsnaam vragen wij niet in het formulier; wij nemen die over van je website of uit het Handelsregister en laten je de tekst vooraf zien. Tot de uitslag bekend is, kun je je zonder opgave van reden terugtrekken; dan tonen wij niets.',
  },
  {
    from: 'Only the three winners are announced, with business name and website. We send each winner the wording in advance; we publish nothing without your approval of that wording. Other entrants are not named, shown or ranked. Until the result is announced, you may withdraw without giving a reason.',
    to: "If you are one of the three winners, we show the business name and the website of your entry publicly in the announcement of the result, on this contest's page. This is a condition of taking part; with the second tick box when you enter, you confirm that you understand this. Other entrants are not named, shown or ranked. We do not ask for your business name in the form; we take it from your website or the Commercial Register (Handelsregister) and show you the text in advance. Until the result is announced, you may withdraw without giving a reason; we then show nothing.",
  },
]

export const GOLIVE_ADDED: string[] = [
  'Wij sturen elke winnaar de tekst van de bekendmaking vooraf. Feitelijke fouten passen wij aan en wij publiceren de tekst niet zonder je akkoord. Komen wij binnen 14 dagen niet tot een tekst waar je akkoord mee gaat, dan gebruiken wij alleen de standaardzin: "Winnaar van de prijsvraag \'Ouderwetste bedrijfswebsite\': [bedrijfsnaam], [website]." Wil je helemaal niet genoemd worden, dan kun je de prijs weigeren; je bent niet verplicht de prijs aan te nemen. Wil je na de bekendmaking niet meer genoemd worden, mail dan naar contact@rinsly.com. Wij reageren binnen 14 dagen en halen de vermelding weg, tenzij wij een zwaarwegende reden hebben om haar te laten staan.',
  'We send each winner the text of the announcement in advance. We correct factual errors and do not publish the text without your approval. If we do not agree on a text within 14 days, we use only the standard sentence: "Winner of the contest \'Most old-fashioned business website\': [business name], [website]." If you do not want to be named at all, you may decline the prize; you are not obliged to accept it. If after the announcement you no longer want to be named, e-mail contact@rinsly.com. We reply within 14 days and remove the mention, unless we have a compelling reason to keep it.',
  'Rinsly vergelijkt het domein van het opgegeven e-mailadres met het domein van de deelnemende website. Wijkt het domein af, of gebruik je een algemeen e-mailadres zoals Gmail of Outlook, dan is dat een signaal voor een handmatige controle door Rinsly. Je inzending wordt daardoor niet automatisch geweigerd. Rinsly controleert het KvK-nummer en de gegevens van het bedrijf handmatig, uiterlijk bij de winnaars voordat wij iets bekendmaken. Van deze vergelijking bewaren wij alleen de uitkomst (afwijking of geen afwijking).',
  'Rinsly compares the domain of the e-mail address given with the domain of the participating website. If the domain differs, or if you use a general e-mail address such as Gmail or Outlook, that is a signal for a manual check by Rinsly. Your entry is not refused automatically because of it. Rinsly checks the KvK number and the business details manually, at the latest for the winners before we announce anything. Of this comparison we keep only the outcome (difference or no difference).',
]

/** G11 (owner, not bevoegd) in the form lead: the seed now holds K6 instead; kept for swap-back. */
export const GOLIVE_G11_SUPERSEDED: { from: string; to: string }[] = [
  {
    from: 'als je bevoegd bent namens je bedrijf.',
    to: 'als je de eigenaar bent van het bedrijf dat je inschrijft.',
  },
  {
    from: 'if you are authorised to act for your business.',
    to: 'if you are the owner of the business you are entering.',
  },
]
