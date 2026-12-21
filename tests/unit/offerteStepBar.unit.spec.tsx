import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Turnstile: () => <div data-testid="turnstile" />,
}))

import { OfferteForm } from '@/components/OfferteForm'
import { OfferteStepBar } from '@/components/OfferteStepBar'

describe('OfferteStepBar', () => {
  const nlClientSteps = ['Wie', 'Gegevens', 'Abonnement', 'Wensen', 'Verzenden'] as const
  const enClientSteps = ['Who', 'Details', 'Subscription', 'Needs', 'Confirm'] as const
  const nlPartnerSteps = ['Wie', 'Studio', 'Werkwijze', 'Verzenden'] as const

  it('top-aligns step bars and prevents desktop label wrapping', () => {
    const html = renderToStaticMarkup(<OfferteStepBar steps={nlClientSteps} currentStep={0} />)

    expect(html).toContain('items-start')
    expect(html).not.toContain('items-center')
    expect(html).toContain('sm:flex-auto')
    expect(html).toContain('whitespace-nowrap')
    expect(html).toContain('3. Abonnement')
  })

  it('keeps screen-reader labels on mobile while showing a single active-step caption', () => {
    const html = renderToStaticMarkup(<OfferteStepBar steps={nlClientSteps} currentStep={2} />)

    expect(html).toContain('aria-current="step"')
    expect(html).toContain('sr-only')
    expect(html).toContain('sm:not-sr-only')
    expect(html).toContain('sm:hidden')
    expect(html).toContain('>3. Abonnement<')
    expect(html).toContain('>3 / 5<')
  })

  it('supports EN client steps and 4-step partner path', () => {
    const enHtml = renderToStaticMarkup(<OfferteStepBar steps={enClientSteps} currentStep={2} />)
    expect(enHtml).toContain('>3. Subscription<')
    expect(enHtml).toContain('>3 / 5<')

    const partnerHtml = renderToStaticMarkup(<OfferteStepBar steps={nlPartnerSteps} currentStep={1} />)
    expect(partnerHtml).toContain('>2. Studio<')
    expect(partnerHtml).toContain('>2 / 4<')
  })

  it('wires OfferteStepBar inside OfferteForm for both nl and en', () => {
    const nlForm = renderToStaticMarkup(<OfferteForm locale="nl" />)
    expect(nlForm).toContain('3. Abonnement')
    expect(nlForm).toContain('1 / 5')
    expect(nlForm).toContain('sm:flex-auto')

    const enForm = renderToStaticMarkup(<OfferteForm locale="en" />)
    expect(enForm).toContain('3. Subscription')
    expect(enForm).toContain('1 / 5')
    expect(enForm).toContain('sm:flex-auto')
  })
})
