'use client'

import { useState } from 'react'

import { StepCms, StepLive, StepWireframe } from './Frames'

type Step = {
  id?: string | null
  label?: string | null
  title?: string | null
  text?: string | null
  frameKind: 'wireframe' | 'live' | 'cms'
}

const FRAMES = { wireframe: StepWireframe, live: StepLive, cms: StepCms } as const

/**
 * The three steps are a control. The selected step shows its finished frame;
 * the ones after it stay on the wireframe until you choose them.
 */
export function StepRail({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState(0)

  return (
    <ol data-frame-morph className="grid gap-10 md:grid-cols-3 md:gap-8">
      {steps.map((step, i) => {
        const Frame = FRAMES[step.frameKind]
        const selected = i === active
        return (
          <li key={step.id ?? i} className="relative flex flex-col">
            {i < steps.length - 1 && (
              <span
                aria-hidden
                data-step-line
                className={[
                  'absolute top-5 left-5 z-0 hidden h-px w-[calc(100%+2rem)] origin-left md:block',
                  active > i ? 'bg-accent' : 'bg-hair',
                ].join(' ')}
              />
            )}
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => setActive(i)}
              className="flex flex-col text-left"
            >
              <span
                className={[
                  'relative z-[1] flex size-10 items-center justify-center rounded-full border text-sm font-bold transition-colors motion-reduce:transition-none',
                  selected ? 'border-accent bg-accent text-accent-ink' : 'border-hair bg-paper text-ink',
                ].join(' ')}
              >
                {i + 1}
              </span>
              <span className="relative mt-5 block h-[120px] overflow-hidden rounded-xl border border-hair bg-paper">
                <Frame />
                {step.frameKind !== 'wireframe' && (
                  <span
                    aria-hidden
                    className={[
                      'absolute inset-0 bg-paper transition-opacity duration-300 motion-reduce:transition-none',
                      selected ? 'pointer-events-none opacity-0' : 'opacity-100',
                    ].join(' ')}
                  >
                    <StepWireframe />
                  </span>
                )}
              </span>
              <span className="mt-4 block">
                {step.label && (
                  <span className="text-[11px] font-bold tracking-[0.14em] text-accent uppercase">{step.label}</span>
                )}
                <span className={['mt-1 block text-[15px] font-bold', selected ? 'text-ink' : 'text-muted'].join(' ')}>
                  {step.title}
                </span>
                {step.text && <span className="mt-1.5 block text-sm leading-relaxed text-muted">{step.text}</span>}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
