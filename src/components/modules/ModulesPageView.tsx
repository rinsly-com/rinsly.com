import React from 'react'
import Link from 'next/link'

import { Eyebrow, Section } from '@rinsly-com/site-core/ui'

import { BookingModuleDemo } from '@/components/modules/BookingModuleDemo'
import { ConsentEmbedsDemo } from '@/components/modules/ConsentEmbedsDemo'
import { MODULES_COPY } from '@/components/modules/modulesCopy'
import { PaymentLinksDemo } from '@/components/modules/PaymentLinksDemo'
import { QuoteCalculatorDemo } from '@/components/modules/QuoteCalculatorDemo'
import type { ModulesLocale } from '@/lib/modulesDemo'

function ModuleSectionHeader({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string
  title: string
  intro: string
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[32px] sm:leading-[1.1]">
        {title}
      </h2>
      <p className="max-w-2xl text-[15px] leading-relaxed text-muted">{intro}</p>
    </div>
  )
}

export function ModulesPageView({ locale }: { locale: ModulesLocale }) {
  const copy = MODULES_COPY[locale]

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
            <Eyebrow>{copy.hero.eyebrow}</Eyebrow>
            <h1 className="text-[clamp(32px,6vw,52px)] font-extrabold leading-[1.06] tracking-[-0.025em] text-ink">
              {copy.hero.heading}
            </h1>
            <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">{copy.hero.intro}</p>
            <p className="rounded-xl border border-hair bg-card px-4 py-3 text-sm text-muted">
              {copy.hero.note}
            </p>
            <nav aria-label={copy.hero.eyebrow} className="flex flex-wrap gap-2 pt-1">
              {copy.hero.jumpLinks.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="rounded-full border border-hair bg-card px-4 py-2 text-sm font-medium text-ink transition hover:border-accent"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        </Section>
      </div>

      <Section id={copy.booking.id} className="py-block-md scroll-mt-24">
        <div role="region" aria-label={copy.booking.regionLabel} className="flex flex-col gap-6">
          <ModuleSectionHeader
            eyebrow={copy.booking.eyebrow}
            title={copy.booking.title}
            intro={copy.booking.intro}
          />
          <BookingModuleDemo locale={locale} />
        </div>
      </Section>

      <Section id={copy.calculator.id} className="py-block-md scroll-mt-24">
        <div role="region" aria-label={copy.calculator.regionLabel} className="flex flex-col gap-6">
          <ModuleSectionHeader
            eyebrow={copy.calculator.eyebrow}
            title={copy.calculator.title}
            intro={copy.calculator.intro}
          />
          <QuoteCalculatorDemo locale={locale} />
        </div>
      </Section>

      <Section id={copy.payments.id} className="py-block-md scroll-mt-24">
        <div role="region" aria-label={copy.payments.regionLabel} className="flex flex-col gap-6">
          <ModuleSectionHeader
            eyebrow={copy.payments.eyebrow}
            title={copy.payments.title}
            intro={copy.payments.intro}
          />
          <PaymentLinksDemo locale={locale} />
        </div>
      </Section>

      <Section id={copy.consent.id} className="py-block-md scroll-mt-24">
        <div role="region" aria-label={copy.consent.regionLabel} className="flex flex-col gap-6">
          <ModuleSectionHeader
            eyebrow={copy.consent.eyebrow}
            title={copy.consent.title}
            intro={copy.consent.intro}
          />
          <ConsentEmbedsDemo locale={locale} />
        </div>
      </Section>

      <Section className="pt-block-sm pb-block-lg">
        <div className="flex flex-col items-start gap-5 rounded-3xl border border-hair bg-card p-8 shadow-sm sm:p-10">
          <Eyebrow>{copy.cta.eyebrow}</Eyebrow>
          <h2 className="max-w-2xl text-[clamp(24px,4vw,36px)] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink">
            {copy.cta.title}
          </h2>
          <p className="max-w-[58ch] text-base leading-relaxed text-muted">{copy.cta.body}</p>
          <Link
            href={copy.cta.href}
            prefetch={false}
            className="inline-flex items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink transition hover:opacity-90"
          >
            {copy.cta.buttonLabel}
          </Link>
        </div>
      </Section>
    </>
  )
}
