/**
 * "M3 flag email-domain mismatch" (Yaron, 2 Dec 16:02, via Management).
 *
 * Every claim for a KvK is stored as its own row; the jury sees a flag when
 * the claimant's e-mail domain is not the company's own website domain. The
 * flag is computed on the server when the entry is stored and is never shown
 * to the entrant (the answer stays the same 200 {ok:true}).
 *
 * mismatch = the e-mail's registrable domain differs from the website host's
 * registrable domain (after lower-casing and stripping `www.`), or the e-mail
 * is on a free-mail provider (gmail.com and friends always count as a
 * mismatch, whatever the website). No public-suffix list is bundled: a short
 * list of common multi-part suffixes plus the last two labels is enough for a
 * jury hint; the check is a flag, not a gate.
 */

/** Free-mail providers: an address there never proves the company's own domain. */
export const FREE_MAIL_DOMAINS: ReadonlySet<string> = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'hotmail.nl',
  'live.com',
  'live.nl',
  'msn.com',
  'yahoo.com',
  'yahoo.nl',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'gmx.com',
  'gmx.de',
  'gmx.net',
  'mail.com',
  'zoho.com',
  'yandex.com',
  'yandex.ru',
  'web.de',
  'ziggo.nl',
  'kpnmail.nl',
  'planet.nl',
  'hetnet.nl',
  'home.nl',
  'xs4all.nl',
  'telfort.nl',
  'tele2.nl',
  'online.nl',
  'chello.nl',
  'upcmail.nl',
  'caiway.nl',
  'solcon.nl',
  'freeler.nl',
])

/** Multi-part public suffixes that need three labels for the registrable domain. */
const MULTI_PART_SUFFIXES: ReadonlySet<string> = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'me.uk',
  'ltd.uk',
  'plc.uk',
  'co.nz',
  'org.nz',
  'com.au',
  'net.au',
  'org.au',
  'co.za',
  'co.jp',
  'com.br',
  'com.tr',
  'com.mx',
  'com.ar',
  'co.in',
  'co.id',
  'com.sg',
  'com.hk',
  'com.cn',
])

function cleanHost(value: string): string {
  return value.trim().toLowerCase().replace(/\.+$/, '')
}

/** The registrable domain of a host: `mail.bakker.nl` → `bakker.nl`, `x.co.uk` → `x.co.uk`. */
export function registrableDomain(host: string): string {
  const labels = cleanHost(host).split('.').filter(Boolean)
  if (labels.length <= 2) return labels.join('.')
  const lastTwo = labels.slice(-2).join('.')
  if (MULTI_PART_SUFFIXES.has(lastTwo)) return labels.slice(-3).join('.')
  return lastTwo
}

/** Website host without a leading `www.`, or null when the URL does not parse. */
export function websiteHost(website: string): string | null {
  try {
    const candidate = /^https?:\/\//i.test(website) ? website : `https://${website}`
    const host = cleanHost(new URL(candidate).hostname)
    return (host.startsWith('www.') ? host.slice(4) : host) || null
  } catch {
    return null
  }
}

export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf('@')
  if (at < 0) return null
  return cleanHost(email.slice(at + 1)) || null
}

/**
 * Free-mail check: the list above, plus every Yahoo country domain (spec §4
 * "yahoo.*": yahoo.de, yahoo.co.uk, ...). String compare only, no DNS/MX/WHOIS
 * or third-party lookup (Lawyer F6).
 */
export function isFreeMailDomain(domain: string): boolean {
  const clean = cleanHost(domain)
  if (FREE_MAIL_DOMAINS.has(clean)) return true
  return registrableDomain(clean).split('.')[0] === 'yahoo'
}

/** True when the e-mail does not belong to the company's website domain. */
export function emailDomainMismatch(email: string, website: string): boolean {
  const domain = emailDomain(email)
  const host = websiteHost(website)
  if (!domain || !host) return true
  const mailDomain = registrableDomain(domain)
  if (isFreeMailDomain(domain) || isFreeMailDomain(mailDomain)) return true
  return mailDomain !== registrableDomain(host)
}
