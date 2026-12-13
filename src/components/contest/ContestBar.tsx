import { cmsText, type Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'
import type { ReactNode } from 'react'

import { contestPath, type ContestLocale } from '@/lib/contestSlugs'

import { ContestBarLens } from './ContestBarLens'

/**
 * Words already on the contest page. Used only when the CMS field was never
 * set. A cleared field stays blank. The detail line names the prize as the
 * actievoorwaarden do (first contract year of Care free, 36-month agreement,
 * three winners), never "a new website": the build is not the prize.
 * Lawyer-checked 13 Dec 2026 (privacy-align-2026-12-13.md, section 2.5).
 */
const CONTEST_BAR_COPY: Record<
  ContestLocale,
  { eyebrow: string; title: string; detail: string; button: string }
> = {
  nl: {
    eyebrow: 'Gratis prijsvraag van Rinsly uit Woerden',
    title: 'Wie heeft de ouderwetste bedrijfswebsite?',
    detail:
      'Meld je bedrijf gratis aan. Drie winnaars krijgen het eerste contractjaar van het pakket Care gratis, bij een overeenkomst voor 36 maanden. Meedoen duurt een minuut.',
    button: 'Doe gratis mee',
  },
  en: {
    eyebrow: 'Free contest by Rinsly from Woerden',
    title: 'Who has the most old-fashioned business website?',
    detail:
      'Register your business for free. Three winners get the first contract year of the Care plan free, under an agreement for 36 months. Entering takes a minute.',
    button: 'Enter for free',
  },
}

export type ContestBarFields = {
  eyebrow?: string | null
  title?: string | null
  detail?: string | null
  buttonLabel?: string | null
  anchor?: string | null
}

/** A ruled accent arrow. The head shares the tip of the shaft. */
function ContestArrow() {
  return (
    <svg className="contest-action-arrow" viewBox="0 0 72 72" aria-hidden="true" focusable="false">
      <path
        d="M64 8 L8 64 M25 58.4 L8 64 L13.7 47"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BarFace({
  href,
  kicker,
  heading,
  detail,
  action,
  now,
}: {
  href?: string
  kicker: string
  heading: string
  detail: string
  action: string
  now?: boolean
}) {
  const title: ReactNode = heading ? (
    now ? (
      <span className="contest-action-title">{heading}</span>
    ) : (
      <h2 className="contest-action-title">{heading}</h2>
    )
  ) : null
  const inner = (
    <>
      <span aria-hidden className="contest-action-old">
        <i />
        <i />
        <i />
      </span>
      <span className="contest-action-copy">
        {kicker ? <span className="contest-action-kicker">{kicker}</span> : null}
        {title}
        {detail ? <span className="contest-action-detail">{detail}</span> : null}
      </span>
      {action ? (
        <span className="contest-action-cta-wrap">
          <span className="contest-action-cta">{action}</span>
        </span>
      ) : null}
    </>
  )
  const className = now ? 'contest-action-bar contest-action-now' : 'contest-action-bar'
  if (href) {
    return (
      <a data-testid="contest-action" href={href} className={className}>
        {inner}
      </a>
    )
  }
  return <div className={className}>{inner}</div>
}

/** A dated strip that links to the contest. Not `contest-dated`: that class repaints the whole page. */
export function ContestBar({
  eyebrow,
  title,
  detail,
  buttonLabel,
  anchor,
  locale,
}: ContestBarFields & { locale: Locale }) {
  const lang: ContestLocale = locale === 'en' ? 'en' : 'nl'
  const copy = CONTEST_BAR_COPY[lang]
  const kicker = cmsText(eyebrow, copy.eyebrow)
  const heading = cmsText(title, copy.title)
  const line = cmsText(detail, copy.detail)
  const action = cmsText(buttonLabel, copy.button)
  const id = cmsText(anchor)
  if (!kicker && !heading && !line && !action) return null

  const face = { kicker, heading, detail: line, action }
  return (
    <Section id={id || undefined} className="contest-action py-block-sm">
      <ContestBarLens
        dated={<BarFace {...face} href={contestPath('landing', lang)} />}
        now={<BarFace {...face} now />}
        arrow={
          action ? (
            <span className="contest-action-cta-wrap">
              <span className="contest-action-cta contest-action-cta-sizer">{action}</span>
              <ContestArrow />
            </span>
          ) : null
        }
      />
    </Section>
  )
}
