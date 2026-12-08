import { RichTextField } from '../../../node_modules/@rinsly-com/site-core/src/components/frontend/ui/RichTextField'
import { RichTextBlock } from '../../../node_modules/@rinsly-com/site-core/src/components/frontend/blocks/RichTextBlock'
import type { Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'
import type { EditFrame } from '@rinsly-com/site-core/editor'

import type { Page } from '@/payload-types'

import { ContestFigure, type ContestFigureKind } from './ContestFigure'

type RichBlock = Extract<NonNullable<Page['layout']>[number], { blockType: 'richText' }> & {
  locale: Locale
  edit?: EditFrame | null
}

/** Section titles of the prijsvraag / contest landing. Other rich text stays on the engine block. */
const CONTEST_SECTIONS = new Set([
  'Hoe het werkt',
  'De prijs',
  'De criteria',
  'De jury',
  'Data',
  'Doe mee',
  'How it works',
  'The prize',
  'The criteria',
  'The jury',
  'Dates',
  'Enter',
])

const PRESENTATION: Record<string, { kind: ContestFigureKind; flip: boolean; stack: boolean }> = {
  'Hoe het werkt': { kind: 'steps', flip: false, stack: false },
  'How it works': { kind: 'steps', flip: false, stack: false },
  'De prijs': { kind: 'prize', flip: true, stack: false },
  'The prize': { kind: 'prize', flip: true, stack: false },
  'De criteria': { kind: 'rules', flip: false, stack: true },
  'The criteria': { kind: 'rules', flip: false, stack: true },
  'De jury': { kind: 'jury', flip: false, stack: true },
  'The jury': { kind: 'jury', flip: false, stack: true },
  Data: { kind: 'dates', flip: true, stack: false },
  Dates: { kind: 'dates', flip: true, stack: false },
  'Doe mee': { kind: 'enter', flip: false, stack: false },
  Enter: { kind: 'enter', flip: false, stack: false },
}

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * The landing's rules as one reading column. Same words as the CMS block,
 * with the section title as the way in. Other pages keep the engine block.
 */
export function ContestOrRichText({ header, content, width, anchor, locale, edit }: RichBlock) {
  const title = header?.title?.trim()
  if (!title || !CONTEST_SECTIONS.has(title)) {
    return (
      <RichTextBlock
        {...({
          blockType: 'richText',
          header,
          content,
          width,
          locale,
          edit,
        } as unknown as Parameters<typeof RichTextBlock>[0])}
      />
    )
  }

  const id = anchor?.trim() || slug(title)
  const data = content && typeof content === 'object' ? (content as Parameters<typeof RichTextField>[0]['data']) : null
  const look = PRESENTATION[title] ?? { kind: 'steps' as const, flip: false, stack: true }
  const side = !look.stack

  return (
    <Section id={id} className="scroll-mt-20 border-t border-hair py-8 sm:py-12">
      <div
        className={
          side
            ? look.flip
              ? 'grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,260px)]'
              : 'grid items-start gap-8 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)]'
            : 'flex flex-col items-start gap-6'
        }
      >
        <div className={side && look.flip ? 'lg:col-start-2 lg:row-start-1 lg:justify-self-end' : ''}>
          <ContestFigure kind={look.kind} />
        </div>
        <div className={side && look.flip ? 'max-w-2xl lg:col-start-1 lg:row-start-1' : 'max-w-2xl'}>
          {header?.eyebrow && (
            <p className="mb-2 text-xs font-bold tracking-[0.14em] text-accent-strong uppercase">{header.eyebrow}</p>
          )}
          {title && <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">{title}</h2>}
          {header?.intro && <p className="mt-2 text-[15px] leading-relaxed text-muted">{header.intro}</p>}
          {data && (
            <div className="rich-text mt-4 text-[15px] leading-relaxed">
              <RichTextField data={data} field="content" />
            </div>
          )}
        </div>
      </div>
    </Section>
  )
}
