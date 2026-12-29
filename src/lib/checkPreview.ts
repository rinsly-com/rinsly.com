import { z } from 'zod'

// Zod v4's JIT probe calls Function("") when the module loads. A CSP without
// 'unsafe-eval' reports that as a violation even though Zod catches the throw.
z.config({ jitless: true })

export type CheckPreviewLocale = 'nl' | 'en'

export type CheckGradeKey = 'moderniteit' | 'snelheid' | 'mobiel' | 'vindbaarheid' | 'veiligheid'

export type NormalizedSiteUrl = {
  href: string
  origin: string
  hostname: string
  domain: string
}

export const checkDetectedSignalsSchema = z.object({
  domain: z.string(),
  businessName: z.string(),
  title: z.string().optional(),
  reachable: z.boolean(),
  httpsUpgraded: z.boolean(),
  hasViewport: z.boolean(),
  hasMetaDescription: z.boolean(),
  hasTitle: z.boolean(),
  htmlIncomplete: z.boolean().optional(),
  hasHsts: z.boolean(),
  hasCsp: z.boolean(),
  wordpress: z.boolean(),
  httpNotUpgraded: z.boolean().optional(),
  ttfbMs: z.number().nonnegative().optional(),
  grades: z.object({
    moderniteit: z.number(),
    snelheid: z.number(),
    mobiel: z.number(),
    vindbaarheid: z.number(),
    veiligheid: z.number(),
  }),
  findings: z.array(z.string()).max(5),
})

export type CheckDetectedSignals = z.infer<typeof checkDetectedSignalsSchema>

export type PreviewImprovement = {
  id: 'reachable' | 'incomplete' | 'https' | 'mobile' | 'speed' | 'headers' | 'seo' | 'cms'
  category: string
  currentStatus: string
  rinslySolution: string
  severity: 'issue' | 'good'
}

export type PlatformFeature = {
  id: 'edge' | 'cms' | 'backups' | 'staging'
  title: string
  detail: string
}

export type PreviewAccentVariant = 'accent' | 'slate' | 'warm'

export type CheckPreviewModel = {
  domain: string
  displayUrl: string
  brandName: string
  detectedTitle?: string
  isPlaceholder: boolean
  hasRealCheckData: boolean
  accentVariant: PreviewAccentVariant
  grades: Record<CheckGradeKey, number> | null
  findings: string[]
  improvements: PreviewImprovement[]
  platformFeatures: PlatformFeature[]
}

const UNSAFE_INPUT_CHARS = /[\s<>'"`\u0000-\u001f\u007f]/
const EXPLICIT_SCHEME = /^[a-z][a-z0-9+.-]*:/i
const HTTP_SCHEME = /^https?:\/\//i
const PUBLIC_HOST_CHARS = /^[a-z0-9.-]+$/
const BARE_HOST_WITH_PORT = /^[^/:?#]+:(\d+)(?:[/?#]|$)/
// Without a public-suffix list, "www." is only dropped when what remains is not
// itself a common second-level suffix such as co.uk or com.au.
const SECOND_LEVEL_SUFFIX = /^(?:co|com|org|net|gov|edu|ac|or|ne|go)\.[a-z]{2}$/

export function siteDomainFromHostname(hostname: string): string {
  const host = hostname.toLowerCase()
  if (!host.startsWith('www.')) return host
  const rest = host.slice(4)
  if (!rest.includes('.') || SECOND_LEVEL_SUFFIX.test(rest)) return host
  return rest
}

function isPrivateOrLocalHost(host: string): boolean {
  if (!host.includes('.') || host.startsWith('.') || host.endsWith('.') || host.includes('..')) {
    return true
  }
  if (!PUBLIC_HOST_CHARS.test(host)) return true
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return true
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) return true
  if (
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host.endsWith('.home.arpa')
  ) {
    return true
  }
  return false
}

export function normalizePublicSiteUrl(value: string): NormalizedSiteUrl | null {
  const trimmed = value.trim()
  if (!trimmed || UNSAFE_INPUT_CHARS.test(trimmed)) return null

  const hasScheme = EXPLICIT_SCHEME.test(trimmed) && !BARE_HOST_WITH_PORT.test(trimmed)
  if (hasScheme && !HTTP_SCHEME.test(trimmed)) return null

  const barePort = hasScheme ? undefined : BARE_HOST_WITH_PORT.exec(trimmed)?.[1]
  // A bare default port carries no scheme information, so drop it and probe
  // https first; the check itself reports whether plain http upgrades.
  const bareDefaultPort = barePort === '80' || barePort === '443'
  const candidate = hasScheme
    ? trimmed
    : `https://${bareDefaultPort ? trimmed.replace(/^([^/:?#]+):\d+/, '$1') : trimmed}`
  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return null
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  // URL drops a port that matches its scheme's default, so any port left here
  // either is not 80/443 or pairs 80/443 with the other scheme (https on :80).
  if (url.port) return null

  const hostname = url.hostname.toLowerCase()
  if (isPrivateOrLocalHost(hostname)) return null

  const domain = siteDomainFromHostname(hostname)

  return {
    href: url.href,
    origin: url.origin,
    hostname,
    domain,
  }
}

function sanitizeLabel(value: string | undefined, maxLength = 60): string | undefined {
  if (!value) return undefined
  const cleaned = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return undefined
  return cleaned.slice(0, maxLength)
}

export function deriveBrandName(domain: string, detectedBusinessName?: string): string {
  const sanitized = sanitizeLabel(detectedBusinessName)
  if (sanitized) return sanitized

  const labels = domain.split('.')
  const primary = labels[0] === 'www' && labels.length > 2 ? labels[1] : labels[0]
  const words = primary
    .split(/[-_]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))

  return words.length > 0 ? words.join(' ') : domain
}

function deterministicVariant(domain: string): PreviewAccentVariant {
  const variants: readonly PreviewAccentVariant[] = ['accent', 'slate', 'warm']
  let hash = 0
  for (let i = 0; i < domain.length; i += 1) {
    hash = (hash * 31 + domain.charCodeAt(i)) >>> 0
  }
  return variants[hash % variants.length]
}

const PLATFORM_FEATURES: Record<CheckPreviewLocale, PlatformFeature[]> = {
  nl: [
    {
      id: 'edge',
      title: 'Snelle statische edge-levering',
      detail: 'Uw pagina’s worden wereldwijd dichtbij bezoekers uitgeleverd zonder trage database-queries.',
    },
    {
      id: 'cms',
      title: 'Schoon visueel CMS',
      detail: 'Pas zelf teksten en afbeeldingen aan zonder kwetsbare plug-ins of onderhoudszorgen.',
    },
    {
      id: 'backups',
      title: 'Nachtelijke back-ups + point-in-time restore',
      detail: 'Elke nacht een automatische back-up met herstel naar een eerder moment wanneer dat nodig is.',
    },
    {
      id: 'staging',
      title: 'Eigen staging-subdomein (vanaf Care)',
      detail: 'U bekijkt en keurt wijzigingen eerst rustig goed op een aparte testomgeving voordat iets live gaat.',
    },
  ],
  en: [
    {
      id: 'edge',
      title: 'Fast static edge delivery',
      detail: 'Your pages are served close to visitors from the edge without slow origin round-trips.',
    },
    {
      id: 'cms',
      title: 'Clean visual CMS',
      detail: 'Update copy and images yourself without fragile plug-ins or ongoing maintenance overhead.',
    },
    {
      id: 'backups',
      title: 'Nightly backups + point-in-time restore',
      detail: 'Automated nightly backups with point-in-time restore whenever you need to roll back safely.',
    },
    {
      id: 'staging',
      title: 'Dedicated staging subdomain (from Care)',
      detail: 'Review and approve every update on a private staging subdomain before anything goes live.',
    },
  ],
}

type HttpsStatus = 'redirects' | 'not-upgraded' | 'unconfirmed'

function httpsStatusOf(detected: CheckDetectedSignals): HttpsStatus {
  if (detected.httpsUpgraded) return 'redirects'
  // Payloads from before httpNotUpgraded existed only knew "not confirmed".
  if (detected.httpNotUpgraded === false) return 'unconfirmed'
  return 'not-upgraded'
}

const HTTPS_STATUS_TEXT: Record<HttpsStatus, Record<CheckPreviewLocale, string>> = {
  redirects: {
    en: 'HTTP traffic redirects to HTTPS',
    nl: 'HTTP-verkeer wordt netjes doorgestuurd naar HTTPS',
  },
  'not-upgraded': {
    en: 'Unencrypted HTTP access detected without HTTPS redirect',
    nl: 'Onbeveiligde HTTP-toegang gedetecteerd zonder HTTPS-doorverwijzing',
  },
  unconfirmed: {
    en: 'HTTPS works; plain HTTP did not answer, so no redirect could be confirmed',
    nl: 'HTTPS werkt; gewone HTTP gaf geen antwoord, dus een doorverwijzing is niet bevestigd',
  },
}

function buildImprovements(
  detected: CheckDetectedSignals,
  locale: CheckPreviewLocale,
): PreviewImprovement[] {
  const isEn = locale === 'en'
  const items: PreviewImprovement[] = []

  if (!detected.reachable) {
    items.push({
      id: 'reachable',
      category: isEn ? 'Availability' : 'Bereikbaarheid',
      currentStatus: isEn
        ? 'Site could not be reached over HTTPS during the scan'
        : 'Site was tijdens de controle niet bereikbaar via HTTPS',
      rinslySolution: isEn
        ? 'Edge-hosted static delivery with automatic TLS certificate renewal'
        : 'Statische edge-hosting met automatische HTTPS-certificaten',
      severity: 'issue',
    })
    return items
  }

  if (detected.htmlIncomplete) {
    items.push({
      id: 'incomplete',
      category: isEn ? 'Scan coverage' : 'Volledigheid controle',
      currentStatus: isEn
        ? 'The homepage did not load fully during the scan, so not every page signal could be checked'
        : 'De homepage laadde niet volledig tijdens de controle, dus niet alles op de pagina kon worden beoordeeld',
      rinslySolution: isEn
        ? 'Fast static edge delivery that serves the full page quickly'
        : 'Snelle statische edge-levering die de volledige pagina direct uitlevert',
      severity: 'issue',
    })
  }

  const httpsStatus = httpsStatusOf(detected)
  items.push({
    id: 'https',
    category: 'HTTPS',
    currentStatus: HTTPS_STATUS_TEXT[httpsStatus][locale],
    rinslySolution: isEn
      ? 'Forced HTTPS redirect with HSTS at the edge'
      : 'Verplichte HTTPS-doorverwijzing met HSTS op de edge',
    severity: httpsStatus === 'not-upgraded' ? 'issue' : 'good',
  })

  if (detected.hasViewport || !detected.htmlIncomplete) items.push({
    id: 'mobile',
    category: isEn ? 'Mobile layout' : 'Mobiele weergave',
    currentStatus: detected.hasViewport
      ? isEn
        ? 'Mobile viewport tag detected'
        : 'Mobiele viewport-tag aanwezig'
      : isEn
        ? 'No mobile viewport tag detected'
        : 'Geen mobiele viewport-tag gevonden',
    rinslySolution: isEn
      ? 'Responsive design built and verified for mobile and desktop'
      : 'Responsief ontwerp gebouwd en getest voor mobiel en desktop',
    severity: detected.hasViewport ? 'good' : 'issue',
  })

  if (detected.ttfbMs !== undefined) {
    const slow = detected.ttfbMs >= 800
    items.push({
      id: 'speed',
      category: isEn ? 'Server response' : 'Responstijd',
      currentStatus: isEn
        ? `Measured initial response time: ${detected.ttfbMs} ms`
        : `Gemeten eerste responstijd: ${detected.ttfbMs} ms`,
      rinslySolution: isEn
        ? 'Fast static edge delivery without slow server rendering'
        : 'Snelle statische edge-levering zonder trage serveropbouw',
      severity: slow ? 'issue' : 'good',
    })
  }

  const missingHeaders = [!detected.hasHsts && 'HSTS', !detected.hasCsp && 'CSP'].filter(
    (value): value is string => Boolean(value),
  )
  items.push({
    id: 'headers',
    category: isEn ? 'Security headers' : 'Beveiligingsheaders',
    currentStatus:
      missingHeaders.length === 0
        ? isEn
          ? 'HSTS and CSP headers detected'
          : 'HSTS- en CSP-headers gedetecteerd'
        : isEn
          ? `Missing headers detected: ${missingHeaders.join(', ')}`
          : `Ontbrekende headers gedetecteerd: ${missingHeaders.join(', ')}`,
    rinslySolution: isEn
      ? 'Managed security headers (HSTS, CSP, X-Frame-Options) by default'
      : 'Standaard beveiligingsheaders (HSTS, CSP, X-Frame-Options)',
    severity: missingHeaders.length === 0 ? 'good' : 'issue',
  })

  if (!detected.htmlIncomplete && (!detected.hasMetaDescription || !detected.hasTitle)) {
    const missingMeta = [
      !detected.hasTitle && (isEn ? 'page title' : 'paginatitel'),
      !detected.hasMetaDescription && (isEn ? 'meta description' : 'meta-omschrijving'),
    ].filter((value): value is string => Boolean(value))

    items.push({
      id: 'seo',
      category: isEn ? 'Search metadata' : 'Zoekmetadata',
      currentStatus: isEn
        ? `Missing in HTML: ${missingMeta.join(' & ')}`
        : `Ontbreekt in HTML: ${missingMeta.join(' en ')}`,
      rinslySolution: isEn
        ? 'Structured titles and descriptions editable in the visual CMS'
        : 'Gestructureerde titels en omschrijvingen direct aanpasbaar in het CMS',
      severity: 'issue',
    })
  }

  if (detected.wordpress) {
    items.push({
      id: 'cms',
      category: isEn ? 'Platform & maintenance' : 'Platform & onderhoud',
      currentStatus: isEn
        ? 'WordPress installation detected'
        : 'WordPress-installatie gedetecteerd',
      rinslySolution: isEn
        ? 'Clean visual CMS with nightly backups + point-in-time restore'
        : 'Schoon visueel CMS met nachtelijke back-ups + point-in-time restore',
      severity: 'issue',
    })
  }

  return items
}

// The server composes findings in Dutch only; English visitors get the issue
// lines of the localized comparison instead.
function localizedFindings(
  detected: CheckDetectedSignals,
  improvements: PreviewImprovement[],
  locale: CheckPreviewLocale,
): string[] {
  if (locale === 'nl') return detected.findings
  return improvements
    .filter((item) => item.severity === 'issue')
    .map((item) => item.currentStatus)
    .slice(0, 5)
}

export function buildCheckPreviewModel({
  normalizedUrl,
  detected,
  locale,
}: {
  normalizedUrl: NormalizedSiteUrl | null
  detected?: CheckDetectedSignals | null
  locale: CheckPreviewLocale
}): CheckPreviewModel {
  const placeholderDomain = locale === 'en' ? 'yourcompany.com' : 'uwbedrijf.nl'
  const domain = detected?.domain || normalizedUrl?.domain || placeholderDomain
  const isPlaceholder = !detected && !normalizedUrl
  const brandName = deriveBrandName(domain, detected?.businessName)
  const improvements = detected ? buildImprovements(detected, locale) : []
  const measured = detected?.reachable ? detected : null

  return {
    domain,
    displayUrl: `https://${domain}`,
    brandName,
    detectedTitle: sanitizeLabel(detected?.title, 90),
    isPlaceholder,
    hasRealCheckData: Boolean(detected),
    accentVariant: deterministicVariant(domain),
    grades: measured ? measured.grades : null,
    findings: detected ? localizedFindings(detected, improvements, locale) : [],
    improvements,
    platformFeatures: PLATFORM_FEATURES[locale],
  }
}
