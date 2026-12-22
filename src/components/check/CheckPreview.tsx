'use client'

import { useRef, useState } from 'react'

import { Eyebrow, Icon } from '@rinsly-com/site-core/ui'
import { Button } from '@rinsly-com/ui/button'

import { CHECK_COPY, type CheckLocale } from '@/components/check/checkCopy'
import {
  buildCheckPreviewModel,
  type CheckDetectedSignals,
  type CheckGradeKey,
  type NormalizedSiteUrl,
  type PreviewAccentVariant,
} from '@/lib/checkPreview'

type PreviewViewport = 'desktop' | 'mobile'

const VIEWPORTS: readonly PreviewViewport[] = ['desktop', 'mobile']

const GRADE_KEYS: readonly CheckGradeKey[] = [
  'moderniteit',
  'snelheid',
  'mobiel',
  'vindbaarheid',
  'veiligheid',
]

const VARIANT_STYLES: Record<
  PreviewAccentVariant,
  { heroBg: string; badgeBg: string; badgeText: string; ctaBg: string }
> = {
  accent: {
    heroBg: 'from-accent/15 via-paper to-paper',
    badgeBg: 'bg-accent-soft',
    badgeText: 'text-accent',
    ctaBg: 'bg-accent text-white',
  },
  slate: {
    heroBg: 'from-ink/10 via-paper to-paper',
    badgeBg: 'bg-ink/10',
    badgeText: 'text-ink',
    ctaBg: 'bg-ink text-paper',
  },
  warm: {
    heroBg: 'from-warn/15 via-paper to-paper',
    badgeBg: 'bg-warn/15',
    badgeText: 'text-warn',
    ctaBg: 'bg-accent text-white',
  },
}

function gradePillClass(score: number): string {
  if (score >= 65) return 'bg-good/15 text-good'
  if (score >= 40) return 'bg-warn/15 text-warn'
  return 'bg-bad/15 text-bad'
}

function sentenceCase(text: string): string {
  return text.length > 0 ? text.charAt(0).toUpperCase() + text.slice(1) : text
}

export function CheckPreview({
  locale,
  normalizedUrl,
  detected,
  onRequestPreview,
}: {
  locale: CheckLocale
  normalizedUrl: NormalizedSiteUrl | null
  detected?: CheckDetectedSignals | null
  onRequestPreview?: (domain: string) => void
}) {
  const copy = CHECK_COPY[locale].preview
  const [viewport, setViewport] = useState<PreviewViewport>('desktop')
  const radioRefs = useRef<Record<PreviewViewport, HTMLButtonElement | null>>({
    desktop: null,
    mobile: null,
  })

  const model = buildCheckPreviewModel({ normalizedUrl, detected, locale })
  const variant = VARIANT_STYLES[model.accentVariant]
  const isMobile = viewport === 'mobile'

  function selectViewport(next: PreviewViewport, moveFocus = false) {
    setViewport(next)
    if (moveFocus) radioRefs.current[next]?.focus()
  }

  function handleRadioKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, current: PreviewViewport) {
    const idx = VIEWPORTS.indexOf(current)
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      selectViewport(VIEWPORTS[(idx + 1) % VIEWPORTS.length], true)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      selectViewport(VIEWPORTS[(idx - 1 + VIEWPORTS.length) % VIEWPORTS.length], true)
    } else if (e.key === 'Home') {
      e.preventDefault()
      selectViewport(VIEWPORTS[0], true)
    } else if (e.key === 'End') {
      e.preventDefault()
      selectViewport(VIEWPORTS[VIEWPORTS.length - 1], true)
    }
  }

  return (
    <div className="shadow-card rounded-2xl border border-hair bg-card p-6 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Eyebrow>{copy.eyebrow}</Eyebrow>
            <span
              className={
                model.hasRealCheckData
                  ? 'rounded-pill bg-good/15 px-2.5 py-0.5 text-xs font-semibold text-good'
                  : 'rounded-pill bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent'
              }
            >
              {model.hasRealCheckData ? copy.liveDataBadge : copy.structuralBadge}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">{copy.heading}</h2>
          {!model.hasRealCheckData && (
            <p className="max-w-[65ch] text-sm leading-relaxed text-muted">
              {copy.placeholderNote}
            </p>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label={copy.viewportGroupLabel}
          className="inline-flex shrink-0 self-start rounded-pill border border-hair bg-paper p-1 sm:self-auto"
        >
          {VIEWPORTS.map((option) => {
            const checked = viewport === option
            const label = option === 'desktop' ? copy.desktopLabel : copy.mobileLabel
            const iconName = option === 'desktop' ? 'IconDeviceDesktop' : 'IconDeviceMobile'
            return (
              <button
                key={option}
                ref={(el) => {
                  radioRefs.current[option] = el
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => {
                  selectViewport(option)
                }}
                onKeyDown={(event) => {
                  handleRadioKeyDown(event, option)
                }}
                className={
                  checked
                    ? 'inline-flex items-center gap-1.5 rounded-pill bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition-colors'
                    : 'inline-flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:text-ink'
                }
              >
                <Icon name={iconName} fallback="IconDeviceDesktop" size={15} stroke={1.75} />
                {label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-6 flex justify-center">
        <div
          data-preview-viewport={viewport}
          className={
            isMobile
              ? 'w-full max-w-[330px] overflow-hidden rounded-[28px] border-2 border-hair bg-paper shadow-sm transition-all'
              : 'w-full overflow-hidden rounded-2xl border border-hair bg-paper shadow-sm transition-all'
          }
        >
          <div className="flex items-center gap-2 border-b border-hair bg-card px-4 py-2.5">
            {!isMobile && (
              <div className="flex items-center gap-1.5" aria-hidden>
                <span className="size-2.5 rounded-full bg-hair" />
                <span className="size-2.5 rounded-full bg-hair" />
                <span className="size-2.5 rounded-full bg-hair" />
              </div>
            )}
            <div className="min-w-0 flex-1 rounded-pill border border-hair bg-paper px-3 py-1 text-xs text-muted">
              <span className="inline-flex max-w-full items-center gap-1.5 truncate">
                <Icon name="IconLock" fallback="IconShieldCheck" size={12} stroke={2} />
                <span className="truncate font-medium text-ink">{model.displayUrl}</span>
              </span>
            </div>
          </div>

          <div className={isMobile ? 'p-4' : 'p-6 sm:p-8'}>
            <div className="flex items-center justify-between gap-3 border-b border-hair/70 pb-3.5">
              <span className="truncate text-sm font-extrabold tracking-[-0.01em] text-ink">
                {model.brandName}
              </span>
              {isMobile ? (
                <span
                  aria-hidden
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-hair text-muted"
                >
                  <Icon name="IconMenu2" fallback="IconMenu" size={14} stroke={1.75} />
                </span>
              ) : (
                <div className="flex items-center gap-4 text-xs font-medium text-muted">
                  {copy.mockupNav.map((item) => (
                    <span key={item} className="whitespace-nowrap">{item}</span>
                  ))}
                </div>
              )}
            </div>

            <div
              className={`mt-4 rounded-xl bg-gradient-to-br ${variant.heroBg} ${isMobile ? 'p-4' : 'p-6'}`}
            >
              <span
                className={`inline-block rounded-pill px-2.5 py-1 text-[11px] font-semibold ${variant.badgeBg} ${variant.badgeText}`}
              >
                {copy.mockupHeroEyebrow}
              </span>
              <h3
                className={
                  isMobile
                    ? 'mt-3 text-lg font-extrabold leading-snug tracking-[-0.02em] text-ink break-words'
                    : 'mt-3 max-w-[26ch] text-2xl font-extrabold leading-tight tracking-[-0.02em] text-ink break-words'
                }
              >
                {model.detectedTitle ?? model.brandName}
              </h3>
              <p className="mt-2 max-w-[55ch] text-xs leading-relaxed text-muted sm:text-sm">
                {copy.mockupHeroSummary(model.brandName)}
              </p>
              <div className={isMobile ? 'mt-4 flex flex-col gap-2' : 'mt-5 flex flex-wrap gap-2.5'}>
                <span
                  className={`inline-flex items-center justify-center rounded-pill px-4 py-2 text-xs font-semibold ${variant.ctaBg}`}
                >
                  {copy.mockupPrimaryCta}
                </span>
                <span className="inline-flex items-center justify-center rounded-pill border border-hair bg-card px-4 py-2 text-xs font-semibold text-ink">
                  {copy.mockupSecondaryCta}
                </span>
              </div>
            </div>

            <div
              className={
                isMobile ? 'mt-4 grid grid-cols-1 gap-2.5' : 'mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3'
              }
            >
              {copy.mockupCardLabels.map((card) => (
                <div key={card.title} className="rounded-xl border border-hair bg-card p-3.5">
                  <p className="text-xs font-bold text-ink">{card.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {model.hasRealCheckData && (
        <div className="mt-8 space-y-6 border-t border-hair pt-6">
          {model.grades ? (
          <div>
            <h3 className="text-base font-bold tracking-[-0.01em] text-ink">
              {copy.gradesHeading}
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {GRADE_KEYS.map((key) => {
                const score = model.grades?.[key] ?? 0
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-1.5 rounded-xl border border-hair bg-paper p-3"
                  >
                    <span className="text-xs font-medium text-muted">{copy.gradeLabels[key]}</span>
                    <span
                      className={`inline-flex self-start rounded-pill px-2.5 py-0.5 text-sm font-extrabold ${gradePillClass(score)}`}
                    >
                      {score}/100
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
          ) : (
            <div role="status">
              <h3 className="text-base font-bold tracking-[-0.01em] text-ink">
                {copy.unreachableHeading}
              </h3>
              <p className="mt-1.5 text-sm text-muted">{copy.unreachableBody}</p>
            </div>
          )}

          {model.findings.length > 0 && (
            <div>
              <h3 className="text-base font-bold tracking-[-0.01em] text-ink">
                {copy.findingsHeading}
              </h3>
              <ul className="mt-2.5 flex flex-col gap-2">
                {model.findings.map((finding) => (
                  <li
                    key={finding}
                    className="flex items-start gap-2.5 rounded-xl border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink"
                  >
                    <span className="mt-0.5 shrink-0 text-accent" aria-hidden>
                      •
                    </span>
                    <span className="min-w-0 break-words">{sentenceCase(finding)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {model.improvements.length > 0 && (
            <div>
              <h3 className="text-base font-bold tracking-[-0.01em] text-ink">
                {copy.comparisonHeading}
              </h3>
              <div className="mt-3 flex flex-col gap-2.5">
                {model.improvements.map((item) => (
                  <div
                    key={item.id}
                    className="grid gap-3 rounded-xl border border-hair bg-paper p-4 sm:grid-cols-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-muted">
                          {copy.currentColumnLabel} · {item.category}
                        </span>
                        <span
                          className={
                            item.severity === 'good'
                              ? 'rounded-pill bg-good/15 px-2 py-0.5 text-[11px] font-semibold text-good'
                              : 'rounded-pill bg-warn/15 px-2 py-0.5 text-[11px] font-semibold text-warn'
                          }
                        >
                          {item.severity === 'good' ? copy.statusGood : copy.statusIssue}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-ink break-words">{item.currentStatus}</p>
                    </div>
                    <div className="min-w-0 border-t border-hair/70 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                      <span className="text-xs font-bold uppercase tracking-wide text-accent">
                        {copy.rinslyColumnLabel}
                      </span>
                      <p className="mt-1.5 text-sm text-ink break-words">{item.rinslySolution}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-8 border-t border-hair pt-6">
        <h3 className="text-base font-bold tracking-[-0.01em] text-ink">{copy.platformHeading}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {model.platformFeatures.map((feature) => (
            <div key={feature.id} className="rounded-xl border border-hair bg-paper p-4">
              <p className="text-sm font-bold text-ink">{feature.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{feature.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {onRequestPreview && (
        <div className="mt-6 flex flex-col items-start gap-2 border-t border-hair pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">{copy.ctaHint}</p>
          <Button
            type="button"
            onClick={() => {
              onRequestPreview(model.isPlaceholder ? '' : model.domain)
            }}
            data-magnetic=""
            className="inline-flex items-center justify-center gap-2 rounded-pill bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            {model.isPlaceholder ? copy.ctaButtonGeneric : copy.ctaButton(model.domain)}
          </Button>
        </div>
      )}
    </div>
  )
}
