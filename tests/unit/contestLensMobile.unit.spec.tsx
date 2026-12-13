import { readFileSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@rinsly-com/site-core/ui', () => ({
  Eyebrow: ({ children }: { children: unknown }) => <span>{children as string}</span>,
  Section: ({ children }: { children: unknown }) => <section>{children as string}</section>,
}))

import { ContestHero } from '@/components/contest/ContestHero'
import { SMALL_SCREEN, switchLabel } from '@/components/contest/ContestLens'

const root = path.resolve(__dirname, '../..')
const lensSource = readFileSync(path.join(root, 'src/components/contest/ContestLens.tsx'), 'utf8')
const css = readFileSync(path.join(root, 'src/app/(frontend)/globals.css'), 'utf8')

// BD-31 M1/M2 (Marketeer's accp review, 9 Dec 2026; label text Lawyer GO 9 Dec 13:33).
describe('contest lens on phones', () => {
  it('uses the Lawyer-approved label in both languages, never "Dubbelklik"', () => {
    expect(switchLabel('nl')).toBe('Tik of dubbelklik om te wisselen')
    expect(switchLabel('nl-NL')).toBe('Tik of dubbelklik om te wisselen')
    expect(switchLabel('en')).toBe('Tap or double-click to switch')
    expect(lensSource).not.toContain('Dubbelklik - om te wisselen')
    expect(lensSource).not.toContain('Double click - to switch')
  })

  it('the hero reserves a fixed-height, phone-only slot for the switch, below the eligibility text', () => {
    const html = renderToStaticMarkup(
      <ContestHero
        locale="nl"
        block={{
          header: {
            eyebrow: 'Een prijsvraag van Rinsly uit Woerden.',
            title: 'Ouderwetste bedrijfswebsite',
            intro: 'Kent u een bedrijfswebsite die er gedateerd uitziet? Alleen een onderneming met een inschrijving en KvK-nummer kan meedoen.',
          },
        }}
      />,
    )
    const slot = html.match(/<div data-contest-switch-slot="true" class="([^"]+)"><\/div>/)
    expect(slot?.[1]).toContain('h-12')
    expect(slot?.[1]).toContain('sm:hidden')
    expect(html.indexOf('data-contest-switch-slot')).toBeGreaterThan(html.indexOf('KvK-nummer'))
  })

  it('640px is the phone breakpoint, and the ring label is hidden below it', () => {
    expect(SMALL_SCREEN).toBe(640)
    expect(css).toMatch(/@media \(max-width: 639\.98px\) \{\s*\.contest-lens-ring text \{\s*display: none;/)
  })

  it('the docked switch keeps its own look (the retro button rule skips it)', () => {
    expect(css).toContain('> main button:not(.contest-lens-switch)')
    expect(css).toMatch(/\.contest-lens-switch\.contest-lens-switch-docked \{[^}]*position: relative;/)
  })

  it('moves the page copy with a transform, not top/left (no layout shift while scrolling)', () => {
    expect(lensSource).toContain('clone.style.transform = `translate3d(${mainBox.left}px, ${mainBox.top}px, 0)`')
    expect(lensSource).not.toContain('clone.style.top = `${mainBox.top}px`')
    expect(lensSource).not.toContain('clone.style.left = `${mainBox.left}px`')
  })

  it('an empty hole never becomes an invalid path() clip that would show the whole copy', () => {
    expect(lensSource).toContain("d ? `path('${d}')` : 'polygon(0 0, 0 0, 0 0)'")
  })
  it('the docked caption is pinned to the dated copy colour, also in dark mode (Bugbot 4857345136)', () => {
    expect(css).toMatch(
      /body:has\(\.contest-dated\):not\(\.contest-inverted\) > main \.contest-lens-switch-label,\s*body\.contest-inverted \.contest-lens-clip > main \.contest-lens-switch-label \{\s*color: #001a66;/,
    )
  })

  it('a scroll hides the blob, and a double tap on text can switch', () => {
    expect(lensSource).not.toContain("fingerDown = event.pointerType !== 'mouse'")
    expect(lensSource).toContain('touchScroll')
    expect(lensSource).toContain('if (touching) markScroll()')
    const onTap = lensSource.slice(lensSource.indexOf('const onTap = (event: PointerEvent)'))
    const onTapBody = onTap.slice(0, onTap.indexOf('\n    }'))
    expect(onTapBody).toContain('touchScroll')
    expect(onTapBody).not.toContain('h1')
    expect(onTapBody).not.toContain('section')
    expect(css).toContain('touch-action: manipulation')
  })

  it('after a phone swap the blob does not grow back', () => {
    expect(lensSource).toMatch(/if \(small\(\)\) \{\s*play = 'idle'\s*presence = 0\s*fingerDown = false/)
    expect(lensSource).toContain("play = 'reveal'")
  })

  it('a swap grows the cover from the radius on screen, not from base (Bugbot 4857345160)', () => {
    expect(lensSource).toContain('const start = base * presence')
    expect(lensSource).toContain('return start + (cover - start) * eased')
    expect(lensSource).not.toContain('return base + (cover - base) * eased')
  })
})
