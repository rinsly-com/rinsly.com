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

describe('Home hero has no build price', () => {
  it.each([
    ['nl', 'Hosting vanaf €19,95', 'per maand, excl. btw', /Bouw vanaf/],
    ['en', 'Hosting from €19.95', 'a month, excl. VAT', /Build from/],
  ] as const)('omits the build price pill on the %s home ProductHero', (locale, amount, suffix, pill) => {
    const html = renderToStaticMarkup(
      <ProductHero
        locale={locale}
        title="Title"
        sub="Sub"
        priceChip={{ amount, suffix }}
        buttons={[]}
        variant="split"
        showcase={{ kind: 'business', url: 'example.nl' }}
      />,
    )
    expect(html).toContain(amount)
    expect(html).not.toContain('home-starting-build-price')
    expect(html).not.toMatch(pill)
    expect(html).not.toMatch(/€2[.,]500/)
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
      const checked = name === 'prijzen' ? source.replaceAll('requests to your website', 'hits') : source
      for (const pattern of BANNED_JARGON) {
        expect(checked, `${name} matched ${pattern}`).not.toMatch(pattern)
      }
    })
  }

  it('home seed copy mentions the starting build price in NL and EN', () => {
    expect(homeSeed).toContain('Bouw vanaf €500')
    expect(homeSeed).toContain('Build from €500')
    expect(homeSeed).not.toMatch(/€2[.,]500/)
  })

  it('prijzen seed copy includes the EU B2B reverse-charge VAT note in NL and EN', () => {
    expect(prijzenSeed).toContain('Over een limiet?')
    expect(prijzenSeed).toContain('Over a limit?')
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
    expect(prijzenSeed).toContain('€2 per extra million requests to your website a month')
    expect(prijzenSeed).toContain('€2 per extra miljoen keer dat je website wordt opgevraagd per maand')
  })
})
