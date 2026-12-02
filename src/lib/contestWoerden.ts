import { normalizeKvk } from './b2bConfirmation'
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

/** Entries per IP hash per window (same ipHash pattern as /api/check-run). */
export const CONTEST_RATE_LIMIT = 3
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
 * Woerden-area check on the vestigingsplaats. Informational only: it never
 * rejects an entry (Marketeer spec: store it, validate non-empty, don't
 * hard-reject). The jury sees `woerdenMatch` and decides against the
 * actievoorwaarden ("een eigen website die een duidelijke link met Woerden
 * heeft"). Working frame is Woerden only (plan §2: Harmelen, Kamerik etc. stay
 * out until Yaron decides), so only "Woerden" itself matches.
 */
export function isWoerdenPlace(value: string): boolean {
  const normalized = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
  return normalized === 'woerden'
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
  | 'vestigingsplaats'
  | 'website'
  | 'contactNaam'
  | 'email'
  | 'motivatie'
  | 'bevoegd'
  | 'voorwaarden'
  | 'privacy'

export type ValidContestEntry = {
  bedrijfsnaam: string
  kvkNummer: string
  vestigingsplaats: string
  woerdenMatch: boolean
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
 * spec 2 Dec 2026). Required: bedrijfsnaam, KvK (8 digits), vestigingsplaats,
 * website, contact name, e-mail, and the three unticked-by-default boxes.
 * Optional: motivatie, at most {@link CONTEST_MOTIVATION_MAX} characters.
 * No phone, no publicity box, no newsletter opt-in, and nothing about any
 * other (nominated) business.
 */
export function validateContestEntry(raw: Record<string, unknown>, now: Date): ContestEntryResult {
  const fields: ContestEntryField[] = []
  const bedrijfsnaam = str(raw['bedrijfsnaam'])
  const vestigingsplaats = str(raw['vestigingsplaats'])
  const contactNaam = str(raw['contactNaam'])
  const email = str(raw['email'])
  const motivatie = freeText(raw['motivatie'])
  const kvkNummer = normalizeKvk(raw['kvkNummer'])
  const website = normalizeEntryUrl(str(raw['website']))

  if (!bedrijfsnaam || bedrijfsnaam.length > SHORT_TEXT_MAX) fields.push('bedrijfsnaam')
  if (!kvkNummer) fields.push('kvkNummer')
  if (!vestigingsplaats || vestigingsplaats.length > SHORT_TEXT_MAX) fields.push('vestigingsplaats')
  if (!website) fields.push('website')
  if (!contactNaam || contactNaam.length > SHORT_TEXT_MAX) fields.push('contactNaam')
  if (email.length > SHORT_TEXT_MAX || !EMAIL_RE.test(email)) fields.push('email')
  if (motivatie.length > CONTEST_MOTIVATION_MAX) fields.push('motivatie')
  if (!ticked(raw['bevoegd'])) fields.push('bevoegd')
  if (!ticked(raw['voorwaarden'])) fields.push('voorwaarden')
  if (!ticked(raw['privacy'])) fields.push('privacy')

  if (fields.length > 0 || !kvkNummer || !website) return { ok: false, fields }

  const at = now.toISOString()
  return {
    ok: true,
    entry: {
      bedrijfsnaam,
      kvkNummer,
      vestigingsplaats,
      woerdenMatch: isWoerdenPlace(vestigingsplaats),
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

export function contestNotificationText(input: {
  bedrijfsnaam: string
  woerdenMatch: boolean
}): string {
  return [
    'Er is een nieuwe inzending binnengekomen voor de prijsvraag "Ouderwetste website van Woerden".',
    '',
    `Bedrijf: ${stripControlChars(input.bedrijfsnaam)}`,
    `Vestigingsplaats is Woerden: ${input.woerdenMatch ? 'ja' : 'nee, jury controleert de link met Woerden'}`,
    '',
    'De gegevens staan in het admin-panel onder Actie-inzendingen. Niet doorsturen.',
  ].join('\n')
}
