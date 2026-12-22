import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Diagram } from '@/components/custom/Diagram'
import { PricingCards } from '@/components/custom/product/PricingCards'
import { ProductHero } from '@/components/custom/product/ProductHero'

const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')

function sliceSeed(startMarker: string, endMarker: string): string {
  const start = seed.indexOf(startMarker)
  const end = seed.indexOf(endMarker, start)
  if (start < 0 || end < start) throw new Error(`seed slice not found: ${startMarker} .. ${endMarker}`)
  return seed.slice(start, end)
}

const homeSeed = sliceSeed('/* ------------------------------- / (home)', '/* --------------------------- /partnerprogramma')
const platformSeed = sliceSeed('/* -------------------------------- /platform', '/* -------------------------------- /prijzen')
const prijzenSeed = sliceSeed('/* -------------------------------- /prijzen', '/* -------------------------------- /website')
const websiteSeed = sliceSeed('/* -------------------------------- /website', '/* ------------------------------- /cases')

const BANNED_JARGON = [
  /D1 Time Travel/i,
  /\brequests\b/i,
  /aan de edge/i,
  /at the edge/i,
  /edge-hosting/i,
  /edge hosting/i,
  /edge-netwerk/i,
  /edge network/i,
  /\b\d+\s*(?:MB|GB)\s+database\b/i,
  /\bMBs\b/,
]

describe('Wave 1A PR 2: Home starting build price', () => {
  it('renders starting build price on the NL home ProductHero without data-count', () => {
    const html = renderToStaticMarkup(
      <ProductHero
        locale="nl"
        title="Wij bouwen en hosten je website."
        sub="Een website die wij bouwen en bijhouden."
        priceChip={{ amount: 'Hosting vanaf €19,95', suffix: 'per maand, excl. btw' }}
        buttons={[]}
        variant="split"
        showcase={{ kind: 'business', url: 'jouwbedrijf.nl' }}
      />,
    )
    expect(html).toContain('Bouw vanaf €2.500')
    expect(html).toContain('excl. btw')
    expect(html).not.toMatch(/data-count[^>]*>[^<]*2\.500/)
  })

  it('renders starting build price on the EN home ProductHero without data-count', () => {
    const html = renderToStaticMarkup(
      <ProductHero
        locale="en"
        title="We build and host your website."
        sub="A website we build and maintain."
        priceChip={{ amount: 'Hosting from €19.95', suffix: 'a month, excl. VAT' }}
        buttons={[]}
        variant="split"
        showcase={{ kind: 'business', url: 'yourbusiness.com' }}
      />,
    )
    expect(html).toContain('Build from €2,500')
    expect(html).toContain('excl. VAT')
    expect(html).not.toMatch(/data-count[^>]*>[^<]*2,500/)
  })

  it('does not render the home build-price line on studio or environments heroes', () => {
    const studioHtml = renderToStaticMarkup(
      <ProductHero
        locale="nl"
        title="Partnerprogramma"
        sub="Voor ontwerpstudio’s."
        priceChip={{ amount: '10%', suffix: 'aandeel' }}
        buttons={[]}
        variant="split"
        showcase={{ kind: 'studio', url: 'studio.nl' }}
      />,
    )
    expect(studioHtml).not.toContain('Bouw vanaf €2.500')
  })
})

describe('Wave 1A PR 2: EU B2B reverse-charge VAT note on PricingCards', () => {
  const samplePlans = [
    {
      id: 'plan-1',
      title: 'One-pager',
      price: '€19,95',
      period: '/ mnd',
      features: [{ id: 'f1', text: 'Snelle hosting', included: true }],
      button: { label: 'Vraag een voorstel aan', type: 'external' as const, url: '/nl/contact' },
    },
  ]

  it('renders the NL EU B2B reverse-charge VAT note', () => {
    const html = renderToStaticMarkup(<PricingCards locale="nl" plans={samplePlans} />)
    expect(html).toContain('exclusief 21% btw')
    expect(html).toContain('btw-nummer')
    expect(html).toContain('0% btw')
    expect(html).toContain('btw verlegd')
  })

  it('renders the EN EU B2B reverse-charge VAT note', () => {
    const html = renderToStaticMarkup(<PricingCards locale="en" plans={samplePlans} />)
    expect(html).toContain('exclude 21% VAT')
    expect(html).toContain('VAT number')
    expect(html).toContain('0% VAT')
    expect(html).toContain('reverse charge')
  })
})

describe('Wave 1A PR 2: Plain-language Diagram labels (no dev jargon)', () => {
  for (const locale of ['nl', 'en'] as const) {
    for (const kind of ['oneEngineFleet', 'figmaToProduction'] as const) {
      it(`${kind} (${locale}) avoids edge/CMS/package jargon`, () => {
        const html = renderToStaticMarkup(<Diagram kind={kind} locale={locale} />)
        expect(html).not.toMatch(/\bedge\b/i)
        expect(html).not.toContain('@rinsly-com/site-core')
        expect(html).not.toContain('D1 Time Travel')
        expect(html).not.toMatch(/\brequests\b/i)
      })
    }
  }
})

describe('Wave 1A PR 2: Seed copy on home, /prijzen, /website, /platform', () => {
  const pages = [
    ['home', homeSeed],
    ['platform', platformSeed],
    ['prijzen', prijzenSeed],
    ['website', websiteSeed],
  ] as const

  for (const [name, source] of pages) {
    it(`${name} seed copy contains zero banned dev jargon`, () => {
      for (const pattern of BANNED_JARGON) {
        expect(source, `${name} matched ${pattern}`).not.toMatch(pattern)
      }
    })
  }

  it('home seed copy mentions the starting build price in NL and EN', () => {
    expect(homeSeed).toContain('€2.500')
    expect(homeSeed).toContain('€2,500')
  })

  it('prijzen seed copy includes the EU B2B reverse-charge VAT note in NL and EN', () => {
    expect(prijzenSeed).toContain('btw verlegd')
    expect(prijzenSeed).toContain('reverse charge')
  })

  it('home, platform, and website seed copy use informal Dutch je instead of u/uw', () => {
    for (const [name, source] of [
      ['home', homeSeed],
      ['platform', platformSeed],
      ['website', websiteSeed],
    ] as const) {
      expect(source, `${name} contains formal u/uw`).not.toMatch(/\b(?:u|uw)\b/)
    }
  })
})

describe('Wave 1A: traffic limits keep the request unit', () => {
  it('does not relabel request limits as page views', () => {
    expect(prijzenSeed).not.toMatch(/page views|pagina-aanvragen/i)
    expect(prijzenSeed).toContain('up to 1 million hits/mo')
    expect(prijzenSeed).toContain('tot 1 miljoen aanvragen/mnd')
    expect(prijzenSeed).toContain('€2 per extra million hits a month')
    expect(prijzenSeed).toContain('€2 per extra miljoen aanvragen per maand')
  })
})
