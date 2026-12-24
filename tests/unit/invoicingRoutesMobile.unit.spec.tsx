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

function viewBox(svg: string): { width: number; height: number } {
  const match = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
  return match ? { width: Number(match[1]), height: Number(match[2]) } : { width: Number.NaN, height: Number.NaN }
}

const setupB = /\b[AB] · |Partner factureert|Partner invoices|Opzet [AB]|Setup [AB]|min 20%|less 20%|eigen prijs|their own price/i

const cases = {
  nl: {
    heading: 'Rinsly factureert',
    present: [
      'Rinsly',
      'eindklant',
      'partner',
      '€39,95 lijstprijs',
      '€7,99 aandeel',
      'overeenkomst: altijd Rinsly ⟷ eindklant',
    ],
  },
  en: {
    heading: 'Rinsly invoices',
    present: [
      'Rinsly',
      'end client',
      'partner',
      '€39.95 list',
      '€7.99 share',
      'agreement: always Rinsly ⟷ end client',
    ],
  },
} as const

describe('invoicingRoutes diagram, single direct-invoicing flow', () => {
  it.each(['nl', 'en'] as const)('renders the direct flow in mobile and desktop SVGs without Setup B (%s)', (locale) => {
    const html = renderToStaticMarkup(<Diagram kind="invoicingRoutes" locale={locale} />)
    const svgs = extractSvgs(html)
    expect(svgs).toHaveLength(2)

    const mobileSvg = svgs.find((svg) => svg.includes('sm:hidden'))
    const desktopSvg = svgs.find((svg) => svg.includes('sm:block') && svg.includes('hidden'))
    if (!mobileSvg || !desktopSvg) {
      throw new Error('Expected both mobile and desktop SVGs')
    }

    expect(mobileSvg).not.toContain('min-w-[580px]')
    expect(viewBox(mobileSvg).width).toBeLessThanOrEqual(320)
    expect(desktopSvg).toContain('min-w-[580px]')

    for (const svg of [mobileSvg, desktopSvg]) {
      expect(svg).not.toMatch(setupB)
      expect(svg).toContain(`>${cases[locale].heading}</text>`)
      for (const label of cases[locale].present) {
        expect(svg).toContain(label)
      }
      expect(svg.match(/>Rinsly<\/text>/g)).toHaveLength(1)
      expect(svg.match(/>(eindklant|end client)</g)).toHaveLength(1)
      expect(svg.match(/>partner</g)).toHaveLength(1)
    }

    expect(viewBox(mobileSvg).height).toBeLessThanOrEqual(220)
    expect(viewBox(desktopSvg).height).toBeLessThanOrEqual(140)
  })
})
