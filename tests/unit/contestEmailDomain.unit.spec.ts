import { describe, expect, it } from 'vitest'

import {
  emailDomain,
  emailDomainMismatch,
  registrableDomain,
  websiteHost,
} from '../../src/lib/contestEmailDomain'

describe('contestEmailDomain ("M3 flag email-domain mismatch")', () => {
  it('reduces hosts to their registrable domain', () => {
    expect(registrableDomain('mail.bakker.nl')).toBe('bakker.nl')
    expect(registrableDomain('bakker.nl')).toBe('bakker.nl')
    expect(registrableDomain('a.b.firma.co.uk')).toBe('firma.co.uk')
    expect(registrableDomain('WWW.Bakker.NL.')).toBe('bakker.nl')
  })

  it('strips www. from the website host and survives bad input', () => {
    expect(websiteHost('https://www.bakker.nl/over-ons?x=1')).toBe('bakker.nl')
    expect(websiteHost('bakker.nl')).toBe('bakker.nl')
    expect(websiteHost('http://')).toBeNull()
    expect(emailDomain('a@B.nl')).toBe('b.nl')
    expect(emailDomain('geen-at')).toBeNull()
  })

  it('flags a mismatch when the domain differs, free-mail always, and a broken address or URL', () => {
    expect(emailDomainMismatch('a@bakker.nl', 'https://www.bakker.nl')).toBe(false)
    expect(emailDomainMismatch('a@shop.bakker.nl', 'https://bakker.nl')).toBe(false)
    expect(emailDomainMismatch('a@anders.nl', 'https://bakker.nl')).toBe(true)
    expect(emailDomainMismatch('a@gmail.com', 'https://bakker.nl')).toBe(true)
    expect(emailDomainMismatch('a@gmail.com', 'https://gmail.com')).toBe(true)
    expect(emailDomainMismatch('a@bakker.nl', 'niet een url ::')).toBe(true)
    expect(emailDomainMismatch('geen-at', 'https://bakker.nl')).toBe(true)
  })

  // Security's optional point on PR #193 (G12): the comparison is only a flag for the jury. Whatever
  // arrives, it must return a plain boolean, never throw (a throw would turn an entry into a refusal)
  // and never need a lookup. Unparsable input counts as a mismatch (flag set, entry still stored).
  it('never throws or refuses on an unparsable website or e-mail: a sane boolean, flagged as mismatch', () => {
    const emails = [
      '',
      ' ',
      'geen-at',
      '@',
      'a@',
      'a@.',
      'a@@@',
      'a@b c.nl',
      'a@\u0000.nl',
      'x'.repeat(5000),
    ]
    const websites = [
      '',
      ' ',
      'http://',
      'https://',
      '://',
      'niet een url ::',
      'ht!tp://x',
      'https://exa mple.nl',
      'https://[::1',
      'a'.repeat(5000),
    ]
    for (const email of emails)
      for (const website of websites) {
        let out: unknown
        expect(
          () => {
            out = emailDomainMismatch(email, website)
          },
          `${JSON.stringify(email.slice(0, 20))} / ${JSON.stringify(website.slice(0, 20))}`,
        ).not.toThrow()
        expect(typeof out).toBe('boolean')
        expect(out).toBe(true)
      }
    // One unparsable side is enough, whatever the other side is.
    expect(emailDomainMismatch('a@bakker.nl', 'https://')).toBe(true)
    expect(emailDomainMismatch('geen-at', 'bakker.nl')).toBe(true)
    // ...and a parsable pair is unaffected by that rule.
    expect(emailDomainMismatch('a@bakker.nl', 'bakker.nl')).toBe(false)
  })

  it('does not look anything up: a plain synchronous boolean even for a host that cannot exist', () => {
    const out = emailDomainMismatch(
      'a@dit-bestaat-niet.invalid',
      'https://dit-bestaat-niet.invalid',
    )
    expect(out).toBe(false)
    expect(out).not.toBeInstanceOf(Promise)
  })
})
