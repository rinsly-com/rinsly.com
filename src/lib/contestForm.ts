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

export type ContestFormData = {
  bedrijfsnaam: string
  kvkNummer: string
  website: string
  contactNaam: string
  email: string
  motivatie: string
  bevoegd: boolean
  voorwaarden: boolean
  privacy: boolean
  /** Honeypot: hidden from people; a filled value is dropped server-side. */
  homepage: string
}

export const EMPTY_CONTEST_FORM: ContestFormData = {
  bedrijfsnaam: '',
  kvkNummer: '',
  website: '',
  contactNaam: '',
  email: '',
  motivatie: '',
  bevoegd: false,
  voorwaarden: false,
  privacy: false,
  homepage: '',
}

/** Quick client check (the server re-validates everything). Returns the missing keys. */
export function missingContestFields(data: ContestFormData): Array<keyof ContestFormData> {
  const missing: Array<keyof ContestFormData> = []
  if (!data.bedrijfsnaam.trim()) missing.push('bedrijfsnaam')
  if (!/^[0-9]{8}$/.test(data.kvkNummer.replace(/[-. ]/g, ''))) missing.push('kvkNummer')
  if (!/.\../.test(data.website.trim())) missing.push('website')
  if (!data.contactNaam.trim()) missing.push('contactNaam')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) missing.push('email')
  if (data.motivatie.length > CONTEST_MOTIVATION_MAX) missing.push('motivatie')
  if (!data.bevoegd) missing.push('bevoegd')
  if (!data.voorwaarden) missing.push('voorwaarden')
  if (!data.privacy) missing.push('privacy')
  return missing
}
