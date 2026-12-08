import { Section } from '@rinsly-com/site-core/ui'

import type { StepsShowcaseBlock } from '@/payload-types'

import { StepRail } from './StepRail'

type Props = Omit<StepsShowcaseBlock, 'blockType'>

/** `stepsShowcase`: three steps you can select. The frame stays a wireframe until that step is chosen. */
export function StepsShowcase({ eyebrow, title, intro, steps }: Props) {
  if (!steps?.length) return null
  return (
    <Section className="py-block-md">
      {(eyebrow || title || intro) && (
        <div className="mb-7 flex max-w-2xl flex-col gap-2">
          {eyebrow && <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">{eyebrow}</p>}
          {title && <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[30px] sm:leading-[1.15]">{title}</h2>}
          {intro && <p className="text-[15px] leading-relaxed text-muted">{intro}</p>}
        </div>
      )}
      <StepRail steps={steps} />
    </Section>
  )
}
