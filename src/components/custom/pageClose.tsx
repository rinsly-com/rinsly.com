import { RichText } from '@payloadcms/richtext-lexical/react'

import type { BlockRenderer, Locale } from '@rinsly-com/site-core'
import { CMSLink, Section, type LinkFields } from '@rinsly-com/site-core/ui'
import { Cta } from '../../../node_modules/@rinsly-com/site-core/src/components/frontend/blocks/Cta'

import { FaqList } from './FaqList'

type FaqItem = { id?: string | null; title?: string | null; body?: unknown }
type FaqBlock = {
  header?: { eyebrow?: string | null; title?: string | null; intro?: string | null } | null
  items?: FaqItem[] | null
}

type QuoteBlock = {
  title?: string | null
  eyebrow?: string | null
  text?: string | null
  button?: { label?: string | null } | null
}

const QUOTE_TITLES = new Set(['Vraag een offerte aan', 'Request a quote'])

type RichTextData = Parameters<typeof RichText>[0]['data']

function asRichText(value: unknown): RichTextData | null {
  if (!value || typeof value !== 'object' || !('root' in value)) return null
  const root = (value as { root?: { type?: unknown } }).root
  if (!root || typeof root !== 'object' || typeof root.type !== 'string') return null
  return value as RichTextData
}

/**
 * A one-question FAQ is not an accordion. The question stays open, with the
 * answer under it. Longer lists keep the engine accordion.
 */
function OneQuestion({ block }: { block: FaqBlock }) {
  const item = block.items?.[0]
  const answer = item ? asRichText(item.body) : null
  if (!item) return null
  return (
    <Section className="pt-block-md pb-2">
      {block.header?.title && (
        <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[30px]">{block.header.title}</h2>
      )}
      <div className="mt-6 max-w-2xl border-t border-hair pt-5">
        <p className="text-base font-semibold text-ink">{item.title}</p>
        {answer && (
          <div className="mt-2 text-[15px] leading-relaxed text-muted [&_p]:m-0">
            <RichText data={answer} disableContainer />
          </div>
        )}
      </div>
    </Section>
  )
}

/**
 * The quote close: a section title and the button, with air above the FAQ.
 * Other CTAs stay on the engine's slate card.
 */
function QuoteClose({ block, locale }: { block: QuoteBlock; locale: Locale }) {
  return (
    <Section className="pt-block-lg pb-block-lg">
      <div className="flex flex-col items-start justify-between gap-6 border-t border-hair pt-10 sm:flex-row sm:items-center">
        <div>
          {block.eyebrow && (
            <p className="mb-2 text-xs font-bold tracking-[0.14em] text-accent uppercase">{block.eyebrow}</p>
          )}
          <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[30px]">{block.title}</h2>
          {block.text && <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-muted">{block.text}</p>}
        </div>
        {block.button?.label && <CMSLink link={block.button as LinkFields} locale={locale} />}
      </div>
    </Section>
  )
}

export const closeRenderers: Record<string, BlockRenderer> = {
  accordion: (block, _locale, edit) => {
    const faq = block as unknown as FaqBlock
    if ((faq.items?.length ?? 0) === 1) return <OneQuestion block={faq} />
    return <FaqList header={faq.header} items={faq.items ?? []} edit={edit} />
  },
  cta: (block, locale) => {
    const quote = block as unknown as QuoteBlock
    if (quote.title && QUOTE_TITLES.has(quote.title)) return <QuoteClose block={quote} locale={locale} />
    return <Cta {...(block as unknown as Parameters<typeof Cta>[0])} locale={locale} />
  },
}
