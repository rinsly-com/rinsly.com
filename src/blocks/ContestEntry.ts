import type { Block } from 'payload'

import { adminFieldOnly } from '@rinsly-com/site-core/access'

import { anchor, t, text, textarea } from './product/fields'

/**
 * `contestEntry` — the self-entry form for the 'Ouderwetste website van
 * Woerden' prijsvraag (plan marketing/contest-woerden-plan.md §4, §8, §12.2,
 * §12.3; Marketeer form spec 2 Dec 2026; BD-20).
 *
 * Every visible word comes from here (CMS), so Marketeer's copy goes in through
 * the admin or the content endpoint, never through code. The field set itself
 * (what the form asks) is fixed in code and validated server-side by
 * POST /api/actie-inzending. The public wizard asks for e-mail, KvK, the
 * website, and two boxes that are never pre-ticked: owner or authorised by
 * the owner plus the actievoorwaarden, and that only the three winners are
 * shown. Business name and contact name may be empty. Optional motivation
 * (max 500) is not on the wizard. No vestigingsplaats (Yaron 2 Dec 14:41:
 * no location requirement to compete). No phone, no newsletter box, and no
 * field about another business (D1 = Option A: a recommendation is only the
 * share link the nominator sends himself).
 *
 * The page around it (hero, how it works, prize, criteria, jury, FAQ) uses the
 * core blocks. The actievoorwaarden are their own page made of core richText
 * blocks; the privacy notice is its own page (/nl/prijsvraag/privacy,
 * /en/contest/privacy). Public paths live in src/lib/contestSlugs.ts.
 * Layout is localized as a whole, so NL and EN each have their own rows.
 * Schema: migration 20261202_150447_contest_woerden.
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
    text('eyebrow', 'Eyebrow', 'Bovenlabel'),
    text('title', 'Title', 'Titel', { required: true }),
    textarea('intro', 'Intro', 'Intro'),
    {
      name: 'labels',
      label: t('Field labels', 'Veldlabels'),
      type: 'group',
      fields: [
        text('bedrijfsnaam', 'Business name', 'Bedrijfsnaam', { required: true }),
        text('kvkNummer', 'KvK number', 'KvK-nummer', { required: true }),
        text('website', 'Website URL', 'Website-adres', { required: true }),
        text('contactNaam', 'Contact name', 'Naam contactpersoon', { required: true }),
        text('email', 'E-mail', 'E-mailadres', { required: true }),
        text('motivatie', 'Motivation (optional)', 'Motivatie (optioneel)', { required: true }),
        text('motivatieHint', 'Motivation hint', 'Hint bij motivatie'),
      ],
    },
    {
      name: 'boxes',
      label: t('Declarations (never pre-ticked)', 'Verklaringen (nooit vooraf aangevinkt)'),
      type: 'group',
      admin: {
        description: t(
          'Write {link} in a box text where its link goes. Without {link} the link follows the text. The link targets are fixed in code (src/lib/contestSlugs.ts): the actievoorwaarden page and the privacy page.',
          'Zet {link} in de tekst van een vakje waar de link moet staan. Zonder {link} staat de link achter de tekst. De linkdoelen staan vast in de code (src/lib/contestSlugs.ts): de pagina actievoorwaarden en de privacy-pagina.',
        ),
      },
      fields: [
        text('bevoegd', 'Box 1: authorised to enter', 'Vakje 1: bevoegd om mee te doen', {
          required: true,
        }),
        text(
          'voorwaarden',
          'Box 2: agree to the actievoorwaarden',
          'Vakje 2: akkoord met de actievoorwaarden',
          { required: true },
        ),
        text(
          'voorwaardenLinkLabel',
          'Box 2 link text (goes to the actievoorwaarden page)',
          'Linktekst vakje 2 (naar de pagina actievoorwaarden)',
          { required: true },
        ),
        text('privacy', 'Box 3: read the privacy notice', 'Vakje 3: privacyverklaring gelezen', {
          required: true,
        }),
        text(
          'privacyLinkLabel',
          'Box 3 link text (goes to the privacy notice for this action)',
          'Linktekst vakje 3 (naar de privacyverklaring voor deze actie)',
          { required: true },
        ),
      ],
    },
    textarea(
      'privacyNotice',
      'Short privacy notice (shown above the send button)',
      'Korte privacymelding (staat boven de verzendknop)',
      {
        required: true,
        admin: {
          description: t(
            'Plan §12.2: the short notice must be visible before Send. Link to the full notice through box 3.',
            'Plan §12.2: de korte melding moet vóór Verzenden zichtbaar zijn. De volledige tekst via vakje 3.',
          ),
        },
      },
    ),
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
          'Before the window opens (e.g. the opening date)',
          'Vóór de opening (bijv. de openingsdatum)',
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
          'D1 = Option A: a visitor can only copy the page link and send it himself. Rinsly stores nothing about the recommended business and contacts nobody.',
          'D1 = optie A: een bezoeker kan alleen de paginalink kopiëren en zelf doorsturen. Rinsly slaat niets op over het aangeraden bedrijf en benadert niemand.',
        ),
      },
      fields: [
        text('title', 'Title', 'Titel'),
        textarea('text', 'Text', 'Tekst'),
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
