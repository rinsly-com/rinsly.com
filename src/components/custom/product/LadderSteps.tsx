'use client'

import { useState } from 'react'

import { Section } from '@rinsly-com/site-core/ui'

import type { LadderStepsBlock } from '@/payload-types'

type Props = Omit<LadderStepsBlock, 'blockType'>

function sharePoints(percent: string | null | undefined): number {
  const match = (percent ?? '').match(/\d+/)
  return match ? Number.parseInt(match[0], 10) : 0
}

/**
 * The partner ladder adds up. The base rung stays on. The others toggle, and
 * the figure is the sum of the rungs that are on. Every rung's sentence stays
 * visible.
 */
export function LadderSteps({ eyebrow, title, intro, rungs, footnote }: Props) {
  const rows = rungs ?? []
  const [on, setOn] = useState<boolean[]>(() => rows.map((_, i) => i === 0))
  if (!rows.length) return null
  const total = rows.reduce((sum, rung, i) => (on[i] ? sum + sharePoints(rung.percent) : sum), 0)

  function toggle(index: number) {
    if (index === 0) return
    setOn((current) => current.map((value, i) => (i === index ? !value : value)))
  }

  return (
    <Section className="pt-2 pb-block-md">
      {(eyebrow || title || intro) && (
        <div className="mb-5 flex max-w-2xl flex-col gap-2">
          {eyebrow && <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">{eyebrow}</p>}
          {title && <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[30px]">{title}</h2>}
          {intro && <p className="text-[15px] leading-relaxed text-muted">{intro}</p>}
        </div>
      )}
      <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
        <ol className="border-b border-hair">
          {rows.map((rung, i) => {
            const pressed = on[i]
            return (
              <li key={rung.id ?? i} className="border-t border-hair">
                <button
                  type="button"
                  aria-pressed={pressed}
                  aria-disabled={i === 0}
                  onClick={() => {
                    toggle(i)
                  }}
                  className="flex w-full items-baseline gap-4 py-4 text-left"
                >
                  <span
                    className={[
                      'w-16 shrink-0 text-[22px] font-extrabold tracking-[-0.03em] tabular-nums',
                      pressed ? 'text-accent' : 'text-muted',
                    ].join(' ')}
                  >
                    {rung.percent}
                  </span>
                  <span>
                    <span className={['block font-bold', pressed ? 'text-ink' : 'text-muted'].join(' ')}>{rung.name}</span>
                    {rung.text && <span className="mt-1 block text-sm leading-snug text-muted">{rung.text}</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <p className="text-5xl font-extrabold tracking-[-0.04em] text-ink tabular-nums sm:text-6xl">{total}%</p>
      </div>
      {footnote && <p className="mt-4 max-w-[80ch] text-sm leading-[1.65] text-muted">{footnote}</p>}
    </Section>
  )
}
