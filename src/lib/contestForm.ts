/**
 * Client-safe helpers for the contest entry form (no server imports, so the
 * static bundle does not pull Payload or site-core access code).
 */

/** Server-side cap on the optional motivation (Marketeer form spec, 2 Dec 2026). */
export const CONTEST_MOTIVATION_MAX = 500

export const CONTEST_ENTRY_PATH = '/api/actie-inzending'

/**
 * Code default for messages.rateLimited (Marketeer, page-ui-copy.md). A 429 may
 * store nothing, so this text must not promise a hand confirmation.
 */
export const CONTEST_RATE_LIMITED_MESSAGE = {
  nl: 'Dit is nu even niet gelukt. Probeer het later opnieuw, of mail naar contact@rinsly.com.',
  en: 'This could not be completed just now. Please try again later, or mail contact@rinsly.com.',
} as const

export type ContestFormStatus =
  'idle' | 'submitting' | 'success' | 'error' | 'closed' | 'notYetOpen' | 'rateLimited' | 'invalid'

/** Map the endpoint's answer to a form state. Unknown shapes are an error. */
export function contestStatusFrom(
  httpStatus: number,
  body: { ok?: boolean; error?: string } | null,
): ContestFormStatus {
  if (httpStatus >= 200 && httpStatus < 300 && body?.ok === true) return 'success'
  if (body?.error === 'closed' || body?.error === 'ended') return 'closed'
  if (body?.error === 'not_open') return 'notYetOpen'
  if (body?.error === 'rate_limited' || httpStatus === 429) return 'rateLimited'
  if (body?.error === 'validation') return 'invalid'
  return 'error'
}

/**
 * Split a CMS checkbox text on the first `{link}` token. Without a token the
 * link goes after the text.
 */
export function splitLinkToken(text: string): { before: string; after: string; inline: boolean } {
  const index = text.indexOf('{link}')
  if (index === -1) return { before: text, after: '', inline: false }
  return { before: text.slice(0, index), after: text.slice(index + '{link}'.length), inline: true }
}

/** What the wizard asks. Company name and contact name are not on the form. */
export type ContestFormData = {
  email: string
  kvkNummer: string
  website: string
  /** Owner, or authorised by the owner, and agreement to the actievoorwaarden. */
  owner: boolean
  /** If they win, the site and company name are shown. Only the three winners. */
  shown: boolean
  /** Honeypot: hidden from people; a filled value is dropped server-side. */
  homepage: string
}

export const EMPTY_CONTEST_FORM: ContestFormData = {
  email: '',
  kvkNummer: '',
  website: '',
  owner: false,
  shown: false,
  homepage: '',
}

export type ContestWizardStep = 0 | 1 | 2

const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
const kvkOk = (value: string) => /^[0-9]{8}$/.test(value.replace(/[-. ]/g, ''))
const websiteOk = (value: string) => /.\../.test(value.trim())

/**
 * What is still missing on this wizard step. The server re-validates the
 * whole entry. Earlier steps are not re-checked here.
 */
export function missingContestFields(
  data: ContestFormData,
  step: ContestWizardStep = 2,
): Array<keyof ContestFormData> {
  const missing: Array<keyof ContestFormData> = []
  if (step === 0) {
    if (!emailOk(data.email)) missing.push('email')
    return missing
  }
  if (step === 1) {
    if (!kvkOk(data.kvkNummer)) missing.push('kvkNummer')
    return missing
  }
  if (!websiteOk(data.website)) missing.push('website')
  if (!data.owner) missing.push('owner')
  if (!data.shown) missing.push('shown')
  return missing
}
