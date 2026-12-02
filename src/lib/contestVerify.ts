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

/** One line, no control characters: entrant text must not be able to fake mail structure. */
export function contestMailValue(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)
}

export type ContestMailTokens = {
  link: string
  privacyLink: string
  company: string
  website: string
  name: string
}

const DETAIL_PLACEHOLDERS = ['{company}', '{website}', '{name}'] as const

/**
 * `{link}`, `{privacy-link}` and, so the owner sees WHAT is being confirmed
 * (Security M-4), `{company}`, `{website}`, `{name}`. If the CMS template uses
 * none of the three detail placeholders they are appended as three plain
 * lines, so a template that forgets them can never send a blind confirm mail.
 */
export function renderVerifyEmail(
  copy: ContestVerifyEmailCopy,
  tokens: ContestMailTokens,
): { subject: string; text: string } {
  const company = contestMailValue(tokens.company)
  const website = contestMailValue(tokens.website)
  const name = contestMailValue(tokens.name)
  // One pass: an entrant's text that looks like a placeholder is never expanded again.
  const values: Record<string, string> = {
    company,
    website,
    name,
    link: tokens.link,
    'privacy-link': tokens.privacyLink,
  }
  const replace = (value: string) =>
    value.replace(/\{(company|website|name|link|privacy-link)\}/g, (_m, key: string) => values[key] ?? '')
  const usesDetails = DETAIL_PLACEHOLDERS.some(
    (token) => copy.body.includes(token) || copy.subject.includes(token),
  )
  const text = replace(copy.body)
  return {
    subject: replace(copy.subject),
    text: usesDetails ? text : `${text}\n\n${company}\n${website}\n${name}`,
  }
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
