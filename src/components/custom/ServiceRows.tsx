'use client'

import { useState } from 'react'

import { editAttrs, headerPartAttrs, rowPath, type EditFrame } from '@rinsly-com/site-core/editor'
import { Section, SectionHeading } from '@rinsly-com/site-core/ui'

import type { Page } from '@/payload-types'

type ServicesBlock = Extract<NonNullable<Page['layout']>[number], { blockType: 'services' }>

/**
 * The three (or six) points as a numbered list you can mark, not a card grid.
 * Every description stays visible. The mark is the only state.
 */
export function ServiceRows({ block, edit }: { block: ServicesBlock; edit?: EditFrame | null }) {
  const cards = block.cards ?? []
  const [active, setActive] = useState(0)
  if (!cards.length && !block.header) return null
  const parts = headerPartAttrs(edit, ['eyebrow', 'title', 'intro'])

  return (
    <Section className="py-block-lg">
      <SectionHeading header={block.header} partAttrs={parts} />
      {cards.length > 0 && (
        <ol className="mt-8 border-b border-hair">
          {cards.map((card, i) => {
            const on = i === active
            return (
              <li key={card.id ?? i} className="border-t border-hair">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setActive(i)
                  }}
                  className="grid w-full grid-cols-[auto_1fr] gap-x-4 py-5 text-left motion-reduce:transition-none"
                >
                  <span
                    className={[
                      'mt-0.5 text-sm font-bold tabular-nums motion-reduce:transition-none',
                      on ? 'text-accent' : 'text-muted',
                    ].join(' ')}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>
                    <span
                      className="block text-lg font-bold tracking-[-0.01em] text-ink"
                      {...editAttrs(edit, rowPath('cards', card.id, 'title'))}
                    >
                      {card.title}
                    </span>
                    {card.description && (
                      <span
                        className="mt-1 block text-sm leading-relaxed text-muted"
                        {...editAttrs(edit, rowPath('cards', card.id, 'description'))}
                      >
                        {card.description}
                      </span>
                    )}
                    {card.features?.length ? (
                      <span className="mt-3 flex flex-col gap-1">
                        {card.features.map((feature, j) => (
                          <span
                            key={feature.id ?? j}
                            className="text-sm text-ink"
                            {...editAttrs(edit, rowPath('cards', card.id, 'features', feature.id, 'text'))}
                          >
                            {feature.text}
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </Section>
  )
}
