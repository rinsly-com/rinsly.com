// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { resolveI18n } from '@rinsly-com/site-core/lib/locale'

import { homeExtraRenderers } from '@/blockRenderers'
import { CheckAanvraagForm } from '@/components/check/CheckAanvraagForm'
import { CheckPageView } from '@/components/check/CheckPageView'
import { CheckRunner } from '@/components/check/CheckRunner'
import { siteConfig } from '@/site.config'

import {
  formatCountValue,
  parseCountText,
} from '../../node_modules/@rinsly-com/site-core/src/components/frontend/countUp'
import { staticRedirectLines } from '../../scripts/staticRedirects.mjs'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))

const root = join(import.meta.dirname, '../..')
const readRepo = (rel: string) => readFileSync(join(root, rel), 'utf8')

afterEach(() => {
  cleanup()
})

describe('Wave 1A bug 1: homepage never renders the 404 /nl/prijsvraag contest banner', () => {
  it('suppresses contestBar in homeExtraRenderers for both NL and EN', () => {
    const renderer = homeExtraRenderers['contestBar']
    expect(renderer).toBeTypeOf('function')
    expect(renderer({ blockType: 'contestBar' }, 'nl')).toBeNull()
    expect(renderer({ blockType: 'contestBar' }, 'en')).toBeNull()
  })

  it('wires [locale]/page.tsx to homeExtraRenderers', () => {
    const homeRoute = readRepo('src/app/(frontend)/[locale]/page.tsx')
    expect(homeRoute).toContain('homeExtraRenderers')
    expect(homeRoute).toContain('extraRenderers: homeExtraRenderers')
  })
})

describe('Wave 1A bug 2: EN and NL count-up preserves decimal and thousands separators', () => {
  const i18n = resolveI18n(siteConfig)

  it.each([
    { text: '€19.95', locale: 'en' as const, value: 19.95, mid: '€9.97', end: '€19.95' },
    { text: '€19,95', locale: 'nl' as const, value: 19.95, mid: '€9,97', end: '€19,95' },
    { text: '€1,995', locale: 'en' as const, value: 1995, mid: '€998', end: '€1,995' },
    { text: '€1.995', locale: 'nl' as const, value: 1995, mid: '€998', end: '€1.995' },
    { text: '€2,500', locale: 'en' as const, value: 2500, mid: '€1,250', end: '€2,500' },
    { text: '€2.500', locale: 'nl' as const, value: 2500, mid: '€1.250', end: '€2.500' },
    { text: '€1,099.45', locale: 'en' as const, value: 1099.45, mid: '€549.73', end: '€1,099.45' },
    { text: '€1.099,45', locale: 'nl' as const, value: 1099.45, mid: '€549,73', end: '€1.099,45' },
  ])('parses and formats $text ($locale) without corrupting separators', ({ text, locale, value, mid, end }) => {
    const parsed = parseCountText(text, i18n.htmlLang(locale))
    expect(parsed).not.toBeNull()
    if (!parsed) throw new Error(`Failed to parse ${text}`)
    expect(parsed.value).toBe(value)
    expect(formatCountValue(parsed, value / 2)).toBe(mid)
    expect(formatCountValue(parsed, value)).toBe(end)
  })
})

describe('Wave 1A bug 3: /en/check renders complete English while /nl/check stays formal Dutch (u)', () => {
  it('renders English copy on CheckPageView(en) with no Dutch leftovers', () => {
    const html = renderToString(<CheckPageView locale="en" />)
    expect(html).toContain('Test your website, free and instant')
    expect(html).toContain('What we test')
    expect(html).toContain('Speed')
    expect(html).toContain('Security')
    expect(html).toContain('Test my website now')
    expect(html).toContain('Request the free check')
    expect(html).not.toContain('Test uw website')
    expect(html).not.toContain('Wat we testen')
    expect(html).not.toContain('Test mijn website nu')
    expect(html).not.toContain('Vraag de gratis check aan')
  })

  it('keeps formal Dutch (u) copy on CheckPageView(nl)', () => {
    const html = renderToString(<CheckPageView locale="nl" />)
    expect(html).toContain('Test uw website, gratis en direct')
    expect(html).toContain('Wat we testen')
    expect(html).toContain('Vul uw websiteadres in')
    expect(html).toContain('Test mijn website nu')
    expect(html).toContain('Vraag de gratis check aan')
  })

  it('renders English validation and labels in CheckRunner(en) and CheckAanvraagForm(en)', () => {
    render(<CheckRunner locale="en" />)
    expect(screen.getByLabelText('Your website address')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Test my website now' })).toBeTruthy()
    cleanup()

    render(<CheckAanvraagForm locale="en" />)
    expect(screen.getByLabelText('Your website')).toBeTruthy()
    expect(screen.getByLabelText('Your name')).toBeTruthy()
    expect(screen.getByLabelText('Phone number')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Request the free check' }))
    expect(screen.getByRole('alert').textContent).toContain('Enter your website address, name, and phone number')
  })

  it('serves /nl/check and /en/check directly instead of redirecting them to /check', () => {
    const lines = staticRedirectLines('nl', ['nl', 'en'])
    expect(lines).not.toContain('/en/check    /check    301')
    expect(lines).not.toContain('/nl/check    /check    301')
    expect(lines).toContain('/en/check/*    /check/:splat    301')
    expect(lines).toContain('/nl/check/*    /check/:splat    301')

    const nextCfg = readRepo('next.config.ts')
    expect(nextCfg).not.toContain("source: '/:locale(nl|en)/check/:path*'")
    expect(nextCfg).toContain("source: '/:locale(nl|en)/check/:token+'")
  })
})
