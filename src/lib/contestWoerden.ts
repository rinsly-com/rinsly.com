import { normalizeKvk } from './b2bConfirmation'

export { normalizeKvk }
import { CONTEST_MOTIVATION_MAX } from './contestForm'
import { isContestWoerdenSlug } from './contestSlugs'
import { parseFlag } from './siteFlags'
import { SHORT_TEXT_MAX, FREE_TEXT_MAX, stripControlChars } from './submissionLimits'

/**
 * 'Ouderwetste website van Woerden' prijsvraag (Marketeer plan
 * marketing/contest-woerden-plan.md §4, §8, §12.2, §12.3, §13; Builder BD-20).
 *
 * Every value marked PENDING is a placeholder until Yaron decides. Nothing here
 * is public copy: the landing and actievoorwaarden texts live in the CMS
 * (pages collection, `contestEntry` block + core blocks), never in code.
 */

export * from './contestSlugs'

/** Stored on every entry row, so a later action can share the collection. */
export const CONTEST_WOERDEN_KEY = 'ouderwetste-website-woerden'

/**
 * Version label of the actievoorwaarden + privacy notice the entrant agreed to.
 * PENDING: bump to the published terms version when Lawyer/Yaron sign off the
 * text. Stored per row, like offertes.consent_version.
 */
export const CONTEST_WOERDEN_TERMS_VERSION = 'concept-pending'

/** D7 (Yaron 1 Dec 2026, 19:00): non-winning entries are deleted 3 months after the announcement. */
export const CONTEST_WOERDEN_RETENTION_MONTHS = 3

export { CONTEST_MOTIVATION_MAX }

/**
 * Caps count rows of the submit log `actie-inzending-pogingen` (HMACs only),
 * inserted BEFORE they are counted, ranked by id, so parallel submits cannot all
 * pass (Security M-1).
 * - per IP hash (/64 for IPv6): CONTEST_RATE_LIMIT submits per 24 h, then 429.
 * - verification mails, keyed on the sender, not on the victim (Security M-2):
 *   at most CONTEST_MAIL_CAP_PER_IP_RECIPIENT per (IP, address), and a global
 *   CONTEST_MAIL_CAP_PER_RECIPIENT per address per 24 h (a hard stop against
 *   mailing one inbox from many IPs). A claim over a mail cap is STILL STORED,
 *   flagged `mailCapped` for the jury; only the mail is skipped. The answer is
 *   the same 200 {ok:true}. A mail slot counts only once the mail was sent.
 */
export const CONTEST_RATE_LIMIT = 5
export const CONTEST_MAIL_CAP_PER_IP_RECIPIENT = 3
export const CONTEST_MAIL_CAP_PER_RECIPIENT = 10
export const CONTEST_RATE_WINDOW_MS = 24 * 3600_000

/**
 * Release switches. Default OFF; nothing in this repo sets them.
 * - PAGE: drops the forced noindex on the two contest pages (go-live, Yaron).
 * - ENTRIES: the accp Worker accepts POST /api/actie-inzending. Off = 404 closed.
 */
export const CONTEST_WOERDEN_PAGE_FLAG = 'RINSLY_FLAG_CONTEST_WOERDEN_PAGE'
export const CONTEST_WOERDEN_ENTRIES_FLAG = 'RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED'

/** Reads a flag from the Worker env first (vars), then process env. */
export function contestFlagOn(name: string, env?: unknown): boolean {
  if (typeof env === 'object' && env !== null) {
    const raw = (env as Record<string, unknown>)[name]
    if (typeof raw === 'string') return parseFlag(raw)
  }
  return parseFlag(process.env[name])
}

/**
 * Robots override for the contest pages: noindex,nofollow while the page flag
 * is off, whatever meta.noindex says in the CMS (belt and braces: an editor
 * unticking noindex does not make the page indexable before go-live).
 */
export function contestRobotsOverride(
  slug: string,
  pageFlagRaw: string | undefined,
): { robots: { index: false; follow: false } } | null {
  if (!isContestWoerdenSlug(slug)) return null
  if (parseFlag(pageFlagRaw)) return null
  return { robots: { index: false, follow: false } }
}

/**
 * Payload 3.90.2 `fields/validations.js` email rule, copied so we reject
 * unsavable addresses before the KvK dedupe (Security M1). Keep in sync
 * when Payload's rule changes.
 */
export const PAYLOAD_EMAIL_RE =
  /^(?!.*\.\.)[\w!#$%&'*+/=?^`{|}~-](?:[\w!#$%&'*+/=?^`{|}~.-]*[\w!#$%&'*+/=?^`{|}~-])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i

/** Bare domains and full http(s) URLs; returns the normalized href or null. */
export function normalizeEntryUrl(value: string): string | null {
  if (value === '' || value.length > FREE_TEXT_MAX || /\s/.test(value)) return null
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!url.hostname.includes('.') || url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}

export type ContestEntryField =
  | 'bedrijfsnaam'
  | 'kvkNummer'
  | 'website'
  | 'contactNaam'
  | 'email'
  | 'motivatie'
  | 'bevoegd'
  | 'voorwaarden'
  | 'privacy'
  | 'getoond'

export type ValidContestEntry = {
  bedrijfsnaam: string
  kvkNummer: string
  website: string
  contactNaam: string
  email: string
  motivatie: string
  locale: 'nl' | 'en'
  /** Server clock, ISO-8601, one per required checkbox. Never client-supplied. */
  bevoegdAt: string
  voorwaardenAt: string
  privacyAt: string
  termsVersion: string
}

export type ContestEntryResult =
  { ok: true; entry: ValidContestEntry } | { ok: false; fields: ContestEntryField[] }

const INVISIBLE_CHARS = /[\p{Cf}\u061C\u180E]/u

function str(value: unknown): string {
  return typeof value === 'string' ? stripControlChars(value).trim() : ''
}

/** Free text keeps line breaks (CR/LF → LF); every other control character goes. */
function freeText(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\r\n?/gu, '\n').split('\n').map(stripControlChars).join('\n').trim()
}

/** Only a literal JSON `true` counts as a ticked box (never "on", 1 or "true"). */
const ticked = (value: unknown): boolean => value === true

/**
 * Server-side validation of a self-entry (plan §4.1, §12.3 Option A; Marketeer
 * spec 2 Dec 2026; Yaron 2 Dec 14:41: no location requirement). The public
 * wizard asks for e-mail, a Dutch KvK (exactly 8 digits after spaces, dots
 * and hyphens are stripped; there is no official checksum — Yaron 2 Dec
 * 15:06, Q16), the website, agreement to the actievoorwaarden by the owner
 * or someone the owner authorised (`bevoegd` and `voorwaarden`), and an
 * acknowledgement that only the three winners are shown (`getoond`, required
 * to submit, not stored as its own column). The short privacy line is on
 * that last step, so `privacy` is still a literal true. Business name and
 * contact name may be empty. Optional: motivatie, at most
 * {@link CONTEST_MOTIVATION_MAX} characters. No phone, no newsletter opt-in,
 * and nothing about any other (nominated) business.
 */
export function validateContestEntry(raw: Record<string, unknown>, now: Date): ContestEntryResult {
  const fields: ContestEntryField[] = []
  const bedrijfsnaam = str(raw['bedrijfsnaam'])
  const contactNaam = str(raw['contactNaam'])
  // An address with an invisible format character in it (zero-width space,
  // bidi mark, ...) is refused, not quietly cleaned: the cleaned address would
  // be a different one from the one that was typed.
  const email = typeof raw['email'] === 'string' && INVISIBLE_CHARS.test(raw['email']) ? '' : str(raw['email'])
  const motivatie = freeText(raw['motivatie'])
  const kvkNummer = normalizeKvk(raw['kvkNummer'])
  const website = normalizeEntryUrl(str(raw['website']))

  if (bedrijfsnaam.length > SHORT_TEXT_MAX) fields.push('bedrijfsnaam')
  if (!kvkNummer) fields.push('kvkNummer')
  if (!website) fields.push('website')
  if (contactNaam.length > SHORT_TEXT_MAX) fields.push('contactNaam')
  if (email.length > SHORT_TEXT_MAX || !PAYLOAD_EMAIL_RE.test(email)) fields.push('email')
  if (motivatie.length > CONTEST_MOTIVATION_MAX) fields.push('motivatie')
  if (!ticked(raw['bevoegd'])) fields.push('bevoegd')
  if (!ticked(raw['voorwaarden'])) fields.push('voorwaarden')
  if (!ticked(raw['privacy'])) fields.push('privacy')
  if (!ticked(raw['getoond'])) fields.push('getoond')

  if (fields.length > 0 || !kvkNummer || !website) return { ok: false, fields }

  const at = now.toISOString()
  return {
    ok: true,
    entry: {
      bedrijfsnaam,
      kvkNummer,
      website,
      contactNaam,
      email: email.toLowerCase(),
      motivatie,
      locale: raw['locale'] === 'en' ? 'en' : 'nl',
      bevoegdAt: at,
      voorwaardenAt: at,
      privacyAt: at,
      termsVersion: CONTEST_WOERDEN_TERMS_VERSION,
    },
  }
}

/**
 * Internal notification to contact@rinsly.com. Business name only plus a
 * pointer to the admin: no contact person, e-mail or motivation in the mail.
 * Nothing is ever sent to the entrant's address (the form must not become a
 * way to make Rinsly mail a third party; plan §12.3, Tw 11.7).
 */
export function contestMailSubject(bedrijfsnaam: string): string {
  return `Nieuwe inzending Ouderwetste website van Woerden: ${stripControlChars(bedrijfsnaam)}`
}

export function contestNotificationText(input: { bedrijfsnaam: string }): string {
  return [
    'Er is een nieuwe inzending binnengekomen voor de prijsvraag "Ouderwetste website van Woerden".',
    '',
    `Bedrijf: ${stripControlChars(input.bedrijfsnaam)}`,
    '',
    'De gegevens staan in het admin-panel onder Actie-inzendingen. Niet doorsturen.',
  ].join('\n')
}

/**
 * Internal notice when a SECOND claim for the same KvK number is verified
 * (Yaron 2 Dec 16:02, "M3 flag email-domain mismatch"). KvK number (a public
 * business identifier) and numeric admin row ids only: no names, e-mail
 * addresses or contact persons in the mail. The jury decides in the admin.
 */
export function contestConflictSubject(kvkNummer: string): string {
  return `Meerdere claims voor KvK ${stripControlChars(kvkNummer)} (Ouderwetste website van Woerden)`
}

export function contestConflictNoticeText(input: {
  kvkNummer: string
  verifiedId: number | string
  otherVerifiedIds: ReadonlyArray<number | string>
  claimCount: number
  emailDomainMismatch: boolean
}): string {
  return [
    `Er is een tweede bevestigde claim voor KvK-nummer ${stripControlChars(input.kvkNummer)} binnengekomen.`,
    '',
    `Zojuist bevestigd: rij ${String(input.verifiedId)} (e-maildomein wijkt af van de website: ${input.emailDomainMismatch ? 'ja' : 'nee'}).`,
    `Eerder al bevestigd: rij ${input.otherVerifiedIds.map(String).join(', ')}.`,
    `Aantal claims voor dit KvK-nummer: ${String(input.claimCount)}.`,
    '',
    'Controleer in het admin-panel onder Actie-inzendingen welke claim echt is (kolommen "E-maildomein wijkt af van website" en "Claims voor dit KvK-nummer"). Niets is overschreven of verwijderd. Niet doorsturen.',
  ].join('\n')
}
