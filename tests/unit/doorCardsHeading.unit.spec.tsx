import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
}))
vi.mock('@/components/custom/product/ProductLink', () => ({ ProductLink: () => <span>link</span> }))

import { DoorCards } from '@/components/custom/product/DoorCards'

type Props = Parameters<typeof DoorCards>[0]

const doors = [
  { id: 'd1', label: 'Deur 1', title: 'Voor ontwerpstudio’s' },
  { id: 'd2', label: 'Deur 2', title: 'Website laten maken' },
] as unknown as Props['doors']

const headings = (html: string) =>
  [...html.matchAll(/<(h[1-6])\b[^>]*>(.*?)<\/\1>/g)].map((m) => m[1] + ':' + m[2])

describe('DoorCards heading levels', () => {
  it('renders the door titles as h2 when the block has no section title, so no level is skipped after the page h1', () => {
    const html = renderToStaticMarkup(<DoorCards locale="nl" eyebrow={null} title={null} doors={doors} />)
    expect(headings(html)).toEqual(['h2:Voor ontwerpstudio’s', 'h2:Website laten maken'])
    expect(html).toContain(
      '<h2 class="mt-2 text-[clamp(26px,3vw,34px)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">Voor ontwerpstudio’s</h2>',
    )
  })

  it('keeps the door titles as h3 under the block section title (h2)', () => {
    const html = renderToStaticMarkup(<DoorCards locale="nl" eyebrow={null} title="Twee deuren" doors={doors} />)
    expect(headings(html)).toEqual(['h2:Twee deuren', 'h3:Voor ontwerpstudio’s', 'h3:Website laten maken'])
  })
})
