import type { CollectionConfig } from 'payload'

import { adminOnly } from '@rinsly-com/site-core/access'

/**
 * Submit log for 'Ouderwetste website van Woerden' (BD-20, Security M-A/M-C).
 *
 * One row per accepted POST /api/actie-inzending attempt, inserted BEFORE it is
 * counted (reserve first, rank by id: Security M-1), so rate limits and mail
 * caps count SUBMITS and hold under parallel requests. Only HMACs are kept
 * (IP /64, recipient address), never the raw values. `mailReserved` is the mail
 * slot: set on insert, given back when the claim is over a mail cap, nothing is
 * sent or the provider fails (L-2); `mailSent` records a mail that went out.
 * Rows older than 24 h are deleted opportunistically by the endpoint and by
 * scripts/contest-retention.ts.
 *
 * Internal only: nothing is public, create/update are closed (the endpoint
 * uses overrideAccess).
 */
export const ActieInzendingPogingen: CollectionConfig = {
  slug: 'actie-inzending-pogingen',
  labels: {
    singular: { en: 'Contest submit log', nl: 'Actie-poging' },
    plural: { en: 'Contest submit logs', nl: 'Actie-pogingen' },
  },
  admin: {
    hidden: true,
    useAsTitle: 'actie',
    description: {
      en: 'Rate-limit log (HMACs only). Rows are removed after 24 hours.',
      nl: 'Rate-limitlog (alleen HMAC’s). Rijen worden na 24 uur verwijderd.',
    },
  },
  access: { read: adminOnly, create: () => false, update: () => false, delete: adminOnly },
  fields: [
    { name: 'actie', type: 'text', required: true, index: true },
    { name: 'ipHash', type: 'text', required: true, index: true },
    { name: 'recipientHash', type: 'text', required: true, index: true },
    // Reserved on insert (before anything is counted), given back when the claim
    // is over a mail cap, nothing is sent, or the send fails.
    {
      name: 'mailReserved',
      type: 'checkbox',
      defaultValue: true,
      index: true,
      admin: {
        description: {
          en: 'Mail slot: a verification mail was attempted for this submit (reserved on insert, given back when capped, nothing to send or the send failed).',
          nl: 'Mailplek: voor deze poging is een bevestigingsmail gepoogd (gereserveerd bij invoegen, teruggegeven bij limiet, niets te sturen of een mislukte verzending).',
        },
      },
    },
    {
      name: 'mailSent',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: {
          en: 'The mail provider accepted the verification mail.',
          nl: 'De mailprovider heeft de bevestigingsmail geaccepteerd.',
        },
      },
    },
  ],
  timestamps: true,
}
