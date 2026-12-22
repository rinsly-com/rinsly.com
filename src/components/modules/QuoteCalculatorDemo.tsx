'use client'

import React, { useRef, useState } from 'react'

import {
  calculateQuoteSummary,
  clampInt,
  formatEur,
  formatNumber,
  type ModulesLocale,
  type QuoteInput,
  type QuoteScope,
  type QuoteStep,
} from '@/lib/modulesDemo'
import { MODULES_COPY } from '@/components/modules/modulesCopy'

const INITIAL_INPUT: QuoteInput = {
  scope: 'one-pager',
  extraPages: 2,
  monthlyVisitors: 2500,
  multilingual: false,
  bookingModule: false,
  analyticsSetup: true,
}

const SCOPES: readonly QuoteScope[] = ['one-pager', 'company-site', 'custom-app']
const STEP_NUMBERS: readonly QuoteStep[] = [1, 2, 3]

export function QuoteCalculatorDemo({ locale }: { locale: ModulesLocale }) {
  const copy = MODULES_COPY[locale].calculator
  const [step, setStep] = useState<QuoteStep>(1)
  const [input, setInput] = useState<QuoteInput>(INITIAL_INPUT)
  const [extraPagesDraft, setExtraPagesDraft] = useState(String(INITIAL_INPUT.extraPages))
  const [visitorsDraft, setVisitorsDraft] = useState(String(INITIAL_INPUT.monthlyVisitors))
  const tabRefs = useRef<Partial<Record<QuoteStep, HTMLButtonElement | null>>>({})

  const summary = calculateQuoteSummary(input)

  function changeStep(next: QuoteStep) {
    setExtraPagesDraft(String(input.extraPages))
    setVisitorsDraft(String(input.monthlyVisitors))
    setStep(next)
  }

  function goToStep(next: QuoteStep) {
    changeStep(next)
    tabRefs.current[next]?.focus()
  }

  function handleStepKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, current: QuoteStep) {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      goToStep(current === 3 ? 1 : current === 1 ? 2 : 3)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goToStep(current === 1 ? 3 : current === 3 ? 2 : 1)
    }
  }

  return (
    <div className="rounded-2xl border border-hair bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hair pb-4">
        <div role="tablist" aria-label={copy.stepPrefix} className="flex flex-wrap gap-2">
          {STEP_NUMBERS.map((num, index) => {
            const active = step === num
            return (
              <button
                key={num}
                type="button"
                role="tab"
                ref={(node) => {
                  tabRefs.current[num] = node
                }}
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  changeStep(num)
                }}
                onKeyDown={(event) => {
                  handleStepKeyDown(event, num)
                }}
                className={
                  active
                    ? 'rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-accent-ink transition'
                    : 'rounded-full border border-hair bg-paper px-4 py-1.5 text-sm font-medium text-ink transition hover:border-accent'
                }
              >
                {copy.steps[index]}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted">{copy.demoNotice}</p>
      </div>

      <div className="mt-6">
        {step === 1 ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-base font-bold text-ink">{copy.scopeLegend}</legend>
            <div className="grid gap-3 md:grid-cols-3">
              {SCOPES.map((scopeKey) => {
                const selected = input.scope === scopeKey
                const scopeCopy = copy.scopes[scopeKey]
                return (
                  <label
                    key={scopeKey}
                    className={
                      selected
                        ? 'flex cursor-pointer flex-col gap-1.5 rounded-xl border-2 border-accent bg-accent-soft p-4 transition'
                        : 'flex cursor-pointer flex-col gap-1.5 rounded-xl border border-hair bg-paper p-4 transition hover:border-accent/60'
                    }
                  >
                    <span className="flex items-center gap-2 text-sm font-bold text-ink">
                      <input
                        type="radio"
                        name="quote-scope"
                        checked={selected}
                        onChange={() => {
                          setInput((prev) => ({ ...prev, scope: scopeKey }))
                        }}
                        className="accent-accent"
                      />
                      {scopeCopy.label}
                    </span>
                    <span className="text-xs leading-relaxed text-muted">{scopeCopy.detail}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="quote-extra-pages" className="text-sm font-semibold text-ink">
                  {copy.extraPagesLabel}
                </label>
                <input
                  id="quote-extra-pages"
                  type="number"
                  min={0}
                  max={20}
                  value={extraPagesDraft}
                  onChange={(event) => {
                    const raw = event.target.value
                    setExtraPagesDraft(raw)
                    if (raw === '') return
                    setInput((prev) => ({
                      ...prev,
                      extraPages: clampInt(Number(raw), 0, 20),
                    }))
                  }}
                  onBlur={() => {
                    setExtraPagesDraft(String(input.extraPages))
                  }}
                  className="w-full rounded-xl border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
                />
                <span className="text-xs text-muted">{copy.extraPagesHint}</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="quote-monthly-visitors" className="text-sm font-semibold text-ink">
                  {copy.visitorsLabel}
                </label>
                <input
                  id="quote-monthly-visitors"
                  type="number"
                  min={100}
                  max={100000}
                  step={100}
                  value={visitorsDraft}
                  onChange={(event) => {
                    const raw = event.target.value
                    setVisitorsDraft(raw)
                    if (raw === '') return
                    setInput((prev) => ({
                      ...prev,
                      monthlyVisitors: clampInt(Number(raw), 100, 100000),
                    }))
                  }}
                  onBlur={() => {
                    setVisitorsDraft(String(input.monthlyVisitors))
                  }}
                  className="w-full rounded-xl border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
                />
                <span className="text-xs text-muted">{copy.visitorsHint}</span>
              </div>
            </div>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-sm font-semibold text-ink">{copy.optionsLegend}</legend>
              {(
                [
                  ['multilingual', copy.options.multilingual],
                  ['bookingModule', copy.options.bookingModule],
                  ['analyticsSetup', copy.options.analyticsSetup],
                ] as const
              ).map(([key, optionCopy]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-hair bg-paper p-3.5 transition hover:border-accent/60"
                >
                  <input
                    type="checkbox"
                    checked={input[key]}
                    onChange={(event) => {
                      const checked = event.target.checked
                      setInput((prev) => ({ ...prev, [key]: checked }))
                    }}
                    className="mt-1 accent-accent"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-ink">{optionCopy.label}</span>
                    <span className="text-xs text-muted">{optionCopy.detail}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col gap-4" aria-live="polite">
            <h3 className="text-base font-bold text-ink">{copy.summaryTitle}</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-hair bg-paper p-4">
                <p className="text-xs text-muted">{copy.summaryOneTimeLabel}</p>
                <p className="mt-1 text-xl font-extrabold text-ink">
                  {formatEur(summary.oneTimeMin, locale)} – {formatEur(summary.oneTimeMax, locale)}
                </p>
              </div>
              <div className="rounded-xl border border-hair bg-paper p-4">
                <p className="text-xs text-muted">{copy.summaryCareLabel}</p>
                <p className="mt-1 text-xl font-extrabold text-ink">
                  {formatEur(summary.monthlyCare, locale)}{' '}
                  <span className="text-xs font-medium text-muted">{copy.perMonth}</span>
                </p>
              </div>
              <div className="rounded-xl border border-hair bg-paper p-4">
                <p className="text-xs text-muted">{copy.summaryLeadsLabel}</p>
                <p className="mt-1 text-xl font-extrabold text-ink">
                  ~{formatNumber(summary.estimatedMonthlyLeads, locale)}
                </p>
              </div>
              <div className="rounded-xl border border-hair bg-paper p-4">
                <p className="text-xs text-muted">{copy.summaryTimelineLabel}</p>
                <p className="mt-1 text-xl font-extrabold text-ink">
                  {summary.estimatedTimelineWeeks} {copy.weeksUnit}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hair pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              changeStep(step === 3 ? 2 : 1)
            }}
            className="rounded-full border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copy.backButton}
          </button>
          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                changeStep(step === 1 ? 2 : 3)
              }}
              className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition hover:opacity-90"
            >
              {copy.nextButton}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setInput(INITIAL_INPUT)
                setExtraPagesDraft(String(INITIAL_INPUT.extraPages))
                setVisitorsDraft(String(INITIAL_INPUT.monthlyVisitors))
                setStep(1)
              }}
              className="rounded-full border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-accent"
            >
              {copy.resetButton}
            </button>
          )}
        </div>

        <p className="text-sm font-semibold text-ink">
          {formatEur(summary.oneTimeMin, locale)} – {formatEur(summary.oneTimeMax, locale)}
        </p>
      </div>
    </div>
  )
}
