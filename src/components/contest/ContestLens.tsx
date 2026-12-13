'use client'

import { useLayoutEffect } from 'react'

import { CONTEST_LENS_GRAB_EVENT } from './contestEntryOpen'

/**
 * The contest page starts as the dated site. This paints the same page again,
 * in the current Rinsly skin, and shows it only inside a blob that follows
 * the pointer. Near a screen edge the blob eases flat against that edge.
 * A switch grows that blob across the screen, then opens a new one with the
 * skins swapped: Rinsly everywhere, the 2000s site inside the blob.
 * Clicks pass through the blob. The effect leaves with this component.
 *
 * Phones (< 640px, BD-31): the blob stays hidden while the page scrolls, and
 * at rest, so a flick does not drag a hole across the text. It shows when a
 * finger is held still, and while a switch is covering the screen. Once the
 * skins have swapped, the hole stays gone: there is no cursor for it to
 * return to. The ring carries no label there;
 * the switch button and its label sit in a reserved slot in the hero
 * (`data-contest-switch-slot`), in the page flow, instead of floating over
 * the text. A double tap on the page (not on a link or button) switches the
 * skin. iOS would otherwise use that second tap to zoom.
 * The copy of the page moves with a transform, not `top`, so following the
 * scroll is not counted as a layout shift (CLS).
 */
/** Below this width (px) the phone layout applies (Tailwind `sm`). */
export const SMALL_SCREEN = 640

/**
 * Ring and switch label. Lawyer GO 9 Dec 2026 13:33 (Marketeer's M1): phones
 * have no double-click, so the label names both.
 */
export function switchLabel(lang: string): string {
  return lang.toLowerCase().startsWith('en') ? 'Tap or double-click to switch' : 'Tik of dubbelklik om te wisselen'
}

export type Box = { left: number; top: number; right: number; bottom: number }

/** Gap (px) kept between the resting ring or its label and the header, the CTA or page text. */
const REST_GAP = 12
/** Resting blob on wide screens: share of the radius that stays on screen, at the bottom right. */
const REST_VISIBLE = 0.45
/**
 * The resting label rides the top edge of the ring and reaches this far (px)
 * above it (measured 26px on /nl/prijsvraag and /en/contest at every desktop size).
 */
const REST_LABEL_ABOVE = 26

/** Gap between two boxes (0 when they touch or overlap). */
const boxGap = (a: Box, b: Box) => {
  const dx = Math.max(b.left - a.right, 0, a.left - b.right)
  const dy = Math.max(b.top - a.bottom, 0, a.top - b.bottom)
  return Math.hypot(dx, dy)
}

/**
 * Area the resting desktop lens can paint (viewport px): the blob in the
 * bottom-right corner, flattened against the right and bottom edges, plus the
 * label on its top edge.
 */
export function desktopRestFootprint(width: number, height: number, radius: number): Box {
  return {
    left: width - radius * (1 + REST_VISIBLE),
    top: height - radius * REST_VISIBLE - REST_LABEL_ABOVE,
    right: width,
    bottom: height,
  }
}

/**
 * Desktop rest of the lens before the pointer moves. It rests in the
 * bottom-right corner only when that spot is on screen and at least REST_GAP
 * away from the header, the "Doe mee" CTA, the lens switch and every text line
 * or painted block on the page (the eligibility paragraph, the jump links, the
 * "Hoe het werkt" heading bar and steps). Otherwise it returns null and the
 * caller hides the blob and its label at rest; they show once the pointer
 * moves. Phones (< 640px) do not use this (they hide the blob at rest).
 */
export function desktopRestPosition(input: {
  width: number
  height: number
  radius: number
  headerBottom: number
  cta: Box | null
  switchBox: Box | null
  obstacles: Box[]
}): { x: number; y: number } | null {
  const { width, height, radius, headerBottom, cta, switchBox, obstacles } = input
  const foot = desktopRestFootprint(width, height, radius)
  // Nothing of the ring or label on screen.
  if (foot.top >= height || foot.left >= width) return null
  const boxes: Box[] = [
    { left: 0, top: -1e5, right: width, bottom: headerBottom },
    ...(cta ? [cta] : []),
    ...(switchBox ? [switchBox] : []),
    ...obstacles,
  ]
  for (const box of boxes) {
    // Only what is on screen can be covered.
    if (box.bottom <= 0 || box.top >= height || box.right <= 0 || box.left >= width) continue
    if (boxGap(foot, box) < REST_GAP) return null
  }
  return { x: width - radius * REST_VISIBLE, y: height + radius * (1 - REST_VISIBLE) }
}

/**
 * Keeps the desktop rest decision (corner or hidden) current until the first
 * pointer move. Scroll, window resize, web fonts and content reflows (a
 * ResizeObserver on the page) all ask for a new decision, and those requests
 * are coalesced into one `decide` per animation frame. `stop` cancels a
 * pending frame and removes every listener and observer; it is called once
 * the pointer moves and on unmount. The ResizeObserver's first callback (on
 * observe) is skipped, because the initial decision already ran synchronously.
 */
export function watchRestDecisions(input: {
  target: Element
  isWaiting: () => boolean
  decide: () => void
  win: Window
  fontsReady?: Promise<unknown>
}): { schedule: () => void; stop: () => void } {
  const { target, isWaiting, decide, win } = input
  let frame = 0
  let stopped = false
  const schedule = () => {
    if (stopped || frame !== 0 || !isWaiting()) return
    frame = win.requestAnimationFrame(() => {
      frame = 0
      if (stopped || !isWaiting()) return
      decide()
    })
  }
  const onScroll = () => {
    schedule()
  }
  const onWindowResize = () => {
    schedule()
  }
  win.addEventListener('scroll', onScroll, { passive: true })
  win.addEventListener('resize', onWindowResize)
  let firstResize = true
  const contentResized = new ResizeObserver(() => {
    if (firstResize) {
      firstResize = false
      return
    }
    schedule()
  })
  contentResized.observe(target)
  void input.fontsReady?.then(() => {
    schedule()
  })
  const stop = () => {
    if (stopped) return
    stopped = true
    if (frame !== 0) win.cancelAnimationFrame(frame)
    frame = 0
    win.removeEventListener('scroll', onScroll)
    win.removeEventListener('resize', onWindowResize)
    contentResized.disconnect()
  }
  return { schedule, stop }
}

export function ContestLens() {
  useLayoutEffect(() => {
    const main = document.querySelector('body > main')
    const header = document.querySelector('body > header')
    if (!(main instanceof HTMLElement)) return
    // A url(#id) mask is snapshotted on first use in mobile browsers, so the
    // ring moves with the finger and the hole stays where it first painted.
    // clip-path: path() carries the shape in the style, so it has to update.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature detection: missing in older browsers and jsdom
    const holeByClip = window.CSS?.supports?.('clip-path', 'path("M0 0H1V1H0Z")') ?? false
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature detection: missing in older browsers and jsdom
    if (!holeByClip && !window.CSS?.supports?.('mask-image', 'radial-gradient(circle, black, transparent)')) return

    const motionOk = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    const small = () => window.innerWidth < SMALL_SCREEN
    const switchText = switchLabel(document.documentElement.lang)

    const page = document.createElement('div')
    page.className = 'contest-lens-reveal contest-lens-page'
    page.setAttribute('aria-hidden', 'true')
    page.style.pointerEvents = 'none'

    const head = document.createElement('div')
    head.className = 'contest-lens-reveal contest-lens-header'
    head.setAttribute('aria-hidden', 'true')
    head.style.pointerEvents = 'none'

    const SVG_NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;overflow:visible'
    const mask = document.createElementNS(SVG_NS, 'mask')
    mask.id = 'contest-lens-mask'
    mask.setAttribute('maskUnits', 'userSpaceOnUse')
    mask.setAttribute('maskContentUnits', 'userSpaceOnUse')
    const maskPath = document.createElementNS(SVG_NS, 'path')
    maskPath.setAttribute('fill', 'white')
    mask.appendChild(maskPath)
    const defs = document.createElementNS(SVG_NS, 'defs')
    defs.appendChild(mask)
    svg.appendChild(defs)

    const ring = document.createElementNS(SVG_NS, 'svg')
    ring.setAttribute('class', 'contest-lens-ring')
    ring.setAttribute('aria-hidden', 'true')
    const ringPath = document.createElementNS(SVG_NS, 'path')
    ringPath.id = 'contest-lens-ring-path'
    const label = document.createElementNS(SVG_NS, 'text')
    const textPath = document.createElementNS(SVG_NS, 'textPath')
    label.setAttribute('dy', '-10')
    textPath.setAttribute('href', '#contest-lens-ring-path')
    textPath.setAttribute('startOffset', '18')
    textPath.textContent = switchText
    label.appendChild(textPath)
    ring.appendChild(ringPath)
    ring.appendChild(label)

    const clipFor = (host: HTMLElement) => {
      const clip = document.createElement('div')
      clip.className = 'contest-lens-clip'
      host.appendChild(clip)
      return clip
    }
    const pageClip = clipFor(page)
    const headClip = clipFor(head)
    document.body.appendChild(page)
    document.body.appendChild(head)
    document.body.appendChild(svg)
    document.body.appendChild(ring)
    let maskFlip = 0
    const paintHole = (d: string) => {
      if (holeByClip) {
        // An empty path() is invalid CSS and would drop the clip (whole copy shown).
        const clip = d ? `path('${d}')` : 'polygon(0 0, 0 0, 0 0)'
        for (const el of [page, head]) {
          el.style.clipPath = clip
          el.style.setProperty('-webkit-clip-path', clip)
        }
        return
      }
      // Fallback for a browser without path(). Flip the mask id so a
      // snapshot of url(#id) is resolved again instead of reused.
      maskFlip ^= 1
      const id = maskFlip ? 'contest-lens-mask-a' : 'contest-lens-mask-b'
      mask.id = id
      const ref = `url(#${id})`
      for (const el of [page, head]) {
        el.style.maskImage = ref
        el.style.setProperty('-webkit-mask-image', ref)
      }
    }

    let vx = 0
    let vy = 0
    let ox = 0
    let oy = 0
    let sx = 0
    let sy = 0
    let prevCursorX = 0
    let prevCursorY = 0
    let lastPaint = 0
    let inverted = false
    let play: 'idle' | 'cover' | 'reveal' = 'idle'
    let playT = 0
    let wobbleTime = 0
    let waiting = true
    let syncFrame = 0
    let paintFrame = 0
    let paintQueued = false
    let queued = false
    let alive = true
    let fingerDown = false
    // 0..1: how much of the blob shows at rest. Phones hide it at rest; on
    // desktop it is hidden at rest only when the corner spot is not clear.
    let presence = small() ? 0 : 1
    // Desktop: the bottom-right corner is not clear (or not on screen) at rest.
    let restHidden = false
    const presenceTarget = () => {
      if (fingerDown || play !== 'idle') return 1
      if (small()) return 0
      return waiting && restHidden ? 0 : 1
    }

    const toBox = (el: Element | null): Box | null => {
      if (!el) return null
      const b = el.getBoundingClientRect()
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
    }

    // Text lines (per line, via Range) and painted blocks (heading bars,
    // mockups, figures) in the page, in viewport px. The lens' own copies of
    // the page are skipped. Containers without their own paint are skipped,
    // so a full-width section does not count as an obstacle.
    const pageObstacles = (): Box[] => {
      const out: Box[] = []
      const push = (r: DOMRect) => {
        if (r.width < 1 || r.height < 1) return
        if (r.bottom <= 0 || r.top >= window.innerHeight || r.right <= 0 || r.left >= window.innerWidth) return
        out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
      }
      const skip = (el: Element) => Boolean(el.closest('.contest-lens-reveal, .contest-lens-ring, .contest-lens-switch'))
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
      let node: Node | null
      while ((node = walker.nextNode())) {
        if (!node.textContent?.trim()) continue
        const parent = node.parentElement
        if (!parent || skip(parent)) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const r of range.getClientRects()) push(r)
      }
      for (const el of main.querySelectorAll('*')) {
        if (skip(el)) continue
        const cs = getComputedStyle(el)
        const tag = el.tagName.toLowerCase()
        const r = el.getBoundingClientRect()
        const filled =
          (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
          cs.backgroundImage !== 'none' ||
          ['img', 'svg', 'picture', 'video', 'canvas'].includes(tag)
        if (filled) {
          push(r)
          continue
        }
        // Borders only: a section with a hairline on top is a divider line,
        // not a painted block, so only the border strips count.
        const side = (name: 'Top' | 'Right' | 'Bottom' | 'Left') =>
          cs[`border${name}Style`] !== 'none' ? parseFloat(cs[`border${name}Width`]) || 0 : 0
        const bt = side('Top')
        const br = side('Right')
        const bb = side('Bottom')
        const bl = side('Left')
        if (bt > 0) push(new DOMRect(r.left, r.top, r.width, bt))
        if (bb > 0) push(new DOMRect(r.left, r.bottom - bb, r.width, bb))
        if (bl > 0) push(new DOMRect(r.left, r.top, bl, r.height))
        if (br > 0) push(new DOMRect(r.right - br, r.top, br, r.height))
      }
      return out
    }

    const parkOnCta = () => {
      const cta = main.querySelector('.contest-cta')
      if (!(cta instanceof HTMLElement)) return
      const box = cta.getBoundingClientRect()
      vx = box.left + box.width / 2
      vy = box.top + box.height / 2
      // Desktop: rest in the bottom-right corner when clear, else hidden at rest.
      if (small()) return
      const radius = baseRadius()
      const rest = desktopRestPosition({
        width: window.innerWidth,
        height: window.innerHeight,
        radius,
        headerBottom: header instanceof HTMLElement ? header.getBoundingClientRect().bottom : 0,
        cta: toBox(cta),
        switchBox: toBox(switcher),
        obstacles: pageObstacles(),
      })
      restHidden = rest === null
      vx = window.innerWidth - radius * REST_VISIBLE
      vy = window.innerHeight + radius * (1 - REST_VISIBLE)
    }

    const baseRadius = () =>
      window.innerWidth < 640
        ? Math.max(176, Math.min(window.innerWidth, window.innerHeight) * 0.46)
        : 336

    const shownRadius = () => {
      const base = baseRadius()
      if (play === 'idle') return base * presence
      const eased = smoother(playT)
      if (play === 'reveal') return Math.max(18, base * eased)
      const cover = Math.max(window.innerWidth, window.innerHeight) / 0.82
      // Phones hide the blob at rest (presence 0). Start the cover from what is
      // on screen, so a swap grows out of nothing instead of popping in at base.
      const start = base * presence
      return start + (cover - start) * eased
    }

    const smoother = (u: number) => {
      const t = Math.max(0, Math.min(1, u))
      return t * t * t * (t * (t * 6 - 15) + 10)
    }

    // Flatten on the way in, and be seated as the rim arrives, so the edge
    // eases on instead of the circle getting sliced by the screen.
    const approach = (distance: number, radius: number) => {
      const start = radius * 1.28
      const end = radius * 0.86
      return smoother((start - distance) / (start - end))
    }

    // At rest this is a breathing rounded blob. Toward a screen edge that side
    // eases out to the edge and its corners square off, so the join is flat.
    // Two edges at once fill the corner between them.
    const blobPath = (cx: number, cy: number, radius: number, time: number, stretchX: number, stretchY: number) => {
      const w = window.innerWidth
      const h = window.innerHeight
      const pad = 18
      const tL = approach(cx, radius)
      const tR = approach(w - cx, radius)
      const tT = approach(cy, radius)
      const tB = approach(h - cy, radius)
      const calm = 1 - Math.max(tL, tR, tT, tB)
      const breathe = (phase: number) =>
        motionOk ? Math.sin(time * 0.85 + phase) * radius * 0.055 * calm : 0

      const slide = (natural: number, wall: number, t: number) => natural + (wall - natural) * t
      let left = slide(cx - radius + breathe(0), -pad, tL)
      let right = slide(cx + radius + breathe(1.4), w + pad, tR)
      let top = slide(cy - radius + breathe(2.2), -pad, tT)
      let bottom = slide(cy + radius + breathe(3.1), h + pad, tB)

      // The outline eases into the direction of travel. The center stays on
      // the cursor. A side already flat on the screen does not bulge.
      const flat = (t: number) => smoother(Math.min(1, t * 1.15))
      const give = (t: number) => 1 - flat(t)
      const drag = radius * 0.42
      const tuck = drag * 0.22
      left += give(tL) * (-drag * Math.max(stretchX, 0) + tuck * Math.max(-stretchX, 0))
      right += give(tR) * (drag * Math.max(-stretchX, 0) - tuck * Math.max(stretchX, 0))
      top += give(tT) * (-drag * Math.max(stretchY, 0) + tuck * Math.max(-stretchY, 0))
      bottom += give(tB) * (drag * Math.max(-stretchY, 0) - tuck * Math.max(stretchY, 0))
      const squashX = Math.abs(stretchY) * radius * 0.14
      const squashY = Math.abs(stretchX) * radius * 0.14
      left += squashX * give(tL) * 0.5
      right -= squashX * give(tR) * 0.5
      top += squashY * give(tT) * 0.5
      bottom -= squashY * give(tB) * 0.5

      // Corners square off a little ahead of the side reaching the edge.
      // Resting corners differ so the cursor shape reads as a blob, not a disc.
      const cap = (v: number, hw: number, hh: number) => Math.max(0, Math.min(v, hw, hh))
      const hw = Math.max(0, (right - left) / 2)
      const hh = Math.max(0, (bottom - top) / 2)
      const wob = (phase: number, lobe: number) =>
        lobe * (motionOk ? 1 + 0.1 * Math.sin(time * 0.95 + phase) * Math.max(calm, 0) : 1)
      const rtl = cap(radius * (1 - Math.max(flat(tL), flat(tT))) * wob(0, 1.08), hw, hh)
      const rtr = cap(radius * (1 - Math.max(flat(tR), flat(tT))) * wob(1.7, 0.9), hw, hh)
      const rbr = cap(radius * (1 - Math.max(flat(tR), flat(tB))) * wob(3.1, 1.06), hw, hh)
      const rbl = cap(radius * (1 - Math.max(flat(tL), flat(tB))) * wob(4.4, 0.88), hw, hh)

      const n = (v: number) => v.toFixed(1)
      const arc = (rad: number, x: number, y: number) =>
        rad < 1.5 ? `L ${n(x)} ${n(y)}` : `A ${n(rad)} ${n(rad)} 0 0 1 ${n(x)} ${n(y)}`
      return [
        `M ${n(left + rtl)} ${n(top)}`,
        `H ${n(right - rtr)}`,
        arc(rtr, right, top + rtr),
        `V ${n(bottom - rbr)}`,
        arc(rbr, right - rbr, bottom),
        `H ${n(left + rbl)}`,
        arc(rbl, left, bottom - rbl),
        `V ${n(top + rtl)}`,
        arc(rtl, left + rtl, top),
        'Z',
      ].join(' ')
    }

    const place = () => {
      const mainBox = main.getBoundingClientRect()
      const boxW = window.innerWidth
      const boxH = window.innerHeight
      for (const el of [page, head]) {
        el.style.left = '0px'
        el.style.width = `${boxW}px`
        el.style.top = '0px'
        el.style.height = `${boxH}px`
        el.style.transform = 'none'
      }
      head.style.background = 'transparent'
      // Viewport pixels, not a percentage of the document. Opening an
      // accordion makes the page taller and was rescaling the hole off screen.
      const view = `0 0 ${boxW} ${boxH}`
      for (const el of [svg, ring]) {
        el.setAttribute('viewBox', view)
        el.setAttribute('width', String(boxW))
        el.setAttribute('height', String(boxH))
        el.style.width = `${boxW}px`
        el.style.height = `${boxH}px`
      }
      mask.setAttribute('x', '-80')
      mask.setAttribute('y', '-80')
      mask.setAttribute('width', String(boxW + 160))
      mask.setAttribute('height', String(boxH + 160))

      if (!motionOk) presence = presenceTarget()
      const radius = shownRadius()
      const live = play === 'idle'
      const d = radius < 2 ? '' : blobPath(ox, oy, radius, wobbleTime, live ? sx : 0, live ? sy : 0)
      maskPath.setAttribute('d', d)
      ringPath.setAttribute('d', d)
      paintHole(d)

      const clone = pageClip.firstElementChild
      if (clone instanceof HTMLElement) {
        clone.style.position = 'absolute'
        clone.style.left = '0px'
        clone.style.top = '0px'
        clone.style.width = `${mainBox.width}px`
        clone.style.right = 'auto'
        clone.style.margin = '0'
        // A transform is not a layout shift; moving `top` on every scroll
        // frame was (contest NL 390px CLS 0.16 in Marketeer's review).
        clone.style.transform = `translate3d(${mainBox.left}px, ${mainBox.top}px, 0)`
        clone.style.background = inverted ? '' : 'var(--paper)'
      }
    }

    const sterilize = (root: HTMLElement) => {
      root.querySelectorAll('script, noscript').forEach((node) => node.remove())
      root.querySelectorAll<HTMLElement>('[id]').forEach((el) => el.removeAttribute('id'))
      root.querySelectorAll<HTMLElement>('[data-testid]').forEach((el) => el.removeAttribute('data-testid'))
      root.querySelectorAll<HTMLElement>('a, button, input, textarea, select').forEach((el) => {
        el.tabIndex = -1
        if (el instanceof HTMLAnchorElement) el.removeAttribute('href')
      })
    }

    const sync = () => {
      const mainClone = main.cloneNode(true) as HTMLElement
      sterilize(mainClone)
      pageClip.replaceChildren(mainClone)
      if (header instanceof HTMLElement) {
        const headerClone = header.cloneNode(true) as HTMLElement
        sterilize(headerClone)
        headClip.replaceChildren(headerClone)
      }
      place()
      mirrorSelection()
    }

    const highlight =
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature detection: missing in older browsers and jsdom
      typeof Highlight === 'function' && CSS.highlights ? new Highlight() : null
    if (highlight) CSS.highlights.set('contest-lens-selection', highlight)

    const textWalker = (root: Node) =>
      document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (node.parentElement?.closest('script, noscript')) return NodeFilter.FILTER_REJECT
          return NodeFilter.FILTER_ACCEPT
        },
      })

    // The blob is a copy of the page, so a selection on the real text is
    // mirrored onto that copy. Otherwise the highlight sits under the blob.
    const charOffset = (root: Node, container: Node, offset: number) => {
      const range = document.createRange()
      try {
        range.setStart(root, 0)
        range.setEnd(container, offset)
      } catch {
        return null
      }
      const fragment = range.cloneContents()
      fragment.querySelectorAll('script, noscript').forEach((node) => node.remove())
      return fragment.textContent?.length ?? 0
    }

    const pointAt = (root: Node, chars: number) => {
      const walker = textWalker(root)
      let left = chars
      let last: Text | null = null
      let current = walker.nextNode()
      while (current) {
        if (!(current instanceof Text)) break
        last = current
        const length = current.data.length
        if (left <= length) return { node: current, offset: left }
        left -= length
        current = walker.nextNode()
      }
      return last ? { node: last, offset: last.data.length } : null
    }

    const mirrorSelection = () => {
      if (!highlight) return
      highlight.clear()
      const selection = document.getSelection()
      if (!selection || selection.isCollapsed) return
      const roots: Array<[HTMLElement, Element | null]> = [[main, pageClip.firstElementChild]]
      if (header instanceof HTMLElement) roots.push([header, headClip.firstElementChild])
      for (let i = 0; i < selection.rangeCount; i++) {
        const range = selection.getRangeAt(i)
        for (const [real, clone] of roots) {
          if (!(clone instanceof HTMLElement)) continue
          if (!real.contains(range.startContainer) || !real.contains(range.endContainer)) continue
          const start = charOffset(real, range.startContainer, range.startOffset)
          const end = charOffset(real, range.endContainer, range.endOffset)
          if (start == null || end == null || start === end) break
          const from = pointAt(clone, Math.min(start, end))
          const to = pointAt(clone, Math.max(start, end))
          if (!from || !to) break
          const mapped = document.createRange()
          try {
            mapped.setStart(from.node, from.offset)
            mapped.setEnd(to.node, to.offset)
            highlight.add(mapped)
          } catch {
            // The copy was just replaced.
          }
          break
        }
      }
    }

    const scheduleSync = () => {
      if (!alive || queued) return
      queued = true
      syncFrame = requestAnimationFrame(() => {
        queued = false
        if (alive) sync()
      })
    }

    const switcher = document.createElement('button')
    switcher.type = 'button'
    switcher.className = 'contest-lens-switch'
    switcher.setAttribute('aria-pressed', 'false')
    switcher.setAttribute(
      'aria-label',
      document.documentElement.lang.toLowerCase().startsWith('en') ? 'Switch style' : 'Andere stijl',
    )
    const oldSwatch = document.createElement('i')
    oldSwatch.className = 'contest-lens-switch-old'
    const newSwatch = document.createElement('i')
    newSwatch.className = 'contest-lens-switch-new'
    switcher.appendChild(oldSwatch)
    switcher.appendChild(newSwatch)
    const caption = document.createElement('span')
    caption.className = 'contest-lens-switch-label'
    caption.textContent = switchText
    const slot = main.querySelector('[data-contest-switch-slot]')
    // Phones: the button and its label go in the hero slot (fixed height, so
    // no shift). Wide screens: the button floats bottom-left as before.
    const dock = () => {
      if (small() && slot instanceof HTMLElement) {
        if (switcher.parentElement === slot) return
        switcher.classList.add('contest-lens-switch-docked')
        slot.appendChild(switcher)
        slot.appendChild(caption)
      } else if (switcher.parentElement !== document.body) {
        switcher.classList.remove('contest-lens-switch-docked')
        caption.remove()
        document.body.appendChild(switcher)
      }
    }
    dock()

    const beginSwap = () => {
      if (play !== 'idle') return
      if (!motionOk) {
        inverted = !inverted
        document.body.classList.toggle('contest-inverted', inverted)
        switcher.setAttribute('aria-pressed', String(inverted))
        sx = 0
        sy = 0
        place()
        return
      }
      play = 'cover'
      playT = 0
      sx = 0
      sy = 0
    }

    const requestPaint = () => {
      if (!alive || paintQueued) return
      paintQueued = true
      paintFrame = requestAnimationFrame((now) => {
        paintQueued = false
        if (!alive) return
        wobbleTime = now / 1000
        if (motionOk) {
          // A zero delta (two frames, one timestamp, common while a field is
          // taking keys) makes the stretch NaN. The path then fails to parse
          // and the blob stays on the last good frame.
          const dt = Math.min(2.2, Math.max(lastPaint ? (now - lastPaint) / 16.67 : 1, 0.05))
          lastPaint = now
          if (!Number.isFinite(sx)) sx = 0
          if (!Number.isFinite(sy)) sy = 0
          const aim = presenceTarget()
          presence += (aim - presence) * Math.min(1, 0.2 * dt)
          if (Math.abs(aim - presence) < 0.01) presence = aim
          // Once the pointer has been used, keep the blob on that sample.
          // A focused field must not park it: typing fires focus long after
          // the last pointer event, and the 1500ms window would have expired.
          if (usingPointer || now - pointerAt < 1500) {
            vx = pointerX
            vy = pointerY
          }
          ox = vx
          oy = vy
          const aimX = Math.max(-1, Math.min(1, (vx - prevCursorX) / dt / 26))
          const aimY = Math.max(-1, Math.min(1, (vy - prevCursorY) / dt / 26))
          prevCursorX = vx
          prevCursorY = vy
          const ease = Math.min(1, 0.34 * dt)
          sx += (aimX - sx) * ease
          sy += (aimY - sy) * ease
          if (play === 'cover') {
            playT = Math.min(1, playT + dt * 0.022)
            if (playT >= 1) {
              inverted = !inverted
              document.body.classList.toggle('contest-inverted', inverted)
              switcher.setAttribute('aria-pressed', String(inverted))
              // Desktop grows a new blob on the cursor. A phone has nothing
              // for that blob to follow, so it would appear on the button or
              // the double tap and then hide again.
              if (small()) {
                play = 'idle'
                presence = 0
                fingerDown = false
                clearHold()
              } else {
                play = 'reveal'
              }
              playT = 0
              sx = 0
              sy = 0
            }
          } else if (play === 'reveal') {
            playT = Math.min(1, playT + dt * 0.03)
            if (playT >= 1) play = 'idle'
          }
        } else {
          ox = vx
          oy = vy
          sx = 0
          sy = 0
          prevCursorX = vx
          prevCursorY = vy
        }
        place()
        if (motionOk) requestPaint()
      })
    }

    parkOnCta()
    // Decide before the first paint, so a hidden resting lens never flashes.
    presence = presenceTarget()
    ox = vx
    oy = vy
    prevCursorX = vx
    prevCursorY = vy
    sync()
    if (motionOk) requestPaint()

    // Re-decides the desktop rest (corner or hidden) at most once per frame,
    // on scroll, resize, font load and content reflow, until the pointer moves.
    const restWatch = watchRestDecisions({
      target: main,
      isWaiting: () => waiting && alive && !small(),
      decide: () => {
        parkOnCta()
        ox = vx
        oy = vy
        if (!motionOk) place()
      },
      win: window,
      fontsReady: document.fonts.ready,
    })

    const follow = (x: number, y: number) => {
      vx = x
      vy = y
      if (waiting) restWatch.stop()
      waiting = false
      if (!motionOk) {
        ox = vx
        oy = vy
        place()
      }
    }

    // A click focuses the control under the cursor. Following that focus
    // parks the blob on the middle of the button. The same happens when the
    // entry dialog closes: focus returns to Doe mee and the blob leaves the
    // cursor. Only keyboard focus (Tab, arrows) may pull the blob.
    let pointerHeld = false
    let usingPointer = false
    let pointerX = vx
    let pointerY = vy
    let pointerAt = 0
    // Phones: a flick must not paint the hole. The blob waits until the finger
    // has stayed within 10px for 220ms. A scroll cancels that wait and snaps
    // the hole shut, instead of easing it out across the moving page.
    let touching = false
    let touchScroll = false
    let holdTimer = 0
    let holdX = 0
    let holdY = 0
    let lastTap = 0
    // pointerup and touchend can arrive in either order. Whichever sees the
    // second tap first arms this, so the other can still cancel the zoom.
    let swapThisLift = false
    const clearHold = () => {
      if (!holdTimer) return
      window.clearTimeout(holdTimer)
      holdTimer = 0
    }
    const markScroll = () => {
      touchScroll = true
      lastTap = 0
      clearHold()
      fingerDown = false
      presence = 0
      if (!motionOk) place()
    }
    const trackPointer = (event: { clientX: number; clientY: number; timeStamp: number }) => {
      usingPointer = true
      pointerX = event.clientX
      pointerY = event.clientY
      pointerAt = event.timeStamp
      follow(event.clientX, event.clientY)
    }
    const onPointerMove = (event: PointerEvent) => {
      if (touching && holdTimer) {
        const dx = event.clientX - holdX
        const dy = event.clientY - holdY
        if (dx * dx + dy * dy > 100) markScroll()
      }
      trackPointer(event)
    }
    // Firefox can drop pointermove while a text field is focused and still
    // deliver mousemove. Either sample is enough; both land on the same point.
    const onMouseMove = (event: MouseEvent) => {
      trackPointer(event)
    }
    const onPointerDown = (event: PointerEvent) => {
      pointerHeld = true
      if (
        event.pointerType === 'mouse' ||
        (event.target instanceof Element && event.target.closest('.contest-wizard-root'))
      ) {
        trackPointer(event)
        return
      }
      touching = true
      touchScroll = false
      swapThisLift = false
      holdX = event.clientX
      holdY = event.clientY
      fingerDown = false
      clearHold()
      holdTimer = window.setTimeout(() => {
        holdTimer = 0
        if (!alive || !pointerHeld || touchScroll) return
        fingerDown = true
        if (!motionOk) place()
      }, 220)
      trackPointer(event)
    }
    const endPointer = (event: PointerEvent) => {
      pointerHeld = false
      touching = false
      clearHold()
      fingerDown = false
      if (touchScroll) presence = 0
      trackPointer(event)
    }
    const onPointerCancel = (event: PointerEvent) => {
      touchScroll = true
      endPointer(event)
    }
    const onPointerUp = (event: PointerEvent) => {
      endPointer(event)
      onTap(event)
    }
    // Links and controls keep their own tap. Text used to be in this list, so
    // a double tap on the page never reached the switch: the whole contest
    // page is headings, paragraphs and sections.
    const controls = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(
        target.closest('a, button, input, textarea, select, label, summary, [role="button"], .contest-wizard-root'),
      )
    const onDouble = (event: MouseEvent) => {
      if (controls(event.target)) return
      beginSwap()
    }
    // A phone double tap is slower than a mouse double click. The floor drops
    // a second pointerup from the same tap.
    const secondTap = (now: number) => now - lastTap < 450 && now - lastTap > 40
    // Not passive: the second tap has to cancel iOS double-tap zoom and the
    // word selection that still eats the gesture on text. The first tap, and
    // any scroll, keep the browser default. touch-action: manipulation stops
    // the zoom as well.
    const onTouchEnd = (event: TouchEvent) => {
      if (controls(event.target) || touchScroll) return
      if (swapThisLift || secondTap(event.timeStamp)) event.preventDefault()
    }
    const onTap = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || touchScroll || controls(event.target)) return
      const now = event.timeStamp
      if (secondTap(now)) {
        swapThisLift = true
        lastTap = 0
        beginSwap()
      } else {
        swapThisLift = false
        lastTap = now
      }
    }
    const onSwitch = (event: Event) => {
      event.preventDefault()
      event.stopPropagation()
      beginSwap()
    }
    const onResize = () => {
      dock()
      onScroll()
    }
    // Before the first pointer move, scroll and resize ask for a new rest
    // decision through restWatch (one per frame). Reduced motion has no paint
    // loop, so the lens is redrawn here.
    const onScroll = () => {
      if (touching) markScroll()
      if (waiting && !small()) restWatch.schedule()
      if (!motionOk) place()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      // Typing must leave the blob where it is. Switching to the pointer here
      // pins it to pointerX/pointerY, which still hold the rest position when
      // the pointer never moved, so the lens jumped while typing (Bugbot #185).
      // Tab and arrows on the page are the only keys that hand it to the
      // focused control.
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) {
        return
      }
      if (event.key !== 'Tab' && !event.key.startsWith('Arrow')) return
      if (target instanceof Element && target.closest('.contest-wizard-root')) return
      usingPointer = false
    }
    // Closing the dialog restores focus after the pointer has been idle, past
    // the guard in onFocus. Sit back on the last pointer sample. That sample
    // is where the cursor is: moves were tracked while the dialog was open.
    const grabPointer = () => {
      if (!usingPointer) return
      pointerAt = performance.now()
      follow(pointerX, pointerY)
    }
    const onFocus = (event: FocusEvent) => {
      if (usingPointer || pointerHeld || event.timeStamp - pointerAt < 1500) return
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (!main.contains(target) && !(header instanceof HTMLElement && header.contains(target))) return
      const box = target.getBoundingClientRect()
      if (box.width < 2 && box.height < 2) return
      follow(box.left + box.width / 2, box.top + box.height / 2)
    }

    // An accordion open only changes classes. Rebuilding the masked copy on
    // that tears the hole down and skips the height transition, so the copy
    // and the page disagree while the page grows. Copy the attribute onto the
    // matching node instead. A real DOM change still rebuilds the copy.
    const elementIndex = (node: Element) => {
      const parent = node.parentElement
      if (!parent) return -1
      let index = 0
      for (const child of parent.children) {
        if (child.tagName === 'SCRIPT' || child.tagName === 'NOSCRIPT') continue
        if (child === node) return index
        index += 1
      }
      return -1
    }
    const elementPath = (node: Element, root: Element) => {
      const path: number[] = []
      let current: Element | null = node
      while (current !== root) {
        const index = elementIndex(current)
        if (index < 0 || !current.parentElement) return null
        path.push(index)
        current = current.parentElement
      }
      return current === root ? path.reverse() : null
    }
    const nodeAt = (root: Element, path: number[]) => {
      let current: Element = root
      for (const index of path) {
        let seen = 0
        let next: Element | null = null
        for (const child of current.children) {
          if (child.tagName === 'SCRIPT' || child.tagName === 'NOSCRIPT') continue
          if (seen === index) {
            next = child
            break
          }
          seen += 1
        }
        if (!next) return null
        current = next
      }
      return current
    }
    const mirrorAttribute = (record: MutationRecord) => {
      if (record.type !== 'attributes' || !record.attributeName) return false
      const target = record.target
      if (!(target instanceof Element)) return false
      const realRoot = main.contains(target) ? main : header instanceof HTMLElement && header.contains(target) ? header : null
      if (!realRoot) return false
      const cloneRoot = (realRoot === main ? pageClip : headClip).firstElementChild
      if (!(cloneRoot instanceof Element)) return false
      const path = elementPath(target, realRoot)
      if (!path) return false
      const twin = path.length === 0 ? cloneRoot : nodeAt(cloneRoot, path)
      if (!(twin instanceof Element) || twin === cloneRoot && path.length > 0) return false
      const name = record.attributeName
      if (target.hasAttribute(name)) twin.setAttribute(name, target.getAttribute(name) ?? '')
      else twin.removeAttribute(name)
      return true
    }
    const onMutate = (records: MutationRecord[]) => {
      for (const record of records) {
        if (record.type === 'childList' || !mirrorAttribute(record)) {
          scheduleSync()
          return
        }
      }
    }
    const observed: MutationObserverInit = {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'open', 'aria-expanded', 'data-state', 'hidden'],
    }
    const observer = new MutationObserver(onMutate)
    observer.observe(main, observed)
    if (header instanceof HTMLElement) observer.observe(header, observed)
    const resized = new ResizeObserver(() => {
      if (!motionOk) place()
    })
    resized.observe(main)
    if (header instanceof HTMLElement) resized.observe(header)

    window.addEventListener('pointermove', onPointerMove, { passive: true, capture: true })
    window.addEventListener('mousemove', onMouseMove, { passive: true, capture: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true, capture: true })
    window.addEventListener('pointercancel', onPointerCancel, { passive: true, capture: true })
    window.addEventListener('touchend', onTouchEnd, { passive: false, capture: true })
    window.addEventListener('dblclick', onDouble)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(CONTEST_LENS_GRAB_EVENT, grabPointer)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('selectionchange', mirrorSelection)
    switcher.addEventListener('click', onSwitch)
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature detection: missing in older browsers and jsdom
    void document.fonts?.ready.then(() => {
      scheduleSync()
    })

    return () => {
      alive = false
      restWatch.stop()
      clearHold()
      observer.disconnect()
      resized.disconnect()
      cancelAnimationFrame(syncFrame)
      cancelAnimationFrame(paintFrame)
      window.removeEventListener('pointermove', onPointerMove, true)
      window.removeEventListener('mousemove', onMouseMove, true)
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointerup', onPointerUp, true)
      window.removeEventListener('pointercancel', onPointerCancel, true)
      window.removeEventListener('touchend', onTouchEnd, true)
      window.removeEventListener('dblclick', onDouble)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(CONTEST_LENS_GRAB_EVENT, grabPointer)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('selectionchange', mirrorSelection)
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature detection: missing in older browsers and jsdom
      CSS.highlights?.delete('contest-lens-selection')
      switcher.remove()
      caption.remove()
      document.body.classList.remove('contest-inverted')
      page.remove()
      head.remove()
      ring.remove()
      svg.remove()
    }
  }, [])

  return null
}
