import type { Metadata } from 'next'
import { Suspense } from 'react'

import { Eyebrow, Section } from '@rinsly-com/site-core/ui'

import { PartnerTokenGate } from '@/components/partner/PartnerTokenGate'
import { partnerBuildReferralCopy, partnerFormCopyV33 } from '@/lib/partnerLadder'

/**
 * /nl/partner and /en/partner — where a recruited studio configures itself.
 *
 * Reached through a signed invite link (?token=…) minted by Rinsly Lens. The
 * token carries who they are, so the form arrives prefilled without this page
 * knowing anything about the recruitment pipeline.
 *
 * Lives under [locale] rather than at the root like /check, for two reasons: the
 * locale layout is what pulls in globals.css and the site chrome, and unlike
 * /check (Dutch local businesses only) a design studio worth recruiting may well
 * be German or Belgian. The invite link picks the locale from the candidate's
 * country; a bare /partner is redirected to /nl by next.config.
 *
 * noindex: every visit should come from an invitation. Someone arriving without
 * a token gets an explanation and an address, not a form.
 */

// force-dynamic on the accp worker, like every other [locale] route: the locale
// layout reads the header/footer globals from D1, which does not exist at build
// time. The static prod build (scripts/build-static.mjs) strips this line and
// prerenders from the layout's locale params.
export const dynamic = 'force-dynamic'

type Params = { locale: string }

const COPY = {
  nl: {
    title: 'Word Rinsly-partner',
    description:
      'Stel samen wat je wilt oppakken en wat je daarvoor terugkrijgt van de doorlopende omzet.',
    eyebrow: 'Partnerprogramma',
    heading: 'Jullie ontwerpen. Wij bouwen het en houden het draaiend.',
    lede: 'Jij levert het design system aan, wij bouwen het als applicatie op ons platform en draaien het daarna. Van de doorlopende hostingomzet gaat een deel naar jou, zolang die klant blijft: hoeveel bepaal je zelf, door te kiezen wat je op je neemt. Je kiest ook hoe het gefactureerd wordt. Wij factureren de klant en betalen jou uit zodra die betaald heeft, op zijn eigen factuurritme, of je zet de hosting op je eigen factuur en koopt bij ons in tegen de prijs min jouw percentage.',
    checking: 'Even je link controleren…',
    asideTitle: 'Hoe het tarief werkt',
  },
  en: {
    title: 'Become a Rinsly partner',
    description:
      'Choose what you want to take on, and see what it earns you from the recurring revenue.',
    eyebrow: 'Partner programme',
    heading: 'You design. We build it and keep it running.',
    lede: 'You deliver the design system, we build it as an application on our platform and run it from there. A share of the recurring hosting revenue comes to you for as long as the client stays: how much is up to you, and follows from what you take on. You also choose how it is invoiced: we bill the client and pay you once they have paid, on their own billing rhythm, or you put the hosting on your own invoice and buy from us at list minus your percentage.',
    checking: 'Just checking your link…',
    asideTitle: 'How the rate works',
  },
} as const

/** Anything that is not English falls back to Dutch, the site's default. */
const copyFor = (locale: string) => (locale === 'en' ? COPY.en : COPY.nl)

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { locale } = await params
  const t = copyFor(locale)
  return {
    // The locale layout's title template appends the brand; adding it here too
    // gives "… | Rinsly — Rinsly".
    title: t.title,
    description: t.description,
    robots: { index: false, follow: false },
  }
}

export default async function PartnerPage({ params }: { params: Promise<Params> }) {
  const { locale } = await params
  const t = copyFor(locale)
  const ladderLocale = locale === 'en' ? 'en' : 'nl'
  const commercial = partnerFormCopyV33(ladderLocale)
  const buildReferral = partnerBuildReferralCopy(ladderLocale)

  return (
    <>
      <div data-hero className="relative overflow-hidden">
        <div
          aria-hidden
          data-hero-glow
          className="pointer-events-none absolute -top-40 left-1/2 h-[460px] w-[820px] -translate-x-1/2 rounded-full bg-accent/15 blur-[130px]"
        />
        <Section className="relative pt-32 pb-10 sm:pt-40 sm:pb-14">
          <div className="flex max-w-3xl flex-col items-start gap-6">
            <span data-hero-el style={{ animationDelay: '0.05s' }}>
              <Eyebrow>{t.eyebrow}</Eyebrow>
            </span>
            <h1
              data-hero-title
              className="text-[clamp(32px,6vw,52px)] font-extrabold leading-[1.05] tracking-[-0.025em] text-ink"
            >
              {t.heading}
            </h1>
            <p
              data-hero-el
              style={{ animationDelay: '0.18s' }}
              className="max-w-[62ch] text-[17px] leading-relaxed text-muted"
            >
              {t.lede}
            </p>
          </div>
        </Section>
      </div>

      <Section className="pb-block-lg">
        <div className="grid items-start gap-10 lg:grid-cols-[3fr_2fr]">
          <div className="order-2 lg:order-1">
            <Suspense fallback={<p className="text-sm text-muted">{t.checking}</p>}>
              <PartnerTokenGate locale={locale === 'en' ? 'en' : 'nl'} />
            </Suspense>
          </div>

          {/* No data-reveal: the engine's animator leaves those at opacity 0
              until it scroll-reveals them, and this column IS the pitch. Same
              reasoning as the /check layout, which drops the .anim class
              wholesale so nothing on a conversion page waits for GSAP. */}
          <aside className="order-1 flex flex-col gap-4 lg:order-2">
            <h2 className="text-lg font-bold tracking-[-0.01em] text-ink">{t.asideTitle}</h2>
            <p className="text-sm leading-relaxed text-muted">{commercial.base}</p>
            <ul className="flex flex-col divide-y divide-hair rounded-xl border border-hair bg-card">
              {commercial.rungs.map((row) => (
                <li key={row.id} className="flex items-baseline gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 text-ink">
                    {row.title}
                    {row.detail && <span className="mt-0.5 block text-muted">{row.detail}</span>}
                  </span>
                  {row.kind !== 'base' && (
                    <span className="flex-none text-[10.5px] font-bold uppercase tracking-wider text-muted">
                      {commercial.kindLabel[row.kind]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-hair bg-card p-3.5 text-sm leading-relaxed text-muted">
              <p className="font-bold text-ink">{buildReferral.title}</p>
              <p className="mt-1">{buildReferral.body}</p>
            </div>
            <p className="text-sm leading-relaxed text-muted">{commercial.caveat}</p>
            <p className="text-sm leading-relaxed text-muted">{commercial.asideFigma}</p>
          </aside>
        </div>
      </Section>
    </>
  )
}
