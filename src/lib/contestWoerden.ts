import {
  CONTEST_ENTRY_FIELDS,
  PAYLOAD_EMAIL_RE,
  contestFieldErrors,
  normalizeContestKvk,
  normalizeEntryUrl,
  type ContestEntryField,
  type ContestFieldErrorKey,
} from './contestForm'
import { isContestWoerdenSlug } from './contestSlugs'
import { parseFlag } from './siteFlags'
import { stripControlChars } from './submissionLimits'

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
 * Version label of the actievoorwaarden the entrant agreed to with box 1, stored
 * per row (spec §2), like offertes.consent_version. '2026-12-15' = the terms after
 * Lawyer's go-live fix list of 15 Dec 2026 (G5 to G12 and K8/K9: the announcement
 * as a condition of entry with the standard sentence, "start van de inschrijving",
 * owners only, the e-mail domain comparison); the 13 Dec text was owners only plus the
 * announcement as a condition of entry. Bump it whenever the published actievoorwaarden change.
 */
export const CONTEST_WOERDEN_TERMS_VERSION = '2026-12-15'

/**
 * Version label of the box 2 wording (Lawyer F1: an acknowledgement, not consent;
 * scope: only the three winners, Yaron 13 Dec 00:34). Stored per row (spec §2).
 * Bump it whenever boxes.publicity changes.
 */
export const CONTEST_WOERDEN_PUBLICITY_TEXT_VERSION = 'publicity-2026-12-13'

/** D7 (Yaron 1 Dec 2026, 19:00): non-winning entries are deleted 3 months after the announcement. */
export const CONTEST_WOERDEN_RETENTION_MONTHS = 3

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
 * THE one switch for the contest entries (Yaron 15 Dec 2026 17:37: an env var, not a CMS box).
 * Unset, empty or anything but a true value = CLOSED. Three readers, one answer:
 * - the API (POST /api/actie-inzending: 404 `closed` when off), with the Worker env;
 * - the hero button label ("Opent binnenkort" / "Opens soon" while off);
 * - the entry dialog (the "not yet open" notice, no form, while off).
 * The page readers run on the server and have no Worker env, so they read process.env: at request
 * time on the accp Worker (nodejs_compat fills process.env from the Worker vars and secrets),
 * at build time for the prod static export (a build variable, like the page flag). The result is
 * handed to the client component as a prop; no NEXT_PUBLIC_ mirror exists or is needed.
 */
export function contestEntriesOpen(env?: unknown): boolean {
  return contestFlagOn(CONTEST_WOERDEN_ENTRIES_FLAG, env)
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

export { PAYLOAD_EMAIL_RE, normalizeEntryUrl }

export type { ContestEntryField, ContestFieldErrorKey }

export type ValidContestEntry = {
  kvkNummer: string
  /** Normalised href (https:// added when the entrant typed none). */
  website: string
  /** Lower-cased, so one address is one claim key whatever its spelling. */
  email: string
  locale: 'nl' | 'en'
  /** Box 1 (owner + actievoorwaarden). Always true on a valid entry. */
  termsAccepted: true
  /** Server clock, ISO-8601. Never client-supplied. */
  termsAcceptedAt: string
  termsVersion: string
  /** Box 2 (acknowledgement of the winners' announcement, Lawyer F1). Always true on a valid entry. */
  publicityAcknowledged: true
  /** Server clock, ISO-8601. Never client-supplied. */
  publicityAcknowledgedAt: string
  publicityTextVersion: string
}

export type ContestEntryResult =
  | { ok: true; entry: ValidContestEntry }
  | {
      ok: false
      fields: ContestEntryField[]
      errors: Partial<Record<ContestEntryField, ContestFieldErrorKey>>
    }

function str(value: unknown): string {
  return typeof value === 'string' ? stripControlChars(value).trim() : ''
}

/**
 * Server-side validation of a self-entry (form spec 13 Dec 2026 §1-§2; the same
 * rules as the client, see `contestFieldErrors`). Required: e-mail, KvK
 * (exactly 8 digits after spaces/dots/hyphens are stripped; no checksum, no
 * KvK lookup: the KvK API stays off), the participating website, and the two
 * boxes, which only a literal JSON `true` ticks. Owners only, no nominations:
 * nothing about any other business is accepted. Unknown body keys (the
 * pre-13-Dec bedrijfsnaam, contactNaam, motivatie, ...) are ignored and never
 * stored. Timestamps come from the server clock.
 */
export function validateContestEntry(raw: Record<string, unknown>, now: Date): ContestEntryResult {
  // An address with an invisible format character in it is refused, not quietly
  // cleaned: the cleaned address would be a different one from the one typed.
  const emailRaw = typeof raw['email'] === 'string' ? raw['email'] : ''
  const input = {
    email: /[\p{Cf}\u061C\u180E]/u.test(emailRaw) ? emailRaw : str(emailRaw),
    kvkNummer: typeof raw['kvkNummer'] === 'string' ? raw['kvkNummer'] : '',
    website: str(raw['website']),
    terms: raw['terms'],
    publicityAcknowledged: raw['publicityAcknowledged'],
  }
  const errors = contestFieldErrors(input)
  const fields = CONTEST_ENTRY_FIELDS.filter((key) => errors[key] !== undefined)
  const kvkNummer = normalizeContestKvk(input.kvkNummer)
  const website = normalizeEntryUrl(input.website)
  if (fields.length > 0 || !kvkNummer || !website) return { ok: false, fields, errors }

  const at = now.toISOString()
  return {
    ok: true,
    entry: {
      kvkNummer,
      website,
      email: input.email.toLowerCase(),
      locale: raw['locale'] === 'en' ? 'en' : 'nl',
      termsAccepted: true,
      termsAcceptedAt: at,
      termsVersion: CONTEST_WOERDEN_TERMS_VERSION,
      publicityAcknowledged: true,
      publicityAcknowledgedAt: at,
      publicityTextVersion: CONTEST_WOERDEN_PUBLICITY_TEXT_VERSION,
    },
  }
}

/**
 * Internal notification to contact@rinsly.com. KvK number (a public business
 * identifier) plus a pointer to the admin: no e-mail address or website in the
 * mail. Nothing is ever sent to a third party's address from here (plan §12.3,
 * Tw 11.7). Since 13 Dec no business name is collected (spec §5).
 */
export function contestMailSubject(kvkNummer: string | null | undefined): string {
  return `Nieuwe inzending Ouderwetste website van Woerden: KvK ${stripControlChars(kvkNummer ?? '')}`
}

export function contestNotificationText(input: { kvkNummer: string | null | undefined }): string {
  return [
    'Er is een nieuwe bevestigde inzending binnengekomen voor de prijsvraag "Ouderwetste website van Woerden".',
    '',
    `KvK-nummer: ${stripControlChars(input.kvkNummer ?? '')}`,
    '',
    'De gegevens staan in het admin-panel onder Actie-inzendingen. Controleer voor een winnaar met de hand dat de inzender eigenaar is (Handelsregister). Niet doorsturen.',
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
