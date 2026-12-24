/**
 * Partner revenue-share ladder for the public site.
 *
 * Two models live here on purpose, until Ledger moves too:
 *
 *  1. **v3.3 (current, terms v3.3 art. 5, Yaron 27 Nov 2026)**: `LADDER_V33`
 *     and `partnerRateV33`. Basis 10% for every attributed, paying site;
 *     Eerste lijn +10% and Verkoop +10% while that rung applies; Volume +5%
 *     from five paying attributed end clients; maximum 35%. Base = recurring
 *     subscription revenue excl. VAT that Rinsly actually received per paid
 *     invoice; build fees and extra work fall outside the share. The public calculator
 *     on /partnerprogramma uses this model.
 *
 *     The invite-only /partner form asks for the two choice rungs (Eerste lijn,
 *     Verkoop), stored as `eersteLijn` / `verkoop` on PartnerAanvragen.
 *
 *  2. **Legacy (summary of Aug 2026)**: base 0%, choices +10/+5/+5, measured
 *     revenue levels. No page shows it any more. It stays only because
 *     Ledger's src/types.ts (DUTY_PCT), src/domain/tenantRate.ts and the
 *     contract generator still compute it, and the /pending pull still carries
 *     the old exclusiviteit / relatiebeheer / marketing answers for Ledger
 *     (see legacyDutiesFromV33). TODO(ledger-v33): remove with them.
 */
import { PARTNER } from './contentRefactor/copy'

export const LADDER_V33 = {
  basePct: 10,
  firstLinePct: 10,
  salesPct: 10,
  volumePct: 5,
  /** Volume counts from this many paying attributed end clients (art. 6.4). */
  volumeMinClients: 5,
  maxPct: 35,
} as const

export type RungsV33 = { firstLine: boolean; sales: boolean }

export type RateV33 = { base: number; firstLine: number; sales: number; volume: number; total: number }

/** The v3.3 share for a partner with `payingClients` attributed, paying end clients. */
export function partnerRateV33(rungs: RungsV33, payingClients: number): RateV33 {
  const base = payingClients > 0 ? LADDER_V33.basePct : 0
  const firstLine = rungs.firstLine && base ? LADDER_V33.firstLinePct : 0
  const sales = rungs.sales && base ? LADDER_V33.salesPct : 0
  const volume = payingClients >= LADDER_V33.volumeMinClients ? LADDER_V33.volumePct : 0
  return { base, firstLine, sales, volume, total: Math.min(base + firstLine + sales + volume, LADDER_V33.maxPct) }
}

/** The two rungs a studio chooses on the /partner form (the others are base or measured). */
export type FormRungFieldV33 = 'eersteLijn' | 'verkoop'
export type FormRungV33 = { id: 'base' | 'firstLine' | 'sales' | 'volume'; kind: 'base' | LadderKind; title: string; detail?: string; field?: FormRungFieldV33 }

/** /partner form and aside copy for v3.3. Every string is the cleared text in contentRefactor/copy.ts (PA-05, PA-06). */
export function partnerFormCopyV33(locale: LadderLocale) {
  const l = locale
  const rungs: FormRungV33[] = [
    { id: 'base', kind: 'base', title: PARTNER.rungBase[l] },
    { id: 'firstLine', kind: 'choice', title: PARTNER.rungFirstLine[l], field: 'eersteLijn' },
    { id: 'sales', kind: 'choice', title: PARTNER.rungSales[l], field: 'verkoop' },
    { id: 'volume', kind: 'measured', title: PARTNER.rungVolume[l], detail: PARTNER.rungVolumeText[l] },
  ]
  return {
    intro: PARTNER.ladderIntro[l],
    base: PARTNER.base[l],
    caveat: PARTNER.caveat[l],
    /** Unchanged from the existing /partner page. */
    asideFigma: partnerProgrammeCopy(l).asideFigma,
    kindLabel: l === 'nl' ? { choice: 'Keuze', measured: 'Gemeten' } : { choice: 'Choice', measured: 'Measured' },
    rungs,
  }
}

/** The rate a new partner starts on: base plus the chosen rungs (volume is measured later). */
export function formRatePctV33(choice: { eersteLijn: boolean; verkoop: boolean }): number {
  return partnerRateV33({ firstLine: choice.eersteLijn, sales: choice.verkoop }, 1).total
}

/**
 * The old duty answers derived from the v3.3 choice, so Ledger's current
 * partnerApplications.ts (which reads exclusiviteit / relatiebeheer /
 * marketing from /api/partner-aanvraag/pending) keeps working until Ledger
 * reads eersteLijn / verkoop itself.
 *
 *  - eersteLijn → relatiebeheer: the old rung was "Relation & first-line
 *    support", the same work.
 *  - verkoop → marketing: the old rung for bringing in clients.
 *  - exclusiviteit → false: v3.3 has no exclusivity rung.
 *
 * These are answers, not rates: Ledger's old 10/5/5 arithmetic on them is not
 * the v3.3 share, and no v3.3 payout runs before Ledger has switched.
 * TODO(ledger-v33): drop this and the three old columns from new rows once
 * Ledger reads eersteLijn / verkoop (board: partner-form-v33-legacy-fields).
 */
export function legacyDutiesFromV33(choice: { eersteLijn: boolean; verkoop: boolean }) {
  return { exclusiviteit: false, relatiebeheer: choice.eersteLijn, marketing: choice.verkoop }
}

// ---------------------------------------------------------------------------
// Legacy model (Ledger compatibility only; see the header comment)
// ---------------------------------------------------------------------------

export type LadderLocale = 'nl' | 'en'
export type LadderKind = 'choice' | 'measured'
export type ChoiceField = 'exclusiviteit' | 'relatiebeheer' | 'marketing'

export type LadderRung = {
  id: 'exclusive' | 'relation' | 'marketing' | 'volume-1000' | 'volume-5000' | 'volume-25000'
  pct: number
  kind: LadderKind
  title: string
  detail: string
  field?: ChoiceField
}

export type ProseBlock = { p: string } | { ul: string[] }

/** A partner who carries no responsibilities earns nothing. */
export const PARTNER_BASE_PCT = 0

/** Choices plus the three cumulative volume levels. */
export const PARTNER_MAX_PCT = 35

export const DUTY_PCT = {
  exclusive: 10,
  relation: 5,
  marketing: 5,
} as const

/** Each measured level adds this many points. Levels stack. */
export const VOLUME_STEP_PCT = 5

/**
 * Monthly recurring subscription revenue, ex VAT, above which a level opens.
 * Exclusive: a portfolio sitting on the number has not reached that level.
 */
export const VOLUME_THRESHOLDS_EUR = [1_000, 5_000, 25_000] as const

/** Worked example from the summary: a 20% partner's share of a Care subscription. */
export const EXAMPLE_PARTNER_PCT = 20
/** Pricelist v2 (Yaron, 9 Dec 2026): the worked example is Care at €39,95 a month. */
export const EXAMPLE_PLAN_NAME = 'Care'
export const EXAMPLE_PLAN_MONTHLY_CENTS = 3995
/** 3995 × 80% = 3196 cents: no rounding in the 20% case. */
export const EXAMPLE_RINSLY_KEEPS_CENTS = 3196
const exampleEuro = (cents: number, nl: boolean) => `${Math.floor(cents / 100)}${nl ? ',' : '.'}${String(cents % 100).padStart(2, '0')}`

const euroGroup = (amount: number) => amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** How many volume levels a monthly portfolio (ex VAT) has passed. */
export function volumeLevels(monthlyExVat: number): number {
  return VOLUME_THRESHOLDS_EUR.filter((threshold) => monthlyExVat > threshold).length
}

export function partnerRatePct(
  duties: { exclusive: boolean; relation: boolean; marketing: boolean },
  monthlyExVat: number,
): number {
  const fromDuties =
    (duties.exclusive ? DUTY_PCT.exclusive : 0) +
    (duties.relation ? DUTY_PCT.relation : 0) +
    (duties.marketing ? DUTY_PCT.marketing : 0)
  const fromVolume = volumeLevels(monthlyExVat) * VOLUME_STEP_PCT
  return Math.min(fromDuties + fromVolume, PARTNER_MAX_PCT)
}

const rungs = (locale: LadderLocale): LadderRung[] => {
  const nl = locale === 'nl'
  const [first, second, third] = VOLUME_THRESHOLDS_EUR
  const money = (amount: number) => `€${euroGroup(amount)}`
  const volume = (amount: number, id: LadderRung['id']): LadderRung => ({
    id,
    pct: VOLUME_STEP_PCT,
    kind: 'measured',
    title: nl ? `Portfolio boven ${money(amount)} per maand` : `Portfolio above ${money(amount)} a month`,
    detail: nl
      ? `Doorlopende abonnementsomzet boven ${money(amount)} per maand.`
      : `Recurring subscription revenue above ${money(amount)} a month.`,
  })

  return [
    {
      id: 'exclusive',
      pct: DUTY_PCT.exclusive,
      kind: 'choice',
      field: 'exclusiviteit',
      title: nl ? 'Exclusiviteit' : 'Exclusivity',
      detail: nl
        ? 'Nieuw klantwerk en updates gaan naar Rinsly. Klanten die al elders gehost worden, blijven daar. Een grote update (herbouw, migratie, redesign, substantiële uitbreiding) leidt tot een gesprek over migratie.'
        : 'New client work and updates go to Rinsly. Clients already hosted elsewhere stay where they are. A big update (rebuild, migration, redesign, substantial expansion) triggers a migration conversation.',
    },
    {
      id: 'relation',
      pct: DUTY_PCT.relation,
      kind: 'choice',
      field: 'relatiebeheer',
      title: nl ? 'Relatiebeheer' : 'Relationship management',
      detail: nl
        ? 'De partner is de eerste lijn. De klant belt de partner; de partner maakt een ticket. Rinsly heeft geen direct contact met de klant.'
        : 'The partner is the first line. The client calls the partner; the partner files a ticket. Rinsly does no direct client contact.',
    },
    {
      id: 'marketing',
      pct: DUTY_PCT.marketing,
      kind: 'choice',
      field: 'marketing',
      title: 'Marketing',
      detail: nl
        ? 'De partner noemt en verkoopt Rinsly als hostingpartner.'
        : 'The partner names and sells Rinsly as their hosting partner.',
    },
    volume(first, 'volume-1000'),
    volume(second, 'volume-5000'),
    volume(third, 'volume-25000'),
  ]
}

export type PartnerProgrammeCopy = {
  hero: { eyebrow: string; title: string; intro: string }
  ladder: {
    eyebrow: string
    title: string
    intro: string
    kindLabel: Record<LadderKind, string>
    rungs: LadderRung[]
  }
  rules: { eyebrow: string; title: string; paragraphs: string[] }
  invoicing: { eyebrow: string; title: string; blocks: ProseBlock[] }
  calculatorFootnote: string
  formIntro: string
  formZero: string
  asideBase: string
  asideCumulative: string
  asideFigma: string
}

export function partnerProgrammeCopy(locale: LadderLocale): PartnerProgrammeCopy {
  const nl = locale === 'nl'
  const ladderRungs = rungs(locale)
  const [first, second, third] = VOLUME_THRESHOLDS_EUR
  const money = (amount: number) => `€${euroGroup(amount)}`

  const formIntro = nl
    ? `De basis is ${PARTNER_BASE_PCT}%. Het aandeel wordt niet per partner onderhandeld. De keuzes zijn exclusiviteit +${DUTY_PCT.exclusive}%, relatiebeheer +${DUTY_PCT.relation}% en marketing +${DUTY_PCT.marketing}%. De omzetniveaus zijn cumulatief, elk +${VOLUME_STEP_PCT}%: portfolio boven ${money(first)}, boven ${money(second)} en boven ${money(third)} per maand. De ladder eindigt op ${PARTNER_MAX_PCT}% van de doorlopende abonnementsomzet exclusief btw, per betaalde factuur. Eenmalige bouwkosten en meerwerk vallen buiten het aandeel.`
    : `The base is ${PARTNER_BASE_PCT}%. The share is not negotiated per partner. The choices are exclusivity +${DUTY_PCT.exclusive}%, relationship management +${DUTY_PCT.relation}% and marketing +${DUTY_PCT.marketing}%. The volume levels are cumulative, each +${VOLUME_STEP_PCT}%: portfolio above ${money(first)}, above ${money(second)} and above ${money(third)} a month. The ladder tops out at ${PARTNER_MAX_PCT}% of the recurring subscription revenue excluding VAT, per settled invoice. One-off build fees and meerwerk fall outside the share.`

  const asideBase = nl
    ? `De basis is ${PARTNER_BASE_PCT}%. Dat is bewust: het percentage betaalt voor werk dat elke maand doorgaat, niet voor een introductie die één keer gedaan wordt.`
    : `The base is ${PARTNER_BASE_PCT}%. That is deliberate: the percentage pays for work that continues every month, not for an introduction made once.`

  const asideCumulative = nl
    ? `De omzetniveaus zijn cumulatief, elk +${VOLUME_STEP_PCT}%. De ladder eindigt op ${PARTNER_MAX_PCT}% van de doorlopende abonnementsomzet exclusief btw, per betaalde factuur. Eenmalige bouwkosten en meerwerk vallen erbuiten.`
    : `The volume levels are cumulative, each +${VOLUME_STEP_PCT}%. The ladder tops out at ${PARTNER_MAX_PCT}% of the recurring subscription revenue excluding VAT, per settled invoice. One-off build fees and meerwerk fall outside the share.`

  const asideFigma = nl
    ? 'Partners leveren een design system aan; de tool is aan jullie. Dat verandert het percentage niet.'
    : 'Partners deliver a design system; the tool is up to you. It does not change the percentage.'

  const example = nl
    ? `Een partner op ${EXAMPLE_PARTNER_PCT}% krijgt ${EXAMPLE_PARTNER_PCT}% terug. Rinsly houdt €${exampleEuro(EXAMPLE_RINSLY_KEEPS_CENTS, true)} over van een ${EXAMPLE_PLAN_NAME}-abonnement van €${exampleEuro(EXAMPLE_PLAN_MONTHLY_CENTS, true)}. Er is geen aparte groothandelsprijslijst.`
    : `A ${EXAMPLE_PARTNER_PCT}% partner receives ${EXAMPLE_PARTNER_PCT}% back. Rinsly keeps €${exampleEuro(EXAMPLE_RINSLY_KEEPS_CENTS, false)} of a €${exampleEuro(EXAMPLE_PLAN_MONTHLY_CENTS, false)} ${EXAMPLE_PLAN_NAME} subscription. There is no separate wholesale price list.`

  return {
    hero: nl
      ? {
          eyebrow: 'Partnerprogramma',
          title: 'Jullie ontwerp, wij draaien de site.',
          intro: `Doorverkoop en eigen branding zijn toegestaan. Rinsly factureert de eindklant tegen de lijstprijs en betaalt jouw aandeel uit zodra die factuur betaald is. Rinsly noem je zoals je Cloudflare noemt: hosting bij Rinsly. Het percentage loopt van ${PARTNER_BASE_PCT}% tot ${PARTNER_MAX_PCT}% van de doorlopende abonnementsomzet exclusief btw, per betaalde factuur.`,
        }
      : {
          eyebrow: 'Partner programme',
          title: 'Your design, we run the site.',
          intro: `Reselling and your own branding are allowed. Rinsly invoices the end client at list and pays your share once that invoice is settled. You may name Rinsly the way anyone names Cloudflare: hosting at Rinsly. The percentage runs from ${PARTNER_BASE_PCT}% to ${PARTNER_MAX_PCT}% of the recurring subscription revenue excluding VAT, per settled invoice.`,
        },
    ladder: {
      eyebrow: nl ? 'Omzetaandeel' : 'Revenue share',
      title: nl
        ? `De ladder, van ${PARTNER_BASE_PCT}% tot ${PARTNER_MAX_PCT}%`
        : `The ladder, from ${PARTNER_BASE_PCT}% to ${PARTNER_MAX_PCT}%`,
      intro: nl
        ? `Het aandeel wordt niet per partner onderhandeld: het is opgebouwd uit deze vaste ladder. De basis is ${PARTNER_BASE_PCT}%. De omzetniveaus zijn cumulatief, dus de ladder eindigt op ${PARTNER_MAX_PCT}%.`
        : `The share is not negotiated per partner: it is composed from this fixed ladder. The base is ${PARTNER_BASE_PCT}%. The volume levels are cumulative, so the ladder tops out at ${PARTNER_MAX_PCT}%.`,
      kindLabel: nl
        ? { choice: 'Keuze', measured: 'Gemeten' }
        : { choice: 'Choice', measured: 'Measured' },
      rungs: ladderRungs,
    },
    rules: {
      eyebrow: nl ? 'De basis' : 'The base',
      title: nl
        ? 'Doorlopende abonnementsomzet, per betaalde factuur'
        : 'Recurring subscription revenue, per settled invoice',
      paragraphs: nl
        ? [
            `De basis is ${PARTNER_BASE_PCT}%. Een partner die geen verantwoordelijkheden draagt, verdient niets. Dat is bewust: het percentage betaalt voor werk dat elke maand doorgaat, niet voor een introductie die één keer gedaan wordt. Het wordt daarom per factuur betaald: elke factuur die de klant betaalt, zolang die klant blijft en de partner de plicht draagt.`,
            'De basis is de doorlopende abonnementsomzet exclusief btw, per factuur die betaald is. Eenmalige bouwkosten en meerwerk vallen buiten het aandeel.',
            'Gemeten per maand op actieve abonnementen. Een jaarplan telt als een twaalfde. Een niveau dat bereikt is, geldt meteen. Een niveau gaat pas verloren na twee metingen achter elkaar onder de drempel: één maand respijt.',
            asideFigma,
          ]
        : [
            `The base is ${PARTNER_BASE_PCT}%. A partner who carries no responsibilities earns nothing. That is deliberate: the percentage pays for work that continues every month, not for an introduction made once. It is therefore paid per invoice: every invoice the client settles, for as long as they stay and the partner carries the duty.`,
            'The base is the recurring subscription revenue excluding VAT, per invoice settled. One-off build fees and meerwerk fall outside the share.',
            'Measured monthly on active subscriptions. A yearly plan counts as a twelfth. A level reached applies at once. A level is lost only after two consecutive measurements below the threshold: one grace month.',
            asideFigma,
          ],
    },
    invoicing: {
      eyebrow: nl ? 'Facturatie' : 'Invoicing',
      title: nl ? 'Rinsly factureert de klant' : 'Rinsly invoices the client',
      blocks: nl
        ? [
            {
              p: 'Rinsly factureert de eindklant altijd zelf. De eindklant sluit de overeenkomst met Rinsly. Daarop staan de voorwaarden, de verwerkersovereenkomst en de afspraken over de gegevens, de website en de broncode bij beëindiging (art. 10 algemene voorwaarden). Een SLA alleen bij Op maat, en alleen als die is overeengekomen.',
            },
            {
              ul: [
                '**Rinsly factureert.** Rinsly factureert de eindklant tegen de lijstprijs. De partner factureert niets. Het percentage komt als commissie, zodra de klant betaald heeft, op het factuurritme van die klant. De prijs van de klant is de lijstprijs, vastgesteld door Rinsly. Het betalingsrisico ligt bij Rinsly.',
              ],
            },
            { p: example },
            {
              ul: [
                'De ladder wordt gemeten op de lijstprijs.',
              ],
            },
            {
              p: 'Uitbetaling volgt het geld van de klant. Commissie ontstaat als de factuur van de klant betaald is, niet als die verstuurd is: Rinsly schiet niet voor. Uitbetaling gaat op het factuurritme van die klant. Een klant per maand betekent een uitbetaling per maand. Een klant die een jaar vooruit betaalt, keert het jaar in één keer uit. Per partner per periode opgeteld: elf maandklanten geven één afrekening, niet elf.',
            },
            {
              p: 'Doorverkoop en eigen branding zijn toegestaan. Rinsly noem je zoals iemand Cloudflare noemt: hosting bij Rinsly.',
            },
            {
              p: 'Wat niet meebeweegt is de overeenkomst. De eindklant contracteert met Rinsly. Een partner kan een klant teruggeven zonder dat de klant iets verliest: dezelfde site, dezelfde voorwaarden, dezelfde prijs. Rinsly neemt dan de supportlijn over; de facturatie blijft bij Rinsly, zoals daarvoor. Rinsly verliest een klant niet omdat een partner vertrekt.',
            },
          ]
        : [
            {
              p: 'Rinsly always invoices the end client directly. The end client’s agreement is with Rinsly. It carries the terms, the processor agreement and the arrangements for the data, the website and the source code on termination (art. 10 general terms). An SLA only on the Custom plan, and only if one is agreed.',
            },
            {
              ul: [
                '**Rinsly invoices.** Rinsly invoices the end client at list. The partner invoices nothing. The percentage arrives as a commission, once the client has paid, on that client’s billing interval. The client’s price is list, set by Rinsly. The payment risk is Rinsly’s.',
              ],
            },
            { p: example },
            {
              ul: [
                'Ladder progression is measured at list.',
              ],
            },
            {
              p: 'Payout follows the client’s money. Commission accrues when the client’s invoice is settled, not when it is issued: Rinsly never fronts a payment. It is paid on that client’s own billing interval. A monthly client means a monthly payout. A client paying a year up front pays the partner out for the year at once. Aggregated per partner per period: a partner with eleven monthly clients gets one statement, not eleven.',
            },
            {
              p: 'Reselling and own branding are allowed. A partner may name Rinsly the way anyone names Cloudflare: hosting at Rinsly.',
            },
            {
              p: 'What does not move is the agreement. The end client contracts with Rinsly. A partner can hand a client back without the client losing anything: same site, same terms, same price. Rinsly then picks up the support line; invoicing stays with Rinsly, as before. Rinsly never loses a client because a partner left.',
            },
          ],
    },
    calculatorFootnote: nl
      ? `Elk omzetniveau is +${VOLUME_STEP_PCT}% en de niveaus zijn cumulatief, dus de ladder eindigt op ${PARTNER_MAX_PCT}% van de doorlopende abonnementsomzet exclusief btw, per betaalde factuur. Eenmalige bouwkosten en meerwerk vallen erbuiten. Commissie ontstaat als de factuur betaald is, niet als die verstuurd is, en wordt uitbetaald op het factuurritme van die klant. Dit is een indicatie, geen aanbod.`
      : `Each volume level is +${VOLUME_STEP_PCT}% and the levels are cumulative, so the ladder tops out at ${PARTNER_MAX_PCT}% of the recurring subscription revenue excluding VAT, per settled invoice. One-off build fees and meerwerk fall outside the share. Commission accrues when the invoice is settled, not when it is issued, and is paid on that client’s billing interval. This is an indication, not an offer.`,
    formIntro,
    formZero: asideBase,
    asideBase,
    asideCumulative,
    asideFigma,
  }
}
