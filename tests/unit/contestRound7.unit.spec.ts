/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call -- test file */
/**
 * Security round 7 (#140 @ e8ae95f, 91%): L-1 verifyEmail is admin-only on create too,
 * L-2 the contact@ exception only as a whole word, and active schemes stripped.
 * The real-Payload check for L-1 (an editor creating a page) is
 * `pnpm test:contest-access` (scripts/test-contest-verify-email-access.ts).
 */
import { adminFieldOnly } from '@rinsly-com/site-core/access'
import { describe, expect, it } from 'vitest'

import { contestEntryBlock } from '../../src/blocks/ContestEntry'
import { contestMailProse, contestMailSubjectLine, renderVerifyEmail } from '../../src/lib/contestVerify'

describe('L-1: verifyEmail is admin-only on create and on update', () => {
  const group = (contestEntryBlock.fields as any[]).find((f) => f.name === 'verifyEmail')
  const fieldAccess = (user: unknown) => ({ req: { user } }) as never

  it('the group carries adminFieldOnly for both operations', () => {
    expect(group.access.create).toBe(adminFieldOnly)
    expect(group.access.update).toBe(adminFieldOnly)
  })

  it('the access function lets an admin through and refuses editors and anonymous requests', () => {
    expect(group.access.create(fieldAccess({ id: 1, roles: ['admin'] }))).toBe(true)
    expect(group.access.update(fieldAccess({ id: 1, roles: ['admin'] }))).toBe(true)
    for (const user of [{ id: 2, roles: ['editor'] }, { id: 3, roles: [] }, null, undefined]) {
      expect(group.access.create(fieldAccess(user))).toBe(false)
      expect(group.access.update(fieldAccess(user))).toBe(false)
    }
  })
})

describe('L-2: the contact@rinsly.com exception matches whole words only', () => {
  const keep = 'contact@rinsly.com'

  it('keeps the real address, also at a sentence end, in brackets and on its own line', () => {
    expect(contestMailProse(`Mail ${keep}`)).toBe(`Mail ${keep}`)
    expect(contestMailProse(`Vragen? Mail naar ${keep}.`)).toBe(`Vragen? Mail naar ${keep}.`)
    expect(contestMailProse(`(${keep}), of bel.`)).toBe(`(${keep}), of bel.`)
    expect(contestMailProse(`Via\n${keep}\nbedankt`)).toBe(`Via\n${keep}\nbedankt`)
    expect(contestMailProse('Mail CONTACT@Rinsly.COM')).toBe(`Mail ${keep}`)
  })

  it('removes lookalike addresses: contact@rinsly.com.au, contact@rinsly.community, xcontact@rinsly.com', () => {
    for (const lookalike of [
      'contact@rinsly.com.au',
      'contact@rinsly.community',
      'xcontact@rinsly.com',
      'contact@rinsly.com-evil',
      'contact@rinsly.com.evil.example',
      'a.contact@rinsly.com',
      'a+contact@rinsly.com',
      'a-contact@rinsly.com',
      'contact@rinsly.comx',
    ]) {
      const out = contestMailProse(`Mail ${lookalike} nu`)
      expect(out, lookalike).not.toContain('@')
      expect(out, lookalike).not.toMatch(/rinsly/)
      // Like any other address, the domain goes and at most the bare local part is left as a word.
      expect(out, lookalike).toMatch(/^Mail (?:\S+ )?nu$/)
    }
  })

  it('a lookalike next to the real address does not rescue it, and the real one survives', () => {
    expect(contestMailProse(`${keep} en contact@rinsly.com.au`)).toBe(`${keep} en contact`)
    expect(contestMailProse(`xcontact@rinsly.com en ${keep}`)).toBe(`xcontact en ${keep}`)
  })

  it('also holds in the subject, intro and outro of the rendered mail', () => {
    const mail = renderVerifyEmail(
      { subject: 'Bevestig contact@rinsly.community', body: 'Intro contact@rinsly.com.au', outro: 'Uit xcontact@rinsly.com of contact@rinsly.com.' },
      {
        link: 'https://rinsly.com/nl/prijsvraag/bevestigen#token=t',
        privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
        company: 'B',
        website: 'https://w.nl/',
        name: 'N',
      },
    )
    expect(mail.subject).toBe('Bevestig contact')
    expect(mail.text).not.toMatch(/contact@rinsly\.(?:community|com\.au)|xcontact@/)
    expect(mail.text).toContain('Uit xcontact of contact@rinsly.com.')
  })
})

describe('L-2: tel:, javascript: and data: text is stripped from intro, outro and subject', () => {
  it('removes active-scheme tokens (also with odd casing and invisible characters)', () => {
    const cases: Array<[string, string]> = [
      ['Bel tel:+31612345678 nu', 'Bel nu'],
      ['Klik javascript:alert(1) nu', 'Klik nu'],
      ['Zie data:text/html,<b>hi</b> nu', 'Zie nu'],
      ['Open JavaScript:void(0) nu', 'Open nu'],
      ['Open java\u200Bscript:alert(1) nu', 'Open nu'],
      ['Open ｊａｖａｓｃｒｉｐｔ：alert(1) nu', 'Open nu'],
      ['Bel TEL:+31612345678', 'Bel'],
      ['sms:+31612345678 en vbscript:x en file:///etc/passwd', 'en en'],
    ]
    for (const [input, expected] of cases) expect(contestMailProse(input), input).toBe(expected)
  })

  it('leaves ordinary prose with colons alone', () => {
    expect(contestMailProse('Let op: de link is 7 dagen geldig. Data: zie hieronder.')).toBe(
      'Let op: de link is 7 dagen geldig. Data: zie hieronder.',
    )
    expect(contestMailProse('Tel. 0612 of telefoon: bel ons')).toBe('Tel. 0612 of telefoon: bel ons')
  })

  it('applies to the subject and to the rendered mail', () => {
    expect(contestMailSubjectLine('Bevestig tel:+31612345678 javascript:alert(1)', 'nl')).toBe('Bevestig')
    const mail = renderVerifyEmail(
      { subject: 's', body: 'Bel tel:+31612345678', outro: 'Of data:text/html,x javascript:alert(1)' },
      {
        link: 'https://rinsly.com/nl/prijsvraag/bevestigen#token=t',
        privacyLink: 'https://rinsly.com/nl/prijsvraag/privacy',
        company: 'B',
        website: 'https://w.nl/',
        name: 'N',
      },
    )
    expect(mail.text).not.toMatch(/tel:|javascript:|data:/i)
    expect(mail.text.startsWith('Bel\n\n')).toBe(true)
  })
})
