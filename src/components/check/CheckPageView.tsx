import { Eyebrow, Icon, Section, SectionHeading } from '@rinsly-com/site-core/ui'

import { CheckAanvraagForm } from '@/components/check/CheckAanvraagForm'
import { CheckRunner } from '@/components/check/CheckRunner'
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

      <Section className="pb-block-md">
        <div className="grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
          <div className="order-2 lg:order-1">
            <CheckRunner locale={locale} />
          </div>
          <div data-reveal className="order-1 flex flex-col gap-4 lg:order-2">
            <h2 className="text-lg font-bold tracking-[-0.01em] text-ink">{copy.whatWeTest}</h2>
            <ul className="flex flex-col gap-2.5">
              {copy.checks.map((check) => (
                <li key={check.label} className="flex items-center gap-3 text-[15px] text-ink">
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon name={check.icon} fallback="IconPoint" size={18} stroke={1.75} />
                  </span>
                  {check.label}
                </li>
              ))}
            </ul>
            <p className="text-sm leading-relaxed text-muted">{copy.honestNote}</p>
          </div>
        </div>
      </Section>

      <Section className="pb-block-lg">
        <SectionHeading
          header={{
            eyebrow: copy.manualEyebrow,
            title: copy.manualTitle,
            intro: copy.manualIntro,
          }}
        />
        <div className="mt-8 max-w-xl">
          <CheckAanvraagForm locale={locale} />
        </div>
      </Section>
    </>
  )
}
