import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Eyebrow: ({ children }: { children: unknown }) => <span>{children as string}</span>,
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
}))
vi.mock('@/components/custom/product/ProductLink', () => ({ ProductLink: () => <span>link</span> }))

import { StepCms, StepLive, StepWireframe } from '@/components/custom/product/Frames'
import { ProductHero } from '@/components/custom/product/ProductHero'
import { StepRail } from '@/components/custom/product/StepRail'

// BD-31 (Marketeer's accp review, 9 Dec 2026; Yaron 13:31): phones get a hero
// mockup, and the "Zo werkt het" steps no longer show empty hatched boxes.
describe('BD-31 mobile hero mockup and step frames', () => {
  const business = {
    kind: 'business' as const,
    url: 'example.nl',
    badge: 'Bouw · Hosting · Onderhoud',
    caption: 'Voorbeeldindeling',
    showPhone: true,
    saveLabel: 'Opslaan',
  }

  it('the split productHero has a phone-only mockup (lg:hidden) next to the desktop one (hidden lg:block)', () => {
    const html = renderToStaticMarkup(
      <ProductHero locale="nl" title="Wij bouwen" sub="Sub" buttons={[]} variant="split" showcase={business} />,
    )
    const mobile = html.match(/<figure data-testid="hero-mobile-mockup" class="([^"]+)">([\s\S]*?)<\/figure>/)
    expect(mobile).not.toBeNull()
    const figureClass = mobile?.[1] ?? ''
    const figureBody = mobile?.[2] ?? ''
    expect(figureClass).toContain('lg:hidden')
    expect(figureClass).not.toMatch(/(^|\s)hidden(\s|$)/)
    // Simple: the frame and the caption, no phone, no chip, no assembly motion.
    expect(figureBody).toContain('example.nl')
    expect(figureBody).toContain('Voorbeeldindeling')
    expect(figureBody).not.toContain('Opslaan')
    expect(figureBody).not.toContain('Bouw · Hosting · Onderhoud')
    expect(figureBody).not.toContain('data-assemble')
    // Fixed height in normal flow, so it cannot shift the layout.
    expect(figureBody).toContain('h-[268px]')
    expect(html).toContain('class="relative hidden lg:block"')
  })

  it('the compact productHero still has no mockup at all', () => {
    const html = renderToStaticMarkup(
      <ProductHero locale="nl" title="T" sub="S" buttons={[]} variant="compact" showcase={business} />,
    )
    expect(html).not.toContain('hero-mobile-mockup')
  })

  it('no step frame draws a hatched placeholder box', () => {
    for (const Frame of [StepWireframe, StepLive, StepCms]) {
      const html = renderToStaticMarkup(<Frame />)
      expect(html).not.toContain('repeating-linear-gradient')
      expect(html).not.toContain('border-dashed')
      expect(html).toContain('aria-hidden="true"')
      expect(html).not.toMatch(/<img|<svg/)
    }
  })

  it('every step shows its own frame, not a wireframe overlay, whichever step is selected', () => {
    const html = renderToStaticMarkup(
      <StepRail
        steps={[
          { label: 'Stap 1', title: 'U vertelt wat u nodig heeft.', frameKind: 'wireframe' },
          { label: 'Stap 2', title: 'Wij bouwen het en zetten het live.', frameKind: 'live' },
          { label: 'Stap 3', title: 'Wij draaien het', frameKind: 'cms' },
        ]}
      />,
    )
    const frames = html.match(/h-\[120px\]/g) ?? []
    expect(frames).toHaveLength(3)
    expect(html).not.toContain('opacity-100')
    expect(html).not.toContain('repeating-linear-gradient')
    expect(html).toContain('bg-slate') // the CMS frame of step 3 is drawn
  })
})
