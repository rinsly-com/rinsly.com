/**
 * Pricelist v2 (Yaron, 9 Dec 2026), the code-only parts: B4 Op maat card with
 * no price slot, B6 partner calculator and invoice-route diagram on the new
 * tiers, B8 /check price line with Lawyer's from-price wording (9 Dec 12:16).
 */
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
  SectionHeading: () => null,
}))
vi.mock('@/components/custom/product/ProductLink', () => ({ ProductLink: () => <span>link</span> }))

import { checkConfig as check } from '@/check.config'
import { Diagram } from '@/components/custom/Diagram'
import { PricingCards } from '@/components/custom/product/PricingCards'
import { CALCULATOR_PLANS, RevenueCalculator } from '@/components/custom/RevenueCalculator'

const plan = (id: string, title: string, price: string | null, period: string | null) => ({
  id,
  title,
  price,
  period,
  priceNote: 'note',
  features: [{ id: `${id}-f1`, text: 'Tot 5 GB media', included: true }],
  button: { label: 'Neem contact op', type: 'custom' as const, url: '/nl/contact' },
})

describe('B4 PricingCards: a plan without a price', () => {
  it('renders no price slot and no stray period for Op maat, and keeps the price for priced plans', () => {
    const html = renderToStaticMarkup(
      <PricingCards
        locale="nl"
        plans={
          [
            plan('a', 'Care', '€39,95', '/ mnd, excl. btw'),
            plan('b', 'Op maat', null, null),
            plan('c', 'Op maat leeg', '', '/ mnd, excl. btw'),
          ] as never
        }
      />,
    )
    const cards = html.split('<article').slice(1)
    expect(cards).toHaveLength(3)
    expect(cards[0]).toContain('€39,95')
    expect(cards[0]).toContain('tabular-nums')
    expect(cards[1]).not.toContain('tabular-nums')
    expect(cards[1]).not.toContain('/ mnd')
    // An empty price with a leftover period does not show the period alone.
    expect(cards[2]).not.toContain('tabular-nums')
    expect(cards[2]).not.toContain('/ mnd, excl. btw')
  })
})

describe('B6 partner calculator and diagram', () => {
  it('lists One-pager, Care and Growth at the v2 prices, and no Managed', () => {
    expect(CALCULATOR_PLANS.map((p) => [p.key, p.monthlyCents])).toEqual([
      ['onepager', 1995],
      ['care', 3995],
      ['growth', 9995],
    ])
  })

  it('shows Dutch and English prices with cents, Care preselected, and Op maat as a contact link', () => {
    const nl = renderToStaticMarkup(<RevenueCalculator locale="nl" title="t" />)
    const en = renderToStaticMarkup(<RevenueCalculator locale="en" title="t" />)
    for (const amount of ['19,95', '39,95', '99,95']) expect(nl).toContain(amount)
    for (const amount of ['19.95', '39.95', '99.95']) expect(en).toContain(amount)
    expect(nl).not.toMatch(/Managed|499|€\s?49(?![,.\d])|€\s?249/)
    expect(en).not.toMatch(/Managed|499|€\s?49(?![,.\d])|€\s?249/)
    expect(nl).toMatch(/aria-pressed="true"[^>]*>Care/)
    expect(nl).toContain('href="/nl/contact"')
    expect(nl).toContain('Neem contact op')
    expect(en).toContain('href="/en/contact"')
    expect(en).toContain('Get in contact')
    // 3 Care clients = €119,85 portfolio a month.
    expect(nl).toMatch(/119,85/)
  })

  it('works the invoice-route example on Care €39,95 at 20%', () => {
    const nl = renderToStaticMarkup(<Diagram kind="invoicingRoutes" locale="nl" />)
    const en = renderToStaticMarkup(<Diagram kind="invoicingRoutes" locale="en" />)
    expect(nl).toContain('€39,95 lijstprijs')
    expect(nl).toContain('€7,99 aandeel')
    expect(nl).toContain('€31,96 (min 20%)')
    expect(en).toContain('€39.95 list')
    expect(en).toContain('€7.99 share')
    expect(en).toContain('€31.96 (less 20%)')
    expect(nl + en).not.toMatch(/249|199[,.]20|49[,.]80/)
  })
})

describe('B8 /check price line', () => {
  it('uses the One-pager from-price wording and keeps the 36-month line untouched', () => {
    const lines = check.pricing.lines.join('\n')
    expect(lines).toContain('One-pager (website van één pagina) vanaf €19,95 per maand, excl. btw')
    expect(lines).not.toContain('vanaf €49')
    // L3 (gratis bouw bij 36 maanden) is Yaron's call: unchanged here.
    expect(lines).toContain('Kiest u een hostingabonnement met een minimumlooptijd van 36 maanden?')
    expect(readFileSync('src/check.config.ts', 'utf8')).toContain(
      'Alleen voor zakelijke opdrachtgevers.',
    )
  })
})
