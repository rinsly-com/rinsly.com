/**
 * Entrant e-mail verification for the Woerden prijsvraag (Yaron 2 Dec 15:06, M2).
 *
 * Uniqueness rule:
 * - A **verified** row (verifiedAt set) owns the KvK. A later submit for that
 *   KvK is answered 200 `{ok:true}` and does not change the row or send mail.
 * - A **pending** row (verifiedAt null) can be replaced by a later pending
 *   submit for the same KvK (new form data, new single-use token, new expiry).
 *   The previous token stops working.
 * - The unique index stays on (actie, kvkNummer): one row per business.
 * - Only verified rows count for judging. Unverified rows are purged after
 *   the token expiry (retention job).
 * - Link expiry is min(created + 7 days, entry close) (Marketeer, 2 Dec).
 *
 * The raw token is mailed once and never stored. The row holds an HMAC of it
 * (CONTEST_IP_HMAC_SECRET, prefix `rinsly-actie-verify:`).
 */
import {
  CONTEST_CONFIRM_CMS_SLUG,
  CONTEST_WINDOW,
  contestPath,
  type ContestLocale,
} from './contestSlugs'
import { hashBytes, hex } from './contestIp'

/** Confirm link and pending-row lifetime: 7 days, never past the entry close. */
export const CONTEST_VERIFY_TTL_MS = 7 * 24 * 3600_000

/** Expiry = min(createdAt + 7 days, CONTEST_WINDOW.closesAt). */
export function contestVerifyExpiresAt(
  createdAt: Date,
  closeAt: Date = new Date(CONTEST_WINDOW.closesAt),
): Date {
  const plusSeven = new Date(createdAt.getTime() + CONTEST_VERIFY_TTL_MS)
  return plusSeven.getTime() <= closeAt.getTime() ? plusSeven : closeAt
}

export const CONTEST_CONFIRM = {
  cmsSlug: CONTEST_CONFIRM_CMS_SLUG,
  paths: { nl: 'prijsvraag/bevestigen', en: 'contest/confirm' },
} as const

export function contestConfirmPath(locale: ContestLocale): string {
  return `/${locale}/${CONTEST_CONFIRM.paths[locale]}`
}

/**
 * Confirm link path + fragment. The token sits in the URL fragment
 * (`#token=…`): browsers never send it to a server, so it stays out of
 * Referer headers and access logs (Security L-2), and the pre-rendered static
 * confirm page on rinsly.com can read it client-side (Security F1).
 */
export function contestConfirmHref(locale: ContestLocale, token: string): string {
  return `${contestConfirmPath(locale)}#token=${encodeURIComponent(token)}`
}

/** Read `token` from a location hash (`#token=abc`). Empty when absent. */
export function contestTokenFromHash(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  const token = new URLSearchParams(raw).get('token')
  return token?.trim() ?? ''
}

/** 32 random bytes as hex (64 chars). Worker-safe (Web Crypto). */
export function newContestVerifyToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return hex(bytes)
}

export async function hashContestVerifyToken(token: string, secret: string): Promise<string> {
  if (!secret) throw new Error('CONTEST_IP_HMAC_SECRET is missing')
  const mac = await hashBytes(secret, `rinsly-actie-verify:${token.trim()}`)
  return hex(mac)
}

export type ContestVerifyEmailCopy = { subject: string; body: string }

export type MessagePair = { title: string; text: string }

/** Labels for the "you are confirming" block (the entry form's own CMS labels). */
export type ContestConfirmDetailLabels = { company: string; website: string; name: string }

export type ContestVerifyPageCopy = {
  confirm: MessagePair & { confirmLabel: string }
  details: ContestConfirmDetailLabels
  verified: MessagePair
  expired: MessagePair
}

/** Local / missing-CMS fallback. Marketeer fills messages.verifySent / verified / verifyExpired. */
export const CONTEST_VERIFY_COPY_PLACEHOLDER: {
  verifySent: MessagePair
  page: ContestVerifyPageCopy
  email: ContestVerifyEmailCopy
} = {
  verifySent: {
    title: '[PLACEHOLDER] Check your e-mail to confirm',
    text: '[PLACEHOLDER] We have sent a confirmation link. The entry counts only after you confirm. The link is valid for 7 days, and at the latest until the close.',
  },
  page: {
    details: { company: '[PLACEHOLDER] Business name', website: '[PLACEHOLDER] Website', name: '[PLACEHOLDER] Contact name' },
    confirm: {
      title: '[PLACEHOLDER] Confirm your entry',
      text: '[PLACEHOLDER] Click the button to confirm this entry. This is not done automatically.',
      confirmLabel: '[PLACEHOLDER] Confirm entry',
    },
    verified: {
      title: '[PLACEHOLDER] Your entry has been confirmed',
      text: '[PLACEHOLDER] Thank you. Your entry has been confirmed.',
    },
    expired: {
      title: '[PLACEHOLDER] This link is not valid',
      text: '[PLACEHOLDER] This confirmation link is invalid or no longer valid.',
    },
  },
  email: {
    subject: '[PLACEHOLDER] Confirm your contest entry',
    body: '[PLACEHOLDER] You are confirming this entry: {company} ({website}), contact {name}. Not you or not right? Ignore this mail.\nConfirm by opening this link:\n{link}',
  },
}

/** Absolute privacy-page URL for the confirm mail's `{privacy-link}`. */
export function contestPrivacyAbsoluteUrl(siteUrl: string, locale: ContestLocale): string {
  return `${siteUrl.replace(/\/+$/, '')}${contestPath('privacy', locale)}`
}

/**
 * Invisible format characters (Unicode `Cf`): bidi controls (U+202A-202E,
 * U+2066-2069, U+200E/200F, U+061C), zero-width characters (U+200B-200D,
 * U+2060, U+FEFF), soft hyphen and friends. They can reorder or hide text and
 * split a URL so a filter misses it, so they never reach the mail or the page.
 */
const FORMAT_CHARS = /[\p{Cf}\u061C\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu

/** One line, no control or invisible format characters: entrant text must not fake mail structure. */
export function contestMailValue(value: string): string {
  return value
    .replace(FORMAT_CHARS, '')
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

/**
 * Entrant text for the confirmation page: the FULL value, as inert text, but
 * without bidi or zero-width characters (Security M-5). The page renders it as
 * a React text node, never as a link or HTML.
 */
export function contestDisplayValue(value: string): string {
  return contestMailValue(value)
}

const MAIL_TEXT_MAX = 80
const DOT = '[.\\u3002\\uFF0E\\uFF61]'
// scheme://anything, www.anything, ip addresses and bare domains with a TLD.
const URL_LIKE = new RegExp(
  [
    '[a-z][a-z0-9+.-]*:\\/\\/\\S*',
    'www' + DOT + '\\S*',
    '\\b\\d{1,3}(?:' + DOT + '\\d{1,3}){3}\\b',
    '[\\p{L}\\p{N}_-]+(?:' + DOT + '[\\p{L}\\p{N}_-]+)*' + DOT + '\\p{L}{2,}(?![\\p{L}\\p{N}])\\S*',
  ].join('|'),
  'giu',
)

/**
 * Company or contact name as shown in the confirm mail (Security M-5): the
 * mail is sent from noreply@rinsly.com to any address an entrant types, so
 * free text there is a phishing surface. NFKC first (full-width `ｗｗｗ．` and
 * friends), then invisible characters out, then URL-like text and `@` out,
 * at most 80 characters.
 */
export function contestMailText(value: string): string {
  const flat = contestMailValue(value.normalize('NFKC'))
  return flat
    .replace(URL_LIKE, ' ')
    .replace(/@/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAIL_TEXT_MAX)
    .trim()
}

/**
 * The website as shown in the confirm mail: its host only (no scheme, path,
 * query or credentials), with the dots written `[.]` so no mail client turns
 * it into a link (Security M-5). The full URL stays on the token-bound confirm
 * page.
 */
export function contestMailHost(website: string): string {
  let host = ''
  try {
    host = new URL(contestMailValue(website)).hostname
  } catch {
    host = ''
  }
  host = host.replace(FORMAT_CHARS, '').replace(/[^\p{L}\p{N}.-]/gu, '').slice(0, 100)
  return host ? host.replace(/\./g, '[.]') : '-'
}

/**
 * Label above the entrant-supplied block in the confirm mail. Kept in code on
 * purpose: it is a security control, so a CMS template cannot drop or soften
 * it. DRAFT wording (Security M-5), Marketeer to review.
 */
export const CONTEST_MAIL_ENTERED_LABEL: Record<ContestLocale, string> = {
  nl: 'Door u ingevuld, niet gecontroleerd door Rinsly',
  en: 'Entered by you, not checked by Rinsly',
}

export type ContestMailTokens = {
  link: string
  privacyLink: string
  company: string
  website: string
  name: string
  /** Locale of the entry; picks the label language. Default `nl`. */
  locale?: ContestLocale
}

const DETAIL_PLACEHOLDERS = ['{company}', '{website}', '{name}'] as const

/**
 * `{link}`, `{privacy-link}` and, so the owner sees WHAT is being confirmed
 * (Security M-4), `{company}`, `{website}`, `{name}`. In the mail the website
 * is its host only, company and name are capped, stripped of URL-like text and
 * `@`, and everything is cleaned of bidi/zero-width characters (M-5). The
 * block is headed by `CONTEST_MAIL_ENTERED_LABEL`: a template that uses
 * `{entered-label}` places it itself, otherwise it is inserted on the line
 * above the first line that uses a detail placeholder. If the CMS template
 * uses none of the three detail placeholders they are appended under the
 * label, so a template that forgets them can never send a blind confirm mail.
 */
export function renderVerifyEmail(
  copy: ContestVerifyEmailCopy,
  tokens: ContestMailTokens,
): { subject: string; text: string } {
  const company = contestMailText(tokens.company)
  const website = contestMailHost(tokens.website)
  const name = contestMailText(tokens.name)
  const label = CONTEST_MAIL_ENTERED_LABEL[tokens.locale ?? 'nl']
  // One pass: an entrant's text that looks like a placeholder is never expanded again.
  const values: Record<string, string> = {
    company,
    website,
    name,
    link: tokens.link,
    'privacy-link': tokens.privacyLink,
    'entered-label': label,
  }
  const replace = (value: string) =>
    value.replace(
      /\{(company|website|name|link|privacy-link|entered-label)\}/g,
      (_m, key: string) => values[key] ?? '',
    )
  const bodyHasDetails = DETAIL_PLACEHOLDERS.some((token) => copy.body.includes(token))
  const bodyHasLabel = copy.body.includes('{entered-label}')
  let body = copy.body
  if (bodyHasDetails && !bodyHasLabel) {
    const lines = body.split('\n')
    const at = lines.findIndex((line) => DETAIL_PLACEHOLDERS.some((token) => line.includes(token)))
    lines.splice(at, 0, '{entered-label}:')
    body = lines.join('\n')
  }
  let text = replace(body)
  if (!bodyHasDetails) {
    // The body forgot the details: they are appended, always under the label.
    text += `\n\n${bodyHasLabel ? '' : `${label}:\n`}${company}\n${website}\n${name}`
  }
  return { subject: replace(copy.subject), text }
}

export type MessagePairInput = { title?: string | null; text?: string | null }

export type ContestEntryBlockCopy = {
  messages?: {
    successTitle?: string | null
    successText?: string | null
    verifySent?: MessagePairInput | null
    verified?: MessagePairInput | null
    verifyExpired?: MessagePairInput | null
    verifyConfirm?: (MessagePairInput & { confirmLabel?: string | null }) | null
  } | null
  verifyEmail?: Partial<ContestVerifyEmailCopy> | null
  labels?: { bedrijfsnaam?: string | null; website?: string | null; contactNaam?: string | null } | null
}

function pair(src: MessagePairInput | null | undefined, fallback: MessagePair): MessagePair {
  return {
    title: src?.title?.trim() || fallback.title,
    text: src?.text?.trim() || fallback.text,
  }
}

export function verifySentCopyFromBlock(
  block: ContestEntryBlockCopy | null | undefined,
): MessagePair {
  const messages = block?.messages
  const fallback = CONTEST_VERIFY_COPY_PLACEHOLDER.verifySent
  return pair(messages?.verifySent, {
    title: messages?.successTitle?.trim() || fallback.title,
    text: messages?.successText?.trim() || fallback.text,
  })
}

export function verifyPageCopyFromBlock(
  block: ContestEntryBlockCopy | null | undefined,
): ContestVerifyPageCopy {
  const messages = block?.messages
  const fallback = CONTEST_VERIFY_COPY_PLACEHOLDER.page
  const confirmSrc = messages?.verifyConfirm
  return {
    details: {
      company: block?.labels?.bedrijfsnaam?.trim() || fallback.details.company,
      website: block?.labels?.website?.trim() || fallback.details.website,
      name: block?.labels?.contactNaam?.trim() || fallback.details.name,
    },
    confirm: {
      ...pair(confirmSrc, fallback.confirm),
      confirmLabel: confirmSrc?.confirmLabel?.trim() || fallback.confirm.confirmLabel,
    },
    verified: pair(messages?.verified, fallback.verified),
    expired: pair(messages?.verifyExpired, fallback.expired),
  }
}

export function verifyEmailCopyFromBlock(
  block: ContestEntryBlockCopy | null | undefined,
): ContestVerifyEmailCopy {
  const src = block?.verifyEmail ?? {}
  return {
    subject: src.subject?.trim() || CONTEST_VERIFY_COPY_PLACEHOLDER.email.subject,
    body: src.body?.trim() || CONTEST_VERIFY_COPY_PLACEHOLDER.email.body,
  }
}

/** The landing page's contestEntry block (same CMS doc as /nl/prijsvraag). */
export function contestEntryBlockFromPage(
  page: { layout?: unknown } | null | undefined,
): ContestEntryBlockCopy | null {
  const layout: unknown = page?.layout
  if (!Array.isArray(layout)) return null
  for (const row of layout) {
    if (!isContestEntryBlock(row)) continue
    return row
  }
  return null
}

function isContestEntryBlock(row: unknown): row is ContestEntryBlockCopy {
  if (!row || typeof row !== 'object') return false
  return 'blockType' in row && (row as { blockType?: unknown }).blockType === 'contestEntry'
}

export function isPendingEntry(row: { verifiedAt?: string | null } | null | undefined): boolean {
  return !row?.verifiedAt
}
