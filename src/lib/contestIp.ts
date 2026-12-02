/**
 * IP keying and HMAC for contest rate limits (BD-20, Security L1/L2).
 *
 * The Worker secret CONTEST_IP_HMAC_SECRET is set by Fleet/Yaron at go-live.
 * This repo never assigns it. Without it the entry endpoint fails closed (503),
 * like /afmelden without UNSUBSCRIBE_TOKEN_SECRET (#138).
 */

export const CONTEST_IP_HMAC_SECRET = 'CONTEST_IP_HMAC_SECRET'

/** 16 KiB cap on POST /api/actie-inzending before parse (Security L3). */
export const CONTEST_BODY_MAX_BYTES = 16 * 1024

export function contestIpHmacSecret(env: unknown): string | undefined {
  if (!env || typeof env !== 'object') return undefined
  const raw = (env as Record<string, unknown>)[CONTEST_IP_HMAC_SECRET]
  if (typeof raw !== 'string') return undefined
  const secret = raw.trim()
  return secret === '' ? undefined : secret
}

/**
 * Rate-limit and HMAC subject: IPv4 as-is, IPv6 truncated to the /64 prefix
 * (first 4 hextets), so rotating the interface id does not reset the bucket.
 */
export function contestRateLimitIpKey(ip: string): string {
  const value = ip.trim()
  if (value === '') return value
  if (!value.includes(':')) return value
  const groups = expandIpv6(value)
  return groups ? `${groups.slice(0, 4).join(':')}:` : value
}

/** Expand a textual IPv6 address to 8 lowercase hextets, or null if it is not IPv6. */
export function expandIpv6(ip: string): string[] | null {
  let raw = ip.trim().split('%')[0] ?? ''
  if (!raw.includes(':')) return null
  if (raw.includes('.')) {
    const cut = raw.lastIndexOf(':')
    const dotted = raw
      .slice(cut + 1)
      .split('.')
      .map(Number)
    if (dotted.length !== 4 || dotted.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return null
    }
    const [a, b, c, d] = dotted
    raw = raw.slice(0, cut + 1) + ((a << 8) | b).toString(16) + ':' + ((c << 8) | d).toString(16)
  }
  if (raw.includes('::')) {
    const [left = '', right = ''] = raw.split('::')
    const head = left.split(':').filter(Boolean)
    const tail = right.split(':').filter(Boolean)
    const missing = 8 - head.length - tail.length
    if (missing < 1) return null
    const groups = [...head, ...Array<string>(missing).fill('0'), ...tail]
    if (groups.length !== 8 || groups.some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return null
    return groups.map((g) => g.toLowerCase().padStart(4, '0'))
  }
  const groups = raw.split(':')
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return null
  return groups.map((g) => g.toLowerCase().padStart(4, '0'))
}

export function hex(bytes: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function hashBytes(secret: string, message: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
}

/**
 * HMAC-SHA-256 of the rate-limit key, first 16 bytes as hex (32 chars).
 * Throws if the secret is missing — the handler must fail closed first.
 */
export async function hashContestIp(ip: string, secret: string): Promise<string> {
  if (!secret) throw new Error('CONTEST_IP_HMAC_SECRET is missing')
  const mac = await hashBytes(secret, `rinsly-actie:${contestRateLimitIpKey(ip)}`)
  return hex(mac).slice(0, 32)
}

/**
 * Address as the per-address cap sees it (Security L-3): lower-cased, `+tag`
 * removed, and dots removed for gmail.com / googlemail.com only (the one big
 * provider where dots are insignificant). Never used for sending: the mail
 * goes to the address as typed.
 */
export function normaliseContestRecipient(email: string): string {
  const value = email.trim().toLowerCase()
  const at = value.lastIndexOf('@')
  if (at <= 0) return value
  let local = value.slice(0, at)
  let domain = value.slice(at + 1)
  const plus = local.indexOf('+')
  if (plus > 0) local = local.slice(0, plus)
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.split('.').join('')
    domain = 'gmail.com'
  }
  return `${local}@${domain}`
}

/** HMAC of the normalised recipient address for the submit log (caps only). */
export async function hashContestRecipient(email: string, secret: string): Promise<string> {
  if (!secret) throw new Error('CONTEST_IP_HMAC_SECRET is missing')
  return hex(await hashBytes(secret, `rinsly-actie-mail:${normaliseContestRecipient(email)}`)).slice(0, 32)
}

export function isUniqueConstraintError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase()
  const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : ''
  return (
    msg.includes('unique constraint') ||
    msg.includes('unique index') ||
    code.includes('CONSTRAINT_UNIQUE') ||
    code === 'SQLITE_CONSTRAINT'
  )
}
