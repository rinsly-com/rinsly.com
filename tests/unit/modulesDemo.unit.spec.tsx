// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { staticRedirectLines } from '../../scripts/staticRedirects.mjs'
import {
  calculateQuoteSummary,
  clampInt,
  formatEur,
  resolveConsentTelemetry,
  resolveModulesLocale,
  validateBookingUrl,
  validatePaymentLinkUrl,
} from '@/lib/modulesDemo'
import { ModulesPageView } from '@/components/modules/ModulesPageView'
import { modulesMetadata } from '@/components/modules/modulesCopy'

afterEach(() => {
  cleanup()
})

describe('modulesDemo domain logic', () => {
  it('resolves supported locales and defaults unknown values to nl', () => {
    expect(resolveModulesLocale('nl')).toBe('nl')
    expect(resolveModulesLocale('en')).toBe('en')
    expect(resolveModulesLocale('de')).toBe('nl')
    expect(resolveModulesLocale('')).toBe('nl')
  })

  it('validates booking URLs and rejects unsafe protocols', () => {
    expect(validateBookingUrl('https://cal.com/praktijk/intake')).toEqual({
      kind: 'valid',
      normalizedUrl: 'https://cal.com/praktijk/intake',
      provider: 'cal',
      host: 'cal.com',
    })
    expect(validateBookingUrl('https://calendly.com/studio/intro')).toEqual({
      kind: 'valid',
      normalizedUrl: 'https://calendly.com/studio/intro',
      provider: 'calendly',
      host: 'calendly.com',
    })
    expect(validateBookingUrl('https://book.example.nl/afspraak')).toEqual({
      kind: 'valid',
      normalizedUrl: 'https://book.example.nl/afspraak',
      provider: 'other-https',
      host: 'book.example.nl',
    })
    expect(validateBookingUrl('javascript:alert(1)')).toEqual({
      kind: 'invalid',
      reason: 'unsafe-protocol',
    })
    expect(validateBookingUrl('http://cal.com/praktijk/intake')).toEqual({
      kind: 'invalid',
      reason: 'unsafe-protocol',
    })
    expect(validateBookingUrl('data:text/html,<script>alert(1)</script>')).toEqual({
      kind: 'invalid',
      reason: 'unsafe-protocol',
    })
    expect(validateBookingUrl('   ')).toEqual({
      kind: 'invalid',
      reason: 'empty',
    })
    expect(validateBookingUrl('not a url')).toEqual({
      kind: 'invalid',
      reason: 'malformed',
    })
    expect(validateBookingUrl('https://user:pass@cal.com/intake')).toEqual({
      kind: 'invalid',
      reason: 'malformed',
    })
  })

  it('clamps numeric inputs safely and calculates quote totals', () => {
    expect(clampInt(-10, 0, 20)).toBe(0)
    expect(clampInt(999, 0, 20)).toBe(20)
    expect(clampInt(Number.NaN, 0, 20)).toBe(0)
    expect(clampInt(Number.POSITIVE_INFINITY, 0, 20)).toBe(0)
    expect(clampInt(4.7, 0, 20)).toBe(5)

    const base = calculateQuoteSummary({
      scope: 'one-pager',
      extraPages: 0,
      monthlyVisitors: 1000,
      multilingual: false,
      bookingModule: false,
      analyticsSetup: false,
    })
    const expanded = calculateQuoteSummary({
      scope: 'custom-app',
      extraPages: 25,
      monthlyVisitors: 500000,
      multilingual: true,
      bookingModule: true,
      analyticsSetup: true,
    })

    expect(base.oneTimeMin).toBeGreaterThan(0)
    expect(base.oneTimeMax).toBeGreaterThan(base.oneTimeMin)
    expect(expanded.extraPagesClamped).toBe(20)
    expect(expanded.monthlyVisitorsClamped).toBe(100000)
    expect(expanded.oneTimeMin).toBeGreaterThan(base.oneTimeMin)
    expect(expanded.monthlyCare).toBeGreaterThanOrEqual(base.monthlyCare)
    expect(formatEur(1250, 'nl')).toMatch(/€/)
    expect(formatEur(1250, 'en')).toMatch(/€/)
  })

  it('enforces the payment host allowlist for Stripe, Mollie, and Shopify', () => {
    expect(validatePaymentLinkUrl('https://buy.stripe.com/test_demo123')).toEqual({
      kind: 'valid',
      provider: 'stripe',
      host: 'buy.stripe.com',
      normalizedUrl: 'https://buy.stripe.com/test_demo123',
    })
    expect(validatePaymentLinkUrl('https://payment-link.mollie.com/payment/demo')).toEqual({
      kind: 'valid',
      provider: 'mollie',
      host: 'payment-link.mollie.com',
      normalizedUrl: 'https://payment-link.mollie.com/payment/demo',
    })
    expect(validatePaymentLinkUrl('https://voorbeeld-shop.myshopify.com/cart/123:1')).toEqual({
      kind: 'valid',
      provider: 'shopify',
      host: 'voorbeeld-shop.myshopify.com',
      normalizedUrl: 'https://voorbeeld-shop.myshopify.com/cart/123:1',
    })

    expect(validatePaymentLinkUrl('https://buy.stripe.com.evil.example/pay')).toEqual({
      kind: 'invalid',
      reason: 'host-not-allowed',
    })
    expect(validatePaymentLinkUrl('https://myshopify.com/cart/1')).toEqual({
      kind: 'invalid',
      reason: 'host-not-allowed',
    })
    expect(validatePaymentLinkUrl('https://evil.example/checkout')).toEqual({
      kind: 'invalid',
      reason: 'host-not-allowed',
    })
    expect(validatePaymentLinkUrl('http://buy.stripe.com/test_demo123')).toEqual({
      kind: 'invalid',
      reason: 'unsafe-protocol',
    })
    expect(validatePaymentLinkUrl('javascript:alert(1)')).toEqual({
      kind: 'invalid',
      reason: 'unsafe-protocol',
    })
  })

  it('tracks zero external requests before HubSpot consent is granted', () => {
    expect(resolveConsentTelemetry('denied')).toEqual({
      state: 'denied',
      externalRequests: 0,
      thirdPartyCookies: 0,
      hubspotLoaded: false,
    })
    expect(resolveConsentTelemetry('granted')).toEqual({
      state: 'granted',
      externalRequests: 1,
      thirdPartyCookies: 0,
      hubspotLoaded: true,
    })
  })
})

describe('static /modules redirect and metadata', () => {
  it('redirects bare /modules to /nl/modules in staticRedirects', () => {
    const lines = staticRedirectLines('nl', ['nl', 'en'])
    expect(lines).toContain('/modules    /nl/modules    308')
    expect(lines.indexOf('/modules    /nl/modules    308')).toBeLessThan(
      lines.indexOf('/:a/    /:a    308'),
    )
  })

  it('builds localized metadata with canonical and hreflang alternates', () => {
    const nlMeta = modulesMetadata('nl')
    const enMeta = modulesMetadata('en')

    expect(nlMeta.alternates?.canonical).toBe('https://rinsly.com/nl/modules')
    expect(enMeta.alternates?.canonical).toBe('https://rinsly.com/en/modules')
    expect(nlMeta.alternates?.languages).toEqual({
      'nl-NL': 'https://rinsly.com/nl/modules',
      en: 'https://rinsly.com/en/modules',
      'x-default': 'https://rinsly.com/nl/modules',
    })
  })
})

describe('ModulesPageView interactive UI', () => {
  it('renders NL plain-Dutch copy and links bottom CTA to /nl/offerte', () => {
    render(<ModulesPageView locale="nl" />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/modules/i)
    const ctaLink = screen.getByRole('link', { name: /vraag een offerte aan/i })
    expect(ctaLink.getAttribute('href')).toBe('/nl/offerte')
  })

  it('renders EN plain-English copy and links bottom CTA to /en/offerte', () => {
    render(<ModulesPageView locale="en" />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/modules/i)
    const ctaLink = screen.getByRole('link', { name: /request a quote/i })
    expect(ctaLink.getAttribute('href')).toBe('/en/offerte')
  })

  it('supports interactive Zero-PHI booking mode switching and live URL validation', () => {
    render(<ModulesPageView locale="en" />)
    const bookingRegion = screen.getByRole('region', { name: /zero-phi booking/i })

    const sandboxButton = within(bookingRegion).getByRole('button', {
      name: /sandboxed preview/i,
    })
    fireEvent.click(sandboxButton)
    expect(sandboxButton.getAttribute('aria-pressed')).toBe('true')
    expect(within(bookingRegion).getByText(/sandboxed preview frame/i)).toBeTruthy()

    const urlInput = within(bookingRegion).getByLabelText(/booking url/i)
    fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } })
    expect(within(bookingRegion).getByText('Blocked')).toBeTruthy()

    fireEvent.change(urlInput, { target: { value: 'https://calendly.com/demo/intro' } })
    expect(within(bookingRegion).getByText(/Accepted · Calendly/)).toBeTruthy()
  })

  it('walks through the 3-step quote calculator with Back/Next and live output', () => {
    render(<ModulesPageView locale="en" />)
    const calcRegion = screen.getByRole('region', { name: /quote.*calculator/i })

    fireEvent.click(within(calcRegion).getByRole('radio', { name: /company website/i }))
    fireEvent.click(within(calcRegion).getByRole('button', { name: /next/i }))

    const extraPagesInput = within(calcRegion).getByLabelText(/extra pages/i)
    fireEvent.change(extraPagesInput, { target: { value: '4' } })
    fireEvent.click(within(calcRegion).getByRole('checkbox', { name: /multilingual/i }))
    fireEvent.click(within(calcRegion).getByRole('button', { name: /next/i }))

    expect(within(calcRegion).getByText(/indicative estimate/i)).toBeTruthy()
    expect(within(calcRegion).getAllByText(/€/).length).toBeGreaterThanOrEqual(2)

    fireEvent.click(within(calcRegion).getByRole('button', { name: /back/i }))
    expect(within(calcRegion).getByLabelText(/extra pages/i)).toBeTruthy()

    const stepTwoTab = within(calcRegion).getByRole('tab', { name: /2\. options/i })
    fireEvent.keyDown(stepTwoTab, { key: 'ArrowRight' })
    expect(within(calcRegion).getByText(/indicative estimate/i)).toBeTruthy()
  })

  it('validates payment hosts and safely previews handoff without navigating', () => {
    render(<ModulesPageView locale="en" />)
    const payRegion = screen.getByRole('region', { name: /payment/i })

    const input = within(payRegion).getByLabelText(/test a checkout url/i)
    fireEvent.change(input, { target: { value: 'https://evil.example/pay' } })
    expect(within(payRegion).getByText('Not on the allowlist')).toBeTruthy()

    fireEvent.change(input, { target: { value: 'https://payment-link.mollie.com/payment/demo' } })
    expect(within(payRegion).getByText(/Allowlisted host · mollie/)).toBeTruthy()

    const previewBtn = within(payRegion).getAllByRole('button', { name: /preview handoff/i })[0]
    fireEvent.click(previewBtn)
    expect(within(payRegion).getByText(/simulated handoff preview/i)).toBeTruthy()
  })

  it('keeps HubSpot at 0 external requests until visitor grants consent and supports reset', () => {
    render(<ModulesPageView locale="en" />)
    const consentRegion = screen.getByRole('region', { name: /consent-aware/i })

    expect(within(consentRegion).getByText(/0 external requests/i)).toBeTruthy()

    fireEvent.click(within(consentRegion).getByRole('button', { name: /allow hubspot demo/i }))
    expect(within(consentRegion).getByText(/consent granted/i)).toBeTruthy()

    fireEvent.click(within(consentRegion).getByRole('button', { name: /reset consent/i }))
    expect(within(consentRegion).getByText(/0 external requests/i)).toBeTruthy()
  })
})
