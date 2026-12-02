import type { CollectionConfig } from 'payload'

import { adminOnly } from '@rinsly-com/site-core/access'

/**
 * Submit log for 'Ouderwetste website van Woerden' (BD-20, Security M-A/M-C).
 *
 * One row per accepted POST /api/actie-inzending attempt, written on every
 * path with the same awaited work, so rate limits count SUBMITS (resends and
 * pending replaces included), not stored entries. Only HMACs are kept (IP /64,
 * KvK number, recipient address), never the raw values. `mailed` is set when a
 * verification mail was actually handed to the mail provider; the per-KvK and
 * per-recipient send caps count those rows. Rows older than 24 h are deleted
 * opportunistically by the endpoint and by scripts/contest-retention.ts.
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
    { name: 'kvkHash', type: 'text', required: true, index: true },
    { name: 'recipientHash', type: 'text', required: true, index: true },
    { name: 'mailed', type: 'checkbox', defaultValue: false, index: true },
  ],
  timestamps: true,
}
