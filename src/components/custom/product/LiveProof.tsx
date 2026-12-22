import type { Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'

export type LiveProofSite = {
  readonly id: 'burojazz' | 'up2brand'
  readonly name: string
  readonly host: string
  readonly url: `https://${string}`
  readonly role: Record<Locale, string>
  readonly description: Record<Locale, string>
  readonly testimonial?: LiveProofTestimonial
}

export type LiveProofTestimonial = {
  readonly author: string
  readonly role: Record<Locale, string>
  readonly quote: Record<Locale, string>
  readonly translatedFrom?: Partial<Record<Locale, string>>
}

export const BUROJAZZ_QUOTE_NL =
  'Wij zijn als Buro J.A.Z.Z. zeer tevreden over de dienstverlening van Rinsly. Rinsly heeft onze website professioneel geprogrammeerd en succesvol gelanceerd, waarbij er gedurende het hele traject sprake was van korte lijnen, prettig overleg en een goede samenwerking. Zowel het persoonlijke contact als het technische eindresultaat hebben onze verwachtingen volledig waargemaakt.'

export const BUROJAZZ_QUOTE_EN =
  'As Buro J.A.Z.Z., we are very satisfied with the service Rinsly provided. Rinsly professionally built our website and launched it successfully, with short lines of communication, pleasant consultation and good collaboration throughout the entire project. Both the personal contact and the technical end result fully met our expectations.'

export const LIVE_PROOF_SITES: readonly LiveProofSite[] = [
  {
    id: 'burojazz',
    name: 'Buro J.A.Z.Z.',
    host: 'burojazz.nl',
    url: 'https://burojazz.nl',
    role: {
      nl: 'Live klantwebsite',
      en: 'Live client website',
    },
    description: {
      nl: 'Live website gehost en onderhouden door Rinsly, ontworpen door onze partner Up2Brand.',
      en: 'Live website hosted and maintained by Rinsly, designed by our partner Up2Brand.',
    },
    testimonial: {
      author: 'Egbert de Boer',
      role: {
        nl: 'Bestuurder Buro J.A.Z.Z.',
        en: 'Director at Buro J.A.Z.Z.',
      },
      quote: { nl: BUROJAZZ_QUOTE_NL, en: BUROJAZZ_QUOTE_EN },
      translatedFrom: { en: 'translated from Dutch' },
    },
  },
  {
    id: 'up2brand',
    name: 'Up2Brand',
    host: 'up2brand.com',
    url: 'https://up2brand.com',
    role: {
      nl: 'Ontwerppartner & live site',
      en: 'Design partner & live site',
    },
    description: {
      nl: 'Ontwerpstudio, Rinsly-partner en eigen website op ons platform.',
      en: 'Design studio, Rinsly partner and their own website on our platform.',
    },
  },
] as const

const COPY = {
  nl: {
    eyebrow: 'Live op Rinsly',
    title: 'Websites die al op ons platform draaien',
    visit: (host: string) => `Bekijk ${host}`,
  },
  en: {
    eyebrow: 'Live on Rinsly',
    title: 'Websites already running on our platform',
    visit: (host: string) => `Visit ${host}`,
  },
} as const

export function LiveProof({ locale = 'nl' }: { locale?: Locale }) {
  const c = COPY[locale]
  return (
    <Section className="py-block-sm">
      <div className="mb-5 flex max-w-2xl flex-col gap-1.5">
        <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">{c.eyebrow}</p>
        <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]">{c.title}</h2>
      </div>
      <ul data-live-proof className="grid gap-4 sm:grid-cols-2">
        {LIVE_PROOF_SITES.map((site) => (
          <li
            key={site.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-hair bg-paper p-5"
          >
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-extrabold tracking-[-0.01em] text-ink">{site.name}</h3>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent-strong">
                  {site.role[locale]}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-muted">{site.description[locale]}</p>
              {site.testimonial ? <Testimonial testimonial={site.testimonial} locale={locale} /> : null}
            </div>
            <div>
              <a
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline"
              >
                <span>{c.visit(site.host)}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Testimonial({ testimonial, locale }: { testimonial: LiveProofTestimonial; locale: Locale }) {
  const translatedFrom = testimonial.translatedFrom?.[locale]
  return (
    <figure data-testimonial className="mt-2 flex flex-col gap-2 border-l-2 border-accent pl-4">
      <blockquote className="text-sm leading-relaxed text-ink">
        <p>“{testimonial.quote[locale]}”</p>
      </blockquote>
      <figcaption className="text-xs text-muted">
        <span className="font-semibold text-ink">{testimonial.author}</span>, {testimonial.role[locale]}
        {translatedFrom ? <span> ({translatedFrom})</span> : null}
      </figcaption>
    </figure>
  )
}
