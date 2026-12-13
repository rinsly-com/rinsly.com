/**
 * Contest entry form v1213 (form spec 13 Dec 2026): the drafts-only content step, the shared
 * client/server rule set, admin-only reads and the e-mail-domain soft flag.
 */
import { describe, expect, it } from 'vitest'

import { ActieInzendingen } from '../../src/collections/ActieInzendingen'
import { CONTEST_FORM_V1213_COPY, contestCmsText } from '../../src/lib/contestFormCopy'
import { contestFieldErrors, normalizeContestKvk, stripEditorialMarkers } from '../../src/lib/contestForm'
import { emailDomainMismatch, isFreeMailDomain } from '../../src/lib/contestEmailDomain'
import {
  CONTEST_FORM_V1213_PLANS,
  V1213_CHANGED_FIELDS,
  V1213_NEW_FIELDS,
  editContestFormV1213,
} from '../../src/lib/contentRefactor/contestFormV1213'
import { EditLog } from '../../src/lib/contentRefactor/edit'
import type { PageDoc } from '../../src/lib/contentRefactor/pages'

type Obj = Record<string, unknown>

/** The landing page's contestEntry block as it stands before v1213 (je seed state). */
function before(locale: 'nl' | 'en'): PageDoc {
  const nl = locale === 'nl'
  return {
    meta: {},
    layout: [
      { blockType: 'contestHero', id: 'h' },
      {
        blockType: 'contestEntry',
        id: 'e',
        labels: {
          email: nl ? 'E-mailadres' : 'E-mail address',
          kvkNummer: nl ? 'KvK-nummer' : 'Chamber of Commerce (KvK) number / Dutch Commercial Register (Handelsregister)',
          website: nl ? 'Website-URL' : 'Website URL',
        },
        boxes: {},
        submitLabel: nl ? 'Inzenden' : 'Submit',
        share: nl
          ? {
              title: 'Ken je een bedrijf dat in aanmerking komt?',
              text: 'Ken je een bedrijf waarvan de website in aanmerking komt? Stuur zelf de link naar deze pagina door. Rinsly bewaart je tip niet en neemt zelf geen contact op.',
              copyLabel: 'Kopieer de link',
              copiedLabel: 'Link gekopieerd',
            }
          : {
              title: 'Know a business that may qualify?',
              text: 'Know a business whose website may qualify? Send the link to this page yourself. Rinsly does not store your tip and will not make contact.',
              copyLabel: 'Copy the link',
              copiedLabel: 'Link copied',
            },
        declineNote: 'x',
      },
    ],
  }
}
const entry = (doc: PageDoc) => doc.layout.find((b) => (b as Obj)['blockType'] === 'contestEntry') as Obj
const at = (block: Obj, path: readonly string[]): unknown => {
  const [head = '', key = ''] = path
  return path.length === 1 ? block[head] : (block[head] as Obj | undefined)?.[key]
}
const copyAt = (locale: 'nl' | 'en', path: readonly string[]) =>
  at(CONTEST_FORM_V1213_COPY[locale], path)

describe('contest form v1213 content step (drafts only)', () => {
  it.each(['nl', 'en'] as const)('%s up: writes every new field and replaces the known earlier texts', (locale) => {
    const log = new EditLog()
    const kept: { where: string; field: string }[] = []
    const out = entry(editContestFormV1213(before(locale), locale, 'up', log, kept))
    for (const path of V1213_NEW_FIELDS) expect(at(out, path), path.join('.')).toBe(copyAt(locale, path))
    for (const { path } of V1213_CHANGED_FIELDS[locale]) expect(at(out, path), path.join('.')).toBe(copyAt(locale, path))
    expect(out['submitLabel']).toBe(locale === 'nl' ? 'Doe mee' : 'Enter')
    expect((out['share'] as Obj)['copyLabel']).toBe(locale === 'nl' ? 'Kopieer de link' : 'Copy the link')
    expect(out['declineNote']).toBe('x')
    expect(log.conflicts).toEqual([])
    expect(kept).toEqual([])
  })

  it('a second run is a no-op', () => {
    const once = editContestFormV1213(before('nl'), 'nl', 'up', new EditLog())
    const log = new EditLog()
    const twice = editContestFormV1213(once, 'nl', 'up', log)
    expect(twice).toEqual(once)
    expect(log.applied).toEqual([])
  })

  it('a hand-filled new field is a conflict and is never overwritten', () => {
    const doc = before('nl')
    entry(doc)['errors'] = { kvkFormat: 'Eigen tekst' }
    const log = new EditLog()
    const out = entry(editContestFormV1213(doc, 'nl', 'up', log))
    expect((out['errors'] as Obj)['kvkFormat']).toBe('Eigen tekst')
    expect(log.conflicts.join('\n')).toContain('errors.kvkFormat')
  })

  it('a hand-edited changed field is kept and logged, the new fields still arrive', () => {
    const doc = before('nl')
    entry(doc)['submitLabel'] = 'Schrijf je in'
    const log = new EditLog()
    const kept: { where: string; field: string }[] = []
    const out = entry(editContestFormV1213(doc, 'nl', 'up', log, kept))
    expect(out['submitLabel']).toBe('Schrijf je in')
    expect(kept).toEqual([{ where: 'prijsvraag.nl.contestEntry', field: 'submitLabel' }])
    expect(out['privacyLine']).toBe(CONTEST_FORM_V1213_COPY.nl.privacyLine)
    expect(log.conflicts).toEqual([])
  })

  it.each(['nl', 'en'] as const)('%s down restores the earlier state', (locale) => {
    const up = editContestFormV1213(before(locale), locale, 'up', new EditLog())
    const down = entry(editContestFormV1213(up, locale, 'down', new EditLog()))
    const orig = entry(before(locale))
    for (const path of V1213_NEW_FIELDS) expect(at(down, path) ?? null, path.join('.')).toBeNull()
    for (const { path } of V1213_CHANGED_FIELDS[locale]) expect(at(down, path), path.join('.')).toBe(at(orig, path))
  })

  it('a page without the block is a conflict, nothing written', () => {
    const log = new EditLog()
    const doc = { meta: {}, layout: [] } as PageDoc
    expect(editContestFormV1213(doc, 'en', 'up', log)).toBe(doc)
    expect(log.conflicts).toHaveLength(1)
  })

  it('the published check reads only the new fields (down refuses while they are published)', () => {
    const check = CONTEST_FORM_V1213_PLANS([])[0]?.publishedHoldsMigrated
    if (!check) throw new Error('no published check')
    expect(check(before('nl'))).toBe(false)
    const up = editContestFormV1213(before('nl'), 'nl', 'up', new EditLog())
    expect(check(up)).toBe(true)
  })

  it('the stored copy carries no editorial markers and uses je (NL)', () => {
    const text = JSON.stringify(CONTEST_FORM_V1213_COPY)
    expect(text).not.toMatch(/<!--|-->|Lawyer/)
    expect(JSON.stringify(CONTEST_FORM_V1213_COPY.nl)).not.toMatch(/\b(u|uw)\b/)
    expect(stripEditorialMarkers(text)).toBe(text)
  })

  it('a stored column name is not shown as the placeholder', () => {
    expect(contestCmsText('nl', ['labels', 'emailPlaceholder'], 'labels_email_placeholder')).toBe(
      'jij@jouwbedrijf.nl',
    )
    expect(contestCmsText('en', ['labels', 'emailPlaceholder'], 'labels_email_placeholder')).toBe(
      'you@yourbusiness.com',
    )
    expect(contestCmsText('nl', ['boxes', 'terms'], 'boxes_terms')).toBe(CONTEST_FORM_V1213_COPY.nl.boxes.terms)
    expect(contestCmsText('nl', ['labels', 'email'], 'E-mailadres')).toBe('E-mailadres')
    expect(contestCmsText('nl', ['labels', 'emailPlaceholder'], 'naam@jouwbedrijf.nl')).toBe('naam@jouwbedrijf.nl')
  })

  it('box 1 ends with a full stop (page-ui-copy.md, Marketeer 13 Dec)', () => {
    expect(CONTEST_FORM_V1213_COPY.nl.boxes.terms).toBe(
      'Ik ben eigenaar van dit bedrijf en ik ga akkoord met de {link}.',
    )
    expect(CONTEST_FORM_V1213_COPY.en.boxes.terms).toBe(
      'I am the owner of this business and I agree to the {link}.',
    )
  })
})

describe('shared rules (client = server)', () => {
  it('KvK: exactly 8 digits after spaces, dots and hyphens', () => {
    expect(normalizeContestKvk(' 1234 56.78 ')).toBe('12345678')
    expect(normalizeContestKvk('1234-5678')).toBe('12345678')
    expect(normalizeContestKvk('1234567')).toBeNull()
    expect(normalizeContestKvk('12345678a')).toBeNull()
    expect(normalizeContestKvk('١٢٣٤٥٦٧٨')).toBeNull() // non-ASCII digits are not KvK digits
  })

  it('boxes count only as a literal true', () => {
    const base = { email: 'a@b.nl', kvkNummer: '12345678', website: 'b.nl' }
    expect(contestFieldErrors({ ...base, terms: true, publicityAcknowledged: true })).toEqual({})
    expect(contestFieldErrors({ ...base, terms: 'true', publicityAcknowledged: 1 })).toEqual({
      terms: 'termsRequired',
      publicityAcknowledged: 'publicityRequired',
    })
  })
})

describe('admin-only access to stored entries', () => {
  const read = ActieInzendingen.access?.read as (args: never) => unknown
  it('anonymous and non-admin users cannot read, update or delete entries; nobody creates directly', () => {
    for (const op of ['read', 'update', 'delete'] as const) {
      const fn = ActieInzendingen.access?.[op] as (args: never) => unknown
      expect(fn({ req: { user: null } } as never), op).toBeFalsy()
      expect(fn({ req: { user: { id: 1, collection: 'users', roles: ['editor'] } } } as never), op).toBeFalsy()
    }
    expect(ActieInzendingen.access?.create?.({ req: { user: null } } as never)).toBe(false)
    expect(read).toBeTypeOf('function')
  })
})

describe('e-mail-domain soft flag (spec §4)', () => {
  it('flags free-mail addresses, every yahoo.* country domain included', () => {
    for (const d of ['gmail.com', 'outlook.com', 'hotmail.nl', 'yahoo.com', 'yahoo.de', 'yahoo.co.uk', 'mail.yahoo.fr'])
      expect(isFreeMailDomain(d), d).toBe(true)
    for (const d of ['bakker.nl', 'yahoobakker.nl', 'notyahoo.com']) expect(isFreeMailDomain(d), d).toBe(false)
    expect(emailDomainMismatch('info@yahoo.co.uk', 'https://www.bakker.nl')).toBe(true)
    expect(emailDomainMismatch('Info@Bakker.NL', 'bakker.nl')).toBe(false)
  })
})
