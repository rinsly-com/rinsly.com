'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

import { loadMotionOrShowFinal } from './motionLoad'

/**
 * Product motion for the redesign blocks (spec §5.3). Mounted once in the
 * locale layout, next to site-core's SiteAnimator, with the same rules:
 *
 *  - Reduced motion, a live preview (`?preview=1`) or no `.anim` class on
 *    <html>: return before GSAP is imported. Nothing is hidden in those
 *    cases (the hidden start states are CSS under `.anim` only).
 *  - transform and opacity only, inside one gsap.context that is reverted on
 *    every route change. The end state stays inline (y 0, opacity 1): the CSS
 *    start state under `.anim` would otherwise come back after the tween.
 *  - Every animated node sits in a box whose size is fixed in normal flow, so
 *    nothing here can shift layout (no CLS).
 *
 * Hooks:
 *  - [data-assemble="frame"|"phone"]  productHero frames, after first paint:
 *    y 20→0, opacity 0→1, 0.8s power3.out; the phone 0.14s later from y 24,
 *    rotate 3deg.
 *  - [data-phone-float]  after the assembly, y 0↔6px, 3.5s sine.inOut yoyo;
 *    paused while the hero is off screen.
 *  - [data-frame-morph] [data-morph-overlay]  stepsShowcase: once on enter
 *    (top 82%), the wireframe overlays on steps 2 and 3 fade out (0.55s
 *    power2.out, delays 0.15s / 0.3s).
 *
 * If the GSAP chunk fails to load, `.anim` is removed from <html> so the CSS
 * start states drop and the final picture shows (motionLoad.ts).
 */
export function RinslyMotion() {
  const pathname = usePathname()

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (/[?&]preview=(1|true)(&|$)/.test(window.location.search)) return
    if (!document.documentElement.classList.contains('anim')) return
    if (!document.querySelector('[data-assemble], [data-frame-morph], [data-doors], [data-trust]')) return

    let cancelled = false
    let ctx: { revert: () => void } | undefined
    let observer: IntersectionObserver | undefined
    let assembleFrame: number | undefined

    void (async () => {
      // A failed chunk load drops `.anim`, so nothing stays at its start state.
      const mods = await loadMotionOrShowFinal(() => Promise.all([import('gsap'), import('gsap/ScrollTrigger')]))
      // `cancelled` flips in the cleanup while the import is in flight.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (!mods || cancelled) return
      const [{ gsap }, { ScrollTrigger }] = mods
      gsap.registerPlugin(ScrollTrigger)

      ctx = gsap.context((self) => {
        const frames = gsap.utils.toArray<HTMLElement>('[data-assemble="frame"]')
        const phones = gsap.utils.toArray<HTMLElement>('[data-assemble="phone"]')
        const floaters = gsap.utils.toArray<HTMLElement>('[data-phone-float]')
        const float = floaters.length
          ? gsap.to(floaters, { y: 6, duration: 3.5, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true })
          : undefined

        // gsap.context only records tweens created while its callback runs.
        // Re-enter it next frame so revert() on route change kills these.
        assembleFrame = requestAnimationFrame(() => {
          // `cancelled` flips in the cleanup, which can run before this frame.
          if (cancelled) return
          self.add(() => {
            if (frames.length) {
              gsap.fromTo(
                frames,
                { y: 20, opacity: 0 },
                { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out' },
              )
            }
            if (phones.length) {
              gsap.fromTo(
                phones,
                { y: 24, rotate: 3, opacity: 0 },
                {
                  y: 0,
                  rotate: 0,
                  opacity: 1,
                  duration: 0.8,
                  delay: 0.14,
                  ease: 'power3.out',
                  onComplete: () => {
                    // Cleanup sets `cancelled` before revert(); don't observe after that.
                    if (cancelled || !float) return
                    float.play()
                    const hero = floaters[0]?.closest('[data-hero]')
                    if (!hero) return
                    observer = new IntersectionObserver(([entry]) => {
                      if (entry.isIntersecting) float.play()
                      else float.pause()
                    })
                    observer.observe(hero)
                  },
                },
              )
            }
          })
        })

        gsap.utils.toArray<HTMLElement>('[data-frame-morph]').forEach((group) => {
          const lines = gsap.utils.toArray<HTMLElement>(group.querySelectorAll('[data-step-line]'))
          const overlays = gsap.utils.toArray<HTMLElement>(group.querySelectorAll('[data-morph-overlay]'))
          if (!lines.length && !overlays.length) return
          ScrollTrigger.create({
            trigger: group,
            start: 'top 82%',
            once: true,
            // onEnter fires after the context callback returned: re-enter it so revert() kills these too.
            onEnter: () => {
              self.add(() => {
                // The line draws from number 1 toward the next step, then that
                // step's wireframe clears. Not a staggered fade of the cards.
                lines.forEach((line, i) => {
                  gsap.to(line, { scaleX: 1, duration: 0.45, ease: 'power2.out', delay: 0.42 * i })
                })
                overlays.forEach((overlay, i) => {
                  gsap.to(overlay, { opacity: 0, duration: 0.45, ease: 'power2.out', delay: 0.32 + 0.42 * i })
                })
              })
            },
          })
        })

        gsap.utils.toArray<HTMLElement>('[data-doors]').forEach((group) => {
          const doors = gsap.utils.toArray<HTMLElement>(group.querySelectorAll('[data-door]'))
          if (!doors.length) return
          doors.forEach((door, i) => {
            gsap.set(door, { x: i === 0 ? -20 : 20 })
          })
          ScrollTrigger.create({
            trigger: group,
            start: 'top 84%',
            once: true,
            onEnter: () => {
              self.add(() => {
                gsap.to(doors, {
                  x: 0,
                  opacity: 1,
                  duration: 0.7,
                  stagger: 0.1,
                  ease: 'power3.out',
                  clearProps: 'transform',
                })
              })
            },
          })
        })

        gsap.utils.toArray<HTMLElement>('[data-trust]').forEach((group) => {
          const cells = gsap.utils.toArray<HTMLElement>(group.children)
          if (!cells.length) return
          ScrollTrigger.create({
            trigger: group,
            start: 'top 88%',
            once: true,
            onEnter: () => {
              self.add(() => {
                gsap.to(cells, { opacity: 1, duration: 0.4, stagger: 0.06, ease: 'power1.out' })
              })
            },
          })
        })

      })
    })()

    return () => {
      cancelled = true
      if (assembleFrame !== undefined) cancelAnimationFrame(assembleFrame)
      observer?.disconnect()
      ctx?.revert()
    }
  }, [pathname])

  return null
}
