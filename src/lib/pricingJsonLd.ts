/**
 * Service/Offer JSON-LD for the pricing page.
 *
 * Prices come from the pricingCards block the page renders (plan.price and
 * plan.priceNote), not from a second price list. Op maat has no price, so its
 * offer has no price. Amounts are EUR and exclude VAT, matching the cards.
 */

export type PricingPlanFields = {
  title?: string | null
  price?: string | null
  priceNote?: string | null
}

const EURO = /€\s*([0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,][0-9]{2})?|[0-9]+(?:[.,][0-9]{2})?)/

/** Parse a displayed euro amount ("€19,95", "€1.099,45", "€1,099.45") to a decimal string. */
export function parseEuroAmount(text: string | null | undefined): string | null {
  if (!text) return null
  const match = EURO.exec(text)
  if (!match?.[1]) return null
  const raw = match[1]
  const lastComma = raw.lastIndexOf(',')
  const lastDot = raw.lastIndexOf('.')
  let normalized = raw
  if (lastComma !== -1 && lastDot !== -1) {
    const decimal = lastComma > lastDot ? ',' : '.'
    const thousands = decimal === ',' ? '.' : ','
    normalized = raw.split(thousands).join('').replace(decimal, '.')
  } else if (lastComma !== -1) {
    const frac = raw.length - lastComma - 1
    normalized = frac === 3 ? raw.split(',').join('') : raw.replace(',', '.')
  } else if (lastDot !== -1) {
    const frac = raw.length - lastDot - 1
    normalized = frac === 3 ? raw.split('.').join('') : raw
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null
  const [whole, frac = ''] = normalized.split('.')
  return frac ? `${whole}.${frac.padEnd(2, '0')}` : `${whole}.00`
}

function priceSpec(price: string, billingDuration: 'P1M' | 'P1Y'): Record<string, unknown> {
  return {
    '@type': 'UnitPriceSpecification',
    price,
    priceCurrency: 'EUR',
    billingDuration,
    valueAddedTaxIncluded: false,
  }
}

export function offersFromPricingPlans(
  plans: readonly PricingPlanFields[],
  pageUrl: string,
): Record<string, unknown>[] {
  const offers: Record<string, unknown>[] = []
  for (const plan of plans) {
    const name = plan.title?.trim()
    if (!name) continue
    const monthly = parseEuroAmount(plan.price)
    const yearly = parseEuroAmount(plan.priceNote)
    const offer: Record<string, unknown> = {
      '@type': 'Offer',
      name,
      url: pageUrl,
      priceCurrency: 'EUR',
    }
    if (monthly) {
      const specs = [priceSpec(monthly, 'P1M')]
      if (yearly) specs.push(priceSpec(yearly, 'P1Y'))
      offer.priceSpecification = specs
    }
    offers.push(offer)
  }
  return offers
}

export function pricingPlansFromLayout(layout: unknown): PricingPlanFields[] {
  if (!Array.isArray(layout)) return []
  for (const block of layout) {
    if (!block || typeof block !== 'object') continue
    const record = block as { blockType?: unknown; plans?: unknown }
    if (record.blockType !== 'pricingCards' || !Array.isArray(record.plans)) continue
    return record.plans.filter((plan): plan is PricingPlanFields => !!plan && typeof plan === 'object')
  }
  return []
}

export function buildPricingServiceJsonLd(opts: {
  siteUrl: string
  locale: 'nl' | 'en'
  plans: readonly PricingPlanFields[]
}): Record<string, unknown> | null {
  const root = opts.siteUrl.replace(/\/+$/, '')
  const pageUrl = `${root}/${opts.locale}/prijzen`
  const offers = offersFromPricingPlans(opts.plans, pageUrl)
  if (!offers.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: opts.locale === 'en' ? 'Website hosting' : 'Websitehosting',
    provider: { '@id': `${root}/#organization` },
    areaServed: 'NL',
    offers: {
      '@type': 'OfferCatalog',
      name: opts.locale === 'en' ? 'Hosting plans' : 'Hostingpakketten',
      itemListElement: offers,
    },
  }
}
