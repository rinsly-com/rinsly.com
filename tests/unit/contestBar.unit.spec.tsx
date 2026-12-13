// @vitest-environment jsdom

import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { ContestBar } from '@/components/contest/ContestBar'
import { contestBarLensPresence } from '@/components/contest/ContestBarLens'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Section: ({
    children,
    className,
    id,
  }: {
    children?: ReactNode
    className?: string
    id?: string
  }) => (
    <section id={id} className={className}>
      {children}
    </section>
  ),
}))

const html = (
  locale: 'nl' | 'en',
  fields: {
    eyebrow?: string | null
    title?: string | null
    detail?: string | null
    buttonLabel?: string | null
    anchor?: string | null
  } = {},
) => renderToString(<ContestBar locale={locale} {...fields} />)

describe('ContestBar', () => {
  it('links to the contest and uses the contest page words when fields were never set', () => {
    const nl = html('nl')
    expect(nl).toContain('href="/nl/prijsvraag"')
    expect(nl).toContain('Wie heeft de ouderwetste bedrijfswebsite?')
    expect(nl).toContain('Gratis prijsvraag van Rinsly uit Woerden')
    expect(nl).toContain(
      'Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst voor 36 maanden.',
    )
    // The build is not the prize (actievoorwaarden): never promise "a new website".
    expect(nl).not.toMatch(/nieuwe website/i)
    expect(nl).toContain('Doe gratis mee')
    expect(nl).toContain('contest-action-arrow')
    expect(nl).toContain('contest-action-now')
    expect(nl).toContain('contest-action-ring')
    expect(nl).toContain('contest-action-bar')
    expect(nl).not.toContain('contest-dated')
    expect(nl).not.toContain('Schrijf je in!')

    const en = html('en')
    expect(en).toContain('href="/en/contest"')
    expect(en).toContain('Who has the most old-fashioned business website?')
    expect(en).toContain('Free contest by Rinsly from Woerden')
    expect(en).toContain('Three winners get the first contract year of the Care plan free, under an agreement for 36 months.')
    expect(en).not.toMatch(/new website/i)
    expect(en).toContain('Enter for free')
    expect(en).not.toContain('Sign up!')
  })

  it('opens the lens as the pointer gets close and keeps it shut farther out', () => {
    expect(contestBarLensPresence(0)).toBe(1)
    expect(contestBarLensPresence(200)).toBe(0)
    const mid = contestBarLensPresence(70)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
  })

  it('renders CMS words and drops a cleared field', () => {
    const out = html('nl', {
      eyebrow: '',
      title: 'Eigen titel',
      detail: '',
      buttonLabel: 'Meedoen',
      anchor: 'actie',
    })
    expect(out).toContain('Eigen titel')
    expect(out).toContain('Meedoen')
    expect(out).toContain('id="actie"')
    expect(out).not.toContain('Gratis prijsvraag van Rinsly uit Woerden')
    expect(out).not.toContain('Doe gratis mee')
    expect(out).not.toContain('Meld je bedrijf gratis aan')
  })

  it('renders nothing when every field was cleared', () => {
    expect(html('nl', { eyebrow: '', title: ' ', detail: '', buttonLabel: '' })).toBe('')
  })
})
