/**
 * Closed vs open rendering of the contest page (Lawyer closed-state list K3/K4/K5, 15 Dec 2026).
 * One switch: RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED (Yaron 15 Dec 17:37). Unset = closed. The API,
 * the hero label and the dialog all follow it (contestEntriesOpen).
 */
import { readFileSync } from 'node:fs'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { contestEntryBlock } from '../../src/blocks/ContestEntry'
import { ContestClosedView } from '../../src/components/contest/ContestClosedView'
import { ContestEnterButton } from '../../src/components/contest/ContestEnterButton'
import { ContestHero } from '../../src/components/contest/ContestHero'
import { contestRenderers } from '../../src/components/contest/renderers'
import { CONTEST_WINDOW, contestEntryGate, contestWindowState } from '../../src/lib/contestSlugs'
import {
  CONTEST_WOERDEN_ENTRIES_FLAG,
  CONTEST_WOERDEN_TERMS_VERSION,
  contestEntriesOpen,
} from '../../src/lib/contestWoerden'

const BEFORE = new Date('2026-12-16T10:00:00Z')
const AFTER = new Date('2027-04-12T15:00:00Z')

afterEach(() => {
  vi.unstubAllEnvs()
})

/** Make the server-side reading of the flag (process.env) say `value`; undefined = unset. */
function setFlag(value: string | undefined) {
  if (value === undefined) vi.stubEnv(CONTEST_WOERDEN_ENTRIES_FLAG, undefined)
  else vi.stubEnv(CONTEST_WOERDEN_ENTRIES_FLAG, value)
}

const heroBlock = {
  header: { eyebrow: 'E', title: 'Ouderwetste bedrijfswebsite', intro: 'Vraag? Rest.' },
}
const hero = (locale: 'nl' | 'en') =>
  renderToStaticMarkup(<ContestHero locale={locale} block={heroBlock} />)
const heroLabel = (html: string) => /<button[^>]*contest-cta[^>]*>([^<]*)<\/button>/.exec(html)?.[1]
const entryProps = () =>
  (
    contestRenderers['contestEntry']({ blockType: 'contestEntry' }, 'nl') as ReactElement<{
      entriesOpen?: boolean
    }>
  ).props

describe('the flag: unset is closed', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['false', false],
    ['0', false],
    ['no', false],
    ['nope', false],
    ['true', true],
    ['TRUE', true],
    ['1', true],
    ['yes', true],
  ] as const)('process env %s -> open %s', (value, open) => {
    setFlag(value)
    expect(contestEntriesOpen()).toBe(open)
  })

  it('the Worker env wins over process env, like the API read it before', () => {
    setFlag('true')
    expect(contestEntriesOpen({ [CONTEST_WOERDEN_ENTRIES_FLAG]: 'false' })).toBe(false)
    setFlag(undefined)
    expect(contestEntriesOpen({ [CONTEST_WOERDEN_ENTRIES_FLAG]: 'true' })).toBe(true)
    expect(contestEntriesOpen({})).toBe(false)
  })
})

describe('hero, dialog and API agree (one flag)', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['false', false],
    ['true', true],
  ] as const)('flag %s: hero says %s, dialog prop %s, API %s', (value, open) => {
    setFlag(value)
    // hero
    expect(heroLabel(hero('nl'))).toBe(open ? 'Doe mee' : 'Opent binnenkort')
    expect(heroLabel(hero('en'))).toBe(open ? 'Enter' : 'Opens soon')
    // dialog: the block renderer hands the server's reading to the client component
    expect(entryProps().entriesOpen).toBe(open)
    // API: the same function with the Worker env carrying the same value
    const workerEnv = value === undefined ? {} : { [CONTEST_WOERDEN_ENTRIES_FLAG]: value }
    expect(contestEntriesOpen(workerEnv)).toBe(open)
  })

  it('the API handler decides with the same function (no second reading of the flag)', () => {
    const api = readFileSync('src/endpoints/actieInzending.ts', 'utf8')
    expect(api).toContain('if (!contestEntriesOpen(env))')
    expect(api).not.toContain('CONTEST_WOERDEN_ENTRIES_FLAG')
    for (const file of ['ContestHero.tsx', 'renderers.tsx'])
      expect(readFileSync(`src/components/contest/${file}`, 'utf8')).toContain(
        'contestEntriesOpen()',
      )
  })

  it('closed hero shows only "Opent binnenkort": no second label, no CSS switch, no marker', () => {
    setFlag(undefined)
    const html = hero('nl')
    expect(html).toContain('Opent binnenkort')
    expect(html).not.toContain('Doe mee')
    expect(html).not.toMatch(/data-contest-entries|contest-enter-/)
    expect(readFileSync('src/app/(frontend)/globals.css', 'utf8')).not.toContain('contest-enter-')
  })
})

describe('contestEntryGate', () => {
  it.each([
    [undefined, 'soon'],
    [null, 'soon'],
    [false, 'soon'],
    [true, 'open'],
  ] as const)('entriesOpen %s before the close is %s', (entriesOpen, gate) => {
    expect(
      contestEntryGate({ entriesOpen, windowState: contestWindowState(BEFORE), apiClosed: false }),
    ).toBe(gate)
  })

  it('is closed after the close, whatever the flag says, and when the API answered closed/ended', () => {
    expect(
      contestEntryGate({
        entriesOpen: true,
        windowState: contestWindowState(AFTER),
        apiClosed: false,
      }),
    ).toBe('closed')
    expect(
      contestEntryGate({
        entriesOpen: false,
        windowState: contestWindowState(AFTER),
        apiClosed: false,
      }),
    ).toBe('closed')
    expect(contestEntryGate({ entriesOpen: true, windowState: 'open', apiClosed: true })).toBe(
      'closed',
    )
    expect(contestEntryGate({ entriesOpen: undefined, windowState: 'open', apiClosed: true })).toBe(
      'closed',
    )
  })

  it('closes exactly at closesAt (Mon 12 Apr 2027 17:00 Amsterdam)', () => {
    expect(contestWindowState(new Date(Date.parse(CONTEST_WINDOW.closesAt) - 1))).toBe('open')
    expect(contestWindowState(new Date(CONTEST_WINDOW.closesAt))).toBe('closed')
  })
})

describe('the dialog body while closed', () => {
  const view = (gate: 'soon' | 'closed', message: string) =>
    renderToStaticMarkup(
      <ContestClosedView
        gate={gate}
        title="Inschrijven kan nu niet"
        message={message}
        termsHref="/nl/prijsvraag/actievoorwaarden"
        termsLabel="Actievoorwaarden"
      />,
    )

  it('soon: the notice and the terms link only, no form, no input, no share button', () => {
    const html = view(
      'soon',
      'De inschrijving opent binnenkort. Wij maken de opening op deze pagina bekend. Lees ondertussen de actievoorwaarden.',
    )
    expect(html).toContain('data-testid="contest-closed"')
    expect(html).toContain('data-gate="soon"')
    expect(html).toContain('Inschrijven kan nu niet')
    expect(html).toContain('De inschrijving opent binnenkort.')
    expect(html).toContain('href="/nl/prijsvraag/actievoorwaarden"')
    expect(html).not.toMatch(/<form|<input|<button|contest-share-button|contest-form/)
  })

  it('closed (after the close or an API closed/ended): the same view with messages.closed', () => {
    const html = view(
      'closed',
      'De inschrijving is gesloten. Nieuwe inzendingen worden niet meer in behandeling genomen.',
    )
    expect(html).toContain('data-gate="closed"')
    expect(html).toContain('De inschrijving is gesloten.')
    expect(html).not.toMatch(/<form|<input|<button|contest-share-button/)
  })
})

describe('hero label, three states, NL and EN (Bugbot on #193)', () => {
  const NOW_BEFORE_CLOSE = new Date('2027-04-12T14:59:59Z') // 16:59:59 Amsterdam
  const AT_CLOSE = new Date('2027-04-12T15:00:00Z') // closesAt, 17:00 Amsterdam
  it.each([
    ['flag unset, before the close -> soon', undefined, BEFORE, 'Opent binnenkort', 'Opens soon'],
    ['flag on, before the close -> open', 'true', BEFORE, 'Doe mee', 'Enter'],
    [
      'flag on, one second before closesAt -> still open',
      'true',
      NOW_BEFORE_CLOSE,
      'Doe mee',
      'Enter',
    ],
    ['flag unset, after closesAt -> closed', undefined, AT_CLOSE, 'Gesloten', 'Closed'],
    ['flag on, after closesAt -> closed', 'true', AT_CLOSE, 'Gesloten', 'Closed'],
  ] as const)('%s', (_name, flag, now, nl, en) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(now)
    try {
      setFlag(flag)
      expect(heroLabel(hero('nl'))).toBe(nl)
      expect(heroLabel(hero('en'))).toBe(en)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('hero enter button follows the same states as the dialog (Bugbot on #193)', () => {
  const labels = { open: 'Doe mee', soon: 'Opent binnenkort', closed: 'Gesloten' }
  const button = (entriesOpen: boolean, serverClosed: boolean) =>
    renderToStaticMarkup(
      <ContestEnterButton entriesOpen={entriesOpen} labels={labels} serverClosed={serverClosed} />,
    )

  it.each([
    [false, false, 'Opent binnenkort'],
    [true, false, 'Doe mee'],
    [false, true, 'Gesloten'],
    [true, true, 'Gesloten'],
  ] as const)(
    'flag %s, after the close %s: "%s" (the close wins, like the dialog)',
    (open, closed, label) => {
      const html = button(open, closed)
      expect(html).toContain(`>${label}</button>`)
      expect(html).toContain('contest-cta')
    },
  )

  it('the hero says Gesloten / Closed after closesAt, never "Opent binnenkort" / "Opens soon"', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(AFTER)
    try {
      for (const value of [undefined, 'true']) {
        setFlag(value)
        expect(heroLabel(hero('nl'))).toBe('Gesloten')
        expect(heroLabel(hero('en'))).toBe('Closed')
      }
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('no CMS box and no public mirror', () => {
  it('there is no entriesOpen field on the contestEntry block', () => {
    const names = (contestEntryBlock.fields as unknown as { name?: string }[]).map((f) => f.name)
    expect(names).not.toContain('entriesOpen')
  })

  it('the notYetOpen admin label says when it is shown (K5)', () => {
    const messages = (contestEntryBlock.fields as unknown as Record<string, unknown>[]).find(
      (f) => f['name'] === 'messages',
    ) as { fields: { name: string; label: { en: string; nl: string } }[] }
    expect(messages.fields.find((f) => f.name === 'notYetOpen')?.label).toEqual({
      en: 'Shown while entries are not open (before the opening)',
      nl: 'Getoond zolang de inschrijving nog niet open is',
    })
  })

  it('no NEXT_PUBLIC_ copy of the flag exists in the source', () => {
    for (const file of [
      'src/lib/env.ts',
      'src/lib/contestWoerden.ts',
      'src/components/contest/ContestEntryForm.tsx',
      'src/components/contest/ContestHero.tsx',
    ])
      expect(readFileSync(file, 'utf8')).not.toMatch(/NEXT_PUBLIC_[A-Z_]*CONTEST/)
  })

  it('the flag name is unchanged, nothing in the repo config turns it on, and the terms version is bumped (K10)', () => {
    expect(CONTEST_WOERDEN_ENTRIES_FLAG).toBe('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED')
    for (const file of ['wrangler.jsonc', 'wrangler.static.jsonc'])
      expect(readFileSync(file, 'utf8')).not.toContain('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED')
    expect(CONTEST_WOERDEN_TERMS_VERSION).toBe('2026-12-15')
  })
})
