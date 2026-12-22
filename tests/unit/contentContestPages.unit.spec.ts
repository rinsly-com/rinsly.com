// @vitest-environment node
/**
 * Regression tests only (Security #144 L-1). The content endpoint is
 * functionally unchanged: contest pages were already reachable via meta.*
 * (which cannot be scoped per page). These tests lock down that admin fields
 * and the entries collection stay refused. verifyEmail row ids must never be
 * pinned in the allowlist.
 */
import { describe, expect, it } from 'vitest'

import { isAllowlisted } from '../../node_modules/@rinsly-com/site-core/src/content/allowlist'

import { contentAllowlist } from '@/contentAllowlist'

const allowed = (path: string, collection = 'pages') =>
  isAllowlisted(contentAllowlist, { kind: 'collection', slug: collection, path })

describe('content endpoint: contest admin fields stay refused', () => {
  it('still allows the every-page SEO fields (meta.* cannot be scoped to one page, including contest slugs)', () => {
    expect(allowed('meta.title')).toBe(true)
    expect(allowed('meta.description')).toBe(true)
  })

  it('refuses verifyEmail, manualVerify and other contest admin fields (overrideAccess would otherwise skip field access)', () => {
    const blockId = 'aaaaaaaaaaaaaaaaaaaaaaaa'
    const refused = [
      'verifyEmail',
      'verifyEmail.subject',
      'verifyEmail.body',
      'verifyEmail.outro',
      `layout.${blockId}.verifyEmail`,
      `layout.${blockId}.verifyEmail.subject`,
      `layout.${blockId}.verifyEmail.body`,
      `layout.${blockId}.verifyEmail.outro`,
      'manualVerify',
      'winner',
      'verifyTokenHash',
      'mailCapped',
      'replacedBeforeConfirm',
      'emailDomainMismatch',
      `layout.${blockId}.manualVerify`,
    ]
    for (const path of refused) {
      expect(allowed(path), path).toBe(false)
    }
    expect(allowed('manualVerify', 'actie-inzendingen')).toBe(false)
    expect(allowed('winner', 'actie-inzendingen')).toBe(false)
    expect(allowed('verifyTokenHash', 'actie-inzendingen')).toBe(false)
  })

  it('does not pin verifyEmail row ids, and does not add a collection or create/delete', () => {
    const text = (contentAllowlist.collections.pages as readonly string[]).join('\n')
    expect(text).not.toMatch(/verifyEmail/)
    expect(Object.keys(contentAllowlist.collections)).toEqual(['pages'])
    expect(Object.keys(contentAllowlist.globals)).toEqual(['header', 'footer'])
    for (const path of ['slug', 'title', '_status', 'id']) {
      expect(allowed(path), path).toBe(false)
    }
  })
})
