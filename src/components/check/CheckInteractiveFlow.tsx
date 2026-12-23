'use client'

import { useRef, useState } from 'react'

import { Icon, Section, SectionHeading } from '@rinsly-com/site-core/ui'

import {
  CheckAanvraagForm,
  type CheckAanvraagFormHandle,
} from '@/components/check/CheckAanvraagForm'
import { CheckPreview } from '@/components/check/CheckPreview'
import { CheckRunner, type CheckCompletedResult } from '@/components/check/CheckRunner'
import { CHECK_COPY, type CheckLocale } from '@/components/check/checkCopy'
import type { CheckDetectedSignals, NormalizedSiteUrl } from '@/lib/checkPreview'

export function CheckInteractiveFlow({ locale }: { locale: CheckLocale }) {
  const copy = CHECK_COPY[locale].page
  const [normalizedUrl, setNormalizedUrl] = useState<NormalizedSiteUrl | null>(null)
  const [detected, setDetected] = useState<CheckDetectedSignals | null>(null)
  const formSectionRef = useRef<HTMLDivElement | null>(null)
  const formHandleRef = useRef<CheckAanvraagFormHandle | null>(null)

  function handleUrlChange(next: NormalizedSiteUrl | null) {
    setNormalizedUrl(next)
    if (!next || (detected && next.domain !== detected.domain)) {
      setDetected(null)
    }
  }

  function handleCheckComplete(result: CheckCompletedResult) {
    setNormalizedUrl(result.normalizedUrl)
    setDetected(result.detected ?? null)
  }

  function handleRequestPreview(domain: string) {
    formHandleRef.current?.prefillUrl(domain)
    if (typeof formSectionRef.current?.scrollIntoView === 'function') {
      formSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <>
      <Section className="pb-block-md">
        <div className="grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
          <div className="order-2 lg:order-1">
            <CheckRunner
              locale={locale}
              onUrlChange={handleUrlChange}
              onComplete={handleCheckComplete}
              onReset={() => {
                setDetected(null)
              }}
            />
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

      <Section className="pb-block-md">
        <CheckPreview
          locale={locale}
          normalizedUrl={normalizedUrl}
          detected={detected}
          onRequestPreview={handleRequestPreview}
        />
      </Section>

      <Section className="pb-block-lg">
        <div ref={formSectionRef} id="check-aanvraag-section" className="scroll-mt-24">
          <SectionHeading
            header={{
              eyebrow: copy.manualEyebrow,
              title: copy.manualTitle,
              intro: copy.manualIntro,
            }}
          />
          <div className="mt-8 max-w-xl">
            <CheckAanvraagForm locale={locale} formRef={formHandleRef} />
          </div>
        </div>
      </Section>
    </>
  )
}
