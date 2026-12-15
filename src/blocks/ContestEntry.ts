import type { Block } from 'payload'

import { adminFieldOnly } from '@rinsly-com/site-core/access'

import { anchor, t, text, textarea } from './product/fields'

/**
 * `contestEntry` — the self-entry form for the 'Ouderwetste website van
 * Woerden' prijsvraag (plan marketing/contest-woerden-plan.md §4, §8, §12.2,
 * §12.3; Marketeer form spec 2 Dec 2026; BD-20).
 *
 * Every visible word comes from here (CMS), so Marketeer's copy goes in through
 * the admin or a migration, never through code. The field set itself (what
 * the form asks) is fixed in code and validated server-side by
 * POST /api/actie-inzending (form spec 13 Dec 2026, Yaron 13 Dec 00:08 and
 * 00:34, Lawyer GO 13 Dec): required e-mail, KvK number (8 digits) and the
 * participating website, and two required boxes that are never pre-ticked:
 * box 1 owner + actievoorwaarden, box 2 the acknowledgement that the three
 * winners' website and company name are shown publicly (a condition of entry,
 * not consent, Lawyer F1). Owners only: no field about another business;
 * "Tip een bedrijf" only shares this page's link. No phone, no newsletter box.
 * HTML comments (editorial markers such as "<!-- 13 Dec: Lawyer -->") are never
 * rendered (Lawyer A9).
 *
 * The page around it (hero, how it works, prize, criteria, jury, FAQ) uses the
 * core blocks. The actievoorwaarden are their own page made of core richText
 * blocks; the privacy notice is its own page (/nl/prijsvraag/privacy,
 * /en/contest/privacy). Public paths live in src/lib/contestSlugs.ts.
 * Layout is localized as a whole, so NL and EN each have their own rows.
 * Schema: migrations 20261202_150447_contest_woerden, 20261213_010000_contest_form_v1213.
 */
export const contestEntryBlock: Block = {
  slug: 'contestEntry',
  interfaceName: 'ContestEntryBlock',
  // Short table prefix: the versioned link-type enum names must stay under 63 chars.
  dbName: 'pages_blocks_contest',
  labels: {
    singular: t('Contest entry form', 'Inschrijfformulier actie'),
    plural: t('Contest entry forms', 'Inschrijfformulieren actie'),
  },
  fields: [
    {
      name: 'entriesOpen',
      label: t('Entries open (show the entry form)', 'Inschrijving open (toon het inschrijfformulier)'),
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: t(
          'Off (default, and when never set): the hero button says “Opens soon” and the dialog shows only the “not yet open” notice, no form. Tick it, publish, and set RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED on the accp Worker to open entries. Forgetting this box keeps the page closed; forgetting the Worker setting keeps the API closed (Lawyer closed-state list, 15 Dec 2026).',
          'Uit (standaard, en als het nooit is gezet): de herobutton zegt “Opent binnenkort” en het venster toont alleen de melding “nog niet open”, zonder formulier. Vink aan, publiceer en zet RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED op de accp-Worker om de inschrijving te openen. Vergeet je dit vakje, dan blijft de pagina dicht; vergeet je de Worker-instelling, dan blijft de API dicht (lijst gesloten staat Lawyer, 15 dec 2026).',
        ),
      },
    },
    text('eyebrow', 'Eyebrow', 'Bovenlabel'),
    text('title', 'Title', 'Titel', { required: true }),
    textarea('intro', 'Intro', 'Intro'),
    {
      name: 'labels',
      label: t('Field labels', 'Veldlabels'),
      type: 'group',
      fields: [
        text('email', 'E-mail', 'E-mailadres', { required: true }),
        text('emailPlaceholder', 'E-mail placeholder', 'Placeholder e-mail'),
        text('kvkNummer', 'KvK number', 'KvK-nummer', { required: true }),
        text('kvkNummerPlaceholder', 'KvK placeholder', 'Placeholder KvK'),
        text('kvkNummerHelper', 'KvK helper line (under the field)', 'Hulpregel KvK (onder het veld)'),
        text('website', 'Participating website', 'Deelnemende website', { required: true }),
        text('websitePlaceholder', 'Website placeholder', 'Placeholder website'),
      ],
    },
    {
      name: 'boxes',
      label: t('Declarations (never pre-ticked, both required)', 'Verklaringen (nooit vooraf aangevinkt, allebei verplicht)'),
      type: 'group',
      admin: {
        description: t(
          'Write {link} in a box text where its link goes. Without {link} the link follows the text. Both links go to the actievoorwaarden page; the target is fixed in code (src/lib/contestSlugs.ts). Box 2 is an acknowledgement and a condition of entry, never “toestemming” (Lawyer F1).',
          'Zet {link} in de tekst van een vakje waar de link moet staan. Zonder {link} staat de link achter de tekst. Beide links gaan naar de pagina actievoorwaarden; het doel staat vast in de code (src/lib/contestSlugs.ts). Vakje 2 is een kennisname en een voorwaarde voor deelname, nooit “toestemming” (Lawyer F1).',
        ),
      },
      fields: [
        text('terms', 'Box 1: owner of this business, agrees to the actievoorwaarden', 'Vakje 1: eigenaar van dit bedrijf, akkoord met de actievoorwaarden', {
          required: true,
        }),
        text('termsLinkLabel', 'Box 1 link text (actievoorwaarden page)', 'Linktekst vakje 1 (pagina actievoorwaarden)', {
          required: true,
        }),
        text('publicity', 'Box 2: understands the three winners are shown publicly', 'Vakje 2: begrijpt dat de drie winnaars openbaar worden getoond', {
          required: true,
        }),
        text('publicityLinkLabel', 'Box 2 link text (actievoorwaarden page)', 'Linktekst vakje 2 (pagina actievoorwaarden)', {
          required: true,
        }),
      ],
    },
    textarea('privacyLine', 'Privacy line (under the send button)', 'Privacyregel (onder de verzendknop)', {
      required: true,
      admin: {
        description: t(
          'Write {link} where the link to the privacy page for this contest goes (target fixed in code). Without {link} the link follows the text.',
          'Zet {link} waar de link naar de privacyverklaring bij deze prijsvraag moet staan (doel staat vast in de code). Zonder {link} staat de link achter de tekst.',
        ),
      },
    }),
    text('privacyLineLinkLabel', 'Privacy line link text', 'Linktekst privacyregel', { required: true }),
    textarea(
      'declineNote',
      'Line under the notice (entries may be declined)',
      'Regel onder de melding (inzending kan worden geweigerd)',
    ),
    text('submitLabel', 'Send button', 'Verzendknop', { required: true }),
    {
      name: 'messages',
      label: t('Messages', 'Meldingen'),
      type: 'group',
      fields: [
        text('missing', 'Missing or invalid fields', 'Ontbrekende of ongeldige velden', {
          required: true,
        }),
        text(
          'successTitle',
          'Success title (same wording as messages.verifySent.title)',
          'Titel na verzenden (zelfde tekst als messages.verifySent.title)',
          { required: true },
        ),
        textarea(
          'successText',
          'Success text (same wording as messages.verifySent.text)',
          'Tekst na verzenden (zelfde tekst als messages.verifySent.text)',
          { required: true },
        ),
        textarea('error', 'Send failed', 'Verzenden mislukt', { required: true }),
        textarea(
          'notYetOpen',
          'Shown while entries are not open (before the opening)',
          'Getoond zolang de inschrijving nog niet open is',
          { required: true },
        ),
        textarea(
          'closed',
          'Entries closed (after the window)',
          'Inschrijving gesloten (na de sluiting)',
          { required: true },
        ),
        textarea('rateLimited', 'Too many attempts', 'Te veel pogingen', {
          required: true,
          admin: {
            description: t(
              'Shown on HTTP 429. The server decides it from the visitor’s IP address alone (never from the KvK number or e-mail address), so keep the text generic, and shared networks can hit it: e.g. “Try again later, or mail contact@rinsly.com.”',
              'Getoond bij HTTP 429. De server beslist dit alleen op het IP-adres van de bezoeker (nooit op KvK-nummer of e-mailadres); houd de tekst daarom algemeen, ook gedeelde netwerken kunnen dit raken: bijv. “Probeer het later opnieuw of mail contact@rinsly.com.”',
            ),
          },
        }),
        {
          name: 'verifySent',
          label: t('After submit: check your e-mail', 'Na verzenden: controleer je e-mail'),
          type: 'group',
          fields: [
            text('title', 'Title', 'Titel', { required: true }),
            textarea('text', 'Text', 'Tekst', { required: true }),
            textarea(
              'noMail',
              'Line under the text: no mail received (UI copy, Marketeer to review)',
              'Regel onder de tekst: geen mail ontvangen (UI-tekst, Marketeer beoordeelt)',
              { required: true },
            ),
          ],
        },
        {
          name: 'verified',
          label: t('After the confirm link succeeds', 'Na een geslaagde bevestigingslink'),
          type: 'group',
          fields: [
            text('title', 'Title', 'Titel', { required: true }),
            textarea('text', 'Text', 'Tekst', { required: true }),
          ],
        },
        {
          name: 'verifyExpired',
          label: t('Confirm link invalid or expired', 'Bevestigingslink ongeldig of verlopen'),
          type: 'group',
          fields: [
            text('title', 'Title', 'Titel', { required: true }),
            textarea('text', 'Text', 'Tekst', { required: true }),
          ],
        },
        {
          name: 'verifyConfirm',
          label: t('Confirm-button page (GET, before POST)', 'Bevestigingspagina (GET, vóór POST)'),
          type: 'group',
          admin: {
            description: t(
              'Shown at /nl/prijsvraag/bevestigen and /en/contest/confirm with the button. POST does the verify so a mail scanner cannot auto-confirm. No Marketeer draft for this state yet.',
              'Getoond op /nl/prijsvraag/bevestigen en /en/contest/confirm met de knop. POST doet de bevestiging, zodat een mailscanner niet automatisch bevestigt. Nog geen Marketeer-concept voor deze staat.',
            ),
          },
          fields: [
            text('title', 'Title', 'Titel', { required: true }),
            textarea('text', 'Text above the button', 'Tekst boven de knop', { required: true }),
            text('confirmLabel', 'Confirm button', 'Bevestigingsknop', { required: true }),
          ],
        },
      ],
    },
    {
      name: 'errors',
      label: t('Field errors (shown at the field)', 'Veldfouten (bij het veld)'),
      type: 'group',
      admin: {
        description: t(
          'Shown under the field that is wrong; messages.missing stays the general line. The e-mail-domain check never shows a message (spec §4).',
          'Getoond onder het veld dat niet klopt; messages.missing blijft de algemene regel. De controle van het e-maildomein toont nooit een melding (spec §4).',
        ),
      },
      fields: [
        text('emailRequired', 'E-mail empty', 'E-mail leeg', { required: true }),
        text('emailInvalid', 'E-mail invalid', 'E-mail ongeldig', { required: true }),
        text('kvkRequired', 'KvK empty', 'KvK leeg', { required: true }),
        text('kvkFormat', 'KvK not 8 digits', 'KvK geen 8 cijfers', { required: true }),
        text('websiteRequired', 'Website empty', 'Website leeg', { required: true }),
        text('websiteInvalid', 'Website invalid', 'Website ongeldig', { required: true }),
        text('termsRequired', 'Box 1 not ticked', 'Vakje 1 niet aangevinkt', { required: true }),
        text('publicityRequired', 'Box 2 not ticked', 'Vakje 2 niet aangevinkt', { required: true }),
      ],
    },
    {
      name: 'verifyEmail',
      label: t('Verification e-mail', 'Bevestigingsmail'),
      type: 'group',
      // Admins only, on create and update (Security round 6 NEW-M1, round 7 L-1).
      // Update alone left a hole: Pages `create` is open to any editor, so an
      // editor could create a page (or delete and recreate the landing page) with
      // their own verifyEmail. The content endpoint is not affected: it runs as a
      // service (Cloudflare Access + signed request) and writes with
      // overrideAccess, never as an editor user. Page-level create/delete gating
      // for the contest page is a follow-up (it would change Pages access for
      // every editor).
      access: { create: adminFieldOnly, update: adminFieldOnly },
      admin: {
        description: t(
          'Plain text only. The confirm link, the fixed line “Entered by you, not checked by Rinsly”, the entry details and the privacy link are added by the code, in that order: your intro, the line and details, the confirm link, your outro, the privacy link. Placeholders such as {link} or {company} do nothing and are removed, and web addresses and e-mail addresses (except contact@rinsly.com) are removed from the texts. Sender is noreply@rinsly.com via the existing EMAIL (Cloudflare Email Sending) binding.',
          'Alleen platte tekst. De bevestigingslink, de vaste regel “Door jou ingevuld, niet gecontroleerd door Rinsly”, de gegevens van de inzending en de privacylink worden door de code toegevoegd, in deze volgorde: jouw intro, de regel en de gegevens, de bevestigingslink, jouw afsluiting, de privacylink. Plaatshouders zoals {link} of {company} doen niets en worden verwijderd, en webadressen en e-mailadressen (behalve contact@rinsly.com) worden uit de teksten gehaald. Afzender is noreply@rinsly.com via de bestaande EMAIL-binding (Cloudflare Email Sending).',
        ),
      },
      fields: [
        text('subject', 'Subject (plain text)', 'Onderwerp (platte tekst)', { required: true }),
        textarea('body', 'Intro (above the entry details and the link)', 'Intro (boven de gegevens en de link)', {
          required: true,
        }),
        textarea('outro', 'Outro (below the link)', 'Afsluiting (onder de link)'),
      ],
    },
    {
      name: 'share',
      label: t('Recommend a business (share link only)', 'Bedrijf aanraden (alleen deellink)'),
      type: 'group',
      admin: {
        description: t(
          'Owners only (Yaron 13 Dec): the “Tip a business” button only shares this page’s plain link (Web Share, or copy where that is missing), with the share text. No form, no input, no tracking or UTM parameters; Rinsly stores nothing and contacts nobody (spec §7).',
          'Alleen eigenaren (Yaron 13 dec): de knop “Tip een bedrijf” deelt alleen de kale link van deze pagina (Web Share, of kopiëren als dat ontbreekt), met de deeltekst. Geen formulier, geen invoer, geen tracking- of UTM-parameters; Rinsly slaat niets op en benadert niemand (spec §7).',
        ),
      },
      fields: [
        text('title', 'Title', 'Titel'),
        textarea('text', 'Text', 'Tekst'),
        text('buttonLabel', 'Share button (“Tip a business”)', 'Deelknop (“Tip een bedrijf”)'),
        textarea('shareText', 'Text sent along with the link', 'Tekst die met de link wordt meegestuurd'),
        text('copyLabel', 'Copy-link button', 'Knop link kopiëren'),
        text('copiedLabel', 'Copied confirmation', 'Bevestiging gekopieerd'),
      ],
    },
    textarea('organiser', 'Organiser line', 'Organisatorregel', {
      required: true,
      admin: {
        description: t(
          'Plan §12.6: Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com. No personal name.',
          'Plan §12.6: Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, contact@rinsly.com. Geen persoonsnaam.',
        ),
      },
    }),
    anchor(),
  ],
}
