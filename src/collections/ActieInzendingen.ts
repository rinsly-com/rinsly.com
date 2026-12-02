import type { CollectionConfig } from 'payload'

import { adminOnly } from '@rinsly-com/site-core/access'
import type { FieldAccess } from 'payload'

/** Field-level lock: no role may change these via REST/GraphQL (Security L4). */
export const contestEntryNeverUpdate: FieldAccess = () => false

export const LOCKED_ENTRY_FIELDS = [
  'actie',
  'bevoegdAt',
  'voorwaardenAt',
  'privacyAt',
  'termsVersion',
  'ipHash',
  'locale',
  'verifiedAt',
  'verifyTokenHash',
  'verifyExpiresAt',
] as const

/**
 * Actie-inzendingen — self-entries for the 'Ouderwetste website van Woerden'
 * prijsvraag (plan marketing/contest-woerden-plan.md §4, §12.3; BD-20).
 *
 * Self-entry only (D1 = Option A): a row is a business that entered itself.
 * Nothing is stored about a nominated business. Rows are created only by
 * POST /api/actie-inzending (overrideAccess); direct API creation is closed
 * and nothing here is public. No public list of entrants exists (plan §4.3).
 *
 * Uniqueness (Yaron 2 Dec 15:06, M2): a verified row (verifiedAt set) owns
 * the KvK. A pending row can be replaced by a later pending submit for the
 * same KvK, or have a new confirmation mail sent. Only verified rows count
 * for judging. Unverified rows are purged after the 7-day token expiry (capped at the entry close).
 *
 * Retention (D7): expired pending rows are deleted by scripts/contest-retention.ts
 * on every run; non-winning verified rows go 3 months after the announcement
 * (dry-run unless --apply). The jury ticks `winner` so that row is kept.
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
    defaultColumns: ['bedrijfsnaam', 'website', 'verifiedAt', 'winner', 'createdAt'],
    description: {
      en: 'Internal only. Never publish names, a list or screenshots of entrants (plan §12.0 F1, F3). Only rows with “Verified at” count for judging; a pending row can be replaced until it is confirmed. Non-winning verified entries are deleted 3 months after the announcement; unverified rows go after the 7-day link expires, or at the entry close if sooner.',
      nl: 'Alleen intern. Publiceer nooit namen, een lijst of screenshots van deelnemers (plan §12.0 F1, F3). Alleen rijen met “Bevestigd op” tellen voor de jury; een openstaande rij kan worden vervangen tot die is bevestigd. Niet-winnende bevestigde inzendingen worden 3 maanden na de uitslag verwijderd; onbevestigde rijen na 7 dagen, of bij sluiting als dat eerder is.',
    },
  },
  access: {
    // Security L4: PII and consent records are admin-only. Create stays closed
    // except POST /api/actie-inzending (overrideAccess).
    read: adminOnly,
    create: () => false,
    update: adminOnly,
    delete: adminOnly,
  },
  indexes: [
    // One entry per business (plan §2). Emits CREATE UNIQUE INDEX in the
    // unmerged contest_woerden migration (Security L2, Code Review 4770530395).
    { fields: ['actie', 'kvkNummer'], unique: true },
  ],
  hooks: {
    beforeChange: [
      ({ operation, data, originalDoc }) => {
        if (operation !== 'update' || !originalDoc) return data
        const next = data as Record<string, unknown>
        const stored = originalDoc as Record<string, unknown>
        if ('actie' in next) next.actie = stored.actie
        // Pending rows may be replaced (new data, new token). Once verified,
        // identity/consent stay locked; ipHash and the token hash may still be
        // nulled after expiry (L1 / M2 retention).
        if (stored.verifiedAt) {
          if ('verifiedAt' in next) next.verifiedAt = stored.verifiedAt
          for (const key of LOCKED_ENTRY_FIELDS) {
            if (key === 'ipHash' && next.ipHash == null) continue
            if ((key === 'verifyTokenHash' || key === 'verifyExpiresAt') && next[key] == null) {
              continue
            }
            if (key in next) next[key] = stored[key]
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'actie',
      label: { en: 'Contest', nl: 'Actie' },
      type: 'text',
      required: true,
      index: true,
      access: { update: contestEntryNeverUpdate },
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
      access: { update: contestEntryNeverUpdate },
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
          access: { update: contestEntryNeverUpdate },
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'voorwaardenAt',
          label: { en: 'Agreed to the actievoorwaarden at', nl: 'Akkoord actievoorwaarden op' },
          type: 'date',
          required: true,
          access: { update: contestEntryNeverUpdate },
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'privacyAt',
          label: { en: 'Read the privacy notice at', nl: 'Privacyverklaring gelezen op' },
          type: 'date',
          required: true,
          access: { update: contestEntryNeverUpdate },
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'termsVersion',
          label: { en: 'Terms version', nl: 'Versie voorwaarden' },
          type: 'text',
          required: true,
          access: { update: contestEntryNeverUpdate },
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
      access: { update: contestEntryNeverUpdate },
      admin: {
        readOnly: true,
        description: {
          en: 'Rate limiting only. Cleared after 24 hours.',
          nl: 'Alleen voor rate limiting. Na 24 uur gewist.',
        },
      },
    },
    {
      name: 'verifiedAt',
      label: { en: 'Verified at', nl: 'Bevestigd op' },
      type: 'date',
      index: true,
      access: { update: contestEntryNeverUpdate },
      admin: {
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime' },
        description: {
          en: 'Empty until the entrant confirms the e-mail link. Only verified rows count for judging.',
          nl: 'Leeg tot de deelnemer de e-maillink bevestigt. Alleen bevestigde rijen tellen voor de jury.',
        },
      },
    },
    {
      name: 'verifyTokenHash',
      label: { en: 'Verify-token hash', nl: 'Hash bevestigingstoken' },
      type: 'text',
      index: true,
      access: { update: contestEntryNeverUpdate },
      admin: {
        readOnly: true,
        description: {
          en: 'HMAC of the mailed token. Never the raw token. Cleared after expiry.',
          nl: 'HMAC van het gemailede token. Nooit het token zelf. Na afloop gewist.',
        },
      },
    },
    {
      name: 'verifyExpiresAt',
      label: { en: 'Verify link expires at', nl: 'Bevestigingslink verloopt op' },
      type: 'date',
      access: { update: contestEntryNeverUpdate },
      admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
  timestamps: true,
}
