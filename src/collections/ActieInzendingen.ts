import type { CollectionConfig } from 'payload'

import { authenticated } from '@rinsly-com/site-core/access'

/**
 * Actie-inzendingen — self-entries for the 'Ouderwetste website van Woerden'
 * prijsvraag (plan marketing/contest-woerden-plan.md §4, §12.3; BD-20).
 *
 * Self-entry only (D1 = Option A): a row is a business that entered itself.
 * Nothing is stored about a nominated business, and Rinsly mails nobody from
 * this collection. Rows are created only by POST /api/actie-inzending
 * (overrideAccess); direct API creation is closed and nothing here is public.
 * No public list of entrants exists (plan §4.3).
 *
 * Retention (D7): non-winning rows are deleted 3 months after the
 * announcement by scripts/contest-retention.ts (dry-run unless --apply). The
 * jury ticks `winner` so that row is kept.
 *
 * Schema: migration 20261202_131535_contest_woerden.
 */
export const ActieInzendingen: CollectionConfig = {
  slug: 'actie-inzendingen',
  labels: {
    singular: { en: 'Contest entry', nl: 'Actie-inzending' },
    plural: { en: 'Contest entries', nl: 'Actie-inzendingen' },
  },
  admin: {
    useAsTitle: 'bedrijfsnaam',
    defaultColumns: [
      'bedrijfsnaam',
      'vestigingsplaats',
      'woerdenMatch',
      'website',
      'winner',
      'createdAt',
    ],
    description: {
      en: 'Internal only. Never publish names, a list or screenshots of entrants (plan §12.0 F1, F3). Non-winning entries are deleted 3 months after the announcement.',
      nl: 'Alleen intern. Publiceer nooit namen, een lijst of screenshots van deelnemers (plan §12.0 F1, F3). Niet-winnende inzendingen worden 3 maanden na de uitslag verwijderd.',
    },
  },
  access: {
    read: authenticated,
    create: () => false, // only via the /api/actie-inzending endpoint (overrideAccess)
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'actie',
      label: { en: 'Contest', nl: 'Actie' },
      type: 'text',
      required: true,
      index: true,
      admin: { readOnly: true },
    },
    {
      name: 'bedrijfsnaam',
      label: { en: 'Business name', nl: 'Bedrijfsnaam' },
      type: 'text',
      required: true,
    },
    {
      name: 'kvkNummer',
      label: { en: 'KvK number', nl: 'KvK-nummer' },
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'vestigingsplaats',
      label: { en: 'Place of business', nl: 'Vestigingsplaats' },
      type: 'text',
      required: true,
    },
    {
      name: 'woerdenMatch',
      label: { en: 'Place is Woerden', nl: 'Vestigingsplaats is Woerden' },
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
        description: {
          en: 'Automatic hint only, never a rejection. The jury checks the link with Woerden.',
          nl: 'Alleen een automatische hint, nooit een afwijzing. De jury beoordeelt de link met Woerden.',
        },
      },
    },
    { name: 'website', label: { en: 'Website', nl: 'Website' }, type: 'text', required: true },
    {
      name: 'contactNaam',
      label: { en: 'Contact name', nl: 'Naam contactpersoon' },
      type: 'text',
      required: true,
    },
    { name: 'email', label: { en: 'E-mail', nl: 'E-mail' }, type: 'email', required: true },
    {
      name: 'motivatie',
      label: { en: 'Motivation', nl: 'Motivatie' },
      type: 'textarea',
      maxLength: 500,
    },
    {
      name: 'locale',
      label: { en: 'Form language', nl: 'Taal formulier' },
      type: 'select',
      options: [
        { label: 'NL', value: 'nl' },
        { label: 'EN', value: 'en' },
      ],
      admin: { readOnly: true },
    },
    {
      type: 'collapsible',
      label: { en: 'Declarations (server time)', nl: 'Verklaringen (servertijd)' },
      fields: [
        {
          name: 'bevoegdAt',
          label: {
            en: 'Authorised to enter: ticked at',
            nl: 'Bevoegd om mee te doen: aangevinkt op',
          },
          type: 'date',
          required: true,
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'voorwaardenAt',
          label: { en: 'Agreed to the actievoorwaarden at', nl: 'Akkoord actievoorwaarden op' },
          type: 'date',
          required: true,
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'privacyAt',
          label: { en: 'Read the privacy notice at', nl: 'Privacyverklaring gelezen op' },
          type: 'date',
          required: true,
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'termsVersion',
          label: { en: 'Terms version', nl: 'Versie voorwaarden' },
          type: 'text',
          required: true,
          admin: { readOnly: true },
        },
      ],
    },
    {
      name: 'winner',
      label: {
        en: 'Winner (kept after the retention date)',
        nl: 'Winnaar (blijft bewaard na de bewaartermijn)',
      },
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'ipHash',
      label: 'IP-hash',
      type: 'text',
      index: true,
      admin: {
        readOnly: true,
        description: { en: 'Rate limiting only.', nl: 'Alleen voor rate limiting.' },
      },
    },
  ],
  timestamps: true,
}
