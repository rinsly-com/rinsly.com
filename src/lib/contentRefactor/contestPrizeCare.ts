/**
 * Contest prize: "12 maanden Managed" becomes "12 maanden Care" (Yaron, 9 Dec
 * 2026 12:15 via Management: "Change it to 12 months of Care"). Wording GO from
 * Lawyer · Legal, 9 Dec 2026 12:19 Europe/Amsterdam: name swaps OK, the prize
 * contents paragraph (actievoorwaarden NL / EN) replaced verbatim, and "de dan
 * geldende lijstprijs van het pakket Care" / "the then-current list price of
 * the Care plan". The contest opens 12 Jan 2027 09:00; every contest page and
 * the seed copy must carry this before then.
 *
 * The same swaps are applied to scripts/seed-contest-copy.ts in the same
 * change (tests/unit/contestPrizeCare.unit.spec.ts keeps them in step).
 * Migration 20261209_130000_contest_prize_care writes the published contest
 * pages as new drafts on accp. Nothing is published.
 */
import type { Payload, PayloadRequest } from 'payload'

import type { Locale } from './pages'
import {
  type Direction,
  type PagePlan,
  type Swap,
  applySwaps,
  runGuardedPageEdits,
} from './textSwaps'

export const CONTEST_PRIZE_SWAPS: Record<
  'prijsvraag' | 'prijsvraag-actievoorwaarden',
  Record<Locale, readonly Swap[]>
> = {
  prijsvraag: {
    nl: [
      { from: '12 maanden het Managed-pakket', to: '12 maanden het Care-pakket', count: 3 },
      {
        from: 'Het Managed-abonnement eindigt dan van rechtswege',
        to: 'Het Care-abonnement eindigt dan van rechtswege',
        count: 1,
      },
      {
        from: 'de dan geldende lijstprijs, en hoe u kunt voortzetten',
        to: 'de dan geldende lijstprijs van het pakket Care, en hoe u kunt voortzetten',
        count: 2,
      },
    ],
    en: [
      { from: '12 months of the Managed plan', to: '12 months of the Care plan', count: 3 },
      {
        from: 'The Managed subscription then ends by operation of law',
        to: 'The Care subscription then ends by operation of law',
        count: 1,
      },
      {
        from: 'the then-current list price, and how to continue or stop',
        to: 'the then-current list price of the Care plan, and how to continue or stop',
        count: 2,
      },
    ],
  },
  'prijsvraag-actievoorwaarden': {
    nl: [
      {
        from: '12 maanden het pakket Managed van Rinsly',
        to: '12 maanden het pakket Care van Rinsly',
        count: 1,
      },
      {
        from: 'Het abonnement Managed omvat, volgens het dan geldende pakket, in ieder geval: hosting, CMS- en beveiligingsupdates, 1 uur wijzigingen per maand, en de pakketlimieten (in het huidige rekenvoorbeeld: 25 GB media, 1 GB database en 5 miljoen requests). Niet-gebruikte inbegrepen uren vervallen aan het einde van de maand. Meerwerk buiten het pakket en verbruik boven de limieten worden gerekend tegen de dan geldende normale tarieven. De actievoorwaarden beschrijven de prijs.',
        to: 'Het abonnement Care omvat, volgens het dan geldende pakket Care, in ieder geval: hosting, monitoring, updates, doorlopend puntherstel van de database (Cloudflare D1 Time Travel), een nachtelijke mediaback-up en ticketondersteuning, met de pakketlimieten van Care (in het huidige rekenvoorbeeld: 5 GB media, 250 MB database en 1 miljoen requests per maand). Wijzigingen door Rinsly zijn niet inbegrepen; die worden als meerwerk gerekend tegen de dan geldende normale tarieven. Verbruik boven de limieten wordt eveneens gerekend tegen de dan geldende normale tarieven.',
        count: 1,
      },
      { from: 'de 12 maanden Managed geldt', to: 'de 12 maanden Care geldt', count: 1 },
      {
        from: 'Het Managed-abonnement dat bij de prijs hoort',
        to: 'Het Care-abonnement dat bij de prijs hoort',
        count: 1,
      },
      {
        from: 'de dan geldende lijstprijs, en hoe u kunt voortzetten',
        to: 'de dan geldende lijstprijs van het pakket Care, en hoe u kunt voortzetten',
        count: 1,
      },
    ],
    en: [
      {
        from: '12 months of Rinsly’s Managed plan',
        to: '12 months of Rinsly’s Care plan',
        count: 1,
      },
      {
        from: 'The Managed plan includes, according to the then-current package, at least: hosting, CMS and security updates, 1 hour of changes per month, and the package limits (in the current worked example: 25 GB of media, 1 GB database and 5 million requests). Unused included hours expire at the end of the month. Additional work outside the plan, and usage above the limits, is charged at the then-current normal rates. The contest terms describe the prize.',
        to: 'The Care plan includes, according to the then-current Care package, at least: hosting, monitoring, updates, continuous point-in-time database restore (Cloudflare D1 Time Travel), a nightly media backup and ticket support, with the Care package limits (in the current worked example: 5 GB of media, 250 MB database and 1 million requests a month). Changes by Rinsly are not included; they are charged as additional work at the then-current normal rates. Usage above the limits is also charged at the then-current normal rates.',
        count: 1,
      },
      {
        from: 'the 12 months of Managed, the prize',
        to: 'the 12 months of Care, the prize',
        count: 1,
      },
      {
        from: 'The Managed subscription that comes with the prize',
        to: 'The Care subscription that comes with the prize',
        count: 1,
      },
      {
        from: 'the then-current list price, and how you can continue or stop',
        to: 'the then-current list price of the Care plan, and how you can continue or stop',
        count: 1,
      },
    ],
  },
}

export const CONTEST_PRIZE_PLANS: readonly PagePlan[] = (
  ['prijsvraag', 'prijsvraag-actievoorwaarden'] as const
).flatMap((slug) =>
  (['nl', 'en'] as const).map(
    (locale) =>
      ({
        slug,
        locale,
        edit: (doc, direction, log) =>
          applySwaps(doc, CONTEST_PRIZE_SWAPS[slug][locale], direction, log, `${slug}.${locale}`),
      }) satisfies PagePlan,
  ),
)

export function runContestPrizeCare(args: {
  payload: Payload
  req?: PayloadRequest
  direction: Direction
}) {
  return runGuardedPageEdits({ ...args, tag: 'contest-prize-care', plans: CONTEST_PRIZE_PLANS })
}
