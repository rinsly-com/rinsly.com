import { describe, expect, it } from 'vitest'

import { RINSLY_LOGO_KEY, staticCdnSrc, staticCdnSrcSet } from '../../src/lib/staticCdn'
import { siteConfig } from '../../src/site.config'

describe('static images on cdn.rinsly.com', () => {
  it('serves the logo fallback from the rinsly CDN bucket', () => {
    expect(siteConfig.logo).toBe('https://cdn.rinsly.com/rinsly/rinsly-logo.png?w=640&q=75')
  })

  it('builds srcSet entries only from allowlisted CDN widths', () => {
    expect(staticCdnSrcSet(RINSLY_LOGO_KEY, [24, 640])).toBe(
      'https://cdn.rinsly.com/rinsly/rinsly-logo.png?w=24&q=75 24w, https://cdn.rinsly.com/rinsly/rinsly-logo.png?w=640&q=75 640w',
    )
  })

  it('keeps the key a single flat path segment', () => {
    expect(staticCdnSrc('a/b.png', 640)).toBe('https://cdn.rinsly.com/rinsly/a%2Fb.png?w=640&q=75')
  })
})
