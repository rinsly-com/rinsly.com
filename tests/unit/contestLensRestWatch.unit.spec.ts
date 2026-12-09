import { readFileSync } from 'node:fs'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { watchRestDecisions } from '@/components/contest/ContestLens'

const lensSource = readFileSync(path.resolve(__dirname, '../../src/components/contest/ContestLens.tsx'), 'utf8')

// Minimal fakes: animation frames are flushed by hand, observers record themselves.
let frames: Map<number, FrameRequestCallback>
let nextFrame: number
const flushFrames = () => {
  const due = [...frames.values()]
  frames.clear()
  for (const cb of due) cb(0)
}

class FakeResizeObserver {
  static all: FakeResizeObserver[] = []
  disconnected = false
  observed: unknown[] = []
  constructor(public cb: () => void) {
    FakeResizeObserver.all.push(this)
  }
  observe(t: unknown) {
    this.observed.push(t)
    this.cb() // spec: the first callback fires on observe
  }
  disconnect() {
    this.disconnected = true
  }
  unobserve() {}
}

const fakeWindow = () => {
  const listeners = new Map<string, Set<EventListener>>()
  return {
    listeners,
    addEventListener: (type: string, cb: EventListener) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(cb)
    },
    removeEventListener: (type: string, cb: EventListener) => {
      listeners.get(type)?.delete(cb)
    },
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      const id = nextFrame++
      frames.set(id, cb)
      return id
    },
    cancelAnimationFrame: (id: number) => {
      frames.delete(id)
    },
    fire: (type: string) => {
      for (const cb of listeners.get(type) ?? []) cb(new Event(type))
    },
    count: (type: string) => listeners.get(type)?.size ?? 0,
  }
}

describe('contest lens rest decision watcher', () => {
  beforeEach(() => {
    frames = new Map()
    nextFrame = 1
    FakeResizeObserver.all = []
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('(a) several scroll and resize events in one frame make one decision', () => {
    const win = fakeWindow()
    const decide = vi.fn()
    const watch = watchRestDecisions({
      target: {} as Element,
      isWaiting: () => true,
      decide,
      win: win as unknown as Window,
    })
    win.fire('scroll')
    win.fire('scroll')
    win.fire('resize')
    win.fire('scroll')
    expect(decide).not.toHaveBeenCalled()
    expect(frames.size).toBe(1)
    flushFrames()
    expect(decide).toHaveBeenCalledTimes(1)
    // Next frame: a new event schedules again.
    win.fire('scroll')
    flushFrames()
    expect(decide).toHaveBeenCalledTimes(2)
    watch.stop()
  })

  it('(b) a content reflow (ResizeObserver callback) re-runs the decision, but not the first callback on observe', () => {
    const win = fakeWindow()
    const decide = vi.fn()
    const target = {} as Element
    watchRestDecisions({ target, isWaiting: () => true, decide, win: win as unknown as Window })
    const ro = FakeResizeObserver.all[0]
    expect(ro.observed).toEqual([target])
    flushFrames()
    expect(decide).not.toHaveBeenCalled()
    ro.cb() // content reflow
    flushFrames()
    expect(decide).toHaveBeenCalledTimes(1)
  })

  it('(b) web fonts becoming ready re-runs the decision', async () => {
    const win = fakeWindow()
    const decide = vi.fn()
    let ready!: () => void
    const fontsReady = new Promise<void>((r) => (ready = r))
    watchRestDecisions({ target: {} as Element, isWaiting: () => true, decide, win: win as unknown as Window, fontsReady })
    ready()
    await fontsReady
    await Promise.resolve()
    flushFrames()
    expect(decide).toHaveBeenCalledTimes(1)
  })

  it('(c) stop (pointer moved or unmount) removes listeners, disconnects the observer and cancels a pending frame', async () => {
    const win = fakeWindow()
    const decide = vi.fn()
    let ready!: () => void
    const fontsReady = new Promise<void>((r) => (ready = r))
    const watch = watchRestDecisions({ target: {} as Element, isWaiting: () => true, decide, win: win as unknown as Window, fontsReady })
    expect(win.count('scroll')).toBe(1)
    expect(win.count('resize')).toBe(1)
    win.fire('scroll')
    expect(frames.size).toBe(1)
    watch.stop()
    expect(win.count('scroll')).toBe(0)
    expect(win.count('resize')).toBe(0)
    expect(FakeResizeObserver.all[0].disconnected).toBe(true)
    expect(frames.size).toBe(0)
    // Late fonts.ready or observer callbacks do nothing after stop.
    ready()
    await fontsReady
    await Promise.resolve()
    FakeResizeObserver.all[0].cb()
    flushFrames()
    expect(decide).not.toHaveBeenCalled()
    watch.stop() // idempotent
  })

  it('does nothing once the lens no longer waits for the pointer', () => {
    const win = fakeWindow()
    const decide = vi.fn()
    let waiting = true
    watchRestDecisions({ target: {} as Element, isWaiting: () => waiting, decide, win: win as unknown as Window })
    win.fire('scroll')
    waiting = false
    flushFrames()
    win.fire('scroll')
    flushFrames()
    expect(decide).not.toHaveBeenCalled()
  })

  it('the component uses the watcher and stops it on the first pointer move and on unmount', () => {
    expect(lensSource).toMatch(/const restWatch = watchRestDecisions\(\{/)
    expect(lensSource).toMatch(/if \(waiting\) restWatch\.stop\(\)\s*waiting = false/)
    expect(lensSource).toMatch(/return \(\) => \{\s*alive = false\s*restWatch\.stop\(\)/)
    // The scroll/resize path no longer calls parkOnCta directly.
    const onScroll = lensSource.slice(lensSource.indexOf('const onScroll = () => {'))
    expect(onScroll.slice(0, onScroll.indexOf('\n    }'))).not.toContain('parkOnCta()')
  })
})
