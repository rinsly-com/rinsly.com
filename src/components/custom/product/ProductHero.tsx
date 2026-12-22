import type { ReactNode } from 'react'

import type { Locale } from '@rinsly-com/site-core'
import { Eyebrow, Section } from '@rinsly-com/site-core/ui'

import type { ProductHeroBlock } from '@/payload-types'

import { BrowserFrame, CmsPhone, MiniBusinessSite, MiniEnvironments, MiniPlanDashboard, MiniStudioPortfolio, StagePair } from './Frames'
import { ProductLink } from './ProductLink'

type Props = Omit<ProductHeroBlock, 'blockType'> & { locale: Locale }

type Showcase = NonNullable<ProductHeroBlock['showcase']>
const SCENES: Record<NonNullable<Showcase['kind']>, (showcase: Showcase) => ReactNode> = {
  business: () => <MiniBusinessSite />,
  plans: () => <MiniPlanDashboard />,
  studio: () => <MiniStudioPortfolio />,
  environments: (showcase) => <MiniEnvironments liveLabel={showcase.liveLabel} stagingLabel={showcase.stagingLabel} />,
}

/** Where the overlay chip sits on each frame (v8 mockup): over the cards on home, under the staging window on prijzen. */
const CHIP_POSITION: Record<NonNullable<Showcase['kind']>, string> = {
  business: 'bottom-[50px] left-5',
  plans: 'bottom-6 left-5',
  studio: 'bottom-6 left-5',
  environments: 'bottom-2.5 left-4',
}

/**
 * `productHero`: the first screen of a conversion page. Copy left (eyebrow,
 * H1, one-line sub, price chip, one primary button plus an optional text
 * link), example-site frame right.
 *
 * Motion: the heading and copy use the existing CSS hero entrance
 * (data-hero-title stays opaque, so the LCP heading paints from the server
 * HTML). The frames carry `data-assemble`; RinslyMotion moves them in after
 * first paint. The frame column has a fixed height in normal flow, so the
 * assembly cannot move anything (no CLS). Phones (< lg) get a simpler frame
 * under the button (BD-31, Marketeer's accp review of 9 Dec 2026): the same
 * example site without the phone, the chip or the assembly motion, in a
 * fixed-height box, so the H1, chip and button still open the first screen.
 */
export function ProductHero({ eyebrow, title, sub, priceChip, buttons, variant, showcase, locale }: Props) {
  const split = variant !== 'compact'
  const first = buttons?.at(0)
  const rest = buttons?.slice(1) ?? []
  if (showcase?.kind === 'studio') {
    return (
      <div data-hero className="relative">
        <Section className="pt-12 pb-8 sm:pt-16">
          <div className="grid items-center gap-8 lg:grid-cols-[0.92fr_1.08fr]">
            <div className="flex flex-col items-start rounded-3xl bg-slate px-7 py-8 text-slate-ink sm:px-9 sm:py-10">
              {eyebrow && (
                <span data-hero-el style={{ animationDelay: '0.05s' }}>
                  <Eyebrow>{eyebrow}</Eyebrow>
                </span>
              )}
              <h1
                data-hero-title
                className={[eyebrow ? 'mt-3' : '', 'text-[clamp(32px,4vw,44px)] font-extrabold leading-[1.06] tracking-[-0.025em]'].filter(Boolean).join(' ')}
              >
                {title}
              </h1>
              <p data-hero-el style={{ animationDelay: '0.14s' }} className="mt-3 max-w-[46ch] text-[17px] leading-relaxed text-slate-ink/75">
                {sub}
              </p>
              {priceChip?.amount && (
                <p
                  data-hero-el
                  style={{ animationDelay: '0.2s' }}
                  className="mt-4 inline-flex items-baseline gap-2 rounded-pill border border-slate-ink/15 bg-slate-ink/10 py-1.5 pr-3.5 pl-3"
                >
                  <strong data-count className="inline-block min-w-[3ch] text-base font-extrabold tracking-[-0.02em] tabular-nums">
                    {priceChip.amount}
                  </strong>
                  {priceChip.suffix && <span className="text-[13px] font-medium text-slate-ink/70">{priceChip.suffix}</span>}
                </p>
              )}
              {first && (
                <div
                  data-hero-el
                  style={{ animationDelay: '0.28s' }}
                  className="mt-6 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-5"
                >
                  <ProductLink link={first} locale={locale} look={first.variant === 'secondary' ? 'text' : 'primary'} />
                  {rest.map((button, i) => (
                    <ProductLink key={button.id ?? i} link={button} locale={locale} look="text" className="self-start sm:self-center" />
                  ))}
                </div>
              )}
            </div>
            <figure className="relative hidden lg:block">
              <BrowserFrame url={showcase.url} className="h-[340px]">
                <div className="h-[300px]">
                  <MiniStudioPortfolio />
                </div>
              </BrowserFrame>
              {showcase.caption && <figcaption className="mt-2 text-xs text-muted">{showcase.caption}</figcaption>}
            </figure>
          </div>
        </Section>
      </div>
    )
  }
  if (showcase?.kind === 'environments') {
    return (
      <div data-hero className="relative">
        <Section className="pt-12 pb-8 sm:pt-16">
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            {eyebrow && (
              <span data-hero-el style={{ animationDelay: '0.05s' }}>
                <Eyebrow>{eyebrow}</Eyebrow>
              </span>
            )}
            <h1 data-hero-title className={[eyebrow ? 'mt-3' : '', 'text-[clamp(32px,4.4vw,46px)] font-extrabold leading-[1.06] tracking-[-0.025em] text-ink'].filter(Boolean).join(' ')}>
              {title}
            </h1>
            <p data-hero-el style={{ animationDelay: '0.14s' }} className="mt-3 max-w-[52ch] text-[17px] leading-relaxed text-muted">
              {sub}
            </p>
            {showcase.badge && (
              <p
                data-hero-el
                style={{ animationDelay: '0.2s' }}
                className="mt-4 rounded-pill border border-accent/20 bg-accent-soft px-3.5 py-1.5 text-[13px] font-semibold text-accent-strong"
              >
                {showcase.badge}
              </p>
            )}
            {first && (
              <div data-hero-el style={{ animationDelay: '0.28s' }} className="mt-6">
                <ProductLink link={first} locale={locale} look={first.variant === 'secondary' ? 'text' : 'primary'} />
              </div>
            )}
          </div>
          <div className="mx-auto mt-10 hidden max-w-3xl lg:block">
            <StagePair liveLabel={showcase.liveLabel} stagingLabel={showcase.stagingLabel} />
          </div>
        </Section>
      </div>
    )
  }
  const scene = SCENES[showcase?.kind ?? 'business'](showcase ?? {})
  return (
    <div data-hero className="relative">
      <Section className="pt-12 pb-5 sm:pt-16">
        <div className={split ? 'grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]' : 'max-w-3xl'}>
          <div className="flex flex-col items-start">
            {eyebrow && (
              <span data-hero-el style={{ animationDelay: '0.05s' }}>
                <Eyebrow>{eyebrow}</Eyebrow>
              </span>
            )}
            <h1
              data-hero-title
              className={[eyebrow ? 'mt-3' : '', 'text-[clamp(32px,4.4vw,46px)] font-extrabold leading-[1.06] tracking-[-0.025em] text-ink'].filter(Boolean).join(' ')}
            >
              {title}
            </h1>
            <p data-hero-el style={{ animationDelay: '0.14s' }} className="mt-3 max-w-[52ch] text-[17px] leading-relaxed text-muted">
              {sub}
            </p>
            {priceChip?.amount && (
              <div
                data-hero-el
                style={{ animationDelay: '0.2s' }}
                className="mt-4 flex flex-wrap items-center gap-2"
              >
                <p className="inline-flex items-baseline gap-2 rounded-pill border border-accent/20 bg-accent-soft py-1.5 pr-3.5 pl-3">
                  <strong data-count className="inline-block min-w-[3ch] text-base font-extrabold tracking-[-0.02em] text-accent-strong tabular-nums">
                    {priceChip.amount}
                  </strong>
                  {priceChip.suffix && <span className="text-[13px] font-medium text-muted">{priceChip.suffix}</span>}
                </p>
                {(showcase?.kind === 'business' || !showcase?.kind) && (
                  <p
                    data-testid="home-starting-build-price"
                    className="inline-flex items-baseline gap-1.5 rounded-pill border border-hair bg-paper py-1.5 pr-3.5 pl-3"
                  >
                    <strong className="text-base font-extrabold tracking-[-0.02em] text-ink tabular-nums">
                      {locale === 'nl' ? 'Bouw vanaf €2.500' : 'Build from €2,500'}
                    </strong>
                    <span className="text-[13px] font-medium text-muted">
                      {locale === 'nl' ? 'excl. btw' : 'excl. VAT'}
                    </span>
                  </p>
                )}
              </div>
            )}
            {first && (
              <div
                data-hero-el
                style={{ animationDelay: '0.28s' }}
                className="mt-6 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-5"
              >
                <ProductLink link={first} locale={locale} look={first.variant === 'secondary' ? 'text' : 'primary'} />
                {rest.map((button, i) => (
                  <ProductLink key={button.id ?? i} link={button} locale={locale} look="text" className="self-start sm:self-center" />
                ))}
              </div>
            )}
          </div>
          {split && (
            <figure data-testid="hero-mobile-mockup" className="relative lg:hidden">
              <BrowserFrame url={showcase?.url} className="h-[268px]">
                <div className="h-[228px]">
                  {showcase?.kind === 'business' || !showcase?.kind ? <MiniBusinessSite withPhone={false} /> : scene}
                </div>
              </BrowserFrame>
              {showcase?.caption && <figcaption className="mt-2 text-xs text-muted">{showcase.caption}</figcaption>}
            </figure>
          )}
          {split && (
            <figure className="relative hidden lg:block">
              <div className="relative h-[280px]">
                <div data-assemble="frame" className="relative h-full">
                  <BrowserFrame url={showcase?.url} className="h-full">
                    <div className="h-[240px]">
                      {scene}
                    </div>
                  </BrowserFrame>
                  {showcase?.badge && (
                    <p
                      className={[
                        'absolute z-[2] max-w-[calc(100%-40px)] rounded-pill bg-slate px-3 py-1.5 text-[12.5px] font-semibold text-slate-ink shadow-card',
                        CHIP_POSITION[showcase.kind ?? 'business'],
                      ].join(' ')}
                    >
                      {showcase.badge}
                    </p>
                  )}
                </div>
                {showcase?.showPhone && (
                  <div data-assemble="phone" className="absolute -right-1 bottom-2 z-[3]">
                    <div data-phone-float>
                      <CmsPhone saveLabel={showcase.saveLabel} />
                    </div>
                  </div>
                )}
              </div>
              {showcase?.caption && <figcaption className="mt-2 text-xs text-muted">{showcase.caption}</figcaption>}
            </figure>
          )}
        </div>
      </Section>
    </div>
  )
}
