import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
  SectionHeading: () => null,
}))

import { Diagram } from '@/components/custom/Diagram'

function extractSvgs(html: string): string[] {
  return html.match(/<svg\b[\s\S]*?<\/svg>/g) ?? []
}

function viewBoxWidth(svg: string): number {
  const match = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
  return match ? Number(match[1]) : Number.NaN
}

describe('invoicingRoutes diagram mobile layout', () => {
  it('renders a narrow vertical SVG for mobile (<640px) alongside the horizontal desktop SVG in NL', () => {
    const html = renderToStaticMarkup(<Diagram kind="invoicingRoutes" locale="nl" />)
    const svgs = extractSvgs(html)
    expect(svgs).toHaveLength(2)

    const mobileSvg = svgs.find((svg) => svg.includes('sm:hidden'))
    const desktopSvg = svgs.find((svg) => svg.includes('sm:block') && svg.includes('hidden'))
    if (!mobileSvg || !desktopSvg) {
      throw new Error('Expected both mobile and desktop SVGs')
    }

    expect(mobileSvg).not.toContain('min-w-[580px]')
    expect(viewBoxWidth(mobileSvg)).toBeLessThanOrEqual(320)
    expect(desktopSvg).toContain('min-w-[580px]')

    const requiredNl = [
      'A · Rinsly factureert',
      'B · Partner factureert',
      'Rinsly',
      'eindklant',
      'partner',
      '€39,95 lijstprijs',
      '€7,99 aandeel',
      '€31,96 (min 20%)',
      'eigen prijs',
      'overeenkomst: altijd Rinsly ⟷ eindklant',
    ]
    for (const label of requiredNl) {
      expect(mobileSvg).toContain(label)
      expect(desktopSvg).toContain(label)
    }
  })

  it('renders all EN labels in both mobile and desktop SVGs', () => {
    const html = renderToStaticMarkup(<Diagram kind="invoicingRoutes" locale="en" />)
    const svgs = extractSvgs(html)
    const mobileSvg = svgs.find((svg) => svg.includes('sm:hidden'))
    const desktopSvg = svgs.find((svg) => svg.includes('sm:block') && svg.includes('hidden'))
    expect(mobileSvg).toBeDefined()
    expect(desktopSvg).toBeDefined()

    const requiredEn = [
      'A · Rinsly invoices',
      'B · Partner invoices',
      'Rinsly',
      'end client',
      'partner',
      '€39.95 list',
      '€7.99 share',
      '€31.96 (less 20%)',
      'their own price',
      'agreement: always Rinsly ⟷ end client',
    ]
    for (const label of requiredEn) {
      expect(mobileSvg).toContain(label)
      expect(desktopSvg).toContain(label)
    }
  })
})
