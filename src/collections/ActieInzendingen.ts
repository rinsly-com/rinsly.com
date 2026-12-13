import { APIError, type CollectionConfig } from 'payload'

import { adminFieldOnly, adminOnly, isAdmin } from '@rinsly-com/site-core/access'
import type { FieldAccess } from 'payload'

import { notifyContestVerified, type VerifiedRow } from '../lib/contestNotify'
import { CONTEST_WOERDEN_KEY } from '../lib/contestWoerden'

/** Field-level lock: no role may change these via REST/GraphQL (Security L4). */
export const contestEntryNeverUpdate: FieldAccess = () => false

/**
 * Identity fields: replaceable while the row is pending, frozen once verified
 * so a late replace or an admin edit cannot rewrite who confirmed (Security L-1).
 */
export const VERIFIED_LOCKED_PII_FIELDS = ['kvkNummer', 'website', 'email'] as const

export const LOCKED_ENTRY_FIELDS = [
  'actie',
  'termsAccepted',
  'termsAcceptedAt',
  'termsVersion',
  'publicityAcknowledged',
  'publicityAcknowledgedAt',
  'publicityTextVersion',
  'emailDomainMismatch',
  'mailCapped',
  'locale',
  'replacedBeforeConfirm',
  'manualVerifiedAt',
  'manualVerifiedBy',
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
 * Claims (Yaron 2 Dec 15:06 M2, 16:02 M3): every claim for a KvK is its own
 * row, keyed by (actie, kvkNummer, email). The same address may refresh its
 * own pending row; nobody else's claim is dropped or overwritten. The jury
 * sees `emailDomainMismatch` (e-mail domain differs from the website domain,
 * or free-mail) and how many claims share the KvK. Only verified rows count
 * for judging. `mailCapped` marks a claim that was stored without a mail (send cap or provider failure, Security M-2). Unverified rows are purged after the 7-day token expiry
 * (capped at the entry close), except `mailCapped` rows, which are kept until the
 * contest closes (the jury can confirm them by hand) and then follow the normal rule.
 *
 * Retention (D7): expired pending rows are deleted by scripts/contest-retention.ts
 * on every run; non-winning verified rows go 3 months after the announcement
 * (dry-run unless --apply). The jury ticks `winner` so that row is kept.
 *
 * Field set since 13 Dec 2026 (form spec, Yaron 13 Dec 00:08/00:34, Lawyer GO):
 * KvK number, website and e-mail only, plus the two boxes with their server
 * timestamps and text versions. No business name, contact name or motivation
 * (dropped by 20261213_010000_contest_form_v1213; the business name of a winner
 * is looked up by hand later, spec §5).
 *
 * Schema: migrations 20261202_150447_contest_woerden, 20261213_010000_contest_form_v1213.
 */
export const ActieInzendingen: CollectionConfig = {
  slug: 'actie-inzendingen',
  labels: {
    singular: { en: 'Contest entry', nl: 'Actie-inzending' },
    plural: { en: 'Contest entries', nl: 'Actie-inzendingen' },
  },
  admin: {
    useAsTitle: 'kvkNummer',
    defaultColumns: [
      'kvkNummer',
      'website',
      'emailDomainMismatch',
      'claimCount',
      'mailCapped',
      'replacedBeforeConfirm',
      'verifiedAt',
      'winner',
      'createdAt',
    ],
    description: {
      en: 'Internal only. Never publish names, a list or screenshots of entrants (plan §12.0 F1, F3). Only rows with “Verified at” count for judging; a pending row can be replaced until it is confirmed. Non-winning verified entries are deleted 3 months after the announcement; unverified rows go after the 7-day link expires, or at the entry close if sooner. Exception: unverified rows marked “No confirmation mail sent” are kept until the contest closes, so they can still be confirmed by hand, but only when a mail to contact@rinsly.com arrives from the exact entered address; a re-sent link the entrant uses themselves is not a manual confirmation. Never confirm by hand otherwise. After the close the normal rules apply.',
      nl: 'Alleen intern. Publiceer nooit namen, een lijst of screenshots van deelnemers (plan §12.0 F1, F3). Alleen rijen met “Bevestigd op” tellen voor de jury; een openstaande rij kan worden vervangen tot die is bevestigd. Niet-winnende bevestigde inzendingen worden 3 maanden na de uitslag verwijderd; onbevestigde rijen na 7 dagen, of bij sluiting als dat eerder is. Uitzondering: onbevestigde rijen met “Geen bevestigingsmail verstuurd” blijven bewaard tot de actie sluit, zodat ze nog handmatig kunnen worden bevestigd, maar alleen als er een mail aan contact@rinsly.com binnenkomt vanaf precies het ingevulde adres; een opnieuw verzonden link die de deelnemer zelf gebruikt is geen handmatige bevestiging. Bevestig verder nooit met de hand. Na de sluiting gelden de gewone regels.',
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
    // One row per claim: (actie, kvkNummer, email). Every claim for a KvK is
    // kept as its own row (Yaron 2 Dec 16:02, "M3 flag email-domain mismatch"):
    // nobody's pending or verified claim is overwritten. The same address
    // resubmitting refreshes its own pending row. Emits CREATE UNIQUE INDEX in
    // the unmerged contest_woerden migration.
    { fields: ['actie', 'kvkNummer', 'email'], unique: true },
  ],
  hooks: {
    afterChange: [
      // A claim confirmed by hand gets the same contact@ notices as one confirmed
      // by link, including the conflict notice for a second claim per KvK
      // (Security Info-2). The link path notifies from its endpoint instead.
      async ({ doc, previousDoc, operation, req }) => {
        const after = doc as VerifiedRow & { manualVerifiedAt?: unknown; verifiedAt?: unknown }
        const before = previousDoc as { verifiedAt?: unknown } | undefined
        if (operation === 'update' && after.manualVerifiedAt && after.verifiedAt && !before?.verifiedAt) {
          await notifyContestVerified(req.payload, after)
        }
      },
    ],
    beforeChange: [
      ({ operation, data, originalDoc, req }) => {
        const next = data as Record<string, unknown>
        // The manual confirm is a one-shot admin action, never stored as ticked.
        const manualRequested = next.manualVerify === true
        next.manualVerify = false
        if (operation !== 'update' || !originalDoc) {
          // Entrants only ever create rows through the endpoint, with explicit data.
          delete next.manualVerifiedAt
          delete next.manualVerifiedBy
          return data
        }
        const stored = originalDoc as Record<string, unknown>
        if ('actie' in next) next.actie = stored.actie
        // Who confirmed by hand is written only by the one-shot action below.
        if ('manualVerifiedAt' in next) next.manualVerifiedAt = stored.manualVerifiedAt
        if ('manualVerifiedBy' in next) next.manualVerifiedBy = stored.manualVerifiedBy
        const user = (req as { user?: { id?: unknown; email?: unknown } | null } | undefined)?.user
        const signedIn = Boolean(user)
        if (!stored.verifiedAt) {
          if (manualRequested && signedIn && isAdmin(user as Parameters<typeof isAdmin>[0])) {
            // Manual confirm for contact@ (Security L-1): admin only, recorded.
            // Only for a claim the entrant cannot confirm by link: its mail was
            // not sent (mailCapped) or its link has expired (Security Info-1).
            const expiresAt =
              typeof stored.verifyExpiresAt === 'string' ? Date.parse(stored.verifyExpiresAt) : Number.NaN
            const linkExpired = !Number.isNaN(expiresAt) && expiresAt <= Date.now()
            if ((stored.mailCapped !== true || Boolean(stored.verifyTokenHash)) && !linkExpired) {
              throw new APIError(
                'Manual confirm is only for claims with “No confirmation mail sent” or whose link has expired. This claim can still be confirmed by the entrant through the mailed link.',
                400,
                undefined,
                true,
              )
            }
            const at = new Date().toISOString()
            next.verifiedAt = at
            next.manualVerifiedAt = at
            const userId = user?.id
            next.manualVerifiedBy =
              typeof user?.email === 'string' && user.email
                ? user.email
                : typeof userId === 'string' || typeof userId === 'number'
                  ? String(userId)
                  : 'admin'
            next.verifyTokenHash = null
          } else if (signedIn && 'verifiedAt' in next) {
            // A signed-in user cannot set verifiedAt by editing the field.
            next.verifiedAt = stored.verifiedAt
          }
        }
        // Pending rows may be replaced (new data, new token). Once verified,
        // identity, consent and verification fields stay locked; only the
        // token hash / expiry may be nulled after expiry (M2 retention).
        if (stored.verifiedAt) {
          if ('verifiedAt' in next) next.verifiedAt = stored.verifiedAt
          for (const key of [...LOCKED_ENTRY_FIELDS, ...VERIFIED_LOCKED_PII_FIELDS]) {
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
      name: 'kvkNummer',
      label: { en: 'KvK number', nl: 'KvK-nummer' },
      type: 'text',
      required: true,
      index: true,
    },
    { name: 'website', label: { en: 'Website', nl: 'Website' }, type: 'text', required: true },
    { name: 'email', label: { en: 'E-mail', nl: 'E-mail' }, type: 'email', required: true },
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
          name: 'termsAccepted',
          label: { en: 'Box 1: owner and agrees to the actievoorwaarden', nl: 'Vakje 1: eigenaar en akkoord met de actievoorwaarden' },
          type: 'checkbox',
          defaultValue: false,
          access: { update: contestEntryNeverUpdate },
          admin: { readOnly: true },
        },
        {
          name: 'termsAcceptedAt',
          label: { en: 'Box 1 ticked at', nl: 'Vakje 1 aangevinkt op' },
          type: 'date',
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
        {
          name: 'publicityAcknowledged',
          label: { en: 'Box 2: understands the winners are announced publicly', nl: 'Vakje 2: begrijpt dat de winnaars openbaar worden bekendgemaakt' },
          type: 'checkbox',
          defaultValue: false,
          access: { update: contestEntryNeverUpdate },
          admin: { readOnly: true },
        },
        {
          name: 'publicityAcknowledgedAt',
          label: { en: 'Box 2 ticked at', nl: 'Vakje 2 aangevinkt op' },
          type: 'date',
          access: { update: contestEntryNeverUpdate },
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'publicityTextVersion',
          label: { en: 'Box 2 text version', nl: 'Versie tekst vakje 2' },
          type: 'text',
          access: { update: contestEntryNeverUpdate },
          admin: {
            readOnly: true,
            description: {
              en: 'An acknowledgement and a condition of entry, not consent (Lawyer F1). A winner who objects to the announcement does so by e-mail to contact@rinsly.com; there is no withdrawal field.',
              nl: 'Een kennisname en een voorwaarde voor deelname, geen toestemming (Lawyer F1). Een winnaar die bezwaar maakt tegen de bekendmaking doet dat per e-mail aan contact@rinsly.com; er is geen intrekveld.',
            },
          },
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
      name: 'emailDomainMismatch',
      label: { en: 'E-mail domain differs from website', nl: 'E-maildomein wijkt af van website' },
      type: 'checkbox',
      defaultValue: false,
      index: true,
      access: { update: contestEntryNeverUpdate },
      admin: {
        readOnly: true,
        description: {
          en: 'Set by the server when the entry is stored: the e-mail’s domain is not the website’s domain (www. ignored), or it is a free-mail address such as gmail.com. A hint for the jury, never shown to the entrant.',
          nl: 'Door de server gezet bij opslaan: het domein van het e-mailadres is niet dat van de website (www. genegeerd), of het is een gratis mailadres zoals gmail.com. Een hint voor de jury, nooit zichtbaar voor de deelnemer.',
        },
      },
    },
    {
      name: 'mailCapped',
      label: { en: 'No confirmation mail sent', nl: 'Geen bevestigingsmail verstuurd' },
      type: 'checkbox',
      defaultValue: false,
      index: true,
      access: { update: contestEntryNeverUpdate },
      admin: {
        readOnly: true,
        description: {
          en: 'Set by the server when the claim was stored but no confirmation mail went out: a send cap was reached (per IP + address, or per address) or the mail provider failed, or the same address submitted again over a cap after a mail had gone out (then the new data replaced the old and the earlier link was switched off). A flagged claim has no usable link. The entrant saw the normal success view with the “no mail? contact contact@rinsly.com” line. The claim is not lost, and it is not purged after 7 days: it is kept until the contest closes, after which the normal purge rules apply. A mailCapped claim may be confirmed by hand only when a mail to contact@rinsly.com arrives from the exact entered address (check the website and KvK number with them too). The other allowed path is the entrant using a re-sent link, which is not a manual confirmation. Never confirm by hand otherwise. Alternatively, ask the entrant to resubmit after 24 hours, when the send caps have reset.',
          nl: 'Door de server gezet als de claim is opgeslagen maar er geen bevestigingsmail is verstuurd: een verzendlimiet is bereikt (per IP + adres, of per adres) of de mailprovider faalde, of hetzelfde adres opnieuw indiende over een limiet nadat er al een mail was verstuurd (dan zijn de nieuwe gegevens opgeslagen en is de eerdere link uitgezet). Een gemarkeerde claim heeft geen bruikbare link. De deelnemer zag de gewone succesweergave met de regel “geen mail? mail contact@rinsly.com”. De claim gaat niet verloren en wordt niet na 7 dagen verwijderd: hij blijft bewaard tot de actie sluit, daarna gelden de gewone verwijderregels. Een inzending waarvan de mail door een verzendlimiet is tegengehouden mag alleen handmatig worden bevestigd als er een mail aan contact@rinsly.com binnenkomt vanaf precies het ingevulde adres (controleer ook website en KvK-nummer). De andere toegestane weg is dat de deelnemer zelf een opnieuw verzonden link gebruikt; dat is geen handmatige bevestiging. Bevestig verder nooit met de hand. U kunt de deelnemer ook vragen na 24 uur opnieuw te verzenden, wanneer de verzendlimieten zijn hersteld.',
        },
      },
    },
    {
      name: 'replacedBeforeConfirm',
      label: { en: 'Refreshed before confirmation', nl: 'Vernieuwd vóór bevestiging' },
      type: 'checkbox',
      defaultValue: false,
      index: true,
      access: { update: contestEntryNeverUpdate },
      admin: {
        readOnly: true,
        description: {
          en: 'Set by the server when the same e-mail address submitted this KvK again while the claim was still unconfirmed: the website may have been replaced by whoever submitted last. Check the website against the KvK register.',
          nl: 'Door de server gezet als hetzelfde e-mailadres dit KvK-nummer opnieuw indiende terwijl de claim nog niet bevestigd was: de website kan zijn vervangen door wie het laatst indiende. Controleer de website in het KvK-register.',
        },
      },
    },
    {
      type: 'collapsible',
      label: { en: 'Manual confirmation (admin)', nl: 'Handmatig bevestigen (beheerder)' },
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'manualVerify',
          label: { en: 'Confirm this claim by hand', nl: 'Deze claim handmatig bevestigen' },
          type: 'checkbox',
          defaultValue: false,
          access: { create: () => false, update: adminFieldOnly },
          admin: {
            description: {
              en: 'Admins only. Manually confirm a send-limit-held (mailCapped) claim only when a mail to contact@rinsly.com has arrived from the exact entered address. Tick this and save after that check. First also check the website and the KvK number with the entrant: the data may have been replaced by someone else after a mail went out (see “Refreshed before confirmation”), and confirming by hand makes that data count. The other allowed path is the entrant using a re-sent link, which is not a manual confirmation. Never confirm by hand otherwise. This control only operates on claims with “No confirmation mail sent” or whose link has expired; it sets “Verified at”, records who did it, and sends the same contact@ notices as a link confirm (including the notice for a second claim on the same KvK). It does not tick itself again.',
              nl: 'Alleen beheerders. Bevestig een inzending die door een verzendlimiet is tegengehouden (mailCapped) alleen handmatig wanneer er een mail aan contact@rinsly.com is binnengekomen vanaf precies het ingevulde adres. Vink dit daarna aan en sla op. Controleer eerst ook website en KvK-nummer met de deelnemer: de gegevens kunnen door een ander zijn vervangen nadat er een mail was verstuurd (zie “Vernieuwd vóór bevestiging”), en handmatig bevestigen laat die gegevens meetellen. De andere toegestane weg is dat de deelnemer zelf een opnieuw verzonden link gebruikt; dat is geen handmatige bevestiging. Bevestig verder nooit met de hand. Dit veld werkt alleen bij claims met “Geen bevestigingsmail verstuurd” of waarvan de link is verlopen; het zet “Bevestigd op”, legt vast wie het deed en stuurt dezelfde meldingen aan contact@ als een bevestiging via de link (ook de melding bij een tweede claim op hetzelfde KvK). Het vinkje wordt niet bewaard.',
            },
          },
        },
        {
          name: 'manualVerifiedAt',
          label: { en: 'Confirmed by hand at', nl: 'Handmatig bevestigd op' },
          type: 'date',
          access: { create: () => false, update: adminFieldOnly },
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'manualVerifiedBy',
          label: { en: 'Confirmed by hand by', nl: 'Handmatig bevestigd door' },
          type: 'text',
          access: { create: () => false, update: adminFieldOnly },
          admin: { readOnly: true },
        },
      ],
    },
    {
      name: 'claimCount',
      label: { en: 'Claims for this KvK', nl: 'Claims voor dit KvK-nummer' },
      type: 'number',
      virtual: true,
      access: { create: () => false, update: () => false },
      admin: {
        readOnly: true,
        description: {
          en: 'Computed on read: how many rows (claims) share this KvK number. More than 1 means several people claimed the same business; check which one is real.',
          nl: 'Berekend bij lezen: hoeveel rijen (claims) hetzelfde KvK-nummer delen. Meer dan 1 betekent dat meerdere mensen hetzelfde bedrijf claimen; controleer welke echt is.',
        },
      },
      hooks: {
        afterRead: [
          async ({ siblingData, req }) => {
            const kvk =
              typeof siblingData['kvkNummer'] === 'string' ? siblingData['kvkNummer'] : null
            if (!kvk) return undefined
            try {
              const res = await req.payload.count({
                collection: 'actie-inzendingen',
                where: {
                  and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { kvkNummer: { equals: kvk } }],
                },
                overrideAccess: true,
              })
              return res.totalDocs
            } catch {
              return undefined
            }
          },
        ],
      },
    },
    {
      name: 'verifiedAt',
      label: { en: 'Verified at', nl: 'Bevestigd op' },
      type: 'date',
      index: true,
      // Admin-only so the manual confirm below can write it; the hook pins it
      // for every signed-in user except through that one-shot action.
      access: { update: adminFieldOnly },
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
