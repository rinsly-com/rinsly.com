import { describe, expect, it } from 'vitest'

import { buildCheckPreviewModel, type CheckDetectedSignals } from '@/lib/checkPreview'

const base: CheckDetectedSignals = {
  domain: 'example.nl',
  businessName: 'Example',
  reachable: true,
  httpsUpgraded: true,
  hasViewport: false,
  hasMetaDescription: false,
  hasTitle: false,
  hasHsts: true,
  hasCsp: true,
  wordpress: false,
  grades: { moderniteit: 60, snelheid: 60, mobiel: 60, vindbaarheid: 60, veiligheid: 60 },
  findings: [],
}

const ids = (detected: CheckDetectedSignals) =>
  buildCheckPreviewModel({ normalizedUrl: null, detected, locale: 'en' }).improvements.map(
    (item) => item.id,
  )

describe('preview of an incomplete homepage body', () => {
  it('reports missing viewport and metadata when the body was read in full', () => {
    expect(ids(base)).toEqual(expect.arrayContaining(['mobile', 'seo']))
  })

  it('does not report tags that may not have arrived', () => {
    const shown = ids({ ...base, htmlIncomplete: true })
    expect(shown).not.toContain('mobile')
    expect(shown).not.toContain('seo')
  })

  it('still reports tags that did arrive', () => {
    expect(ids({ ...base, htmlIncomplete: true, hasViewport: true })).toContain('mobile')
  })

  it('tells English visitors the homepage did not load fully', () => {
    const model = buildCheckPreviewModel({
      normalizedUrl: null,
      detected: {
        ...base,
        htmlIncomplete: true,
        hasViewport: true,
        hasTitle: true,
        hasMetaDescription: true,
      },
      locale: 'en',
    })
    expect(model.improvements.map((item) => item.id)).toContain('incomplete')
    expect(model.findings.join(' ')).toMatch(/did not load fully/)
  })

  it('has no coverage item when the body was read in full', () => {
    expect(ids(base)).not.toContain('incomplete')
  })
})
