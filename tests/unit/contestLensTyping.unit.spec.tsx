// @vitest-environment jsdom

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ContestLens } from '@/components/contest/ContestLens'

// Bugbot #185 "Typing yanks contest lens off focus": a keydown inside an input
// switched the lens to the pointer, whose sample is still the rest position when
// the pointer never moved. jsdom has no CSS.supports, fonts or ResizeObserver,
// which the lens checks or uses, so they are stubbed. Motion is on, so the
// paint loop decides where the blob goes.

const byId = (id: string) => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`missing #${id}`)
  return el
}

const rect = (l: number, t: number, w: number, h: number) => () =>
  ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h, x: l, y: t, toJSON() {} }) as DOMRect

// The blob outline wobbles a little every frame, so compare its top-left
// corner rounded to whole pixels instead of the raw path.
const path = () => {
  const d = document.querySelector('#contest-lens-ring-path')?.getAttribute('d') ?? ''
  const m = /^M (-?[\d.]+) (-?[\d.]+) H (-?[\d.]+)/.exec(d)
  return m ? `${Math.round(Number(m[1]))},${Math.round(Number(m[2]))},${Math.round(Number(m[3]))}` : d
}

const frames = async (n: number) => {
  for (let k = 0; k < n; k++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
}

let root: Root | null = null

beforeEach(() => {
  vi.stubGlobal('CSS', { supports: () => true })
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as never
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true })
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} })
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} })
  Object.defineProperty(window, 'innerWidth', { value: 1366, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 650, configurable: true })
  document.body.innerHTML =
    '<header></header><main><button id="doe-mee">Doe mee</button>' +
    '<div class="contest-wizard-root"><input id="contest-email" /><textarea id="note"></textarea></div></main>'
  byId('doe-mee').getBoundingClientRect = rect(200, 300, 100, 40)
  byId('contest-email').getBoundingClientRect = rect(400, 200, 300, 40)
  byId('note').getBoundingClientRect = rect(400, 260, 300, 80)
})

afterEach(() => {
  if (root) act(() => { root?.unmount() })
  root = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

async function mountLens() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => {
    root = createRoot(host)
    root.render(<ContestLens />)
  })
  // The paint loop pins the blob to the pointer sample for 1500 ms after
  // pointerAt (0 at start). Wait past that, as a visitor would be.
  while (performance.now() < 3200) await frames(5)
  await frames(5)
}

async function keyboardFocusDoeMee() {
  const button = byId('doe-mee')
  button.focus()
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  await frames(10)
}

describe('contest lens and typing (Bugbot #185)', () => {
  it('typing in an input, before the pointer ever moved, leaves the lens on the keyboard-focused control', async () => {
    await mountLens()
    const rest = path()
    expect(rest).not.toBe('')
    await keyboardFocusDoeMee()
    const onFocus = path()
    expect(onFocus).not.toBe(rest)

    const input = document.getElementById('contest-email') as HTMLInputElement
    input.focus()
    await frames(5)
    expect(path()).toBe(onFocus)
    for (const key of ['a', 'd', 'a']) {
      input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await frames(5)
    }
    expect(path()).toBe(onFocus)
  })

  it('typing in a textarea does not move the lens either', async () => {
    await mountLens()
    await keyboardFocusDoeMee()
    const onFocus = path()
    const note = document.getElementById('note') as HTMLTextAreaElement
    note.focus()
    note.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }))
    await frames(10)
    expect(path()).toBe(onFocus)
  })

  it('after the pointer moved, typing still leaves the lens on the pointer', async () => {
    await mountLens()
    window.dispatchEvent(Object.assign(new MouseEvent('mousemove', { clientX: 900, clientY: 500 }), {}))
    await frames(10)
    const onPointer = path()
    const input = document.getElementById('contest-email') as HTMLInputElement
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    await frames(10)
    expect(path()).toBe(onPointer)
  })
})
