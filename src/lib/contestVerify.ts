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

/**
 * CMS copy for the confirm mail: plain prose only (Security round 6, NEW-M1).
 * `body` is the intro (above the entry details and the link), `outro` the
 * closing text (below the link). Nothing from the CMS is interpolated: the
 * confirm link, the "entered by you" label, the details and the privacy link
 * are built in code, so a CMS editor cannot redirect or negate them.
 */
export type ContestVerifyEmailCopy = { subject: string; body: string; outro?: string }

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
  nl: 'Door jou ingevuld, niet gecontroleerd door Rinsly',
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

/** Code-owned lines of the details block. Marketeer's final copy (page-ui-copy.md). */
export const CONTEST_MAIL_DETAIL_LABELS: Record<ContestLocale, { company: string; website: string; name: string }> = {
  nl: { company: 'Bedrijfsnaam', website: 'Website', name: 'Contactpersoon' },
  en: { company: 'Business name', website: 'Website', name: 'Contact person' },
}

/**
 * Subject used when the CMS subject is empty, empty after cleaning, or carries a
 * `[PLACEHOLDER]` marker. Marketeer's final copy (page-ui-copy.md); curly quotes are required.
 */
export const CONTEST_MAIL_DEFAULT_SUBJECT: Record<ContestLocale, string> = {
  nl: 'Bevestig je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’',
  en: 'Confirm your entry for the ‘Most old-fashioned business website’ contest',
}

/** Intro used under the same conditions as the subject. Marketeer's final copy (page-ui-copy.md). */
export const CONTEST_MAIL_DEFAULT_INTRO: Record<ContestLocale, string> = {
  nl:
    'Goedendag,\n\nJe ontvangt deze e-mail omdat er een inzending is gedaan voor de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly, met dit e-mailadres. Je inzending telt pas mee als je die bevestigt via de link hieronder. Je hebt daar 7 dagen de tijd voor, en uiterlijk tot de sluiting van de inschrijving.\n\nHeb je je niet aangemeld? Dan kun je dit bericht negeren. Zonder bevestiging verwijderen wij de gegevens.',
  en:
    'Hello,\n\nYou are receiving this e-mail because an entry was made for Rinsly’s ‘Most old-fashioned business website’ contest, using this e-mail address. Your entry counts only after you confirm it via the link below. You have 7 days to do so, and at the latest until entries close.\n\nDid you not enter? Then you can ignore this message. Without confirmation we delete the data.',
}

/**
 * A `[PLACEHOLDER]` marker (local fixtures and unfinished CMS copy use it). It must never
 * reach a real mail: a field that carries one is replaced by the code default.
 * After the usual NFKC clean we also fold accents, combining marks and a few
 * letter lookalikes, then accept any usual bracket type and a bare all-caps
 * PLACEHOLDER / PLACE HOLDER (Security round 10, optional Info-1). Ordinary
 * prose that only mentions the word ("Dit is geen placeholder-tekst.") is kept.
 */
const PLACEHOLDER_OPEN = /[\p{Ps}\p{Pi}<‹«]/u
const PLACEHOLDER_CLOSE = /[\p{Pe}\p{Pf}>›»]/u
function foldPlaceholderText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[РрΡρ]/g, 'P')
    .replace(/[АаΑα]/g, 'A')
    .replace(/[СсϹϲ]/g, 'C')
    .replace(/[ЕеΕε]/g, 'E')
    .replace(/[НнΗη]/g, 'H')
    .replace(/[0ОоΟο]/g, 'O')
}

function isPlaceholderCopy(text: string): boolean {
  const folded = foldPlaceholderText(text)
  if (/\bPLACE\s*HOLDER\b/.test(folded)) return true
  for (const match of folded.matchAll(/place\s*holder/giu)) {
    const start = match.index
    const end = start + match[0].length
    const before = folded.slice(0, start).trimEnd()
    const after = folded.slice(end).trimStart()
    const opened = before.length > 0 && PLACEHOLDER_OPEN.test(before.slice(-1))
    const closed = after.length > 0 && PLACEHOLDER_CLOSE.test(after[0])
    if (opened || closed) return true
  }
  return false
}

const ALLOWED_CONTACT = 'contact@rinsly.com'
const KEEP_MARK = '\uE000'
/**
 * The company's own address, only as a whole word: not after a letter, digit, `_`,
 * `.`, `+` or `-` (xcontact@…, écontact@…; Unicode-aware, Security round 8), and not followed by more domain
 * (contact@rinsly.com.au, contact@rinsly.community, contact@rinsly.com-x,
 * contact@rinsly.com.рф, .中国, .évil). A
 * sentence-ending full stop is fine ("Mail contact@rinsly.com."): only a dot
 * followed by a letter, digit, `_` or `-` continues the domain.
 */
const ALLOWED_CONTACT_RE = /(?<![\p{L}\p{N}_.+-])contact@rinsly\.com(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}_-])/giu
/**
 * `scheme:payload` text some mail clients turn into a link, a call or an app launch.
 * `ms-*` covers ms-settings:, ms-word: and the other Microsoft app schemes.
 */
const ACTIVE_SCHEME_RE =
  /\b(?:tel|javascript|vbscript|data|mailto|sms|file|callto|sips?|skype|facetime(?:-audio)?|geo|ms-[a-z0-9.+-]+):\S+/gi

/**
 * CMS prose for the confirm mail (intro, outro, subject). Nothing in it can be
 * a link or a placeholder (Security round 6, NEW-M1): `{…}` placeholders are
 * removed, NFKC first, invisible format characters out, then scheme URLs,
 * `www.`, IPs, bare domains, `tel:` / `javascript:` / `data:` text and `@`
 * out. Only the company's own contact@rinsly.com address survives, as a
 * whole word. Line breaks are kept (paragraphs).
 */
export function contestMailProse(value: string, max = 2000): string {
  let text = value.normalize('NFKC').replace(/\uE000/g, '').replace(FORMAT_CHARS, '')
  text = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029\t]/g, ' ')
  for (let i = 0; i < 4; i++) text = text.replace(/\{[^{}]*\}/g, '')
  text = text.replace(/[{}]/g, '')
  text = text.replace(ALLOWED_CONTACT_RE, KEEP_MARK)
  text = text.replace(URL_LIKE, ' ').replace(ACTIVE_SCHEME_RE, ' ').replace(/@/g, ' ')
  text = text.split(KEEP_MARK).join(ALLOWED_CONTACT)
  return text
    .split('\n')
    .map((line) => line.replace(/[ ]{2,}/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)
    .trim()
}

/** The subject: the cleaned CMS value on one line, or the code default. */
export function contestMailSubjectLine(value: string, locale: ContestLocale): string {
  const line = contestMailProse(value, 200).replace(/\s+/g, ' ').trim()
  return line === '' || isPlaceholderCopy(line) ? CONTEST_MAIL_DEFAULT_SUBJECT[locale] : line
}

/**
 * The confirm mail, built in code (Security M-4, M-5, round 6 NEW-M1):
 *
 *   <CMS intro: plain prose>
 *   <label>:                       fixed, per locale
 *   <company / host / name lines>  from the entry, sanitised
 *   <confirm link>                 own paragraph
 *   <CMS outro: plain prose>
 *   Privacy: <privacy link>
 *
 * Nothing from the CMS is interpolated, so no template can move, wrap or drop
 * the link, the label or the details; the CMS texts never touch the link.
 */
export function renderVerifyEmail(
  copy: ContestVerifyEmailCopy,
  tokens: ContestMailTokens,
): { subject: string; text: string } {
  const locale = tokens.locale ?? 'nl'
  const labels = CONTEST_MAIL_DETAIL_LABELS[locale]
  const company = contestMailText(tokens.company)
  const name = contestMailText(tokens.name)
  const block = [
    `${CONTEST_MAIL_ENTERED_LABEL[locale]}:`,
    company ? `${labels.company}: ${company}` : '',
    `${labels.website}: ${contestMailHost(tokens.website)}`,
    name ? `${labels.name}: ${name}` : '',
  ]
    .filter((line) => line !== '')
    .join('\n')
  const intro = contestMailProse(copy.body)
  const outro = contestMailProse(copy.outro ?? '')
  const parts = [
    intro === '' || isPlaceholderCopy(intro) ? CONTEST_MAIL_DEFAULT_INTRO[locale] : intro,
    block,
    tokens.link,
    isPlaceholderCopy(outro) ? '' : outro,
    `Privacy: ${tokens.privacyLink}`,
  ].filter((part) => part !== '')
  return { subject: contestMailSubjectLine(copy.subject, locale), text: parts.join('\n\n') }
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
    // Empty copy stays empty here: `renderVerifyEmail` substitutes the real, neutral
    // code default (never a `[PLACEHOLDER]` string) for an empty subject or intro.
    subject: src.subject?.trim() ?? '',
    body: src.body?.trim() ?? '',
    outro: src.outro?.trim() ?? '',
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
