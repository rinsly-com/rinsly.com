'use client'

import React, { useState } from 'react'

import {
  validateBookingUrl,
  type BookingRenderMode,
  type BookingUrlValidation,
  type ModulesLocale,
} from '@/lib/modulesDemo'
import { MODULES_COPY } from '@/components/modules/modulesCopy'

function bookingReasonText(
  validation: Extract<BookingUrlValidation, { kind: 'invalid' }>,
  locale: ModulesLocale,
): string {
  const reasons = MODULES_COPY[locale].booking.reasons
  switch (validation.reason) {
    case 'empty':
      return reasons.empty
    case 'malformed':
      return reasons.malformed
    case 'unsafe-protocol':
      return reasons.unsafeProtocol
    case 'missing-host':
      return reasons.missingHost
  }
}

function bookingProviderLabel(
  validation: Extract<BookingUrlValidation, { kind: 'valid' }>,
  locale: ModulesLocale,
): string {
  const providers = MODULES_COPY[locale].booking.providerNames
  switch (validation.provider) {
    case 'cal':
      return providers.cal
    case 'calendly':
      return providers.calendly
    case 'other-https':
      return providers.otherHttps
  }
}

export function BookingModuleDemo({ locale }: { locale: ModulesLocale }) {
  const copy = MODULES_COPY[locale].booking
  const [mode, setMode] = useState<BookingRenderMode>('direct-handoff')
  const [urlInput, setUrlInput] = useState<string>(copy.presets[0].url)
  const [simulatedClick, setSimulatedClick] = useState(false)

  const validation = validateBookingUrl(urlInput)

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
      <div className="flex flex-col gap-5 rounded-2xl border border-hair bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            {copy.modeLabel}
          </span>
          <div className="inline-flex flex-wrap gap-2" role="group" aria-label={copy.modeLabel}>
            <button
              type="button"
              aria-pressed={mode === 'direct-handoff'}
              onClick={() => {
                setMode('direct-handoff')
                setSimulatedClick(false)
              }}
              className={
                mode === 'direct-handoff'
                  ? 'rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition'
                  : 'rounded-full border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-accent'
              }
            >
              {copy.modes.direct}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'sandboxed-preview'}
              onClick={() => {
                setMode('sandboxed-preview')
                setSimulatedClick(false)
              }}
              className={
                mode === 'sandboxed-preview'
                  ? 'rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition'
                  : 'rounded-full border border-hair bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-accent'
              }
            >
              {copy.modes.sandboxed}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="booking-url-input" className="text-sm font-semibold text-ink">
            {copy.urlLabel}
          </label>
          <input
            id="booking-url-input"
            type="text"
            value={urlInput}
            onChange={(event) => {
              setUrlInput(event.target.value)
              setSimulatedClick(false)
            }}
            placeholder={copy.urlPlaceholder}
            spellCheck={false}
            className="w-full rounded-xl border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent"
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-muted">{copy.presetsLabel}</span>
            {copy.presets.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  setUrlInput(preset.url)
                  setSimulatedClick(false)
                }}
                className="rounded-full border border-hair bg-paper px-3 py-1 text-xs font-medium text-ink transition hover:border-accent"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div
          aria-live="polite"
          className={
            validation.kind === 'valid'
              ? 'rounded-xl border border-good/30 bg-good/10 px-4 py-3 text-sm text-ink'
              : 'rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-ink'
          }
        >
          {validation.kind === 'valid' ? (
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-good">
                {copy.statusValidPrefix} · {bookingProviderLabel(validation, locale)}
              </span>
              <span className="break-all font-mono text-xs text-muted">
                {validation.normalizedUrl}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-bad">{copy.statusBlockedPrefix}</span>
              <span className="text-xs text-muted">{bookingReasonText(validation, locale)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-hair bg-card p-6 shadow-sm">
        {mode === 'direct-handoff' ? (
          <div className="flex flex-col gap-4">
            <h3 className="text-base font-bold text-ink">{copy.directPreviewTitle}</h3>
            <p className="text-sm leading-relaxed text-muted">{copy.directPreviewBody}</p>
            <div>
              <button
                type="button"
                disabled={validation.kind !== 'valid'}
                onClick={() => {
                  setSimulatedClick(true)
                }}
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {copy.directPreviewButton}
              </button>
            </div>
            {simulatedClick && validation.kind === 'valid' ? (
              <p className="rounded-xl border border-hair bg-paper px-3.5 py-2.5 text-xs text-muted">
                {copy.directPreviewSimulatedNote}{' '}
                <span className="break-all font-mono text-ink">{validation.normalizedUrl}</span>
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <h3 className="text-base font-bold text-ink">{copy.sandboxPreviewTitle}</h3>
            <p className="text-sm leading-relaxed text-muted">{copy.sandboxPreviewBody}</p>
            <div className="rounded-xl border border-dashed border-accent/50 bg-paper p-4">
              <p className="font-mono text-xs text-accent-strong">{copy.sandboxBadge}</p>
              <p className="mt-2 break-all text-xs text-muted">
                {validation.kind === 'valid'
                  ? validation.normalizedUrl
                  : bookingReasonText(validation, locale)}
              </p>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-accent/25 bg-accent-soft p-4">
          <p className="text-sm font-bold text-accent-strong">{copy.zeroPhiTitle}</p>
          <p className="mt-1 text-xs leading-relaxed text-ink">{copy.zeroPhiBody}</p>
        </div>
      </div>
    </div>
  )
}
