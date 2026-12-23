'use client'

import { useState } from 'react'

import type { Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'

import {
  type BuildPaymentMode,
  type DesignMode,
  buildConfiguratorHref,
  calculateConfiguratorEstimate,
  resolvePlanTierKey,
} from '@/lib/pricingConfigurator'
import type { PricingCardsBlock } from '@/payload-types'

import { PricingConfigurator } from './PricingConfigurator'
import { ProductLink, type ProductLinkFields } from './ProductLink'

type Props = Omit<PricingCardsBlock, 'blockType'> & { locale: Locale }

function resolveSummaryContactHref(link: ProductLinkFields | null | undefined, locale: Locale): string {
  if (link?.type === 'internal' && link.page && typeof link.page === 'object' && link.page.slug) {
    const anchor = link.anchor ? `#${link.anchor}` : ''
    return `/${locale}/${link.page.slug}${anchor}`
  }
  if (link?.url) return link.url
  return `/${locale}/contact`
}

function isExternalLink(link: ProductLinkFields | null | undefined): boolean {
  return link?.type === 'external'
}

/**
 * The four plans stay fully readable. Selecting one marks it. Nothing is
 * hidden behind the mark, including features that are not included.
 */
export function PricingCards({ eyebrow, title, plans, sharedLine, limitsNote, locale }: Props) {
  const rows = plans ?? []
  // Plan titles sit one level under the nearest heading above them: h3 under the
  // block's own section title (h2), otherwise h2 directly under the page h1, so
  // no heading level is skipped (axe heading-order).
  const PlanHeading = title ? 'h3' : 'h2'
  const featured = rows.findIndex((plan) => plan.featured)
  const [selected, setSelected] = useState(featured >= 0 ? featured : 0)
  const [designMode, setDesignMode] = useState<DesignMode>('figma')
  const [buildPaymentMode, setBuildPaymentMode] = useState<BuildPaymentMode>('paid')
  if (!rows.length) return null

  const activePlan = rows[selected] ?? rows[0]
  const activeTier = resolvePlanTierKey(activePlan.title, Boolean(activePlan.price))
  const estimate = calculateConfiguratorEstimate({
    tier: activeTier,
    designMode,
    buildPaymentMode,
  })
  const summaryBaseHref = resolveSummaryContactHref(activePlan.button, locale)
  const summaryCtaHref =
    isExternalLink(activePlan.button)
      ? summaryBaseHref
      : buildConfiguratorHref(summaryBaseHref, { tier: activeTier, designMode, buildPaymentMode })

  return (
    <Section className="pt-0 pb-block-md">
      {(eyebrow || title) && (
        <div className="mb-6 flex flex-col gap-2">
          {eyebrow && <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">{eyebrow}</p>}
          {title && <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[30px]">{title}</h2>}
        </div>
      )}
      <PricingConfigurator
        locale={locale}
        selectedPlanTitle={activePlan.title}
        designMode={designMode}
        buildPaymentMode={buildPaymentMode}
        estimate={estimate}
        ctaHref={summaryCtaHref}
        onDesignModeChange={setDesignMode}
        onBuildPaymentModeChange={setBuildPaymentMode}
      />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((plan, i) => {
          const on = i === selected
          const recommended = plan.featured === true
          const planTier = resolvePlanTierKey(plan.title, Boolean(plan.price))
          const transformHref = (href: string) =>
            buildConfiguratorHref(href, {
              tier: planTier,
              designMode,
              buildPaymentMode,
            })
          return (
            <article
              key={plan.id ?? i}
              className={[
                'flex flex-col bg-paper p-4',
                recommended ? 'rounded-2xl' : '',
                on ? 'ring-2 ring-accent' : 'ring-1 ring-inset ring-hair',
              ].join(' ')}
            >
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setSelected(i)
                }}
                className="text-left motion-reduce:transition-none"
              >
                {plan.tag && (
                  <p className="mb-2 text-[11px] font-bold tracking-[0.08em] text-accent uppercase">{plan.tag}</p>
                )}
                <PlanHeading className="text-[17px] font-bold tracking-[-0.01em] text-ink">{plan.title}</PlanHeading>
                {plan.tagline && <p className="mt-0.5 text-[13px] leading-snug text-muted">{plan.tagline}</p>}
                {/* Op maat has no price (pricelist v2): no empty price slot, no stray period. */}
                {plan.price ? (
                  <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1">
                    <span className="text-[24px] font-extrabold tracking-[-0.03em] text-ink tabular-nums">{plan.price}</span>
                    {plan.period && <span className="text-[13px] font-medium text-muted">{plan.period}</span>}
                  </p>
                ) : null}
                {plan.priceNote && <p className="text-[12.5px] text-muted">{plan.priceNote}</p>}
              </button>
              {plan.features?.length ? (
                <ul className="mt-2 flex flex-col gap-0.5 border-t border-hair pt-2">
                  {plan.features.map((feature, j) => {
                    const included = feature.included !== false
                    return (
                      <li
                        key={feature.id ?? j}
                        className={['flex items-start gap-2 text-[12.5px] leading-[1.35]', included ? 'text-ink' : 'text-muted'].join(' ')}
                      >
                        <span
                          aria-hidden
                          className={['mt-[3px] block size-2.5 shrink-0 rounded-full border-2', included ? 'border-accent' : 'border-hair'].join(' ')}
                        />
                        <span>
                          {feature.text}
                          {!included && (
                            <span className="sr-only"> ({locale === 'nl' ? 'niet inbegrepen' : 'not included'})</span>
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              <div className="mt-auto pt-3">
                <ProductLink
                  link={plan.button}
                  locale={locale}
                  look={on ? 'primary' : 'outline'}
                  className="w-full"
                  transformHref={transformHref}
                />
              </div>
            </article>
          )
        })}
      </div>
      {sharedLine && <p className="mt-3 text-sm font-semibold text-ink">{sharedLine}</p>}
      {limitsNote && <p className="mt-1.5 max-w-[80ch] text-[13px] leading-relaxed text-muted">{limitsNote}</p>}
      <p
        data-testid="eu-vat-reverse-charge-note"
        className="mt-1.5 max-w-[80ch] text-[13px] leading-relaxed text-muted"
      >
        {locale === 'nl'
          ? 'Alle prijzen zijn exclusief 21% btw. Zakelijke klanten in de EU buiten Nederland met een geldig btw-nummer betalen 0% btw (btw verlegd).'
          : 'All prices exclude 21% VAT. EU business clients outside the Netherlands with a valid VAT number pay 0% VAT (reverse charge).'}
      </p>
    </Section>
  )
}
