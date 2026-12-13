'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** How far (px) from the card the lens starts to open. */
export const CONTEST_BAR_LENS_REACH = 100
/** Resting radius (px) once the pointer is on the card. */
export const CONTEST_BAR_LENS_RADIUS = 84

/** 0 when the pointer is farther than `reach`, 1 when it touches the card. */
export function contestBarLensPresence(distance: number, reach = CONTEST_BAR_LENS_REACH): number {
  if (!(reach > 0) || distance >= reach) return 0
  const t = 1 - distance / reach
  return t * t * (3 - 2 * t)
}

const ringSize = CONTEST_BAR_LENS_RADIUS * 2 + 4

function distanceToBox(x: number, y: number, box: DOMRect): number {
  const dx = Math.max(box.left - x, 0, x - box.right)
  const dy = Math.max(box.top - y, 0, y - box.bottom)
  return Math.hypot(dx, dy)
}

/**
 * Shows the current-Rinsly copy of the bar inside a ring while the pointer
 * is near the card. The ring is the prijsvraag lens, scoped to this strip.
 * Clicks pass through to the dated link underneath.
 */
export function ContestBarLens({
  dated,
  now,
  arrow,
}: {
  dated: ReactNode
  now: ReactNode
  arrow?: ReactNode
}) {
  const stage = useRef<HTMLDivElement>(null)
  const hole = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const host = stage.current
    const clip = hole.current
    const ringEl = ring.current
    if (!host || !clip || !ringEl) return

    const motionOk = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    const fine = window.matchMedia('(pointer: fine)').matches
    let raf = 0
    let px = 0
    let py = 0
    let seen = false
    let down = false
    let primed = false
    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    let presence = 0
    let target = 0
    let alive = true

    const measure = () => {
      const box = host.getBoundingClientRect()
      const edge = Math.min(12, box.width / 2, box.height / 2)
      const clamp = (value: number, max: number) => Math.min(Math.max(value, edge), Math.max(edge, max))
      // Keep the ring on the strip. A pointer in the margin opens the lens on the near edge.
      tx = clamp(px - box.left, box.width - edge)
      ty = clamp(py - box.top, box.height - edge)
      if (!primed) {
        cx = tx
        cy = ty
        primed = true
      }
      const show = seen && (fine || down)
      target = show ? contestBarLensPresence(distanceToBox(px, py, box)) : 0
    }

    const tick = (nowMs: number) => {
      if (!alive) return
      raf = 0
      const ease = motionOk ? 0.22 : 1
      presence += (target - presence) * ease
      cx += (tx - cx) * ease
      cy += (ty - cy) * ease
      const breathe = motionOk && presence > 0.35 ? 1 + Math.sin(nowMs / 520) * 0.04 : 1
      const scale = Math.max(0, presence) * breathe
      const radius = CONTEST_BAR_LENS_RADIUS * scale
      // The hole is padded past the card so it can cover the dated shadow. The ring stays on the card.
      const pad = parseFloat(getComputedStyle(host).getPropertyValue('--contest-lens-pad')) || 0
      clip.style.clipPath = `circle(${radius.toFixed(1)}px at ${(cx + pad).toFixed(1)}px ${(cy + pad).toFixed(1)}px)`
      ringEl.style.opacity = presence < 0.04 ? '0' : '1'
      const half = ringSize / 2
      ringEl.style.transform = `translate(${(cx - half).toFixed(1)}px, ${(cy - half).toFixed(1)}px) scale(${scale.toFixed(3)})`
      const settled = Math.abs(target - presence) < 0.01 && Math.hypot(tx - cx, ty - cy) < 0.6
      const breatheOn = motionOk && presence > 0.35 && target > 0.2
      if (!settled || breatheOn) raf = requestAnimationFrame(tick)
    }

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const onPoint = (event: PointerEvent) => {
      if (!fine && event.type === 'pointermove' && !down) return
      px = event.clientX
      py = event.clientY
      seen = true
      measure()
      schedule()
    }
    const onDown = (event: PointerEvent) => {
      down = true
      onPoint(event)
    }
    const onUp = () => {
      down = false
      if (!fine) {
        target = 0
        schedule()
      }
    }
    const onScroll = () => {
      if (!seen) return
      measure()
      schedule()
    }

    window.addEventListener('pointermove', onPoint, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    window.addEventListener('pointercancel', onUp, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('resize', onScroll)

    return () => {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPoint)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div className="contest-action-stage" ref={stage}>
      {dated}
      <div className="contest-action-hole" ref={hole} aria-hidden="true">
        {now}
      </div>
      {arrow ? (
        <div className="contest-action-arrow-layer" aria-hidden="true">
          {arrow}
        </div>
      ) : null}
      <svg
        ref={ring}
        className="contest-action-ring"
        viewBox={`0 0 ${ringSize} ${ringSize}`}
        width={ringSize}
        height={ringSize}
        aria-hidden="true"
        focusable="false"
      >
        <circle cx={ringSize / 2} cy={ringSize / 2} r={CONTEST_BAR_LENS_RADIUS} />
      </svg>
    </div>
  )
}
