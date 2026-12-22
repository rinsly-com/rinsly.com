'use client'

import React, { useState } from 'react'

import {
  validatePaymentLinkUrl,
  type ModulesLocale,
  type PaymentUrlValidation,
} from '@/lib/modulesDemo'
import { MODULES_COPY } from '@/components/modules/modulesCopy'

function paymentReasonText(
  validation: Extract<PaymentUrlValidation, { kind: 'invalid' }>,
  locale: ModulesLocale,
): string {
  const reasons = MODULES_COPY[locale].payments.reasons
  switch (validation.reason) {
    case 'empty':
      return reasons.empty
    case 'malformed':
      return reasons.malformed
    case 'unsafe-protocol':
      return reasons.unsafeProtocol
    case 'host-not-allowed':
      return reasons.hostNotAllowed
  }
}

export function PaymentLinksDemo({ locale }: { locale: ModulesLocale }) {
  const copy = MODULES_COPY[locale].payments
  const [testUrl, setTestUrl] = useState<string>(copy.cards[0].demoUrl)
  const [activeHandoff, setActiveHandoff] = useState<{
    name: string
    url: string
    host: string
  } | null>(null)

  const validation = validatePaymentLinkUrl(testUrl)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        {copy.securityBadges.map((badge) => (
          <span
            key={badge}
            className="rounded-full border border-accent/25 bg-accent-soft px-3.5 py-1 text-xs font-semibold text-accent-strong"
          >
            {badge}
          </span>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {copy.cards.map((card) => {
          const cardCheck = validatePaymentLinkUrl(card.demoUrl)
          return (
            <div
              key={card.provider}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-hair bg-card p-5 shadow-sm"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-ink">{card.name}</h3>
                  <span className="rounded-full bg-good/15 px-2.5 py-0.5 text-[11px] font-semibold text-good">
                    {copy.validBadge}
                  </span>
                </div>
                <p className="font-mono text-xs text-accent-strong">{card.hostRule}</p>
                <p className="text-sm leading-relaxed text-muted">{card.summary}</p>
              </div>

              <div className="flex flex-col gap-3 border-t border-hair pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-muted">{card.sampleItem}</span>
                  <span className="text-base font-extrabold text-ink">{card.samplePrice}</span>
                </div>
                <button
                  type="button"
                  disabled={cardCheck.kind !== 'valid'}
                  onClick={() => {
                    if (cardCheck.kind === 'valid') {
                      setActiveHandoff({
                        name: card.name,
                        url: cardCheck.normalizedUrl,
                        host: cardCheck.host,
                      })
                    }
                  }}
                  className="w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:opacity-90 disabled:opacity-40"
                >
                  {copy.previewButton}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {activeHandoff !== null ? (
        <div
          aria-live="polite"
          className="flex flex-col gap-2 rounded-2xl border border-accent/40 bg-accent-soft p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-accent-strong">
              {copy.handoffTitle} · {activeHandoff.name}
            </h4>
            <button
              type="button"
              onClick={() => {
                setActiveHandoff(null)
              }}
              className="rounded-full border border-hair bg-card px-3 py-1 text-xs font-medium text-ink transition hover:border-accent"
            >
              {copy.handoffCloseButton}
            </button>
          </div>
          <p className="text-sm text-ink">{copy.handoffBody}</p>
          <p className="break-all font-mono text-xs text-muted">
            {copy.handoffDestinationLabel}: {activeHandoff.url} ({activeHandoff.host})
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-hair bg-card p-6 shadow-sm">
        <label htmlFor="payment-allowlist-input" className="text-sm font-semibold text-ink">
          {copy.testerLabel}
        </label>
        <input
          id="payment-allowlist-input"
          type="text"
          value={testUrl}
          onChange={(event) => {
            setTestUrl(event.target.value)
          }}
          placeholder={copy.testerPlaceholder}
          spellCheck={false}
          className="w-full rounded-xl border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-accent"
        />
        <div className="flex flex-wrap gap-2">
          {copy.testerPresets.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                setTestUrl(preset.url)
              }}
              className="rounded-full border border-hair bg-paper px-3 py-1 text-xs font-medium text-ink transition hover:border-accent"
            >
              {preset.label}
            </button>
          ))}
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
                {copy.validBadge} · {validation.provider} ({validation.host})
              </span>
              <span className="break-all font-mono text-xs text-muted">
                {validation.normalizedUrl}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-bad">{copy.blockedBadge}</span>
              <span className="text-xs text-muted">{paymentReasonText(validation, locale)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
