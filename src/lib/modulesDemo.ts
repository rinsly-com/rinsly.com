export type ModulesLocale = 'nl' | 'en'

export function resolveModulesLocale(locale: string): ModulesLocale {
  return locale === 'en' ? 'en' : 'nl'
}

export type BookingProvider = 'cal' | 'calendly' | 'other-https'
export type BookingRenderMode = 'direct-handoff' | 'sandboxed-preview'

export type BookingUrlValidation =
  | {
      kind: 'valid'
      normalizedUrl: string
      provider: BookingProvider
      host: string
    }
  | {
      kind: 'invalid'
      reason: 'empty' | 'malformed' | 'unsafe-protocol' | 'missing-host'
    }

const UNSAFE_PROTOCOL_PREFIX = /^[a-z][a-z0-9+.-]*:/i

function hasCredentials(url: URL): boolean {
  return url.username !== '' || url.password !== ''
}

function classifyBookingHost(host: string): BookingProvider {
  if (host === 'cal.com' || host.endsWith('.cal.com')) return 'cal'
  if (host === 'calendly.com' || host.endsWith('.calendly.com')) return 'calendly'
  return 'other-https'
}

export function validateBookingUrl(raw: string): BookingUrlValidation {
  const trimmed = raw.trim()
  if (trimmed === '') return { kind: 'invalid', reason: 'empty' }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    if (UNSAFE_PROTOCOL_PREFIX.test(trimmed) && !trimmed.toLowerCase().startsWith('https://')) {
      return { kind: 'invalid', reason: 'unsafe-protocol' }
    }
    return { kind: 'invalid', reason: 'malformed' }
  }

  if (parsed.protocol !== 'https:') {
    return { kind: 'invalid', reason: 'unsafe-protocol' }
  }

  if (hasCredentials(parsed)) {
    return { kind: 'invalid', reason: 'malformed' }
  }

  const host = parsed.hostname.toLowerCase()
  if (host === '' || !host.includes('.')) {
    return { kind: 'invalid', reason: 'missing-host' }
  }

  return {
    kind: 'valid',
    normalizedUrl: parsed.toString(),
    provider: classifyBookingHost(host),
    host,
  }
}

export type QuoteStep = 1 | 2 | 3
export type QuoteScope = 'one-pager' | 'company-site' | 'custom-app'

export interface QuoteInput {
  scope: QuoteScope
  extraPages: number
  monthlyVisitors: number
  multilingual: boolean
  bookingModule: boolean
  analyticsSetup: boolean
}

export interface QuoteSummary {
  oneTimeMin: number
  oneTimeMax: number
  monthlyCare: number
  estimatedMonthlyLeads: number
  estimatedTimelineWeeks: number
  extraPagesClamped: number
  monthlyVisitorsClamped: number
}

const SCOPE_BASE: Record<
  QuoteScope,
  { min: number; max: number; monthlyCare: number; weeks: number }
> = {
  'one-pager': { min: 1450, max: 1950, monthlyCare: 49, weeks: 2 },
  'company-site': { min: 3200, max: 4600, monthlyCare: 89, weeks: 4 },
  'custom-app': { min: 6500, max: 9500, monthlyCare: 149, weeks: 6 },
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  const rounded = Math.round(value)
  if (rounded < min) return min
  if (rounded > max) return max
  return rounded
}

export function calculateQuoteSummary(input: QuoteInput): QuoteSummary {
  const base = SCOPE_BASE[input.scope]
  const extraPagesClamped = clampInt(input.extraPages, 0, 20)
  const monthlyVisitorsClamped = clampInt(input.monthlyVisitors, 100, 100000)

  const pagesCost = extraPagesClamped * 180
  const multilingualCost = input.multilingual ? 550 : 0
  const bookingCost = input.bookingModule ? 350 : 0
  const analyticsCost = input.analyticsSetup ? 220 : 0

  const addOns = pagesCost + multilingualCost + bookingCost + analyticsCost
  const oneTimeMin = base.min + addOns
  const oneTimeMax = base.max + Math.round(addOns * 1.15)
  const monthlyCare = base.monthlyCare + (input.multilingual ? 15 : 0)

  const conversionRate = 0.018 + (input.bookingModule ? 0.006 : 0) + (input.analyticsSetup ? 0.002 : 0)
  const estimatedMonthlyLeads = Math.max(1, Math.round(monthlyVisitorsClamped * conversionRate))

  const estimatedTimelineWeeks =
    base.weeks + (extraPagesClamped >= 8 ? 1 : 0) + (input.multilingual ? 1 : 0)

  return {
    oneTimeMin,
    oneTimeMax,
    monthlyCare,
    estimatedMonthlyLeads,
    estimatedTimelineWeeks,
    extraPagesClamped,
    monthlyVisitorsClamped,
  }
}

export function formatEur(amount: number, locale: ModulesLocale): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0
  return new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(safeAmount)
}

export function formatNumber(amount: number, locale: ModulesLocale): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0
  return new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-GB').format(safeAmount)
}

export type PaymentProvider = 'stripe' | 'mollie' | 'shopify'

export type PaymentUrlValidation =
  | {
      kind: 'valid'
      provider: PaymentProvider
      host: string
      normalizedUrl: string
    }
  | {
      kind: 'invalid'
      reason: 'empty' | 'malformed' | 'unsafe-protocol' | 'host-not-allowed'
    }

const SHOPIFY_SUBDOMAIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?.myshopify.com$/

function matchAllowedPaymentHost(host: string): PaymentProvider | null {
  if (host === 'buy.stripe.com') return 'stripe'
  if (host === 'payment-link.mollie.com') return 'mollie'
  if (SHOPIFY_SUBDOMAIN_PATTERN.test(host)) return 'shopify'
  return null
}

export function validatePaymentLinkUrl(raw: string): PaymentUrlValidation {
  const trimmed = raw.trim()
  if (trimmed === '') return { kind: 'invalid', reason: 'empty' }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    if (UNSAFE_PROTOCOL_PREFIX.test(trimmed) && !trimmed.toLowerCase().startsWith('https://')) {
      return { kind: 'invalid', reason: 'unsafe-protocol' }
    }
    return { kind: 'invalid', reason: 'malformed' }
  }

  if (parsed.protocol !== 'https:') {
    return { kind: 'invalid', reason: 'unsafe-protocol' }
  }

  if (hasCredentials(parsed)) {
    return { kind: 'invalid', reason: 'malformed' }
  }

  const host = parsed.hostname.toLowerCase()
  const provider = matchAllowedPaymentHost(host)
  if (provider === null) {
    return { kind: 'invalid', reason: 'host-not-allowed' }
  }

  return {
    kind: 'valid',
    provider,
    host,
    normalizedUrl: parsed.toString(),
  }
}

export type ConsentState = 'denied' | 'granted'

export interface ConsentTelemetry {
  state: ConsentState
  externalRequests: number
  thirdPartyCookies: number
  hubspotLoaded: boolean
}

export function resolveConsentTelemetry(state: ConsentState): ConsentTelemetry {
  if (state === 'granted') {
    return {
      state: 'granted',
      externalRequests: 1,
      thirdPartyCookies: 0,
      hubspotLoaded: true,
    }
  }
  return {
    state: 'denied',
    externalRequests: 0,
    thirdPartyCookies: 0,
    hubspotLoaded: false,
  }
}
