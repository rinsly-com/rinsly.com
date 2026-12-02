import { describe, expect, it } from 'vitest'

import { CONTEST_WINDOW } from '../../src/lib/contestSlugs'
import {
  CONTEST_VERIFY_TTL_MS,
  contestConfirmPath,
  contestPrivacyAbsoluteUrl,
  contestVerifyExpiresAt,
  renderVerifyEmail,
  verifyPageCopyFromBlock,
  verifySentCopyFromBlock,
} from '../../src/lib/contestVerify'

describe('contestVerifyExpiresAt (Marketeer: 7 days, never past close)', () => {
  it('is 7 days when that is still before the close instant', () => {
    expect(CONTEST_VERIFY_TTL_MS).toBe(7 * 24 * 3600_000)
    const created = new Date('2027-02-01T10:00:00.000Z')
    expect(contestVerifyExpiresAt(created).toISOString()).toBe('2027-02-08T10:00:00.000Z')
  })

  it('caps at the entry close when 7 days would run past it', () => {
    const close = new Date(CONTEST_WINDOW.closesAt)
    const created = new Date(close.getTime() - 24 * 3600_000)
    expect(contestVerifyExpiresAt(created).getTime()).toBe(close.getTime())
  })
})

describe('contest confirm paths', () => {
  it('uses the localized confirm slugs', () => {
    expect(contestConfirmPath('nl')).toBe('/nl/prijsvraag/bevestigen')
    expect(contestConfirmPath('en')).toBe('/en/contest/confirm')
  })
})

describe('CMS copy mapping (Marketeer keys)', () => {
  it('reads messages.verifySent / verified / verifyExpired, with success* as a fallback', () => {
    const sent = verifySentCopyFromBlock({
      messages: {
        successTitle: 'old title',
        successText: 'old text',
        verifySent: { title: 'Check your e-mail', text: 'We sent a link.' },
      },
    })
    expect(sent).toEqual({ title: 'Check your e-mail', text: 'We sent a link.' })
    expect(
      verifySentCopyFromBlock({ messages: { successTitle: 'old title', successText: 'old text' } }),
    ).toEqual({ title: 'old title', text: 'old text' })

    const page = verifyPageCopyFromBlock({
      messages: {
        verified: { title: 'Confirmed', text: 'Thank you.' },
        verifyExpired: { title: 'Not valid', text: 'Expired.' },
        verifyConfirm: { title: 'Confirm', text: 'Click', confirmLabel: 'OK' },
      },
    })
    expect(page.verified).toEqual({ title: 'Confirmed', text: 'Thank you.' })
    expect(page.expired).toEqual({ title: 'Not valid', text: 'Expired.' })
    expect(page.confirm.confirmLabel).toBe('OK')
  })

  it('substitutes {link} and {privacy-link} in the service mail, per locale', () => {
    const origin = 'https://rinsly.com'
    expect(contestPrivacyAbsoluteUrl(origin, 'nl')).toBe(
      'https://rinsly.com/nl/prijsvraag/privacy',
    )
    expect(contestPrivacyAbsoluteUrl(origin + '/', 'en')).toBe(
      'https://rinsly.com/en/contest/privacy',
    )

    const nl = renderVerifyEmail(
      {
        subject: 'Bevestig {link}',
        body: 'Open {link}\nPrivacy: {privacy-link}',
      },
      {
        link: 'https://rinsly.com/nl/prijsvraag/bevestigen?token=abc',
        privacyLink: contestPrivacyAbsoluteUrl(origin, 'nl'),
        company: 'Bakkerij',
        website: 'bakkerij.nl',
        name: 'Ada',
      },
    )
    expect(nl.subject).toBe('Bevestig https://rinsly.com/nl/prijsvraag/bevestigen?token=abc')
    expect(nl.text).toBe(
      'Open https://rinsly.com/nl/prijsvraag/bevestigen?token=abc\nPrivacy: https://rinsly.com/nl/prijsvraag/privacy\n\nBakkerij\nbakkerij.nl\nAda',
    )
    expect(nl.text).not.toContain('{link}')
    expect(nl.text).not.toContain('{privacy-link}')

    const en = renderVerifyEmail(
      { subject: 'Confirm', body: 'Open {link}\nPrivacy: {privacy-link}' },
      {
        link: 'https://rinsly.com/en/contest/confirm?token=xyz',
        privacyLink: contestPrivacyAbsoluteUrl(origin, 'en'),
        company: 'Bakkerij',
        website: 'bakkerij.nl',
        name: 'Ada',
      },
    )
    expect(en.text).toBe(
      'Open https://rinsly.com/en/contest/confirm?token=xyz\nPrivacy: https://rinsly.com/en/contest/privacy\n\nBakkerij\nbakkerij.nl\nAda',
    )
    expect(en.text).not.toMatch(/newsletter|partnerprogramma|marketing/i)
  })
})

describe('confirm link fragment (Security F1 / L-2)', () => {
  it('puts the token in the URL fragment, never in a query string', async () => {
    const { contestConfirmHref, contestTokenFromHash } = await import('../../src/lib/contestVerify')
    expect(contestConfirmHref('nl', 'abc')).toBe('/nl/prijsvraag/bevestigen#token=abc')
    expect(contestConfirmHref('en', 'a b')).toBe('/en/contest/confirm#token=a%20b')
    expect(contestConfirmHref('nl', 'abc')).not.toContain('?')
    expect(contestTokenFromHash('#token=abc')).toBe('abc')
    expect(contestTokenFromHash('token=abc')).toBe('abc')
    expect(contestTokenFromHash('#token=a%20b')).toBe('a b')
    expect(contestTokenFromHash('')).toBe('')
    expect(contestTokenFromHash('#other=1')).toBe('')
  })
})

describe('confirm mail shows what is being confirmed (Security M-4)', () => {
  const tokens = {
    link: 'https://rinsly.com/nl/prijsvraag/bevestigen#token=t',
    privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
    company: 'Bakkerij Voorbeeld',
    website: 'https://www.bakkerij-voorbeeld.nl',
    name: 'Echte Eigenaar',
  }

  it('fills {company}, {website} and {name} where the template puts them', () => {
    const mail = renderVerifyEmail(
      { subject: 'Bevestig {company}', body: 'U bevestigt {company} ({website}), contact {name}.\n{link}' },
      tokens,
    )
    expect(mail.subject).toBe('Bevestig Bakkerij Voorbeeld')
    expect(mail.text).toBe(
      'U bevestigt Bakkerij Voorbeeld (https://www.bakkerij-voorbeeld.nl), contact Echte Eigenaar.\nhttps://rinsly.com/nl/prijsvraag/bevestigen#token=t',
    )
  })

  it('appends the three values when the template forgot all placeholders: a blind confirm mail cannot go out', () => {
    const mail = renderVerifyEmail({ subject: 's', body: 'Open {link}' }, tokens)
    expect(mail.text).toBe(
      'Open https://rinsly.com/nl/prijsvraag/bevestigen#token=t\n\nBakkerij Voorbeeld\nhttps://www.bakkerij-voorbeeld.nl\nEchte Eigenaar',
    )
  })

  it('flattens entrant text to one line and never expands placeholders inside it', () => {
    const mail = renderVerifyEmail(
      { subject: 's', body: '{company} / {name}' },
      { ...tokens, company: 'Evil\r\nBcc: x@y.nl\n{link}', name: '{privacy-link}' },
    )
    expect(mail.text).toBe('Evil Bcc: x@y.nl {link} / {privacy-link}')
  })
})
