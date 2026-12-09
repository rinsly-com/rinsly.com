import type { CollectionConfig } from 'payload'

import { authenticated } from '@rinsly-com/site-core/access'

import { b2bConfirmationFields } from '@/lib/b2bConfirmation'
import { emailConsentFields } from '@/lib/emailConsent'

/**
 * Offertes — quote requests submitted through the multi-step contact wizard.
 * Rows are created only via the public `/api/offerte` endpoint (overrideAccess);
 * direct API creation is closed. Readable/manageable by staff in the admin.
 */
export const Offertes: CollectionConfig = {
  slug: 'offertes',
  labels: {
    singular: { en: 'Quote request', nl: 'Offerteaanvraag' },
    plural: { en: 'Quote requests', nl: 'Offerteaanvragen' },
  },
  admin: {
    useAsTitle: 'bedrijf',
    defaultColumns: ['bedrijf', 'naam', 'email', 'subscription', 'consentGiven', 'createdAt'],
  },
  access: {
    read: authenticated,
    create: () => false, // only via the /api/offerte endpoint (overrideAccess)
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    { name: 'bedrijf', label: { en: 'Company', nl: 'Bedrijf' }, type: 'text', required: true },
    { name: 'naam', label: { en: 'Contact person', nl: 'Contactpersoon' }, type: 'text', required: true },
    { name: 'email', label: { en: 'Email', nl: 'E-mail' }, type: 'email', required: true },
    {
      name: 'subscription',
      label: { en: 'Subscription', nl: 'Abonnement' },
      type: 'select',
      options: [
        // Pricelist v2 (9 Dec 2026). The column is plain text (no CHECK constraint, see the
        // drizzle snapshot), so a new option needs no SQL migration.
        { label: { en: 'One-pager', nl: 'One-pager' }, value: 'onepager' },
        { label: { en: 'Care', nl: 'Care' }, value: 'care' },
        // Managed is discontinued: the form and /api/offerte no longer offer it. The option
        // stays so requests stored before v2 still validate and show a label in the admin.
        { label: { en: 'Managed (discontinued)', nl: 'Managed (vervallen)' }, value: 'beheerd' },
        // Label only — the stored value stays `partner` until the enum migration
        // (see FACILITATOR-MIGRATION.md). "Partner" now means a design studio.
        { label: { en: 'Growth', nl: 'Growth' }, value: 'partner' },
        { label: { en: 'Custom', nl: 'Op maat' }, value: 'opmaat' },
        // C-02 (plan 003): the visitor has not picked a plan yet.
        { label: { en: 'Not sure yet', nl: 'Weet ik nog niet' }, value: 'onbekend' },
      ],
    },
    {
      name: 'additions',
      label: { en: 'Additions', nl: 'Toevoegingen' },
      type: 'select',
      hasMany: true,
      options: [
        { label: { en: 'Localization', nl: 'Meertaligheid' }, value: 'localization' },
        { label: { en: 'Email routing on your own domain', nl: 'E-mailroutering op eigen domein' }, value: 'email' },
        { label: { en: 'I still need a designer', nl: 'Ik zoek nog een ontwerper' }, value: 'design' },
        { label: { en: 'SEO', nl: 'SEO & vindbaarheid' }, value: 'seo' },
        { label: { en: 'Content & copy', nl: 'Content & teksten' }, value: 'content' },
        { label: { en: 'Other', nl: 'Anders' }, value: 'other' },
      ],
    },
    { name: 'additionsOther', label: { en: 'Other addition', nl: 'Andere toevoeging' }, type: 'text' },
    { name: 'bericht', label: { en: 'Message', nl: 'Bericht' }, type: 'textarea' },
    ...emailConsentFields(),
    ...b2bConfirmationFields(),
  ],
  timestamps: true,
}
