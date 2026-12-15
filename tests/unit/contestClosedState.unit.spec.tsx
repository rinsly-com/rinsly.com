/**
 * Closed vs open rendering of the contest page (Lawyer closed-state list K3/K4/K5, 15 Dec 2026).
 * Entries are closed until the CMS box contestEntry.entriesOpen is ticked; a never-set box is closed.
 */
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ContestClosedView } from '../../src/components/contest/ContestClosedView'
import { ContestEnterButton } from '../../src/components/contest/ContestEnterButton'
import { ContestHero } from '../../src/components/contest/ContestHero'
import { ContestEntryForm } from '../../src/components/contest/ContestEntryForm'
import { contestEntryBlock } from '../../src/blocks/ContestEntry'
import { CONTEST_WINDOW, contestEntryGate, contestWindowState } from '../../src/lib/contestSlugs'
import {
  CONTEST_WOERDEN_TERMS_VERSION,
  CONTEST_WOERDEN_ENTRIES_FLAG,
} from '../../src/lib/contestWoerden'

const BEFORE = new Date('2026-12-16T10:00:00Z')
const AFTER = new Date('2027-04-12T15:00:00Z')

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

  it('is closed after the close, whatever the box says, and when the API answered closed/ended', () => {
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

describe('ContestEntryForm on the server', () => {
  const props = (entriesOpen?: boolean) =>
    ({
      blockType: 'contestEntry',
      locale: 'nl',
      ...(entriesOpen === undefined ? {} : { entriesOpen }),
    }) as unknown as Parameters<typeof ContestEntryForm>[0]

  it('renders only a hidden marker, closed unless the box is ticked (no fields on the page)', () => {
    for (const [value, marker] of [
      [undefined, 'closed'],
      [false, 'closed'],
      [true, 'open'],
    ] as const) {
      const html = renderToStaticMarkup(<ContestEntryForm {...props(value)} />)
      expect(html).toBe(`<span hidden="" data-contest-entries="${marker}"></span>`)
    }
  })
})

describe('hero enter button', () => {
  it('has both labels, the closed one first, and opens the same dialog', () => {
    const html = renderToStaticMarkup(
      <ContestEnterButton label="Doe mee" closedLabel="Opent binnenkort" />,
    )
    expect(html).toContain(
      '<span class="contest-enter-closed">Opent binnenkort</span><span class="contest-enter-open">Doe mee</span>',
    )
    expect(html).toContain('contest-cta')
  })

  it('the hero says "Opent binnenkort" / "Opens soon" as the closed label and keeps "Doe mee" / "Enter" for open', () => {
    for (const [locale, soon, open] of [
      ['nl', 'Opent binnenkort', 'Doe mee'],
      ['en', 'Opens soon', 'Enter'],
    ] as const) {
      const html = renderToStaticMarkup(
        <ContestHero
          locale={locale}
          block={{ blockType: 'hero', variant: 'contest', header: { title: 'T' } } as never}
        />,
      )
      expect(html).toContain(`<span class="contest-enter-closed">${soon}</span>`)
      expect(html).toContain(`<span class="contest-enter-open">${open}</span>`)
    }
  })

  it('CSS: closed label unless the marker says open; open label hidden by default', () => {
    const css = readFileSync('src/app/(frontend)/globals.css', 'utf8')
    expect(css).toMatch(/\.contest-enter-open \{\s*display: none;/)
    expect(css).toContain("body:has([data-contest-entries='open']) .contest-enter-open")
    expect(css).toContain("body:has([data-contest-entries='open']) .contest-enter-closed")
  })
})

describe('switch fields and defaults', () => {
  const find = (name: string): Record<string, unknown> | undefined =>
    (contestEntryBlock.fields as unknown as Record<string, unknown>[]).find(
      (f) => f['name'] === name,
    )

  it('entriesOpen is a checkbox, default false', () => {
    expect(find('entriesOpen')).toMatchObject({ type: 'checkbox', defaultValue: false })
  })

  it('the notYetOpen admin label says when it is shown (K5)', () => {
    const messages = find('messages') as {
      fields: { name: string; label: { en: string; nl: string } }[]
    }
    const label = messages.fields.find((f) => f.name === 'notYetOpen')?.label
    expect(label).toEqual({
      en: 'Shown while entries are not open (before the opening)',
      nl: 'Getoond zolang de inschrijving nog niet open is',
    })
  })

  it('the entries flag name is unchanged and the terms version is bumped (K10)', () => {
    expect(CONTEST_WOERDEN_ENTRIES_FLAG).toBe('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED')
    expect(CONTEST_WOERDEN_TERMS_VERSION).toBe('2026-12-15')
  })

  it('the flag stays off by default: nothing in this change sets it', () => {
    for (const file of ['wrangler.jsonc', 'wrangler.static.jsonc'])
      expect(readFileSync(file, 'utf8')).not.toContain('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED')
  })
})
