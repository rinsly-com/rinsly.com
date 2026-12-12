import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
}))
vi.mock('@/components/custom/product/ProductLink', () => ({ ProductLink: () => <span>link</span> }))

import { PricingCards } from '@/components/custom/product/PricingCards'

type Props = Parameters<typeof PricingCards>[0]

const plans = [
  { id: 'p1', title: 'One-pager', price: '€1.495' },
  { id: 'p2', title: 'Care' },
  { id: 'p3', title: 'Growth' },
  { id: 'p4', title: 'Op maat' },
] as unknown as Props['plans']

const headings = (html: string) =>
  [...html.matchAll(/<(h[1-6])\b[^>]*>(.*?)<\/\1>/g)].map((m) => m[1] + ':' + m[2])

describe('PricingCards heading levels', () => {
  it('renders the plan titles as h2 when the block has no section title, so no level is skipped after the page h1', () => {
    const html = renderToStaticMarkup(<PricingCards locale="nl" eyebrow={null} title={null} plans={plans} />)
    expect(headings(html)).toEqual(['h2:One-pager', 'h2:Care', 'h2:Growth', 'h2:Op maat'])
    expect(html).toContain('<h2 class="text-[17px] font-bold tracking-[-0.01em] text-ink">One-pager</h2>')
  })

  it('keeps the plan titles as h3 under the block section title (h2)', () => {
    const html = renderToStaticMarkup(<PricingCards locale="en" eyebrow={null} title="Four plans" plans={plans} />)
    expect(headings(html)).toEqual(['h2:Four plans', 'h3:One-pager', 'h3:Care', 'h3:Growth', 'h3:Op maat'])
  })
})
