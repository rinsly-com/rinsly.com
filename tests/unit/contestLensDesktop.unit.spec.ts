import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { desktopRestPosition, type Box } from '@/components/contest/ContestLens'

const lensSource = readFileSync(path.resolve(__dirname, '../../src/components/contest/ContestLens.tsx'), 'utf8')

// Measured on accp /nl/prijsvraag (viewport px): header 0..65, CTA and the lens switch.
const HEADER_BOTTOM = 65
const RADIUS = 336
const LABEL_REACH = 40
const cases: Record<string, { cta: Box; switchBox: Box }> = {
  '1024': { cta: { left: 32, top: 340, right: 992, bottom: 438 }, switchBox: { left: 16, top: 704, right: 64, bottom: 752 } },
  '1280': { cta: { left: 132, top: 347, right: 1148, bottom: 445 }, switchBox: { left: 16, top: 736, right: 64, bottom: 784 } },
  '1440': { cta: { left: 212, top: 347, right: 1228, bottom: 445 }, switchBox: { left: 16, top: 836, right: 64, bottom: 884 } },
  '1920': { cta: { left: 452, top: 347, right: 1468, bottom: 445 }, switchBox: { left: 16, top: 1016, right: 64, bottom: 1064 } },
}
const heights: Record<string, number> = { '1024': 768, '1280': 800, '1440': 900, '1920': 1080 }

const gap = (x: number, y: number, b: Box) =>
  Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom))

describe('contest lens desktop rest position', () => {
  for (const w of Object.keys(cases)) {
    const width = Number(w)
    const height = heights[w]
    it(`at ${w}x${height} the ring and its label stay clear of the header and the CTA`, () => {
      const { cta, switchBox } = cases[w]
      const rest = desktopRestPosition({ width, height, radius: RADIUS, headerBottom: HEADER_BOTTOM, cta, switchBox })
      expect(rest).not.toBeNull()
      if (!rest) return
      const reach = RADIUS + LABEL_REACH
      expect(gap(rest.x, rest.y, { left: 0, top: -1e5, right: width, bottom: HEADER_BOTTOM })).toBeGreaterThanOrEqual(reach + 12)
      expect(gap(rest.x, rest.y, cta)).toBeGreaterThanOrEqual(reach + 12)
      // Part of the blob is on screen.
      expect(rest.x - RADIUS).toBeLessThan(width)
      expect(rest.y - RADIUS).toBeLessThan(height)
    })

    it(`at ${w}x${height} the old park-on-CTA position did hit the header or the CTA`, () => {
      const { cta } = cases[w]
      const cx = (cta.left + cta.right) / 2
      const cy = (cta.top + cta.bottom) / 2
      const reach = RADIUS + LABEL_REACH
      const hitsHeader = gap(cx, cy, { left: 0, top: -1e5, right: width, bottom: HEADER_BOTTOM }) < reach
      const hitsCta = gap(cx, cy, cta) < reach
      expect(hitsHeader || hitsCta).toBe(true)
    })
  }

  it('phones keep parking on the CTA (rest position only applies from 640px)', () => {
    expect(lensSource).toMatch(/if \(small\(\)\) return\s*const rest = desktopRestPosition\(/)
  })
})
