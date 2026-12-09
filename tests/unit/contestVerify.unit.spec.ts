/* eslint-disable @typescript-eslint/no-non-null-assertion -- test file */
import { describe, expect, it } from 'vitest'

import { CONTEST_WINDOW } from '../../src/lib/contestSlugs'
import {
  CONTEST_MAIL_DEFAULT_INTRO,
  CONTEST_MAIL_DEFAULT_SUBJECT,
  CONTEST_MAIL_DETAIL_LABELS,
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

  it('builds the service mail in code, per locale: intro, label + details, link, outro, privacy link', () => {
    const origin = 'https://rinsly.com'
    expect(contestPrivacyAbsoluteUrl(origin, 'nl')).toBe(
      'https://rinsly.com/nl/prijsvraag/privacy',
    )
    expect(contestPrivacyAbsoluteUrl(origin + '/', 'en')).toBe(
      'https://rinsly.com/en/contest/privacy',
    )

    const nl = renderVerifyEmail(
      { subject: 'Bevestig uw inzending', body: 'Hallo.', outro: 'Met vriendelijke groet, Rinsly' },
      {
        link: 'https://rinsly.com/nl/prijsvraag/bevestigen#token=abc',
        privacyLink: contestPrivacyAbsoluteUrl(origin, 'nl'),
        company: 'Bakkerij',
        website: 'https://www.bakkerij.nl/pad?x=1',
        name: 'Ada',
      },
    )
    expect(nl.subject).toBe('Bevestig uw inzending')
    expect(nl.text).toBe(
      [
        'Hallo.',
        'Door jou ingevuld, niet gecontroleerd door Rinsly:\nBedrijfsnaam: Bakkerij\nWebsite: www[.]bakkerij[.]nl\nContactpersoon: Ada',
        'https://rinsly.com/nl/prijsvraag/bevestigen#token=abc',
        'Met vriendelijke groet, Rinsly',
        'Privacy: https://rinsly.com/nl/prijsvraag/privacy',
      ].join('\n\n'),
    )

    const en = renderVerifyEmail(
      { subject: '', body: 'Hello.' },
      {
        link: 'https://rinsly.com/en/contest/confirm#token=xyz',
        privacyLink: contestPrivacyAbsoluteUrl(origin, 'en'),
        locale: 'en',
        company: 'Bakkerij',
        website: 'https://www.bakkerij.nl/pad?x=1',
        name: 'Ada',
      },
    )
    // Empty subject: the code default for the locale. No outro: no empty paragraph.
    expect(en.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.en)
    expect(en.text).toBe(
      [
        'Hello.',
        'Entered by you, not checked by Rinsly:\nBusiness name: Bakkerij\nWebsite: www[.]bakkerij[.]nl\nContact person: Ada',
        'https://rinsly.com/en/contest/confirm#token=xyz',
        'Privacy: https://rinsly.com/en/contest/privacy',
      ].join('\n\n'),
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
  const LABEL_NL = 'Door jou ingevuld, niet gecontroleerd door Rinsly'

  it('puts the label, the details and then the link in code, whatever the CMS text says', () => {
    const mail = renderVerifyEmail({ subject: 'Bevestig', body: 'Hallo.\nU bevestigt het volgende.' }, tokens)
    expect(mail.text.split('\n\n')).toEqual([
      'Hallo.\nU bevestigt het volgende.',
      `${LABEL_NL}:\nBedrijfsnaam: Bakkerij Voorbeeld\nWebsite: www[.]bakkerij-voorbeeld[.]nl\nContactpersoon: Echte Eigenaar`,
      'https://rinsly.com/nl/prijsvraag/bevestigen#token=t',
      'Privacy: https://rinsly.com/nl/prijsvraag/privacy',
    ])
  })

  it('a CMS body with no text at all still yields label, details and link (a blind confirm mail cannot go out)', () => {
    const mail = renderVerifyEmail({ subject: '{company}', body: '{link}' }, tokens)
    expect(mail.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    // No intro left after cleaning: the neutral code default intro, then label and details.
    expect(mail.text.startsWith(`${CONTEST_MAIL_DEFAULT_INTRO.nl}\n\n${LABEL_NL}:\n`)).toBe(true)
    expect(mail.text).toContain('https://rinsly.com/nl/prijsvraag/bevestigen#token=t')
  })

  it('flattens entrant text to one line and never expands placeholders inside it', () => {
    const mail = renderVerifyEmail(
      { subject: 's', body: 'x' },
      { ...tokens, company: 'Evil\r\nBcc: x\n{link}', name: '{privacy-link}' },
    )
    expect(mail.text).toContain(`${LABEL_NL}:\nBedrijfsnaam: Evil Bcc: x {link}\nWebsite: `)
    expect(mail.text).toContain('Contactpersoon: {privacy-link}')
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
  const copy = { subject: 's', body: 'x' }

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
    const shownCompany = /Bedrijfsnaam: (.*)\n/.exec(mail.text)![1]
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
    const mail = renderVerifyEmail(copy, { ...base, company: 'c'.repeat(200), name: 'n'.repeat(200) })
    expect(/Bedrijfsnaam: (.*)\n/.exec(mail.text)![1]).toHaveLength(80)
    expect(/Contactpersoon: (.*)\n/.exec(mail.text)![1]).toHaveLength(80)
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

describe('Marketeer final confirm-mail defaults (code constants)', () => {
  it('uses the approved labels and curly-quoted subjects, and they pass the sanitiser', () => {
    expect(CONTEST_MAIL_DETAIL_LABELS).toEqual({
      nl: { company: 'Bedrijfsnaam', website: 'Website', name: 'Contactpersoon' },
      en: { company: 'Business name', website: 'Website', name: 'Contact person' },
    })
    expect(CONTEST_MAIL_DEFAULT_SUBJECT.nl).toBe(
      'Bevestig je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’',
    )
    expect(CONTEST_MAIL_DEFAULT_SUBJECT.en).toBe(
      'Confirm your entry for the ‘Most old-fashioned business website’ contest',
    )
    // The mail is text-only (the confirm URL is a bare link), so the intro
    // talks about the link, not a button. Marketeer's page-ui-copy.md still
    // says "knop of de link" / "button or the link"; other Marketeer files
    // already say "via de link".
    expect(CONTEST_MAIL_DEFAULT_INTRO.nl).toContain('via de link hieronder')
    expect(CONTEST_MAIL_DEFAULT_INTRO.nl).not.toMatch(/knop/)
    expect(CONTEST_MAIL_DEFAULT_INTRO.en).toContain('via the link below')
    expect(CONTEST_MAIL_DEFAULT_INTRO.en).not.toMatch(/button/i)
    const mailNl = renderVerifyEmail(
      { subject: '', body: '', outro: '' },
      {
        link: 'https://rinsly.com/nl/prijsvraag/bevestigen',
        privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
        company: 'Bakkerij',
        website: 'https://www.bakkerij.nl',
        name: 'Ada',
        locale: 'nl',
      },
    )
    expect(mailNl.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.nl)
    expect(mailNl.text).toContain(CONTEST_MAIL_DEFAULT_INTRO.nl)
    expect(mailNl.text).toContain('Bedrijfsnaam: Bakkerij')
    expect(mailNl.subject).not.toMatch(/PLACEHOLDER/i)
    expect(mailNl.text).not.toMatch(/PLACEHOLDER/i)

    const mailEn = renderVerifyEmail(
      { subject: '', body: '', outro: '' },
      {
        link: 'https://rinsly.com/en/contest/confirm',
        privacyLink: 'https://rinsly.com/en/contest/privacy',
        company: 'Bakkerij',
        website: 'https://www.bakkerij.nl',
        name: 'Ada',
        locale: 'en',
      },
    )
    expect(mailEn.subject).toBe(CONTEST_MAIL_DEFAULT_SUBJECT.en)
    expect(mailEn.text).toContain('Business name: Bakkerij')
    expect(mailEn.text).toContain(CONTEST_MAIL_DEFAULT_INTRO.en)
  })
})
