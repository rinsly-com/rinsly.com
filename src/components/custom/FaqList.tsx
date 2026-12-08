'use client'

import { useState } from 'react'
import { RichText } from '@payloadcms/richtext-lexical/react'

import { editAttrs, headerPartAttrs, rowPath, type EditFrame } from '@rinsly-com/site-core/editor'
import { Section, SectionHeading } from '@rinsly-com/site-core/ui'
import { Accordion as BaseAccordion } from '@rinsly-com/ui/accordion'

type Item = { id?: string | null; title?: string | null; body?: unknown }
type Header = {
  eyebrow?: string | null
  title?: string | null
  subtitle?: string | null
  intro?: string | null
} | null

type RichTextData = Parameters<typeof RichText>[0]['data']

function asRichText(value: unknown): RichTextData | null {
  if (!value || typeof value !== 'object' || !('root' in value)) return null
  const root = (value as { root?: { type?: unknown } }).root
  if (!root || typeof root !== 'object' || typeof root.type !== 'string') return null
  return value as RichTextData
}

function itemValue(item: Item, index: number) {
  return item.id ?? String(index)
}

/**
 * Several questions, one open at a time, as a hairline list. The open panel
 * snaps when the visitor asks for reduced motion.
 */
export function FaqList({
  header,
  items,
  edit,
}: {
  header?: Header
  items: Item[]
  edit?: EditFrame | null
}) {
  const [open, setOpen] = useState<string[]>(() => (items[0] ? [itemValue(items[0], 0)] : []))
  if (!items.length) return null
  const parts = headerPartAttrs(edit, ['eyebrow', 'title', 'subtitle', 'intro'])

  return (
    <Section className="py-block-md">
      <SectionHeading header={header} partAttrs={parts} className="mb-6" />
      <BaseAccordion.Root className="max-w-2xl border-b border-hair" value={open} onValueChange={setOpen} keepMounted>
        {items.map((item, index) => {
          const value = itemValue(item, index)
          const isOpen = open[0] === value
          const body = asRichText(item.body)
          return (
            <BaseAccordion.Item key={value} value={value} className="border-t border-hair">
              <BaseAccordion.Header render={<div />}>
                <BaseAccordion.Trigger
                  className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[15px] font-semibold text-ink"
                  {...editAttrs(edit, rowPath('items', item.id, 'title'))}
                >
                  {item.title}
                  <span
                    aria-hidden
                    className={[
                      'text-xl leading-none text-accent transition-transform duration-300 motion-reduce:transition-none',
                      isOpen ? 'rotate-45' : 'rotate-0',
                    ].join(' ')}
                  >
                    +
                  </span>
                </BaseAccordion.Trigger>
              </BaseAccordion.Header>
              <BaseAccordion.Panel
                keepMounted
                hidden={false}
                className={[
                  'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
                  isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                ].join(' ')}
              >
                <div className="overflow-hidden">
                  {body && (
                    <div
                      className="pb-4 text-sm leading-relaxed text-muted [&_p]:m-0"
                      {...editAttrs(edit, rowPath('items', item.id, 'body'))}
                    >
                      <RichText data={body} disableContainer />
                    </div>
                  )}
                </div>
              </BaseAccordion.Panel>
            </BaseAccordion.Item>
          )
        })}
      </BaseAccordion.Root>
    </Section>
  )
}
