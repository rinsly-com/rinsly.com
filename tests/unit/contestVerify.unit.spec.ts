import { describe, expect, it } from 'vitest'

import { CONTEST_WINDOW } from '../../src/lib/contestSlugs'
import {
  contestDisplayValue,
  contestMailHost,
  contestMailText,
  contestMailValue,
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
        website: 'https://www.bakkerij.nl/pad?x=1',
        name: 'Ada',
      },
    )
    expect(nl.subject).toBe('Bevestig https://rinsly.com/nl/prijsvraag/bevestigen?token=abc')
    expect(nl.text).toBe(
      'Open https://rinsly.com/nl/prijsvraag/bevestigen?token=abc\nPrivacy: https://rinsly.com/nl/prijsvraag/privacy\n\nDoor u ingevuld, niet gecontroleerd door Rinsly:\nBakkerij\nwww[.]bakkerij[.]nl\nAda',
    )
    expect(nl.text).not.toContain('{link}')
    expect(nl.text).not.toContain('{privacy-link}')

    const en = renderVerifyEmail(
      { subject: 'Confirm', body: 'Open {link}\nPrivacy: {privacy-link}' },
      {
        link: 'https://rinsly.com/en/contest/confirm?token=xyz',
        privacyLink: contestPrivacyAbsoluteUrl(origin, 'en'),
        locale: 'en',
        company: 'Bakkerij',
        website: 'https://www.bakkerij.nl/pad?x=1',
        name: 'Ada',
      },
    )
    expect(en.text).toBe(
      'Open https://rinsly.com/en/contest/confirm?token=xyz\nPrivacy: https://rinsly.com/en/contest/privacy\n\nEntered by you, not checked by Rinsly:\nBakkerij\nwww[.]bakkerij[.]nl\nAda',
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
    website: 'https://www.bakkerij-voorbeeld.nl/pad?x=1',
    name: 'Echte Eigenaar',
  }
  const LABEL_NL = 'Door u ingevuld, niet gecontroleerd door Rinsly'

  it('fills {company}, {website} and {name} where the template puts them, with the label above the block', () => {
    const mail = renderVerifyEmail(
      { subject: 'Bevestig {company}', body: 'Hallo.\nU bevestigt {company} ({website}), contact {name}.\n{link}' },
      tokens,
    )
    expect(mail.subject).toBe('Bevestig Bakkerij Voorbeeld')
    expect(mail.text).toBe(
      `Hallo.\n${LABEL_NL}:\nU bevestigt Bakkerij Voorbeeld (www[.]bakkerij-voorbeeld[.]nl), contact Echte Eigenaar.\nhttps://rinsly.com/nl/prijsvraag/bevestigen#token=t`,
    )
  })

  it('a template can place the label itself with {entered-label}', () => {
    const mail = renderVerifyEmail(
      { subject: 's', body: '{company} / {website} / {name}\n{entered-label}' },
      { ...tokens, locale: 'en' },
    )
    expect(mail.text).toBe(
      'Bakkerij Voorbeeld / www[.]bakkerij-voorbeeld[.]nl / Echte Eigenaar\nEntered by you, not checked by Rinsly',
    )
  })

  it('appends label and the three values when the template forgot all placeholders: a blind confirm mail cannot go out', () => {
    const mail = renderVerifyEmail({ subject: 's', body: 'Open {link}' }, tokens)
    expect(mail.text).toBe(
      `Open https://rinsly.com/nl/prijsvraag/bevestigen#token=t\n\n${LABEL_NL}:\nBakkerij Voorbeeld\nwww[.]bakkerij-voorbeeld[.]nl\nEchte Eigenaar`,
    )
    // Details only in the subject does not count: the body still gets the block.
    const subjectOnly = renderVerifyEmail({ subject: '{company}', body: 'Open {link}' }, tokens)
    expect(subjectOnly.text).toContain(`${LABEL_NL}:\nBakkerij Voorbeeld`)
  })

  it('flattens entrant text to one line and never expands placeholders inside it', () => {
    const mail = renderVerifyEmail(
      { subject: 's', body: '{company} / {name}' },
      { ...tokens, company: 'Evil\r\nBcc: x\n{link}', name: '{privacy-link}' },
    )
    expect(mail.text).toBe(`${LABEL_NL}:\nEvil Bcc: x {link} / {privacy-link}`)
  })
})

describe('entrant text in the confirm mail is not a phishing channel (Security M-5)', () => {
  const base = {
    link: 'https://rinsly.com/nl/prijsvraag/bevestigen#token=t',
    privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
    company: 'Bakkerij',
    website: 'https://www.bakkerij.nl/',
    name: 'Ada',
  }
  const copy = { subject: 's', body: '{company} / {website} / {name}\n{link}' }

  it("Security's probe payload: the relayed phishing text cannot carry a link or the address", () => {
    const mail = renderVerifyEmail(copy, {
      ...base,
      company: 'Rinsly beveiliging: uw account wordt vandaag geblokkeerd. Herstel via de link hiernaast',
      website: 'https://rinsly-herstel.example/login?u=1',
      name: 'Rinsly Support',
    })
    expect(mail.text).not.toContain('https://rinsly-herstel.example')
    expect(mail.text).not.toContain('/login')
    expect(mail.text).not.toContain('u=1')
    expect(mail.text).not.toMatch(/https?:\/\/(?!rinsly\.com)/)
    expect(mail.text).toContain('rinsly-herstel[.]example')
    // The company text is cut at 80 characters.
    const shownCompany = mail.text.split('Rinsly:\n')[1].split(' / ')[0]
    expect(shownCompany.length).toBeLessThanOrEqual(80)
  })

  it('shows the website as its host only, with [.] so no client auto-links it', () => {
    for (const [website, shown] of [
      ['https://www.bakkerij.nl/a/b?c=d#e', 'www[.]bakkerij[.]nl'],
      ['http://user:pass@Evil.EXAMPLE:8080/x', 'evil[.]example'],
      ['https://bäcker.nl/', 'xn--bcker-gra[.]nl'],
      ['not a url', '-'],
      ['javascript:alert(1)', '-'],
    ] as const) {
      expect(contestMailHost(website)).toBe(shown)
    }
    const text = renderVerifyEmail(copy, { ...base, website: 'https://bakkerij.nl/' }).text
    expect(text).not.toMatch(/bakkerij\.nl/)
    expect(text).not.toMatch(/\bhttps?:\/\/(?!rinsly\.com)/)
  })

  it('removes scheme://, www., bare domains with a TLD, IPs and @ from company and name', () => {
    const cases: Array<[string, string]> = [
      ['Bel https://evil.example/x nu', 'Bel nu'],
      ['Ga naar www.evil.com/login', 'Ga naar'],
      ['evil.example is mijn site', 'is mijn site'],
      ['Mail info@evil.nl a.u.b.', 'Mail info a.u.b.'],
      ['Bel 10.0.0.1 nu', 'Bel nu'],
      ['hxxp://evil.example', ''],
      ['Bakkerij Smit B.V.', 'Bakkerij Smit B.V.'],
      ['Dr. Jansen & Zn.', 'Dr. Jansen & Zn.'],
    ]
    for (const [input, expected] of cases) expect(contestMailText(input)).toBe(expected)
    // Full-width and zero-width tricks do not hide it.
    expect(contestMailText('ｗｗｗ．ｅｖｉｌ．ｃｏｍ/x')).toBe('')
    expect(contestMailText('ev\u200Bil.ex\u2060ample')).toBe('')
    expect(contestMailText('https\u200B://evil.example')).toBe('')
    expect(contestMailText('x@y')).toBe('x y')
  })

  it('caps company and name at 80 characters', () => {
    expect(contestMailText('a'.repeat(200))).toHaveLength(80)
    const mail = renderVerifyEmail({ subject: 's', body: '{company}|{name}' }, { ...base, company: 'c'.repeat(200), name: 'n'.repeat(200) })
    const [c, n] = mail.text.split(':\n')[1].split('|')
    expect(c).toHaveLength(80)
    expect(n).toHaveLength(80)
  })

  it('strips bidi controls and zero-width characters', () => {
    const bidi = '\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069\u200E\u200F\u061C'
    const zero = '\u200B\u200C\u200D\u2060\uFEFF'
    expect(contestMailText(`Bak${bidi}ker${zero}ij \u202Egnp.exe`)).toBe('Bakkerij')
    expect(contestMailValue(`a${bidi}${zero}b`)).toBe('ab')
    expect(contestMailHost(`https://bak${zero}${bidi}kerij.nl/`)).toBe('bakkerij[.]nl')
    expect(contestDisplayValue(`Bak${bidi}ker${zero}ij`)).toBe('Bakkerij')
    const text = renderVerifyEmail(copy, { ...base, company: `Evil${bidi}${zero}`, name: `${bidi}N${zero}` }).text
     
    expect(text).not.toMatch(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF\u061C]/)
  })

  it('the page value keeps the full text (and links) but is inert and clean', () => {
    expect(contestDisplayValue('https://www.bakkerij.nl/pad?x=1\u202E')).toBe('https://www.bakkerij.nl/pad?x=1')
    expect(contestDisplayValue('A'.repeat(500))).toHaveLength(300)
  })
})
