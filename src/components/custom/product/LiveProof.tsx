import type { Locale } from '@rinsly-com/site-core'
import { Section } from '@rinsly-com/site-core/ui'

export type LiveProofSite = {
  readonly id: 'burojazz' | 'up2brand'
  readonly name: string
  readonly host: string
  readonly url: `https://${string}`
  readonly role: Record<Locale, string>
  readonly description: Record<Locale, string>
}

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
