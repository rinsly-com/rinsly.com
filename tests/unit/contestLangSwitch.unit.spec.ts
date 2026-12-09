/**
 * BD-31 C4: the header language switch on the contest pages lands on a real page.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  CONTEST_LOCALE_SWAP_REDIRECTS,
  contestLocaleSwapRedirect,
  contestPath,
} from '../../src/lib/contestSlugs'
import { CONTEST_CONFIRM, contestConfirmPath } from '../../src/lib/contestVerify'
import { contestSwapRedirectLines, staticRedirectLines } from '../../scripts/staticRedirects.mjs'

describe('C4 language switch on the contest pages', () => {
  it('sends the swapped-locale path to the real page in that locale', () => {
    expect(contestLocaleSwapRedirect('/en/prijsvraag')).toBe('/en/contest')
    expect(contestLocaleSwapRedirect('/nl/contest')).toBe('/nl/prijsvraag')
    expect(contestLocaleSwapRedirect('/en/prijsvraag/actievoorwaarden')).toBe(
      contestPath('terms', 'en'),
    )
    expect(contestLocaleSwapRedirect('/nl/contest/terms/')).toBe(contestPath('terms', 'nl'))
    expect(contestLocaleSwapRedirect('/en/prijsvraag/privacy')).toBe('/en/contest/privacy')
    expect(contestLocaleSwapRedirect('/nl/contest/privacy')).toBe('/nl/prijsvraag/privacy')
    expect(contestLocaleSwapRedirect('/en/prijsvraag/bevestigen')).toBe(contestConfirmPath('en'))
    expect(contestLocaleSwapRedirect('/nl/contest/confirm')).toBe(contestConfirmPath('nl'))
  })

  it('leaves real pages and everything else alone (no loops)', () => {
    for (const path of [
      '/nl/prijsvraag',
      '/en/contest',
      '/en/contest/terms',
      '/nl/prijsvraag/bevestigen',
      '/nl/prijzen',
      '/',
      '/en',
    ])
      expect(contestLocaleSwapRedirect(path)).toBeNull()
    for (const [, to] of CONTEST_LOCALE_SWAP_REDIRECTS)
      expect(contestLocaleSwapRedirect(to)).toBeNull()
  })

  it('confirm paths match contestVerify', () => {
    expect(CONTEST_LOCALE_SWAP_REDIRECTS).toContainEqual([
      `/en/${CONTEST_CONFIRM.paths.nl}`,
      `/en/${CONTEST_CONFIRM.paths.en}`,
    ])
    expect(CONTEST_LOCALE_SWAP_REDIRECTS).toContainEqual([
      `/nl/${CONTEST_CONFIRM.paths.en}`,
      `/nl/${CONTEST_CONFIRM.paths.nl}`,
    ])
  })

  it('the static export writes the same pairs, only when the contest pages are in it', () => {
    expect(contestSwapRedirectLines(false)).toEqual([])
    const lines = contestSwapRedirectLines(true).map((line: string) => line.split(/\s+/))
    expect(lines.map(([from, to]: string[]) => [from, to])).toEqual(
      CONTEST_LOCALE_SWAP_REDIRECTS.map(([f, t]) => [f, t]),
    )
    for (const parts of lines) expect(parts[2]).toBe('308')
    expect(staticRedirectLines('nl', ['nl', 'en']).join('\n')).not.toContain('prijsvraag')
  })

  it('the middleware redirects before anything else, and build-static passes the page flag', () => {
    const mw = readFileSync('src/middleware.ts', 'utf8')
    expect(mw.indexOf('contestLocaleSwapRedirect(req.nextUrl.pathname)')).toBeLessThan(
      mw.indexOf('unsubscribeBareRedirect(req.nextUrl.pathname)'),
    )
    expect(readFileSync('scripts/build-static.mjs', 'utf8')).toContain(
      'contestSwapRedirectLines(contestPageFlagOn())',
    )
  })
})
