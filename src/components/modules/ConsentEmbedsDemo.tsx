'use client'

import React, { useState } from 'react'

import {
  resolveConsentTelemetry,
  type ConsentState,
  type ModulesLocale,
} from '@/lib/modulesDemo'
import { MODULES_COPY } from '@/components/modules/modulesCopy'

export function ConsentEmbedsDemo({ locale }: { locale: ModulesLocale }) {
  const copy = MODULES_COPY[locale].consent
  const [consent, setConsent] = useState<ConsentState>('denied')

  const telemetry = resolveConsentTelemetry(consent)

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-hair bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink">{copy.hubspotCardTitle}</h3>
            <span
              className={
                telemetry.hubspotLoaded
                  ? 'rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-strong'
                  : 'rounded-full bg-good/15 px-3 py-1 text-xs font-semibold text-good'
              }
            >
              {copy.requestsLabel}: {telemetry.externalRequests}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-muted">{copy.hubspotCardIntro}</p>
        </div>

        <div
          aria-live="polite"
          className="flex flex-col gap-3 rounded-xl border border-hair bg-paper p-4"
        >
          <p className="text-xs font-semibold text-ink">
            {telemetry.hubspotLoaded ? copy.grantedStatusText : copy.zeroRequestsText}
          </p>

          {telemetry.hubspotLoaded ? (
            <div className="rounded-xl border border-accent/30 bg-card p-4">
              <p className="text-sm font-bold text-accent-strong">{copy.simulatedLoadedTitle}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{copy.simulatedLoadedBody}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-hair bg-card p-4">
              <p className="text-xs font-semibold text-muted">{copy.deniedStatusText}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{copy.placeholderBody}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setConsent('granted')
              }}
              disabled={telemetry.hubspotLoaded}
              className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copy.allowButton}
            </button>
            <button
              type="button"
              onClick={() => {
                setConsent('denied')
              }}
              disabled={!telemetry.hubspotLoaded}
              className="rounded-full border border-hair bg-card px-4 py-2 text-sm font-medium text-ink transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copy.resetButton}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-hair bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold text-ink">{copy.plausibleCardTitle}</h3>
          <p className="text-sm leading-relaxed text-muted">{copy.plausibleCardIntro}</p>
          <div className="flex flex-wrap gap-2">
            {copy.plausibleBadges.map((badge) => (
              <span
                key={badge}
                className="rounded-full border border-good/30 bg-good/10 px-3 py-1 text-xs font-semibold text-good"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-hair bg-paper p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
            {copy.plausibleDemoHeading}
          </p>
          <ul className="mt-3 flex flex-col divide-y divide-hair">
            {copy.plausibleRows.map((row) => (
              <li
                key={row.page}
                className="flex items-center justify-between py-2 text-sm text-ink"
              >
                <span className="font-mono text-xs text-ink">{row.page}</span>
                <span className="font-semibold text-accent-strong">{row.visitors}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{copy.plausibleDemoNote}</p>
        </div>
      </div>
    </div>
  )
}
