import type { Page } from '@/payload-types'
import type { Locale } from '@rinsly-com/site-core'
import { Section, SectionHeading, Buttons, Icon, type LinkFields } from '@rinsly-com/site-core/ui'

import { OfferteForm } from '@/components/OfferteForm'

type ContactBlock = Extract<NonNullable<Page['layout']>[number], { blockType: 'contact' }>
type Props = ContactBlock & { locale: Locale; kvkCollectionEnabled?: boolean }

type Item = NonNullable<Props['items']>[number]

const ICON: Record<string, string> = {
  email: 'IconMail',
  address: 'IconMapPin',
  text: 'IconPoint',
}

const CALLBACK_HINT: Record<Locale, { label: string; value: string }> = {
  nl: {
    label: 'Liever bellen?',
    value: 'Vraag je als opdrachtgever een offerte aan? Vink "Bel mij terug" aan in het formulier, dan bellen wij je op een moment dat past.',
  },
  en: {
    label: 'Prefer a call?',
    value: 'Requesting a quote as a client? Tick "Request a callback" in the form and we will call you back at a time that suits you.',
  },
}

function hrefFor(item: Item): string | undefined {
  if (item.kind === 'email') return `mailto:${item.value}`
  return undefined
}

export function Contact({ header, items, buttons, locale, kvkCollectionEnabled = false }: Props) {
  // Policy: never publish a raw Rinsly phone number; visitors request a callback via the form.
  const visibleItems = (items ?? []).filter((item) => item.kind !== 'phone')
  const callbackHint = CALLBACK_HINT[locale]

  return (
    <Section className="py-block-lg">
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <SectionHeading header={header} />
          <ul data-reveal-group className="flex flex-col gap-4">
            {visibleItems.map((item, i) => {
              const href = hrefFor(item)
              const body = (
                <span className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Icon name={ICON[item.kind ?? 'text']} fallback="IconPoint" size={18} stroke={1.75} />
                  </span>
                  <span className="flex flex-col">
                    {item.label && (
                      <span className="text-xs font-bold uppercase tracking-[0.1em] text-muted">
                        {item.label}
                      </span>
                    )}
                    <span className="text-[15px] font-semibold text-ink">{item.value}</span>
                  </span>
                </span>
              )
              return (
                <li key={item.id ?? i}>
                  {href ? (
                    <a href={href} className="transition-opacity hover:opacity-80">
                      {body}
                    </a>
                  ) : (
                    body
                  )}
                </li>
              )
            })}
            <li>
              <span className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Icon name="IconPhone" fallback="IconPoint" size={18} stroke={1.75} />
                </span>
                <span className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-muted">
                    {callbackHint.label}
                  </span>
                  <span className="text-[15px] font-semibold text-ink">{callbackHint.value}</span>
                </span>
              </span>
            </li>
          </ul>
          {buttons?.length ? (
            <Buttons
              // The app's generated `Page` type now carries this site's custom
              // blocks, so its link fields no longer match the engine's
              // structurally identical `LinkFields` (which reference the engine's
              // core-only `Page`). Same data, divergent types.
              buttons={buttons as unknown as LinkFields[]}
              locale={locale}
              className="mt-2 flex flex-wrap items-center gap-5"
            />
          ) : null}
        </div>

        <OfferteForm locale={locale} kvkCollectionEnabled={kvkCollectionEnabled} />
      </div>
    </Section>
  )
}
