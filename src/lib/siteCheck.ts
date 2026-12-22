import { z } from 'zod'

import {
  checkDetectedSignalsSchema,
  normalizePublicSiteUrl,
  siteDomainFromHostname,
  type CheckDetectedSignals,
} from './checkPreview'
import type { Scorecard } from './leadlens'
import { logCaught } from './logCaught'

/**
 * Self-service website check — the automated counterpart of LeadLens. A visitor
 * submits their domain on /check; this module probes the site from the Worker,
 * optionally enriches with Google's PageSpeed Insights API, derives the five
 * report grades, composes Dutch findings, and publishes the result to the
 * leadlens-checks R2 bucket under a fresh token — after which the existing
 * /check/<token> page renders it exactly like a LeadLens-authored scorecard.
 *
 * Grading and composition are pure functions (unit-tested); only runSiteCheck
 * touches the network and R2.
 */

// ---- input validation ------------------------------------------------------

/** Accepts bare domains ("kapsalonjan.nl") and full URLs; returns a public https URL. */
export function normalizeCheckUrl(value: string): URL | null {
  const normalized = normalizePublicSiteUrl(value)
  return normalized ? new URL(normalized.href) : null
}

// ---- probes ----------------------------------------------------------------

export type SiteProbe = {
  reachable: boolean
  /** Final URL after redirects (https). */
  finalUrl?: string
  /** Plain http:// serves content without upgrading to https. */
  httpNotUpgraded: boolean
  /** Plain http:// answered and ended on https; false when it failed or was closed. */
  httpRedirectConfirmed?: boolean
  headers: {
    hsts: boolean
    csp: boolean
    xfo: boolean
    nosniff: boolean
    referrerPolicy: boolean
  }
  /** True when the homepage body failed or hit the deadline, so absent html signals are unknown rather than missing. */
  htmlIncomplete?: boolean
  html: {
    title?: string
    siteName?: string
    viewport: boolean
    metaDescription: boolean
    lang: boolean
    generator?: string
    wordpress: boolean
    copyrightYear?: number
  }
  /** Time to first byte of the https GET, in ms. */
  ttfbMs?: number
}

const FETCH_UA =
  'Mozilla/5.0 (compatible; RinslyCheck/1.0; +https://rinsly.com/check) Chrome/140 Safari/537.36'

export const MAX_BODY_BYTES = 256 * 1024
export const MAX_REDIRECTS = 5

async function fetchManual(url: string, signal: AbortSignal) {
  return fetch(url, {
    redirect: 'manual',
    signal,
    headers: { 'user-agent': FETCH_UA, accept: 'text/html,application/xhtml+xml' },
  })
}

async function discardBody(res: Response) {
  await res.body?.cancel().catch(() => undefined)
}

function isRedirect(status: number) {
  return status >= 300 && status < 400
}

function publicRedirectTarget(location: string, base: string): string | null {
  let target: URL
  try {
    target = new URL(location, base)
  } catch {
    return null
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return null
  if (target.username || target.password || target.port) return null
  // Only the host decides public vs private; path and query may legitimately
  // hold characters the user-input filter refuses, and a fully qualified
  // trailing dot still names the same public host.
  const host = target.hostname.replace(/\.$/, '')
  return normalizePublicSiteUrl(`${target.protocol}//${host}/`) ? target.href : null
}

export type FollowedResponse = {
  res: Response
  url: string
  /** Stays armed until release() so body reads share the chain's deadline. */
  signal: AbortSignal
  release: () => void
}

/**
 * Follows redirects by hand so every hop is re-validated as a public site URL;
 * fetch's own 'follow' would happily land on internal or private hosts.
 */
export async function fetchPublicFollowingRedirects(
  startUrl: string,
  ms: number,
): Promise<FollowedResponse> {
  const ctl = new AbortController()
  const timer = setTimeout(() => {
    ctl.abort(new Error('site check timed out'))
  }, ms)
  const release = () => {
    clearTimeout(timer)
  }
  try {
    let current = startUrl
    for (let hop = 0; ; hop++) {
      const res = await fetchManual(current, ctl.signal)
      const done = { res, url: current, signal: ctl.signal, release }
      if (!isRedirect(res.status)) return done
      const location = res.headers.get('location')
      await discardBody(res)
      if (!location) return done
      if (hop >= MAX_REDIRECTS) throw new Error('too many redirects')
      const next = publicRedirectTarget(location, current)
      if (!next) throw new Error('redirect to non-public target')
      current = next
    }
  } catch (err) {
    release()
    throw err
  }
}

export async function readBodyCapped(
  res: Response,
  { signal, maxBytes = MAX_BODY_BYTES }: { signal?: AbortSignal; maxBytes?: number } = {},
): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  // A deadline keeps what already arrived, like the size cap, so a slow tail
  // does not erase signals the head of the page already carried.
  const cancel = () => {
    reader.cancel().catch(() => undefined)
  }
  signal?.addEventListener('abort', cancel, { once: true })
  if (signal?.aborted) cancel()
  const decoder = new TextDecoder()
  let text = ''
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done || signal?.aborted) break
      const room = maxBytes - total
      const chunk = value.byteLength > room ? value.subarray(0, room) : value
      total += chunk.byteLength
      text += decoder.decode(chunk, { stream: true })
      if (total >= maxBytes) {
        await reader.cancel().catch(() => undefined)
        break
      }
    }
  } finally {
    signal?.removeEventListener('abort', cancel)
    reader.releaseLock()
  }
  return text + decoder.decode()
}

/** Parse the signals we grade on out of a homepage's HTML. */
export function parseHtmlSignals(html: string): SiteProbe['html'] {
  const head = html.slice(0, 200_000)
  const meta = (name: string) =>
    new RegExp(`<meta[^>]+name=["']${name}["'][^>]*>`, 'i').exec(head)?.[0]
  const content = (tag?: string) => tag && /content=["']([^"']*)["']/i.exec(tag)?.[1]

  const title = /<title[^>]*>([^<]*)</i.exec(head)?.[1]?.trim() || undefined
  const siteName =
    content(/<meta[^>]+property=["']og:site_name["'][^>]*>/i.exec(head)?.[0])?.trim() || undefined
  const generator = content(meta('generator'))?.trim() || undefined

  // Highest year near a © / &copy; marker (a stale year is a classic staleness
  // tell). Names and ranges may sit between the marker and the year ("© Rinsly
  // 2026", "© 2004-2012 Jansen BV"), so scan a window after each marker.
  const years: number[] = []
  for (const marker of html.matchAll(/©|&copy;|copyright/gi)) {
    const windowText = html.slice(marker.index, marker.index + 80)
    for (const y of windowText.matchAll(/(?:19|20)\d{2}/g)) {
      const year = Number(y[0])
      if (year >= 1995 && year <= 2100) years.push(year)
    }
  }
  const copyrightYear = years.length ? Math.max(...years) : undefined

  return {
    title,
    siteName,
    viewport: /<meta[^>]+name=["']viewport["']/i.test(head),
    metaDescription: Boolean(content(meta('description'))?.trim()),
    lang: /<html[^>]+lang=["'][a-z]{2}/i.test(head),
    generator,
    wordpress: /wp-content|wordpress/i.test(html) || /wordpress/i.test(generator ?? ''),
    copyrightYear,
  }
}

export async function probeSite(url: URL): Promise<SiteProbe> {
  const probe: SiteProbe = {
    reachable: false,
    httpNotUpgraded: false,
    headers: { hsts: false, csp: false, xfo: false, nosniff: false, referrerPolicy: false },
    html: { viewport: false, metaDescription: false, lang: false, wordpress: false },
  }

  let followed: FollowedResponse
  try {
    const started = Date.now()
    followed = await fetchPublicFollowingRedirects(url.href, 20_000)
    probe.ttfbMs = Date.now() - started
  } catch (err) {
    logCaught('[site-check] https probe failed', err)
    return probe
  }
  const { res, signal, release } = followed
  if (!res.ok) {
    release()
    await discardBody(res)
    return probe
  }

  probe.reachable = true
  probe.finalUrl = followed.url
  const h = res.headers
  probe.headers = {
    hsts: h.has('strict-transport-security'),
    csp: h.has('content-security-policy'),
    xfo:
      h.has('x-frame-options') || /frame-ancestors/i.test(h.get('content-security-policy') ?? ''),
    nosniff: (h.get('x-content-type-options') ?? '').toLowerCase().includes('nosniff'),
    referrerPolicy: h.has('referrer-policy'),
  }
  try {
    probe.html = parseHtmlSignals(await readBodyCapped(res, { signal }))
    if (signal.aborted) probe.htmlIncomplete = true
  } catch (err) {
    probe.htmlIncomplete = true
    logCaught('[site-check] homepage body unreadable', err)
    await discardBody(res)
  } finally {
    release()
  }

  // Does plain http:// upgrade to https? Follow redirects and look at the
  // scheme we end up on.
  try {
    const {
      res: httpRes,
      url: httpFinalUrl,
      release: releaseHttp,
    } = await fetchPublicFollowingRedirects(`http://${url.hostname}/`, 15_000)
    releaseHttp()
    await discardBody(httpRes)
    const endedOnHttp = new URL(httpFinalUrl).protocol === 'http:'
    probe.httpNotUpgraded = httpRes.ok && endedOnHttp
    probe.httpRedirectConfirmed = httpRes.ok && !endedOnHttp
  } catch (err) {
    // http closed entirely → fine (not a downgrade risk)
    logCaught('[site-check] http upgrade probe failed', err)
  }

  return probe
}

// ---- PageSpeed Insights (optional enrichment) ------------------------------

export type PsiResult = {
  performance?: number
  seo?: number
  accessibility?: number
  lcpMs?: number
  fcpMs?: number
  tbtMs?: number
}

const psiSchema = z.object({
  lighthouseResult: z
    .object({
      categories: z.record(z.string(), z.unknown()).optional(),
      audits: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
})

export async function fetchPsi(url: string, apiKey?: string): Promise<PsiResult | null> {
  const endpoint = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed')
  endpoint.searchParams.set('url', url)
  endpoint.searchParams.set('strategy', 'mobile')
  for (const c of ['PERFORMANCE', 'SEO', 'ACCESSIBILITY'])
    endpoint.searchParams.append('category', c)
  if (apiKey) endpoint.searchParams.set('key', apiKey)

  const ctl = new AbortController()
  const timer = setTimeout(() => {
    ctl.abort()
  }, 75_000)
  try {
    const res = await fetch(endpoint, { signal: ctl.signal })
    if (!res.ok) return null
    const parsed = psiSchema.safeParse(await res.json())
    if (!parsed.success) {
      logCaught('[site-check] PageSpeed response did not match the schema', parsed.error)
      return null
    }
    const lhr = parsed.data.lighthouseResult
    if (!lhr?.categories) return null
    const pct = (id: string) => {
      const category = lhr.categories?.[id]
      const score =
        typeof category === 'object' && category !== null && 'score' in category
          ? category.score
          : undefined
      return typeof score === 'number' ? Math.round(score * 100) : undefined
    }
    const ms = (id: string) => {
      const audit = lhr.audits?.[id]
      if (typeof audit !== 'object' || audit === null || !('numericValue' in audit))
        return undefined
      return typeof audit.numericValue === 'number' ? audit.numericValue : undefined
    }
    return {
      performance: pct('performance'),
      seo: pct('seo'),
      accessibility: pct('accessibility'),
      lcpMs: ms('largest-contentful-paint'),
      fcpMs: ms('first-contentful-paint'),
      tbtMs: ms('total-blocking-time'),
    }
  } catch {
    // The thrown message includes the request URL, which carries the PSI key.
    console.error('[site-check] psi_fetch_failed')
    return null
  } finally {
    clearTimeout(timer)
  }
}

// ---- grading + composition (pure) ------------------------------------------

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))

/** Tags that may simply not have arrived get the benefit of the doubt. */
function gradableHtml({ html, htmlIncomplete }: SiteProbe) {
  const assume = htmlIncomplete === true
  return {
    title: assume || Boolean(html.title),
    viewport: assume || html.viewport,
    metaDescription: assume || html.metaDescription,
    lang: assume || html.lang,
    copyrightYear: html.copyrightYear,
    wordpress: html.wordpress,
  }
}

export function deriveGrades(probe: SiteProbe, psi: PsiResult | null, now = new Date()) {
  const { headers: hd } = probe
  const html = gradableHtml(probe)

  let veiligheid = 20 // reachable over https at all
  if (!probe.httpNotUpgraded) veiligheid += 25
  if (hd.hsts) veiligheid += 20
  if (hd.csp) veiligheid += 15
  if (hd.xfo) veiligheid += 10
  if (hd.nosniff) veiligheid += 5
  if (hd.referrerPolicy) veiligheid += 5

  let moderniteit = 40
  if (html.viewport) moderniteit += 20
  if (html.lang) moderniteit += 10
  const yearsStale = html.copyrightYear ? now.getFullYear() - html.copyrightYear : 0
  if (html.copyrightYear && yearsStale <= 1) moderniteit += 20
  else if (!probe.htmlIncomplete && yearsStale >= 3) moderniteit -= 10 * Math.min(4, yearsStale - 2)
  if (html.wordpress) moderniteit -= 10
  if (hd.csp || hd.hsts) moderniteit += 10

  // Speed: PSI when available, else a TTFB heuristic (coarse but honest).
  const snelheid =
    psi?.performance ??
    (probe.ttfbMs === undefined
      ? 50
      : probe.ttfbMs < 400
        ? 80
        : probe.ttfbMs < 1000
          ? 65
          : probe.ttfbMs < 2500
            ? 45
            : 25)

  const mobiel = html.viewport
    ? clamp(60 + (psi?.performance ?? 60) * 0.4)
    : clamp(10 + (psi?.performance ?? 0) * 0.1)

  const vindbaarheid =
    psi?.seo ??
    clamp(
      30 +
        (html.title ? 25 : 0) +
        (html.metaDescription ? 25 : 0) +
        (html.lang ? 10 : 0) +
        (html.viewport ? 10 : 0),
    )

  return {
    moderniteit: clamp(moderniteit),
    snelheid: clamp(snelheid),
    mobiel,
    vindbaarheid,
    veiligheid: clamp(veiligheid),
  }
}

const fmtSec = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`

/** Compose the Dutch findings, worst signals first, max 5 (datacontract). */
export function composeFindings(
  probe: SiteProbe,
  psi: PsiResult | null,
  now = new Date(),
): string[] {
  const findings: Array<{ weight: number; text: string }> = []
  const add = (weight: number, text: string) => findings.push({ weight, text })

  if (!probe.reachable) {
    return [
      'de site was tijdens onze controle niet bereikbaar via https, en dat kost u élke bezoeker',
    ]
  }

  const { headers: hd, html } = probe
  if (probe.httpNotUpgraded)
    add(
      95,
      'de site is ook bereikbaar via onbeveiligd http://, bezoekers worden niet naar https doorgestuurd',
    )
  const htmlKnown = !probe.htmlIncomplete
  if (htmlKnown && !html.viewport)
    add(
      90,
      'geen mobiele weergave, terwijl meer dan de helft van uw bezoekers op een telefoon kijkt',
    )
  const yearsStale = html.copyrightYear ? now.getFullYear() - html.copyrightYear : 0
  if (htmlKnown && html.copyrightYear && yearsStale >= 2)
    add(
      80,
      `het copyrightjaar staat al ${yearsStale} jaar vast op ${html.copyrightYear}. Dat wekt de indruk dat er niemand meer naar de site omkijkt`,
    )
  if (psi?.fcpMs && psi.fcpMs > 3000)
    add(75, `bezoekers kijken ${fmtSec(psi.fcpMs)} naar een leeg scherm voordat er iets verschijnt`)
  if (psi?.lcpMs && psi.lcpMs > 2500)
    add(
      70,
      `het belangrijkste beeld is pas na ${fmtSec(psi.lcpMs)} zichtbaar. Google rekent alles boven 2,5 s als traag`,
    )
  if (!psi && probe.ttfbMs !== undefined && probe.ttfbMs > 1000)
    add(70, `de server doet er ${fmtSec(probe.ttfbMs)} over voordat de pagina begint te laden`)
  if (!hd.hsts && !probe.httpNotUpgraded)
    add(
      45,
      'de browserbeveiliging (HSTS) ontbreekt, waardoor verbindingen bij een eerste bezoek te onderscheppen zijn',
    )
  if (htmlKnown && !html.metaDescription)
    add(40, 'er is geen meta-omschrijving. Google verzint dan zelf de tekst onder uw zoekresultaat')
  if (htmlKnown && !html.title)
    add(40, 'de pagina heeft geen titel, en dat schaadt de vindbaarheid direct')
  if (html.wordpress && html.generator)
    add(
      35,
      `de site draait op ${html.generator}. Verouderde WordPress-installaties zijn het grootste inbraakrisico voor MKB-sites`,
    )
  if (psi?.tbtMs && psi.tbtMs > 300)
    add(
      30,
      `scriptwerk blokkeert de pagina ${Math.round(psi.tbtMs)} ms tijdens het laden op mobiel`,
    )

  const unobserved = htmlKnown
    ? []
    : [
        !html.title && 'titel',
        !html.viewport && 'mobiele weergave',
        !html.metaDescription && 'meta-omschrijving',
      ].filter((label): label is string => Boolean(label))
  if (!htmlKnown)
    add(
      50,
      unobserved.length
        ? `de homepage laadde niet volledig tijdens de controle, dus ${unobserved.join(', ')} konden we niet beoordelen`
        : 'de homepage laadde niet volledig tijdens de controle, dus niet alles op de pagina kon worden beoordeeld',
    )

  if (findings.length === 0)
    add(
      10,
      'de technische basis staat er goed bij. De winst zit in de puntjes op de i (snelheid, vindbaarheid, conversie)',
    )

  return findings
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map((f) => f.text)
}

export function composePitch(grades: Scorecard['grades'], probe: SiteProbe): string {
  const worst = Object.entries(grades).sort((a, b) => a[1] - b[1])[0]
  const labels: Record<string, string> = {
    moderniteit: 'een verouderde uitstraling',
    snelheid: 'een trage laadtijd',
    mobiel: 'de mobiele weergave',
    vindbaarheid: 'de vindbaarheid in Google',
    veiligheid: 'de beveiliging',
  }
  if (!probe.reachable) return 'We konden de site niet bereiken. Juist dan is een gesprek zinvol.'
  if (worst[1] >= 65)
    return 'De site staat er technisch goed bij. In een korte kennismaking kijken we graag mee waar nog winst zit.'
  return `Het grootste verbeterpunt is ${labels[worst[0]]}. In een gratis kennismaking laten we zien hoe wij dat oplossen.`
}

// ---- pipeline --------------------------------------------------------------

export type CheckRunStatus = {
  state: 'running' | 'done' | 'error'
  /** Current step, for the progress UI. */
  step: 'probe' | 'psi' | 'compose' | 'done'
  token: string
  startedAt: string
  message?: string
  preview?: CheckDetectedSignals
}

const runStatusSchema = z.object({
  state: z.enum(['running', 'done', 'error']),
  step: z.enum(['probe', 'psi', 'compose', 'done']),
  token: z.string(),
  startedAt: z.string(),
  message: z.string().optional(),
  preview: checkDetectedSignalsSchema.optional(),
})

export function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('')
}

const STATUS_KEY = (token: string) => `${token}/status.json`

export async function readRunStatus(
  bucket: R2Bucket,
  token: string,
): Promise<CheckRunStatus | null> {
  const obj = await bucket.get(STATUS_KEY(token))
  if (!obj) return null
  try {
    const parsed = runStatusSchema.safeParse(await obj.json())
    if (!parsed.success) {
      logCaught('[site-check] status.json did not match the schema', parsed.error)
      return null
    }
    return parsed.data
  } catch (err) {
    logCaught('[site-check] status.json was not JSON', err)
    return null
  }
}

/**
 * Run the full check and publish the scorecard. Designed to run inside
 * ctx.waitUntil — never throws; failures land in status.json for the poller.
 */
export async function runSiteCheck(opts: {
  bucket: R2Bucket
  token: string
  url: URL
  psiApiKey?: string
  now?: () => Date
}): Promise<void> {
  const { bucket, token, url } = opts
  const now = opts.now ?? (() => new Date())
  const startedAt = now().toISOString()
  const setStatus = (
    state: CheckRunStatus['state'],
    step: CheckRunStatus['step'],
    message?: string,
    preview?: CheckDetectedSignals,
  ) =>
    bucket.put(
      STATUS_KEY(token),
      JSON.stringify({ state, step, token, startedAt, message, preview } satisfies CheckRunStatus),
      { httpMetadata: { contentType: 'application/json' } },
    )

  try {
    await setStatus('running', 'probe')
    const probe = await probeSite(url)

    await setStatus('running', 'psi')
    const psi = probe.reachable ? await fetchPsi(probe.finalUrl ?? url.href, opts.psiApiKey) : null

    await setStatus('running', 'compose')
    const grades = deriveGrades(probe, psi, now())
    const scorecard: Scorecard = {
      version: 1,
      token,
      domain: siteDomainFromHostname(url.hostname),
      businessName:
        probe.html.siteName ||
        // Split only on a separator with surrounding space, so hyphenated names
        // ("e-invoicing for everyone") survive.
        probe.html.title?.split(/\s+[|–—-]\s+/)[0].trim() ||
        siteDomainFromHostname(url.hostname),
      grades,
      findings: composeFindings(probe, psi, now()),
      pitch: composePitch(grades, probe),
      createdAt: startedAt,
      expiresAt: new Date(now().getTime() + 90 * 24 * 3600 * 1000).toISOString(),
    }
    await bucket.put(`${token}/scorecard.json`, JSON.stringify(scorecard), {
      httpMetadata: { contentType: 'application/json' },
    })
    const preview: CheckDetectedSignals = {
      domain: scorecard.domain,
      businessName: scorecard.businessName,
      ...(probe.html.title ? { title: probe.html.title } : {}),
      reachable: probe.reachable,
      httpsUpgraded: probe.reachable && probe.httpRedirectConfirmed === true,
      httpNotUpgraded: probe.httpNotUpgraded,
      ...(probe.htmlIncomplete ? { htmlIncomplete: true } : {}),
      hasViewport: probe.html.viewport,
      hasMetaDescription: probe.html.metaDescription,
      hasTitle: Boolean(probe.html.title),
      hasHsts: probe.headers.hsts,
      hasCsp: probe.headers.csp,
      wordpress: probe.html.wordpress,
      ...(probe.ttfbMs !== undefined ? { ttfbMs: probe.ttfbMs } : {}),
      grades,
      findings: scorecard.findings,
    }
    await setStatus('done', 'done', undefined, preview)
  } catch (err) {
    await setStatus('error', 'compose', err instanceof Error ? err.message : String(err)).catch(
      (statusErr: unknown) => {
        logCaught('[site-check] could not persist error status', statusErr)
      },
    )
  }
}
