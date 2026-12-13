import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Eyebrow: ({ children }: { children: unknown }) => <span>{children as string}</span>,
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
}))
vi.mock('@/components/custom/product/ProductLink', () => ({ ProductLink: () => <span>link</span> }))

import { CmsPhone, MiniEnvironments } from '@/components/custom/product/Frames'
import { ProductHero } from '@/components/custom/product/ProductHero'

describe('redesign v8 frames', () => {
  it('the phone draws the save label from the CMS, and an empty button without one; no notch, no side rail, no images', () => {
    const nl = renderToStaticMarkup(<CmsPhone saveLabel="Opslaan" />)
    expect(nl).toContain('>Opslaan<')
    expect(nl).not.toMatch(/<img|<svg|url\(/)
    const en = renderToStaticMarkup(<CmsPhone saveLabel="Save" />)
    expect(en).toContain('>Save<')
    expect(en).not.toContain('Opslaan')
    const empty = renderToStaticMarkup(<CmsPhone saveLabel={null} />)
    expect(empty).not.toContain('Opslaan')
    expect(empty).not.toContain('Save')
    expect(empty).toContain('aria-hidden="true"')
  })

  it('Live/Staging labels come from the CMS; without them only the windows are drawn', () => {
    const nl = renderToStaticMarkup(<MiniEnvironments liveLabel="Live" stagingLabel="Staging" />)
    expect(nl).toContain('>Live<')
    expect(nl).toContain('>Staging<')
    expect(nl).not.toMatch(/€|<img|<svg/)
    const en = renderToStaticMarkup(<MiniEnvironments />)
    expect(en).not.toMatch(/Live|Staging/)
  })

  it('productHero renders the environments frame and hides an empty price chip', () => {
    const html = renderToStaticMarkup(
      <ProductHero
        locale="nl"
        title="Prijzen"
        sub="Sub"
        priceChip={{ amount: null, suffix: null }}
        buttons={[]}
        variant="split"
        showcase={{ kind: 'environments', url: 'example.nl', badge: 'Managed', caption: 'Voorbeeldindeling', liveLabel: 'Live', stagingLabel: 'Staging' }}
      />,
    )
    expect(html).toContain('>Live<')
    expect(html).not.toContain('data-count')
    // The centred prijzen hero (627d144, 8 Dec 2026, merged in #152) draws the Live/Staging
    // windows side by side without the browser frame, and no longer renders showcase.caption.
    expect(html).not.toContain('Voorbeeldindeling')
    expect(html).not.toContain('<figcaption')
  })
})
