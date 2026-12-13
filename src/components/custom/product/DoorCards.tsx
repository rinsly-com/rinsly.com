import type { Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'

import type { DoorCardsBlock } from '@/payload-types'

import { ProductLink } from './ProductLink'

type Props = Omit<DoorCardsBlock, 'blockType'> & { locale: Locale }
type Door = NonNullable<Props['doors']>[number]

/**
 * Door titles sit one level under the nearest heading above them: h3 under the
 * block's own section title (h2), otherwise h2 directly under the page h1, so
 * no heading level is skipped (axe heading-order).
 *
 * The two ways in, as type on the page. No panels: a hairline is the only
 * division, so this does not read as a second pair of cards under the hero.
 */
export function DoorCards({ eyebrow, title, doors, locale }: Props) {
  if (!doors?.length) return null
  return (
    <Section className="pt-12 pb-block-md">
      {(eyebrow || title) && (
        <div data-reveal className="mb-8 flex flex-col gap-2">
          {eyebrow && <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">{eyebrow}</p>}
          {title && <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[30px]">{title}</h2>}
        </div>
      )}
      <div data-doors className={doors.length > 1 ? 'grid gap-10 md:grid-cols-2 md:gap-0' : ''}>
        {doors.map((door, i) => (
          <DoorColumn
            key={door.id ?? i}
            door={door}
            index={i}
            locale={locale}
            divided={i > 0}
            headingLevel={title ? 'h3' : 'h2'}
          />
        ))}
      </div>
    </Section>
  )
}

function DoorColumn({
  door,
  index,
  locale,
  divided,
  headingLevel: Heading,
}: {
  door: Door
  index: number
  locale: Locale
  divided: boolean
  headingLevel: 'h2' | 'h3'
}) {
  return (
    <article data-door={index} className={divided ? 'md:border-l md:border-hair md:pl-12' : 'md:pr-12'}>
      {door.label && <p className="text-[11px] font-bold tracking-[0.14em] text-accent uppercase">{door.label}</p>}
      <Heading
        className={[
          door.label ? 'mt-2' : '',
          'text-[clamp(26px,3vw,34px)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {door.title}
      </Heading>
      {door.price && (
        <p className="mt-4 flex items-baseline gap-2">
          <span data-count className="text-[28px] font-extrabold tracking-[-0.03em] text-ink tabular-nums">
            {door.price}
          </span>
          {door.priceNote && <span className="text-[13px] text-muted">{door.priceNote}</span>}
        </p>
      )}
      {door.howLine && <p className="mt-6 text-xs font-semibold text-ink">{door.howLine}</p>}
      {door.bullets?.length ? (
        <ul className={[door.howLine ? 'mt-2' : 'mt-6', 'flex flex-col gap-1.5'].join(' ')}>
          {door.bullets.map((bullet, j) => (
            <li key={bullet.id ?? j} className="text-sm leading-relaxed text-muted">
              {bullet.text}
            </li>
          ))}
        </ul>
      ) : null}
      {door.finePrint && <p className="mt-4 max-w-[42ch] text-[13px] leading-relaxed text-muted">{door.finePrint}</p>}
      <div className="mt-5">
        <ProductLink link={door.button} locale={locale} look="text" />
      </div>
    </article>
  )
}
