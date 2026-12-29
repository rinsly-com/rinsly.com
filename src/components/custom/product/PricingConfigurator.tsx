'use client'

import { type KeyboardEvent, useRef } from 'react'

import type { Locale } from '@rinsly-com/site-core'

import {
  type BuildPaymentMode,
  type DesignMode,
  type PriceEstimate,
  formatEuroCents,
  formatEuroRange,
  formatEuroWhole,
} from '@/lib/pricingConfigurator'

const COPY = {
  nl: {
    kicker: 'Stel je offerte samen',
    designLabel: 'Ontwerp',
    figma: 'Ik heb een eigen ontwerp',
    figmaHint: 'Rinsly bouwt je aangeleverde ontwerp',
    partner: 'Inclusief Rinsly-partnerdesigner',
    partnerHint: 'Ontwerp + bouw via één aanspreekpunt',
    buildLabel: 'Bouwkosten',
    buildPaid: 'Eenmalige bouw',
    buildPaidHint: 'Maandelijks opzegbaar bij maandbetaling',
    build36: '36 maanden (€0 bouw)',
    build36Hint: '€0 Rinsly-bouwkosten bij 36 mnd hosting',
    selectedPlan: 'Gekozen pakket',
    hostingLabel: 'Hosting & onderhoud',
    perMonth: '/ mnd',
    perYearPrefix: 'of',
    perYearSuffix: 'per jaar',
    rinslyBuildLabel: 'Rinsly-bouw',
    fromPrefix: 'vanaf',
    zeroBuildValue: '€0',
    zeroBuildNote: 'bij 36 maanden hosting',
    partnerDesignLabel: 'Partnerontwerp (indicatief)',
    upfrontTotalLabel: 'Indicatie eenmalig',
    exclVat: 'excl. btw',
    partnerHonesty:
      'Het ontwerptarief is een indicatie van een geselecteerde Rinsly-partnerdesigner. Je krijgt één duidelijk totaalvoorstel voor ontwerp en bouw.',
    figmaNote:
      'Een betaalde bouw start vanaf €500 excl. btw en schaalt met de omvang van je website. Met een 36-maandencontract betaal je €0 voor de Rinsly-bouw.',
    customHeadline: 'Op aanvraag',
    customBody:
      'Voor grotere websites maken we een voorstel op maat, met of zonder partnerdesigner.',
    cta: 'Vraag dit voorstel aan',
  },
  en: {
    kicker: 'Configure your estimate',
    designLabel: 'Design',
    figma: 'I have my own design',
    figmaHint: 'Rinsly builds from your supplied design',
    partner: 'Include vetted Rinsly partner designer',
    partnerHint: 'Design + build with one point of contact',
    buildLabel: 'Build option',
    buildPaid: 'One-time build',
    buildPaidHint: 'Cancel monthly if you pay monthly',
    build36: '36-month (€0 build)',
    build36Hint: '€0 Rinsly build fee on a 36-month term',
    selectedPlan: 'Selected plan',
    hostingLabel: 'Hosting & care',
    perMonth: '/ mo',
    perYearPrefix: 'or',
    perYearSuffix: 'per year',
    rinslyBuildLabel: 'Rinsly build',
    fromPrefix: 'from',
    zeroBuildValue: '€0',
    zeroBuildNote: 'with a 36-month hosting term',
    partnerDesignLabel: 'Partner design (indicative)',
    upfrontTotalLabel: 'Indicative upfront total',
    exclVat: 'excl. VAT',
    partnerHonesty:
      'The design range is an indicative estimate from a vetted Rinsly partner designer. You receive one combined quote covering both design and build.',
    figmaNote:
      'A one-time build starts from €500 excl. VAT and scales with site scope. On a 36-month hosting term, the Rinsly build fee is €0.',
    customHeadline: 'On request',
    customBody:
      'For larger websites we prepare a custom quote, with or without a vetted partner designer.',
    cta: 'Request this quote',
  },
} as const

const ARROW_STEP: Record<string, number | undefined> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
}

interface OptionItem<T extends string> {
  readonly value: T
  readonly label: string
  readonly hint: string
}

function RadioOptionGroup<T extends string>({
  groupLabel,
  value,
  options,
  onChange,
}: {
  groupLabel: string
  value: T
  options: readonly [OptionItem<T>, OptionItem<T>]
  onChange: (next: T) => void
}) {
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const step = ARROW_STEP[event.key]
    if (step === undefined) return
    event.preventDefault()
    const nextIndex = (currentIndex + step + options.length) % options.length
    onChange(options[nextIndex].value)
    optionRefs.current[nextIndex]?.focus()
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold tracking-[0.1em] text-muted uppercase">{groupLabel}</span>
      <div
        role="radiogroup"
        aria-label={groupLabel}
        className="grid gap-2 sm:grid-cols-2"
      >
        {options.map((option, index) => {
          const checked = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              ref={(node) => { optionRefs.current[index] = node }}
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => { onChange(option.value) }}
              onKeyDown={(event) => { handleKeyDown(event, index) }}
              className={[
                'flex min-h-11 flex-col items-start rounded-xl border px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                checked
                  ? 'border-accent bg-accent text-accent-ink'
                  : 'border-hair bg-paper text-ink hover:border-accent/50',
              ].join(' ')}
            >
              <span className="text-sm font-semibold leading-snug">{option.label}</span>
              <span
                className={[
                  'mt-0.5 text-xs leading-snug',
                  checked ? 'text-accent-ink/90' : 'text-muted',
                ].join(' ')}
              >
                {option.hint}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function renderUpfrontValue(estimate: Extract<PriceEstimate, { kind: 'configured' }>, locale: Locale) {
  const c = COPY[locale]
  switch (estimate.upfrontTotal.kind) {
    case 'zero':
      return c.zeroBuildValue
    case 'from':
      return `${c.fromPrefix} ${formatEuroWhole(estimate.upfrontTotal.cents, locale)}`
    case 'range':
      return formatEuroRange([estimate.upfrontTotal.minCents, estimate.upfrontTotal.maxCents], locale)
    default: {
      const _exhaustive: never = estimate.upfrontTotal
      return _exhaustive
    }
  }
}

export function PricingConfigurator({
  locale,
  selectedPlanTitle,
  designMode,
  buildPaymentMode,
  estimate,
  ctaHref,
  onDesignModeChange,
  onBuildPaymentModeChange,
}: {
  locale: Locale
  selectedPlanTitle: string
  designMode: DesignMode
  buildPaymentMode: BuildPaymentMode
  estimate: PriceEstimate
  ctaHref: string
  onDesignModeChange: (next: DesignMode) => void
  onBuildPaymentModeChange: (next: BuildPaymentMode) => void
}) {
  const c = COPY[locale]

  return (
    <div
      data-pricing-configurator=""
      className="mb-5 overflow-hidden rounded-2xl border border-hair bg-card"
    >
      <div className="grid gap-0 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">{c.kicker}</p>

          <RadioOptionGroup
            groupLabel={c.designLabel}
            value={designMode}
            onChange={onDesignModeChange}
            options={[
              { value: 'figma', label: c.figma, hint: c.figmaHint },
              { value: 'partner', label: c.partner, hint: c.partnerHint },
            ]}
          />

          <RadioOptionGroup
            groupLabel={c.buildLabel}
            value={buildPaymentMode}
            onChange={onBuildPaymentModeChange}
            options={[
              { value: 'paid', label: c.buildPaid, hint: c.buildPaidHint },
              { value: 'contract36', label: c.build36, hint: c.build36Hint },
            ]}
          />
        </div>

        <div className="flex flex-col justify-between gap-4 border-t border-hair bg-paper p-4 sm:p-6 lg:border-t-0 lg:border-l">
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold tracking-[0.1em] text-muted uppercase">
                {c.selectedPlan}
              </span>
              <span className="text-sm font-bold text-ink">{selectedPlanTitle}</span>
            </div>

            {estimate.kind === 'custom' ? (
              <div className="flex flex-col gap-1.5 border-t border-hair pt-3">
                <p className="text-xl font-extrabold tracking-[-0.02em] text-ink">{c.customHeadline}</p>
                <p className="text-xs leading-relaxed text-muted">{c.customBody}</p>
              </div>
            ) : (
              <dl className="flex flex-col gap-2 border-t border-hair pt-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{c.hostingLabel}</dt>
                  <dd className="text-right font-semibold text-ink tabular-nums">
                    {formatEuroCents(estimate.hostingMonthlyCents, locale)}{' '}
                    <span className="font-normal text-muted">{c.perMonth}</span>
                    <span className="block text-xs font-normal text-muted">
                      {c.perYearPrefix} {formatEuroCents(estimate.hostingYearlyCents, locale)} {c.perYearSuffix}
                    </span>
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">{c.rinslyBuildLabel}</dt>
                  <dd className="text-right font-semibold text-ink tabular-nums">
                    {estimate.buildUpfrontCents === 0 ? (
                      <>
                        {c.zeroBuildValue}{' '}
                        <span className="font-normal text-muted">({c.zeroBuildNote})</span>
                      </>
                    ) : (
                      `${c.fromPrefix} ${formatEuroWhole(estimate.buildUpfrontCents, locale)}`
                    )}
                  </dd>
                </div>

                {estimate.partnerDesignRangeCents && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted">{c.partnerDesignLabel}</dt>
                    <dd className="text-right font-semibold text-ink tabular-nums">
                      {formatEuroRange(estimate.partnerDesignRangeCents, locale)}
                    </dd>
                  </div>
                )}

                <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-hair pt-2.5">
                  <dt className="font-semibold text-ink">{c.upfrontTotalLabel}</dt>
                  <dd className="text-right">
                    <span className="block text-lg font-extrabold tracking-[-0.02em] text-accent tabular-nums">
                      {renderUpfrontValue(estimate, locale)}
                    </span>
                    <span className="block text-xs font-normal text-muted">{c.exclVat}</span>
                  </dd>
                </div>
              </dl>
            )}

            <p className="text-xs leading-relaxed text-muted">
              {designMode === 'partner' ? c.partnerHonesty : c.figmaNote}
            </p>
          </div>

          <a
            data-configurator-cta=""
            href={ctaHref}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-pill bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
          >
            {c.cta}
          </a>
        </div>
      </div>
    </div>
  )
}
