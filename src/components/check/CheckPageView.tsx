import { Eyebrow, Section } from '@rinsly-com/site-core/ui'

import { CheckInteractiveFlow } from '@/components/check/CheckInteractiveFlow'
import { CHECK_COPY, type CheckLocale } from '@/components/check/checkCopy'

export function CheckPageView({ locale }: { locale: CheckLocale }) {
  const copy = CHECK_COPY[locale].page
  return (
    <>
      <div data-hero className="relative overflow-hidden">
        <div
          aria-hidden
          data-hero-glow
          className="pointer-events-none absolute -top-40 left-1/2 h-[460px] w-[820px] -translate-x-1/2 rounded-full bg-accent/15 blur-[130px]"
        />
        <Section className="relative pt-32 pb-10 sm:pt-40 sm:pb-14">
          <div className="flex max-w-3xl flex-col items-start gap-6">
            <span data-hero-el style={{ animationDelay: '0.05s' }}>
              <Eyebrow>{copy.eyebrow}</Eyebrow>
            </span>
            <h1
              data-hero-title
              className="text-[clamp(32px,6vw,52px)] font-extrabold leading-[1.05] tracking-[-0.025em] text-ink"
            >
              {copy.heading}
            </h1>
            <p
              data-hero-el
              style={{ animationDelay: '0.18s' }}
              className="max-w-[60ch] text-[17px] leading-relaxed text-muted"
            >
              {copy.intro}
            </p>
          </div>
        </Section>
      </div>

      <CheckInteractiveFlow locale={locale} />
    </>
  )
}
