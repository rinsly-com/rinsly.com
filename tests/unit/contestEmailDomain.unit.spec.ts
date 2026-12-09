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
})
