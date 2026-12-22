import type { Locale } from '@rinsly-com/site-core'

export type DesignMode = 'figma' | 'partner'
export type BuildPaymentMode = 'paid' | 'contract36'
export type PlanTierKey = 'onepager' | 'care' | 'growth' | 'custom'
export type ConfiguredTierKey = Exclude<PlanTierKey, 'custom'>

export type UpfrontTotal =
  | { readonly kind: 'zero' }
  | { readonly kind: 'from'; readonly cents: number }
  | { readonly kind: 'range'; readonly minCents: number; readonly maxCents: number }

export type PriceEstimate =
  | { readonly kind: 'custom' }
  | {
      readonly kind: 'configured'
      readonly tier: ConfiguredTierKey
      readonly hostingMonthlyCents: number
      readonly hostingYearlyCents: number
      readonly buildUpfrontCents: number
      readonly partnerDesignRangeCents: readonly [min: number, max: number] | null
      readonly upfrontTotal: UpfrontTotal
      readonly contractMonths: 1 | 36
    }

export interface ConfiguratorSelection {
  readonly tier: PlanTierKey
  readonly designMode: DesignMode
  readonly buildPaymentMode: BuildPaymentMode
}

export interface ParsedConfiguratorParams {
  readonly tier: PlanTierKey | null
  readonly designMode: DesignMode | null
  readonly buildPaymentMode: BuildPaymentMode | null
}

export const PAID_BUILD_BASE_CENTS = 250000

const TIER_SPEC: Record<
  ConfiguredTierKey,
  {
    readonly hostingMonthlyCents: number
    readonly partnerDesignRangeCents: readonly [min: number, max: number]
  }
> = {
  onepager: { hostingMonthlyCents: 1995, partnerDesignRangeCents: [125000, 200000] },
  care: { hostingMonthlyCents: 3995, partnerDesignRangeCents: [150000, 300000] },
  growth: { hostingMonthlyCents: 9995, partnerDesignRangeCents: [200000, 400000] },
}

export function resolvePlanTierKey(title: string | null | undefined, hasPrice: boolean): PlanTierKey {
  if (!hasPrice) return 'custom'
  const normalized = (title ?? '').trim().toLowerCase()
  if (normalized.includes('one-pager') || normalized.includes('onepager')) return 'onepager'
  if (normalized === 'care') return 'care'
  if (normalized === 'growth') return 'growth'
  return 'custom'
}

export function calculateConfiguratorEstimate({
  tier,
  designMode,
  buildPaymentMode,
}: ConfiguratorSelection): PriceEstimate {
  if (tier === 'custom') return { kind: 'custom' }

  const spec = TIER_SPEC[tier]
  const hostingMonthlyCents = spec.hostingMonthlyCents
  const hostingYearlyCents = hostingMonthlyCents * 11
  const buildUpfrontCents = buildPaymentMode === 'contract36' ? 0 : PAID_BUILD_BASE_CENTS
  const contractMonths = buildPaymentMode === 'contract36' ? 36 : 1

  if (designMode === 'partner') {
    const [designMin, designMax] = spec.partnerDesignRangeCents
    return {
      kind: 'configured',
      tier,
      hostingMonthlyCents,
      hostingYearlyCents,
      buildUpfrontCents,
      partnerDesignRangeCents: spec.partnerDesignRangeCents,
      upfrontTotal: {
        kind: 'range',
        minCents: buildUpfrontCents + designMin,
        maxCents: buildUpfrontCents + designMax,
      },
      contractMonths,
    }
  }

  return {
    kind: 'configured',
    tier,
    hostingMonthlyCents,
    hostingYearlyCents,
    buildUpfrontCents,
    partnerDesignRangeCents: null,
    upfrontTotal:
      buildUpfrontCents === 0 ? { kind: 'zero' } : { kind: 'from', cents: buildUpfrontCents },
    contractMonths,
  }
}

export function formatEuroWhole(cents: number, locale: Locale): string {
  const euros = Math.round(cents / 100)
  const formatted = new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-IE', {
    maximumFractionDigits: 0,
  }).format(euros)
  return `€${formatted}`
}

export function formatEuroCents(cents: number, locale: Locale): string {
  const euros = cents / 100
  const formatted = new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-IE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(euros)
  return `€${formatted}`
}

export function formatEuroRange(
  range: readonly [min: number, max: number],
  locale: Locale,
): string {
  return `${formatEuroWhole(range[0], locale)} – ${formatEuroWhole(range[1], locale)}`
}

export function buildConfiguratorHref(baseHref: string, selection: ConfiguratorSelection): string {
  const hashIndex = baseHref.indexOf('#')
  const withoutHash = hashIndex >= 0 ? baseHref.slice(0, hashIndex) : baseHref
  const hash = hashIndex >= 0 ? baseHref.slice(hashIndex) : ''

  const queryIndex = withoutHash.indexOf('?')
  const pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash
  const params = new URLSearchParams(queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '')

  params.set('plan', selection.tier)
  params.set('design', selection.designMode)
  params.set('build', selection.buildPaymentMode === 'contract36' ? '36m' : 'paid')

  return `${pathname}?${params.toString()}${hash}`
}

function isPlanTierKey(value: string | null): value is PlanTierKey {
  return value === 'onepager' || value === 'care' || value === 'growth' || value === 'custom'
}

function isDesignMode(value: string | null): value is DesignMode {
  return value === 'figma' || value === 'partner'
}

export function parseConfiguratorParams(params: URLSearchParams): ParsedConfiguratorParams {
  const plan = params.get('plan')
  const design = params.get('design')
  const build = params.get('build')

  return {
    tier: isPlanTierKey(plan) ? plan : null,
    designMode: isDesignMode(design) ? design : null,
    buildPaymentMode: build === '36m' ? 'contract36' : build === 'paid' ? 'paid' : null,
  }
}

export function configuratorTierToOfferteSubscription(tier: PlanTierKey): string {
  switch (tier) {
    case 'onepager':
      return 'onepager'
    case 'care':
      return 'care'
    case 'growth':
      return 'partner'
    case 'custom':
      return 'opmaat'
    default: {
      const _exhaustive: never = tier
      return _exhaustive
    }
  }
}
