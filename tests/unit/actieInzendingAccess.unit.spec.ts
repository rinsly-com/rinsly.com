import { describe, expect, it } from 'vitest'

import { adminFieldOnly, adminOnly } from '@rinsly-com/site-core/access'
import {
  ActieInzendingen,
  contestEntryNeverUpdate,
  LOCKED_ENTRY_FIELDS,
} from '../../src/collections/ActieInzendingen'

function fieldsByName(
  fields: typeof ActieInzendingen.fields,
  found: Record<string, (typeof ActieInzendingen.fields)[number]> = {},
) {
  for (const field of fields) {
    if ('name' in field && typeof field.name === 'string') found[field.name] = field
    if ('fields' in field && Array.isArray(field.fields)) fieldsByName(field.fields, found)
  }
  return found
}

const ADMIN_HOOK_FIELDS = new Set<string>(['verifiedAt', 'manualVerifiedAt', 'manualVerifiedBy'])

describe('ActieInzendingen access and consent locks (Security L4)', () => {
  it('is admin-only for read, update and delete, and closed for direct create', () => {
    expect(ActieInzendingen.access?.read).toBe(adminOnly)
    expect(ActieInzendingen.access?.update).toBe(adminOnly)
    expect(ActieInzendingen.access?.delete).toBe(adminOnly)
    expect(ActieInzendingen.access?.create?.({} as never)).toBe(false)
  })

  it('declares a unique index on (actie, kvkNummer, email): one row per claim, several claims per KvK', () => {
    expect(ActieInzendingen.indexes).toEqual([
      { fields: ['actie', 'kvkNummer', 'email'], unique: true },
    ])
  })

  it('locks consent and identity fields at field access, not only in the admin UI', () => {
    const byName = fieldsByName(ActieInzendingen.fields)
    for (const name of LOCKED_ENTRY_FIELDS) {
      const field = byName[name] as {
        access: { update: unknown }
        admin: { readOnly: boolean }
      }
      // verifiedAt and the manual-confirm record are written by the hook only for a signed-in
      // admin (L-1); every other field is never writable, not even for admins.
      if (ADMIN_HOOK_FIELDS.has(name)) expect(field.access.update).toBe(adminFieldOnly)
      else expect(field.access.update).toBe(contestEntryNeverUpdate)
      expect(field.admin.readOnly).toBe(true)
    }
    expect(contestEntryNeverUpdate({} as never)).toBe(false)
  })

  it('the beforeChange hook restores locked fields but allows ipHash to be nulled', () => {
    const hook = ActieInzendingen.hooks?.beforeChange?.[0]
    if (typeof hook !== 'function') throw new Error('missing beforeChange hook')
    const originalDoc = {
      actie: 'ouderwetste-website-woerden',
      termsAcceptedAt: '2027-02-01T10:00:00.000Z',
      publicityAcknowledgedAt: '2027-02-01T10:00:00.000Z',
      publicityTextVersion: 'lawyer-a1-2026-12-13',
      termsVersion: 'concept-pending',
      ipHash: 'abcd',
      locale: 'nl',
      winner: false,
      verifiedAt: '2027-02-01T10:00:00.000Z',
    }
    const data = {
      termsAcceptedAt: '1999-01-01T00:00:00.000Z',
      ipHash: null,
      winner: true,
      locale: 'en',
    }
    const out = hook({
      operation: 'update',
      data,
      originalDoc,
    } as never) as typeof data & { termsAcceptedAt: string; locale: string }
    expect(out.termsAcceptedAt).toBe(originalDoc.termsAcceptedAt)
    expect(out).not.toHaveProperty('voorwaardenAt')
    expect(out).not.toHaveProperty('privacyAt')
    expect(out.locale).toBe('nl')
    expect(out.ipHash).toBeNull()
    expect(out.winner).toBe(true)
  })

  it('a pending row may be replaced (new locale and token) until it is verified', () => {
    const hook = ActieInzendingen.hooks?.beforeChange?.[0]
    if (typeof hook !== 'function') throw new Error('missing beforeChange hook')
    const out = hook({
      operation: 'update',
      originalDoc: {
        actie: 'ouderwetste-website-woerden',
        locale: 'nl',
        verifiedAt: null,
        verifyTokenHash: 'old',
      },
      data: { locale: 'en', verifyTokenHash: 'new', actie: 'other' },
    } as never) as { locale: string; verifyTokenHash: string; actie: string }
    expect(out.locale).toBe('en')
    expect(out.verifyTokenHash).toBe('new')
    expect(out.actie).toBe('ouderwetste-website-woerden')
  })
})
