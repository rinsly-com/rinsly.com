// @vitest-environment jsdom

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'

import { CheckInteractiveFlow } from '@/components/check/CheckInteractiveFlow'
import { CheckPreview } from '@/components/check/CheckPreview'
import {
  buildCheckPreviewModel,
  normalizePublicSiteUrl,
  siteDomainFromHostname,
  type CheckDetectedSignals,
} from '@/lib/checkPreview'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@rinsly-com/site-core/ui', () => ({
  Eyebrow: ({ children }: { children?: React.ReactNode }) => createElement('span', null, children),
  Icon: () => null,
  Section: ({ children, className }: { children?: React.ReactNode; className?: string }) =>
    createElement('section', { className }, children),
  SectionHeading: ({ header }: { header: { title: string; eyebrow?: string; intro?: string } }) =>
    createElement('div', null, createElement('h2', null, header.title)),
  Turnstile: () => null,
  turnstileHeaders: () => ({}),
}))

const roots: Root[] = []

function mount(ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  let root!: Root
  act(() => {
    root = createRoot(container)
    root.render(ui)
  })
  roots.push(root)
  return container
}

afterEach(() => {
  for (const root of roots) act(() => { root.unmount(); })
  roots.length = 0
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const SAMPLE_DETECTED: CheckDetectedSignals = {
  domain: 'kapsalon-jan.nl',
  businessName: 'Kapsalon Jan',
  title: 'Kapsalon Jan | Eindhoven',
  reachable: true,
  httpsUpgraded: false,
  hasViewport: false,
  hasMetaDescription: false,
  hasTitle: true,
  hasHsts: false,
  hasCsp: false,
  wordpress: true,
  ttfbMs: 1420,
  grades: {
    moderniteit: 40,
    snelheid: 45,
    mobiel: 15,
    vindbaarheid: 55,
    veiligheid: 20,
  },
  findings: [
    'de site is ook bereikbaar via onbeveiligd http://, bezoekers worden niet naar https doorgestuurd',
    'geen mobiele weergave, terwijl meer dan de helft van uw bezoekers op een telefoon kijkt',
  ],
}

describe('normalizePublicSiteUrl', () => {
  it('normalizes valid public domains and http(s) URLs', () => {
    expect(normalizePublicSiteUrl('kapsalon-jan.nl')).toEqual({
      href: 'https://kapsalon-jan.nl/',
      origin: 'https://kapsalon-jan.nl',
      hostname: 'kapsalon-jan.nl',
      domain: 'kapsalon-jan.nl',
    })
    expect(normalizePublicSiteUrl('  https://www.BuroJazz.nl/contact  ')).toEqual({
      href: 'https://www.burojazz.nl/contact',
      origin: 'https://www.burojazz.nl',
      hostname: 'www.burojazz.nl',
      domain: 'burojazz.nl',
    })
    expect(normalizePublicSiteUrl('http://voorbeeld.nl/over')).toEqual({
      href: 'http://voorbeeld.nl/over',
      origin: 'http://voorbeeld.nl',
      hostname: 'voorbeeld.nl',
      domain: 'voorbeeld.nl',
    })
  })

  it('rejects XSS schemes, credentials, private IPs, and non-public hosts', () => {
    const unsafeInputs = [
      '',
      '   ',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(document.domain)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://example.nl',
      'mailto:info@example.nl',
      'https://user:pass@example.nl',
      'localhost',
      'localhost:3000',
      'app.localhost',
      '127.0.0.1',
      '0.0.0.0',
      '10.0.0.5',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.1.1',
      '169.254.169.254',
      '[::1]',
      'router.local',
      'db.internal',
      'printer.lan',
      'https://example.nl:8443',
      'example.nl/<script>',
      'not a url.nl',
      'singlelabel',
    ]
    for (const input of unsafeInputs) {
      expect(normalizePublicSiteUrl(input), input).toBeNull()
    }
  })

  it('keeps www. when stripping it would leave a bare suffix', () => {
    expect(normalizePublicSiteUrl('www.com')?.domain).toBe('www.com')
    expect(normalizePublicSiteUrl('www.co.uk')?.domain).toBe('www.co.uk')
    expect(normalizePublicSiteUrl('www.example.co.uk')?.domain).toBe('example.co.uk')
    expect(siteDomainFromHostname('www.com.au')).toBe('www.com.au')
  })

  it('accepts bare host:port on default ports only', () => {
    expect(normalizePublicSiteUrl('example.nl:443')?.hostname).toBe('example.nl')
    expect(normalizePublicSiteUrl('example.nl:80/over')?.hostname).toBe('example.nl')
    expect(normalizePublicSiteUrl('example.nl:8443')).toBeNull()
  })

  it('pairs a bare default port with its own scheme', () => {
    expect(normalizePublicSiteUrl('example.nl:80')?.href).toBe('http://example.nl/')
    expect(normalizePublicSiteUrl('example.nl:80/over')?.href).toBe('http://example.nl/over')
    expect(normalizePublicSiteUrl('example.nl:443')?.href).toBe('https://example.nl/')
    expect(normalizePublicSiteUrl('https://example.nl:80')).toBeNull()
    expect(normalizePublicSiteUrl('http://example.nl:443')).toBeNull()
    expect(normalizePublicSiteUrl('localhost:80')).toBeNull()
    expect(normalizePublicSiteUrl('127.0.0.1:80')).toBeNull()
    expect(normalizePublicSiteUrl('example.nl:80/<script>')).toBeNull()
  })
})

describe('buildCheckPreviewModel', () => {
  it('is deterministic for the same domain and never fabricates metrics without detected data', () => {
    const url = normalizePublicSiteUrl('kapsalon-jan.nl')
    const first = buildCheckPreviewModel({ normalizedUrl: url, locale: 'nl' })
    const second = buildCheckPreviewModel({ normalizedUrl: url, locale: 'nl' })

    expect(first).toEqual(second)
    expect(first.isPlaceholder).toBe(false)
    expect(first.hasRealCheckData).toBe(false)
    expect(first.domain).toBe('kapsalon-jan.nl')
    expect(first.brandName).toBe('Kapsalon Jan')
    expect(first.grades).toBeNull()
    expect(first.findings).toEqual([])
    expect(first.improvements).toEqual([])
    expect(first.platformFeatures).toHaveLength(4)
  })

  it('grounds improvements and grades strictly in real detected check signals', () => {
    const url = normalizePublicSiteUrl('kapsalon-jan.nl')
    const model = buildCheckPreviewModel({
      normalizedUrl: url,
      detected: SAMPLE_DETECTED,
      locale: 'nl',
    })

    expect(model.hasRealCheckData).toBe(true)
    expect(model.brandName).toBe('Kapsalon Jan')
    expect(model.grades).toEqual(SAMPLE_DETECTED.grades)
    expect(model.findings).toEqual(SAMPLE_DETECTED.findings)
    expect(model.improvements.some((item) => item.id === 'https')).toBe(true)
    expect(model.improvements.some((item) => item.id === 'mobile')).toBe(true)
    expect(model.improvements.some((item) => item.id === 'speed' && item.currentStatus.includes('1420 ms'))).toBe(true)
    expect(model.improvements.some((item) => item.id === 'cms')).toBe(true)
  })

  it('shows no grades when the site was unreachable', () => {
    const model = buildCheckPreviewModel({
      normalizedUrl: null,
      detected: { ...SAMPLE_DETECTED, reachable: false },
      locale: 'nl',
    })
    expect(model.hasRealCheckData).toBe(true)
    expect(model.grades).toBeNull()
    expect(model.improvements.map((item) => item.id)).toEqual(['reachable'])
  })

  it('localises findings on locale="en" instead of showing the Dutch server text', () => {
    const model = buildCheckPreviewModel({ normalizedUrl: null, detected: SAMPLE_DETECTED, locale: 'en' })
    expect(model.findings.length).toBeGreaterThan(0)
    for (const finding of SAMPLE_DETECTED.findings) expect(model.findings).not.toContain(finding)
    expect(model.findings).toContain('No mobile viewport tag detected')
  })

  it('only reports an HTTPS redirect when it was confirmed', () => {
    const https = (detected: CheckDetectedSignals) =>
      buildCheckPreviewModel({ normalizedUrl: null, detected, locale: 'en' }).improvements.find(
        (item) => item.id === 'https',
      )
    expect(https({ ...SAMPLE_DETECTED, httpsUpgraded: true })?.currentStatus).toBe('HTTP traffic redirects to HTTPS')
    const closed = https({ ...SAMPLE_DETECTED, httpsUpgraded: false, httpNotUpgraded: false })
    expect(closed?.currentStatus).toContain('no redirect could be confirmed')
    expect(closed?.severity).toBe('good')
    expect(https({ ...SAMPLE_DETECTED, httpsUpgraded: false, httpNotUpgraded: true })?.severity).toBe('issue')
  })

  it('produces English labels on locale="en" and formal Dutch u/uw on locale="nl"', () => {
    const url = normalizePublicSiteUrl('acme-studio.com')
    const nl = buildCheckPreviewModel({ normalizedUrl: url, detected: SAMPLE_DETECTED, locale: 'nl' })
    const en = buildCheckPreviewModel({ normalizedUrl: url, detected: SAMPLE_DETECTED, locale: 'en' })

    expect(nl.platformFeatures.map((f) => f.title).join(' ')).toMatch(/point-in-time restore/i)
    expect(en.platformFeatures.map((f) => f.title).join(' ')).toMatch(/point-in-time restore/i)
    expect(nl.platformFeatures.map((f) => f.detail).join(' ')).not.toMatch(/\b(je|jouw)\b/i)
    expect(en.improvements.some((item) => item.currentStatus.includes('HTTP'))).toBe(true)
  })
})

describe('CheckPreview component', () => {
  it('supports accessible Desktop / Mobile radiogroup toggle with click and keyboard navigation', () => {
    const onRequestPreview = vi.fn()
    mount(
      createElement(CheckPreview, {
        locale: 'nl',
        normalizedUrl: normalizePublicSiteUrl('kapsalon-jan.nl'),
        detected: SAMPLE_DETECTED,
        onRequestPreview,
      }),
    )

    expect(screen.getByText('Zo kan uw site eruitzien op Rinsly')).toBeTruthy()
    const group = screen.getByRole('radiogroup', { name: /weergave/i })
    const desktopRadio = within(group).getByRole('radio', { name: /desktop/i })
    const mobileRadio = within(group).getByRole('radio', { name: /mobiel/i })

    expect(desktopRadio.getAttribute('aria-checked')).toBe('true')
    expect(mobileRadio.getAttribute('aria-checked')).toBe('false')
    expect(document.querySelector('[data-preview-viewport="desktop"]')).toBeTruthy()

    fireEvent.keyDown(desktopRadio, { key: 'ArrowRight' })
    expect(desktopRadio.getAttribute('aria-checked')).toBe('false')
    expect(mobileRadio.getAttribute('aria-checked')).toBe('true')
    expect(document.querySelector('[data-preview-viewport="mobile"]')).toBeTruthy()

    fireEvent.keyDown(mobileRadio, { key: 'ArrowLeft' })
    expect(desktopRadio.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(mobileRadio)
    expect(mobileRadio.getAttribute('aria-checked')).toBe('true')

    const cta = screen.getByRole('button', { name: /vraag een persoonlijk voorstel aan/i })
    fireEvent.click(cta)
    expect(onRequestPreview).toHaveBeenCalledWith('kapsalon-jan.nl')
  })

  it('renders English copy on locale="en" and escapes untrusted businessName without iframes', () => {
    const xssDetected: CheckDetectedSignals = {
      ...SAMPLE_DETECTED,
      businessName: '<img src=x onerror=alert(1)>',
    }
    const container = mount(
      createElement(CheckPreview, {
        locale: 'en',
        normalizedUrl: normalizePublicSiteUrl('acme.example'),
        detected: xssDetected,
        onRequestPreview: vi.fn(),
      }),
    )

    expect(screen.getByText('Rinsly Preview')).toBeTruthy()
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.querySelector('img[onerror]')).toBeNull()
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('CheckInteractiveFlow handoff', () => {
  it('prefills CheckAanvraagForm when clicking the preview handoff CTA', () => {
    mount(createElement(CheckInteractiveFlow, { locale: 'nl' }))

    const checkUrlInput = screen.getByLabelText<HTMLInputElement>('Uw websiteadres')
    fireEvent.change(checkUrlInput, { target: { value: 'https://www.kapsalon-jan.nl' } })

    const cta = screen.getByRole('button', { name: /vraag een persoonlijk voorstel aan/i })
    fireEvent.click(cta)

    const formUrlInput = screen.getByLabelText<HTMLInputElement>('Uw website')
    expect(formUrlInput.value).toBe('kapsalon-jan.nl')
  })

  it('populates the preview with real detected signals when the check completes', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ ok: true, token: 'tok-live-123' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              ok: true,
              status: { state: 'done', step: 'done', preview: SAMPLE_DETECTED },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      vi.stubGlobal('fetch', fetchMock)

      mount(createElement(CheckInteractiveFlow, { locale: 'en' }))

      const urlInput = screen.getByLabelText('Your website address')
      fireEvent.change(urlInput, { target: { value: 'https://kapsalon-jan.nl' } })
      const firstForm = document.querySelector('form')
      if (!firstForm) throw new Error('missing form')
      await act(async () => {
        fireEvent.submit(firstForm)
        await Promise.resolve()
      })

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2500)
      })

      expect(screen.getByText('Based on your check results')).toBeTruthy()
      expect(screen.getByText('Measured scores')).toBeTruthy()
      expect(screen.getByText('45/100')).toBeTruthy()
      expect(screen.getAllByText(/1420 ms/).length).toBeGreaterThan(0)
      expect(
        screen.getByRole('link', { name: /open full scorecard/i }).getAttribute('href'),
      ).toBe('/check/tok-live-123')
    } finally {
      vi.useRealTimers()
    }
  })
})
