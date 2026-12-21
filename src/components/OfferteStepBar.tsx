type Props = {
  steps: readonly string[]
  currentStep: number
}

export function OfferteStepBar({ steps, currentStep }: Props) {
  if (steps.length === 0) return null
  const activeIndex = Math.min(Math.max(currentStep, 0), steps.length - 1)
  const activeLabel = steps[activeIndex] ?? ''

  return (
    <div className="mb-6">
      <ol className="flex items-start gap-2">
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={i === activeIndex ? 'step' : undefined}
            className="flex flex-1 flex-col gap-1.5 sm:flex-auto"
          >
            <span
              className={['h-1 w-full rounded-full transition-colors', i <= activeIndex ? 'bg-accent' : 'bg-hair'].join(' ')}
            />
            <span
              className={[
                'sr-only text-[11px] font-semibold sm:not-sr-only sm:whitespace-nowrap',
                i === activeIndex ? 'text-accent' : 'text-muted',
              ].join(' ')}
            >
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>
      <p
        aria-hidden="true"
        className="mt-2 flex items-baseline justify-between gap-2 text-xs font-semibold sm:hidden"
      >
        <span className="text-accent">
          {activeIndex + 1}. {activeLabel}
        </span>
        <span className="shrink-0 tabular-nums text-muted">
          {activeIndex + 1} / {steps.length}
        </span>
      </p>
    </div>
  )
}
