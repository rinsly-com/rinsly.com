import { describe, expect, it } from 'vitest'

import {
  buildPricingServiceJsonLd,
  offersFromPricingPlans,
  parseEuroAmount,
  pricingPlansFromLayout,
} from '../../src/lib/pricingJsonLd'
import { unifyOrganizationJsonLd } from '../../src/lib/siteJsonLd'

describe('parseEuroAmount', () => {
  it('reads Dutch and English displayed prices', () => {
    expect(parseEuroAmount('€19,95')).toBe('19.95')
    expect(parseEuroAmount('of €219,45 per jaar')).toBe('219.45')
    expect(parseEuroAmount('€1.099,45')).toBe('1099.45')
    expect(parseEuroAmount('or €1,099.45 per year')).toBe('1099.45')
    expect(parseEuroAmount('€19.95')).toBe('19.95')
    expect(parseEuroAmount('€1.099')).toBe('1099.00')
    expect(parseEuroAmount('€1,099')).toBe('1099.00')
    expect(parseEuroAmount('of €1.099 per jaar')).toBe('1099.00')
    expect(parseEuroAmount('')).toBeNull()
    expect(parseEuroAmount('Op maat')).toBeNull()
  })
})

describe('pricing offers', () => {
  const plans = [
    { title: 'One-pager', price: '€19,95', priceNote: 'of €219,45 per jaar' },
    { title: 'Care', price: '€39,95', priceNote: 'of €439,45 per jaar' },
    { title: 'Growth', price: '€99,95', priceNote: 'of €1.099,45 per jaar' },
    { title: 'Op maat', price: null, priceNote: null },
  ]

  it('uses the rendered plan price and yearly note, and leaves Op maat unpriced', () => {
    const offers = offersFromPricingPlans(plans, 'https://rinsly.com/nl/prijzen')
    expect(offers.map((offer) => offer.name)).toEqual(['One-pager', 'Care', 'Growth', 'Op maat'])
    expect(offers[0]?.priceSpecification).toEqual([
      {
        '@type': 'UnitPriceSpecification',
        price: '19.95',
        priceCurrency: 'EUR',
        billingDuration: 'P1M',
        valueAddedTaxIncluded: false,
      },
      {
        '@type': 'UnitPriceSpecification',
        price: '219.45',
        priceCurrency: 'EUR',
        billingDuration: 'P1Y',
        valueAddedTaxIncluded: false,
      },
    ])
    expect(offers[2]?.priceSpecification).toEqual(
      expect.arrayContaining([expect.objectContaining({ price: '1099.45', billingDuration: 'P1Y' })]),
    )
    expect(offers[3]).not.toHaveProperty('price')
    expect(offers[3]).not.toHaveProperty('priceSpecification')
  })

  it('reads plans from the pricingCards block only', () => {
    expect(
      pricingPlansFromLayout([
        { blockType: 'hero' },
        { blockType: 'pricingCards', plans },
      ]),
    ).toEqual(plans)
  })

  it('builds one Service with an OfferCatalog', () => {
    const data = buildPricingServiceJsonLd({
      siteUrl: 'https://rinsly.com',
      locale: 'en',
      plans,
    })
    expect(data?.['@type']).toBe('Service')
    expect(JSON.stringify(data)).not.toContain('legalName')
  })
})

describe('unifyOrganizationJsonLd', () => {
  const core = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LocalBusiness',
        '@id': 'https://rinsly.com/#organization',
        description:
          'Rinsly bouwt en host websites voor ontwerpstudio’s. Jullie leveren het design system aan, wij bouwen het als een echte applicatie en houden het draaiend.',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Kazernestraat 6, 3441 BB Woerden',
          addressCountry: 'NL',
        },
      },
      { '@type': 'WebSite', '@id': 'https://rinsly.com/#website' },
    ],
  }

  it('localizes the organization description and splits the address', () => {
    const en = unifyOrganizationJsonLd(core, 'en')
    const org = (en['@graph'] as Record<string, unknown>[])[0]
    expect(org.description).toBe('Rinsly builds and hosts websites for business clients.')
    expect(org.address).toEqual({
      '@type': 'PostalAddress',
      streetAddress: 'Kazernestraat 6',
      postalCode: '3441 BB',
      addressLocality: 'Woerden',
      addressCountry: 'NL',
    })
    expect(org).not.toHaveProperty('legalName')
    expect(org).not.toHaveProperty('founder')
    expect(org).not.toHaveProperty('sameAs')
    const nl = unifyOrganizationJsonLd(core, 'nl')
    expect((nl['@graph'] as Record<string, unknown>[])[0]?.description).toBe(
      'Rinsly bouwt en host websites voor zakelijke opdrachtgevers.',
    )
  })
})
