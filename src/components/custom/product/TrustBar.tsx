import type { Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'

import type { TrustBarBlock } from '@/payload-types'

import { LiveProof } from './LiveProof'

type Props = Omit<TrustBarBlock, 'blockType'> & { locale?: Locale }

export function TrustBar({ items, locale = 'nl' }: Props) {
  if (!items?.length) return null
  return (
    <>
      <Section className="py-block-sm">
        <ul data-trust className="grid gap-px overflow-hidden rounded-2xl border border-hair bg-hair sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, i) => (
            <li key={item.id ?? i} className="flex gap-3 bg-paper px-5 py-5">
              <span aria-hidden className="mt-0.5 text-[11px] font-bold tabular-nums text-accent-strong">
                0{i + 1}
              </span>
              <span className="text-sm leading-snug text-ink">{item.text}</span>
            </li>
          ))}
        </ul>
      </Section>
      <LiveProof locale={locale} />
    </>
  )
}
