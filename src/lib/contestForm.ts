/**
 * Client-safe helpers for the contest entry form (no server imports, so the
 * static bundle does not pull Payload or site-core access code).
 *
 * Field set (form spec 13 Dec 2026, Yaron 13 Dec 00:08 and 00:34, Lawyer GO
 * 13 Dec): e-mail, KvK number (exactly 8 digits), the participating website,
 * and two required boxes that are never pre-ticked: `terms` (owner of this
 * business + agree to the actievoorwaarden) and `publicityAcknowledged`
 * (understand that the three winners' website and company name are shown
 * publicly; an acknowledgement and a condition of entry, not consent, Lawyer
 * F1). The same rules run on the client and in POST /api/actie-inzending.
 */

export const CONTEST_ENTRY_PATH = '/api/actie-inzending'

/** Spec §1: e-mail max 254, website max 2048 characters. */
export const CONTEST_EMAIL_MAX = 254
export const CONTEST_WEBSITE_MAX = 2048
/** Raw KvK input cap before spaces, dots and hyphens are stripped. */
export const CONTEST_KVK_RAW_MAX = 32

/**
 * Code default for messages.rateLimited (Marketeer, page-ui-copy.md). A 429 may
 * store nothing, so this text must not promise a hand confirmation.
 */
export const CONTEST_RATE_LIMITED_MESSAGE = {
  nl: 'Dit is nu even niet gelukt. Probeer het later opnieuw, of mail naar contact@rinsly.com.',
  en: 'This could not be completed just now. Please try again later, or mail contact@rinsly.com.',
} as const

export type ContestFormStatus =
  'idle' | 'submitting' | 'success' | 'error' | 'closed' | 'rateLimited' | 'invalid'

/** Map the endpoint's answer to a form state. Unknown shapes are an error. */
export function contestStatusFrom(
  httpStatus: number,
  body: { ok?: boolean; error?: string } | null,
): ContestFormStatus {
  if (httpStatus >= 200 && httpStatus < 300 && body?.ok === true) return 'success'
  if (body?.error === 'closed' || body?.error === 'ended') return 'closed'
  if (body?.error === 'rate_limited' || httpStatus === 429) return 'rateLimited'
  if (body?.error === 'validation') return 'invalid'
  return 'error'
}

/**
 * Split a CMS text on the first `{link}` token. Without a token the link goes
 * after the text.
 */
export function splitLinkToken(text: string): { before: string; after: string; inline: boolean } {
  const index = text.indexOf('{link}')
  if (index === -1) return { before: text, after: '', inline: false }
  return { before: text.slice(0, index), after: text.slice(index + '{link}'.length), inline: true }
}

/**
 * Editorial markers such as `<!-- 13 Dec: Lawyer -->` are never rendered (Lawyer A9):
 * any HTML comment in a CMS string is dropped before it reaches the page.
 */
export function stripEditorialMarkers(text: string | null | undefined): string {
  if (typeof text !== 'string') return ''
  return text.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/[ \t]+\n/g, '\n').trim()
}

export type ContestFormData = {
  email: string
  kvkNummer: string
  website: string
  /** Box 1: owner of this business and agrees to the actievoorwaarden. */
  terms: boolean
  /** Box 2: acknowledges the public announcement of the three winners. */
  publicityAcknowledged: boolean
  /** Honeypot: hidden from people; a filled value is dropped server-side. */
  homepage: string
}

export const EMPTY_CONTEST_FORM: ContestFormData = {
  email: '',
  kvkNummer: '',
  website: '',
  terms: false,
  publicityAcknowledged: false,
  homepage: '',
}

export type ContestEntryField = 'email' | 'kvkNummer' | 'website' | 'terms' | 'publicityAcknowledged'

/** Keys of the CMS `errors` group (page-ui-copy.md, "Field errors"). */
export type ContestFieldErrorKey =
  | 'emailRequired'
  | 'emailInvalid'
  | 'kvkRequired'
  | 'kvkFormat'
  | 'websiteRequired'
  | 'websiteInvalid'
  | 'termsRequired'
  | 'publicityRequired'

export const CONTEST_ENTRY_FIELDS: readonly ContestEntryField[] = [
  'email',
  'kvkNummer',
  'website',
  'terms',
  'publicityAcknowledged',
]

/**
 * Payload 3.90.2 `fields/validations.js` email rule, copied so we reject
 * unsavable addresses before the claim lookup (Security M1). Keep in sync
 * when Payload's rule changes. Stricter than the spec's
 * `^[^\s@]+@[^\s@]+\.[^\s@]+$`: anything it accepts is also accepted there.
 */
export const PAYLOAD_EMAIL_RE =
  /^(?!.*\.\.)[\w!#$%&'*+/=?^`{|}~-](?:[\w!#$%&'*+/=?^`{|}~.-]*[\w!#$%&'*+/=?^`{|}~-])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i

/** Zero-width, bidi and other format characters: an address with one is refused, not cleaned. */
const INVISIBLE_CHARS = /[\p{Cf}\u061C\u180E]/u

/** Spec §1: strip spaces, dots and hyphens; exactly 8 digits. No checksum, no lookup. */
export function normalizeContestKvk(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > CONTEST_KVK_RAW_MAX) return null
  const digits = value.replace(/[-. ]/g, '')
  return /^[0-9]{8}$/.test(digits) ? digits : null
}

/**
 * Spec §1 website rule: trim; add `https://` when there is no scheme; must parse
 * as an http(s) URL whose host has a dot; any other scheme is refused; max 2048.
 * Returns the normalised href (what is stored) or null.
 */
export function normalizeEntryUrl(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '' || trimmed.length > CONTEST_WEBSITE_MAX || /\s/.test(trimmed)) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) return null
  const candidate = hasScheme ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!url.hostname.includes('.') || url.username || url.password) return null
    if (url.href.length > CONTEST_WEBSITE_MAX) return null
    return url.href
  } catch {
    return null
  }
}

/** Trim and lower-case the domain part (spec §1). The local part keeps its case here. */
export function normalizeContestEmail(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  const at = trimmed.lastIndexOf('@')
  return at === -1 ? trimmed : trimmed.slice(0, at) + '@' + trimmed.slice(at + 1).toLowerCase()
}

/**
 * The one rule set for client and server (spec §1). Returns the error key per
 * invalid field, in form order; empty means valid. Only a literal `true`
 * counts as a ticked box (never "on", 1 or "true").
 */
export function contestFieldErrors(
  raw: Partial<Record<ContestEntryField, unknown>>,
): Partial<Record<ContestEntryField, ContestFieldErrorKey>> {
  const errors: Partial<Record<ContestEntryField, ContestFieldErrorKey>> = {}
  const emailRaw = typeof raw.email === 'string' ? raw.email : ''
  const email = normalizeContestEmail(emailRaw)
  if (email === '') errors.email = 'emailRequired'
  else if (
    INVISIBLE_CHARS.test(emailRaw) ||
    email.length > CONTEST_EMAIL_MAX ||
    !PAYLOAD_EMAIL_RE.test(email)
  )
    errors.email = 'emailInvalid'

  const kvkRaw = typeof raw.kvkNummer === 'string' ? raw.kvkNummer : ''
  if (kvkRaw.replace(/[-. ]/g, '') === '') errors.kvkNummer = 'kvkRequired'
  else if (!normalizeContestKvk(kvkRaw)) errors.kvkNummer = 'kvkFormat'

  const websiteRaw = typeof raw.website === 'string' ? raw.website : ''
  if (websiteRaw.trim() === '') errors.website = 'websiteRequired'
  else if (!normalizeEntryUrl(websiteRaw)) errors.website = 'websiteInvalid'

  if (raw.terms !== true) errors.terms = 'termsRequired'
  if (raw.publicityAcknowledged !== true) errors.publicityAcknowledged = 'publicityRequired'
  return errors
}

/** Wizard steps (#182): 0 e-mail, 1 KvK, 2 website and the two boxes. */
export type ContestWizardStep = 0 | 1 | 2

export const CONTEST_WIZARD_STEP_FIELDS: Record<ContestWizardStep, readonly ContestEntryField[]> = {
  0: ['email'],
  1: ['kvkNummer'],
  2: ['website', 'terms', 'publicityAcknowledged'],
}

/**
 * The same rule set as {@link contestFieldErrors}, limited to one wizard step,
 * so "Volgende" only checks what that step asks. The server re-validates all.
 */
export function contestStepErrors(
  data: ContestFormData,
  step: ContestWizardStep,
): Partial<Record<ContestEntryField, ContestFieldErrorKey>> {
  const all = contestFieldErrors(data)
  const out: Partial<Record<ContestEntryField, ContestFieldErrorKey>> = {}
  for (const key of CONTEST_WIZARD_STEP_FIELDS[step]) {
    const code = all[key]
    if (code) out[key] = code
  }
  return out
}

/** Quick client check (the server re-validates everything). Returns the invalid keys. */
export function missingContestFields(data: ContestFormData): ContestEntryField[] {
  const errors = contestFieldErrors(data)
  return CONTEST_ENTRY_FIELDS.filter((key) => errors[key] !== undefined)
}
