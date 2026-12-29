// @vitest-environment jsdom

import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  hrefFor: (link: { url?: string | null; page?: { slug?: string | null } | null }, locale: string) =>
    link.url ?? `/${locale}/${link.page?.slug ?? 'contact'}`,
}))

import { PricingCards } from '@/components/custom/product/PricingCards'
import {
  buildConfiguratorHref,
  calculateConfiguratorEstimate,
  formatEuroCents,
  formatEuroWhole,
  parseConfiguratorParams,
  resolvePlanTierKey,
} from '@/lib/pricingConfigurator'

type PricingCardsProps = Parameters<typeof PricingCards>[0]

const nlPlans = [
  {
    id: 'p-onepager',
    title: 'One-pager',
    tagline: 'Voor een heldere pagina',
    price: '€19,95',
    period: '/ mnd, excl. btw',
    priceNote: 'of €219,45 per jaar',
    featured: false,
    features: [{ id: 'f1', text: 'Snelle website van één pagina', included: true }],
    button: { label: 'Vraag een offerte aan', type: 'internal', page: { slug: 'contact' } },
  },
  {
    id: 'p-care',
    title: 'Care',
    tag: 'Aanbevolen',
    tagline: 'Voor sites die wij bouwden',
    price: '€39,95',
    period: '/ mnd, excl. btw',
    priceNote: 'of €439,45 per jaar',
    featured: true,
    features: [{ id: 'f2', text: 'Meerdere pagina’s en automatische updates', included: true }],
    button: { label: 'Vraag een offerte aan', type: 'internal', page: { slug: 'contact' } },
  },
  {
    id: 'p-growth',
    title: 'Growth',
    tagline: 'Inclusief 1 uur wijzigingen per maand',
    price: '€99,95',
    period: '/ mnd, excl. btw',
    priceNote: 'of €1.099,45 per jaar',
    featured: false,
    features: [{ id: 'f3', text: 'Tot 1 uur wijzigingen per maand', included: true }],
    button: { label: 'Vraag een offerte aan', type: 'internal', page: { slug: 'contact' } },
  },
  {
    id: 'p-custom',
    title: 'Op maat',
    tagline: 'Voor grotere sites',
    price: '',
    period: '',
    priceNote: 'opslag en verkeer naar volume',
    featured: false,
    features: [{ id: 'f4', text: 'Maatwerk op aanvraag', included: true }],
    button: { label: 'Neem contact op', type: 'internal', page: { slug: 'contact' } },
  },
] as unknown as PricingCardsProps['plans']

const enPlans = [
  {
    id: 'e-onepager',
    title: 'One-pager',
    tagline: 'For a single focused page',
    price: '€19.95',
    period: '/ mo, excl. VAT',
    priceNote: 'or €219.45 per year',
    featured: false,
    features: [{ id: 'ef1', text: 'Fast single-page website', included: true }],
    button: { label: 'Request a quote', type: 'internal', page: { slug: 'contact' } },
  },
  {
    id: 'e-care',
    title: 'Care',
    tag: 'Recommended',
    tagline: 'For sites we built',
    price: '€39.95',
    period: '/ mo, excl. VAT',
    priceNote: 'or €439.45 per year',
    featured: true,
    features: [{ id: 'ef2', text: 'Multi-page site and automatic updates', included: true }],
    button: { label: 'Request a quote', type: 'internal', page: { slug: 'contact' } },
  },
  {
    id: 'e-growth',
    title: 'Growth',
    tagline: 'Includes 1 hour of edits per month',
    price: '€99.95',
    period: '/ mo, excl. VAT',
    priceNote: 'or €1,099.45 per year',
    featured: false,
    features: [{ id: 'ef3', text: 'Up to 1 hour of edits per month', included: true }],
    button: { label: 'Request a quote', type: 'internal', page: { slug: 'contact' } },
  },
  {
    id: 'e-custom',
    title: 'Custom',
    tagline: 'For larger sites',
    price: '',
    period: '',
    priceNote: 'storage and traffic to volume',
    featured: false,
    features: [{ id: 'ef4', text: 'Tailored scope on request', included: true }],
    button: { label: 'Get in contact', type: 'internal', page: { slug: 'contact' } },
  },
] as unknown as PricingCardsProps['plans']

afterEach(() => {
  cleanup()
})

describe('pricingConfigurator domain calculations', () => {
  it('resolves plan tier keys across NL and EN titles and unpriced cards', () => {
    expect(resolvePlanTierKey('One-pager', true)).toBe('onepager')
    expect(resolvePlanTierKey('Care', true)).toBe('care')
    expect(resolvePlanTierKey('Growth', true)).toBe('growth')
    expect(resolvePlanTierKey('Op maat', false)).toBe('custom')
    expect(resolvePlanTierKey('Custom', false)).toBe('custom')
    expect(resolvePlanTierKey('Care', false)).toBe('custom')
  })

  it('calculates paid Figma build vs partner design all-in ranges across tiers', () => {
    expect(
      calculateConfiguratorEstimate({ tier: 'onepager', designMode: 'figma', buildPaymentMode: 'paid' }),
    ).toEqual({
      kind: 'configured',
      tier: 'onepager',
      hostingMonthlyCents: 1995,
      hostingYearlyCents: 21945,
      buildUpfrontCents: 50000,
      partnerDesignRangeCents: null,
      upfrontTotal: { kind: 'from', cents: 50000 },
      contractMonths: 1,
    })

    expect(
      calculateConfiguratorEstimate({ tier: 'onepager', designMode: 'partner', buildPaymentMode: 'paid' }),
    ).toEqual({
      kind: 'configured',
      tier: 'onepager',
      hostingMonthlyCents: 1995,
      hostingYearlyCents: 21945,
      buildUpfrontCents: 50000,
      partnerDesignRangeCents: [125000, 200000],
      upfrontTotal: { kind: 'range', minCents: 175000, maxCents: 250000 },
      contractMonths: 1,
    })

    expect(
      calculateConfiguratorEstimate({ tier: 'care', designMode: 'partner', buildPaymentMode: 'paid' }),
    ).toMatchObject({
      kind: 'configured',
      tier: 'care',
      hostingMonthlyCents: 3995,
      hostingYearlyCents: 43945,
      partnerDesignRangeCents: [150000, 300000],
      upfrontTotal: { kind: 'range', minCents: 200000, maxCents: 350000 },
    })

    expect(
      calculateConfiguratorEstimate({ tier: 'growth', designMode: 'partner', buildPaymentMode: 'paid' }),
    ).toMatchObject({
      kind: 'configured',
      tier: 'growth',
      hostingMonthlyCents: 9995,
      hostingYearlyCents: 109945,
      partnerDesignRangeCents: [200000, 400000],
      upfrontTotal: { kind: 'range', minCents: 250000, maxCents: 450000 },
    })
  })

  it('calculates 36-month €0-build option for both Figma and partner design modes', () => {
    expect(
      calculateConfiguratorEstimate({ tier: 'care', designMode: 'figma', buildPaymentMode: 'contract36' }),
    ).toEqual({
      kind: 'configured',
      tier: 'care',
      hostingMonthlyCents: 3995,
      hostingYearlyCents: 43945,
      buildUpfrontCents: 0,
      partnerDesignRangeCents: null,
      upfrontTotal: { kind: 'zero' },
      contractMonths: 36,
    })

    expect(
      calculateConfiguratorEstimate({ tier: 'care', designMode: 'partner', buildPaymentMode: 'contract36' }),
    ).toEqual({
      kind: 'configured',
      tier: 'care',
      hostingMonthlyCents: 3995,
      hostingYearlyCents: 43945,
      buildUpfrontCents: 0,
      partnerDesignRangeCents: [150000, 300000],
      upfrontTotal: { kind: 'range', minCents: 150000, maxCents: 300000 },
      contractMonths: 36,
    })
  })

  it('returns custom without fabricated prices for Op maat / Custom', () => {
    expect(
      calculateConfiguratorEstimate({ tier: 'custom', designMode: 'partner', buildPaymentMode: 'contract36' }),
    ).toEqual({ kind: 'custom' })
  })

  it('formats euro amounts in Dutch and English conventions', () => {
    expect(formatEuroWhole(250000, 'nl')).toBe('€2.500')
    expect(formatEuroWhole(250000, 'en')).toBe('€2,500')
    expect(formatEuroCents(3995, 'nl')).toBe('€39,95')
    expect(formatEuroCents(3995, 'en')).toBe('€39.95')
  })

  it('builds and parses configurator contact handoff query parameters', () => {
    const href = buildConfiguratorHref('/nl/contact#offerte', {
      tier: 'care',
      designMode: 'partner',
      buildPaymentMode: 'contract36',
    })
    expect(href).toBe('/nl/contact?plan=care&design=partner&build=36m#offerte')

    const parsed = parseConfiguratorParams(new URLSearchParams('plan=growth&design=partner&build=36m'))
    expect(parsed).toEqual({
      tier: 'growth',
      designMode: 'partner',
      buildPaymentMode: 'contract36',
    })

    expect(parseConfiguratorParams(new URLSearchParams('plan=invalid&design=nope&build=99m'))).toEqual({
      tier: null,
      designMode: null,
      buildPaymentMode: null,
    })
  })
})

describe('PricingCards Design + Build configurator UI', () => {
  it('toggles between Figma and partner designer and 36-month €0-build in Dutch (informal je)', () => {
    const { container } = render(<PricingCards locale="nl" plans={nlPlans} />)

    const designGroup = within(container).getByRole('radiogroup', { name: /ontwerp/i })
    const figmaRadio = within(designGroup).getByRole('radio', { name: /eigen ontwerp/i })
    const partnerRadio = within(designGroup).getByRole('radio', { name: /partnerdesigner/i })

    expect(figmaRadio.getAttribute('aria-checked')).toBe('true')
    expect(partnerRadio.getAttribute('aria-checked')).toBe('false')
    expect(container.textContent).toContain('vanaf €500')

    fireEvent.click(partnerRadio)
    expect(figmaRadio.getAttribute('aria-checked')).toBe('false')
    expect(partnerRadio.getAttribute('aria-checked')).toBe('true')
    expect(container.textContent).toContain('€1.500 – €3.000')
    expect(container.textContent).toContain('€2.000 – €3.500')
    expect(container.textContent).toMatch(/indicatief/i)

    const buildGroup = within(container).getByRole('radiogroup', { name: /bouwkosten/i })
    const contract36Radio = within(buildGroup).getByRole('radio', { name: /36 maanden/i })
    fireEvent.click(contract36Radio)
    expect(contract36Radio.getAttribute('aria-checked')).toBe('true')
    expect(container.textContent).toContain('€0')
    expect(container.textContent).toContain('€1.500 – €3.000')

    const summaryLink = container.querySelector<HTMLAnchorElement>('[data-configurator-cta]')
    expect(summaryLink?.getAttribute('href')).toBe('/nl/contact?plan=care&design=partner&build=36m')

    const configPanel = container.querySelector('[data-pricing-configurator]')
    expect(configPanel?.textContent).not.toMatch(/\b(u|uw)\b/i)
  })

  it('toggles between I have my own design and Include vetted Rinsly partner designer in English and supports keyboard navigation', () => {
    const { container } = render(<PricingCards locale="en" plans={enPlans} />)

    const designGroup = within(container).getByRole('radiogroup', { name: /design/i })
    const figmaRadio = within(designGroup).getByRole('radio', { name: /i have my own design/i })
    const partnerRadio = within(designGroup).getByRole('radio', { name: /vetted rinsly partner designer/i })

    expect(figmaRadio.getAttribute('aria-checked')).toBe('true')
    expect(container.textContent).toContain('from €500')

    fireEvent.keyDown(figmaRadio, { key: 'ArrowRight' })
    expect(partnerRadio.getAttribute('aria-checked')).toBe('true')
    expect(container.textContent).toContain('€2,000 – €3,500')
    expect(container.textContent).toMatch(/indicative/i)

    const buildGroup = within(container).getByRole('radiogroup', { name: /build/i })
    const contract36Radio = within(buildGroup).getByRole('radio', { name: /36-month/i })
    fireEvent.click(contract36Radio)
    expect(container.textContent).toContain('€1,500 – €3,000')

    const summaryLink = container.querySelector<HTMLAnchorElement>('[data-configurator-cta]')
    expect(summaryLink?.getAttribute('href')).toBe('/en/contact?plan=care&design=partner&build=36m')
  })

  it('updates estimate when selecting One-pager, Growth, and Op maat / Custom cards', () => {
    const { container } = render(<PricingCards locale="nl" plans={nlPlans} />)

    const partnerRadio = within(container).getByRole('radio', { name: /partnerdesigner/i })
    fireEvent.click(partnerRadio)

    fireEvent.click(within(container).getByRole('button', { name: /one-pager/i }))
    expect(container.textContent).toContain('€1.750 – €2.500')

    fireEvent.click(within(container).getByRole('button', { name: /growth/i }))
    expect(container.textContent).toContain('€2.500 – €4.500')

    fireEvent.click(within(container).getByRole('button', { name: /op maat/i }))
    expect(container.textContent).toMatch(/op aanvraag/i)
  })

  it('syncs card CTA links with the active design and build payment toggle', () => {
    const { container } = render(<PricingCards locale="en" plans={enPlans} />)

    const partnerRadio = within(container).getByRole('radio', { name: /vetted rinsly partner designer/i })
    fireEvent.click(partnerRadio)

    const links = [...container.querySelectorAll('article a')].map((a) => a.getAttribute('href'))
    expect(links).toEqual([
      '/en/contact?plan=onepager&design=partner&build=paid',
      '/en/contact?plan=care&design=partner&build=paid',
      '/en/contact?plan=growth&design=partner&build=paid',
      '/en/contact?plan=custom&design=partner&build=paid',
    ])
  })
})
