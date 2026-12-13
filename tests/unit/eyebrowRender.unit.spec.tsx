import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Eyebrow: ({ children }: { children: unknown }) => <span data-eyebrow>{children as string}</span>,
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
  Buttons: () => <span>buttons</span>,
}))
vi.mock('../../node_modules/@rinsly-com/site-core/src/components/frontend/blocks/Hero', () => ({
  Hero: () => <div data-engine-hero />,
}))
vi.mock('@/components/contest/ContestHero', () => ({
  ContestHero: () => <div />,
  isContestHero: () => false,
}))
vi.mock('@/components/custom/product/ProductLink', () => ({ ProductLink: () => <span>link</span> }))

import { storyOf, storyRenderers, type HeroBlock } from '@/components/custom/StoryHero'
import { DoorCards } from '@/components/custom/product/DoorCards'
import { ProductHero } from '@/components/custom/product/ProductHero'
import { ProductShowcase } from '@/components/custom/product/ProductShowcase'
import { StepRail } from '@/components/custom/product/StepRail'

// Yaron, 13 Dec 2026 01:11: "remove most eyebrows". An empty eyebrow must render nothing, leave no
// gap, and (StoryHero) no longer decide which picture a hero gets.
const PLATFORM_NL = '6b087159bb5dd40a0f68b032'
const PLATFORM_EN = '6b08715bbb5dd40a0f68b049'
const OVER_NL = '6b087189bb5dd40a0f68b0f0'
const OVER_EN = '6b08718bbb5dd40a0f68b0fb'
const hero = (id: string, eyebrow: string | null, variant = 'default'): HeroBlock => ({
  id,
  variant,
  header: { eyebrow, title: 'De titel', intro: 'De intro' },
  buttons: [],
})
const render = (block: HeroBlock, locale: 'nl' | 'en' = 'nl') =>
  renderToStaticMarkup(<>{storyRenderers.hero(block, locale)}</>)

describe('StoryHero: the picture does not depend on the eyebrow', () => {
  it('picks platform and about by block id, with or without an eyebrow', () => {
    for (const eyebrow of ['', null, 'Iets anders']) {
      expect(storyOf(hero(PLATFORM_NL, eyebrow))).toBe('platform')
      expect(storyOf(hero(PLATFORM_EN, eyebrow))).toBe('platform')
      expect(storyOf(hero(OVER_NL, eyebrow, 'quiet'))).toBe('about')
      expect(storyOf(hero(OVER_EN, eyebrow, 'quiet'))).toBe('about')
    }
  })

  it('website stays the offset hero, whatever its eyebrow says', () => {
    expect(storyOf(hero('x', '', 'offset'))).toBe('website')
    expect(storyOf(hero('x', 'Direct bij Rinsly', 'offset'))).toBe('website')
  })

  it('other heroes (contact, Woerden, niche pages, prijsvraag) get no picture, with or without an eyebrow', () => {
    for (const id of ['6b087194bb5dd40a0f68b106', '6b08719cbb5dd40a0f68b111', 'v1-20261212-nl-cultuur-hero']) {
      expect(storyOf(hero(id, '', 'quiet'))).toBeNull()
      expect(storyOf(hero(id, 'Contact', 'quiet'))).toBeNull()
    }
    expect(storyOf({ header: { eyebrow: '' } })).toBeNull()
  })

  it('a database with other row ids (local seed) still gets the picture from the eyebrow the seed publishes', () => {
    expect(storyOf({ id: 'seed-1', header: { eyebrow: 'Het platform' } })).toBe('platform')
    expect(storyOf({ id: 'seed-2', header: { eyebrow: 'About Rinsly' } })).toBe('about')
  })

  it('prototype keys as block id do not match the block-id table', () => {
    for (const id of ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf']) {
      expect(storyOf(hero(id, '', 'quiet'))).toBeNull()
      expect(storyOf(hero(id, 'Contact', 'quiet'))).toBeNull()
    }
  })

  it('a blank eyebrow on /platform still draws the engine picture and renders no eyebrow and no gap above the H1', () => {
    for (const [id, locale] of [[PLATFORM_NL, 'nl'], [PLATFORM_EN, 'en']] as const) {
      const html = render(hero(id, '', 'default'), locale)
      expect(html).toContain('grid-cols-3') // EngineFleet
      expect(html).not.toContain('data-engine-hero')
      expect(html).not.toContain('data-eyebrow')
      expect(html).not.toMatch(/<h1[^>]*class="mt-3/)
      expect(html).toContain('De titel')
    }
  })

  it('a blank eyebrow on /over still draws the three-row picture (NL and EN)', () => {
    expect(render(hero(OVER_NL, '', 'quiet'), 'nl')).toContain('Blijft bij de studio')
    expect(render(hero(OVER_EN, null, 'quiet'), 'en')).toContain('Stays with the studio')
    expect(render(hero(OVER_NL, '', 'quiet'), 'nl')).not.toContain('data-eyebrow')
  })

  it('with an eyebrow the H1 keeps its 12px lead; without a story the engine hero renders', () => {
    expect(render(hero(PLATFORM_NL, 'Iets'))).toMatch(/<h1[^>]*class="mt-3 /)
    expect(render(hero('6b087194bb5dd40a0f68b106', '', 'quiet'))).toContain('data-engine-hero')
  })
})

const showcases = [
  { kind: 'business' as const, url: 'example.nl' },
  { kind: 'studio' as const, url: 'example.nl' },
  { kind: 'environments' as const, url: 'example.nl', liveLabel: 'Live', stagingLabel: 'Staging' },
]

describe('productHero: no eyebrow, no gap', () => {
  for (const showcase of showcases) {
    it(`${showcase.kind}: empty eyebrow renders no eyebrow element and the H1 has no top margin`, () => {
      for (const eyebrow of ['', null]) {
        const html = renderToStaticMarkup(
          <ProductHero locale="nl" eyebrow={eyebrow} title="Titel" sub="Sub" buttons={[]} variant="split" showcase={showcase} />,
        )
        expect(html).not.toContain('data-eyebrow')
        expect(html).not.toContain('animation-delay:0.05s') // the eyebrow wrapper
        expect(html).toMatch(/<h1[^>]*data-hero-title/)
        expect(html).not.toMatch(/<h1[^>]*class="[^"]*\bmt-3\b/)
      }
    })

    it(`${showcase.kind}: with an eyebrow it renders it and the H1 keeps mt-3`, () => {
      const html = renderToStaticMarkup(
        <ProductHero locale="nl" eyebrow="Kicker" title="Titel" sub="Sub" buttons={[]} variant="split" showcase={showcase} />,
      )
      expect(html).toContain('<span data-eyebrow="true">Kicker</span>')
      expect(html).toMatch(/<h1[^>]*class="[^"]*\bmt-3\b/)
    })
  }
})

const door = (over: Record<string, unknown> = {}) => ({
  id: 'd1',
  label: 'Deur 1',
  title: 'Voor ontwerpstudio’s',
  howLine: 'Hoe het werkt',
  bullets: [{ id: 'b1', text: 'Jullie ontwerpen' }],
  button: { label: 'Ga' },
  ...over,
})
const doors = (d: Record<string, unknown>) =>
  renderToStaticMarkup(<DoorCards locale="nl" doors={[door(d)]} />)

describe('doorCards: empty label and howLine leave nothing behind', () => {
  it('no label: no label line and no gap above the door title; no howLine: no line and the bullets keep their air', () => {
    const html = doors({ label: '', howLine: '' })
    expect(html).not.toContain('tracking-[0.14em]')
    expect(html).not.toContain('Hoe het werkt')
    // #179 renders the door title as h2 when the block has no section title, h3 under one.
    expect(html).not.toMatch(/<h[23][^>]*class="mt-2/)
    expect(html).toMatch(/<ul class="mt-6 /)
    expect(html).toContain('Jullie ontwerpen')
  })
  it('with both it keeps the label, the door title gap and the tight bullets', () => {
    const html = doors({})
    expect(html).toContain('Deur 1')
    expect(html).toMatch(/<h[23][^>]*class="mt-2 /)
    expect(html).toContain('Hoe het werkt')
    expect(html).toMatch(/<ul class="mt-2 /)
  })
})

describe('stepsShowcase / productShowcase: no label, no gap', () => {
  const steps = [
    { id: 's1', label: 'Stap 1', title: 'Eerste', text: null, frameKind: 'wireframe' as const },
    { id: 's2', label: '', title: 'Tweede', text: null, frameKind: 'live' as const },
    { id: 's3', label: null, title: 'Derde', text: null, frameKind: 'cms' as const },
  ]
  it('a blank step label renders no label span and the title has no top margin', () => {
    const html = renderToStaticMarkup(<StepRail steps={steps} />)
    expect(html.match(/tracking-\[0\.14em\]/g)).toHaveLength(1) // only "Stap 1"
    expect(html).toMatch(/class="mt-1 block text-\[15px\][^"]*">Eerste/)
    expect(html).toMatch(/class="block text-\[15px\][^"]*">Tweede/)
    expect(html).toMatch(/class="block text-\[15px\][^"]*">Derde/)
  })
  it('productShowcase: empty eyebrow renders nothing and the H2 starts flush', () => {
    const none = renderToStaticMarkup(<ProductShowcase locale="nl" eyebrow="" title="Titel" frame={{ kind: 'site', url: 'x.nl' } as never} />)
    expect(none).not.toContain('tracking-[0.14em]')
    expect(none).not.toMatch(/<h2[^>]*class="mt-2/)
    const some = renderToStaticMarkup(<ProductShowcase locale="nl" eyebrow="Kicker" title="Titel" frame={{ kind: 'site', url: 'x.nl' } as never} />)
    expect(some).toContain('Kicker')
    expect(some).toMatch(/<h2[^>]*class="mt-2 /)
  })
})
