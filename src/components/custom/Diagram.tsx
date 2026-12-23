import type { Locale } from '@rinsly-com/site-core'
import { Section, SectionHeading } from '@rinsly-com/site-core/ui'

/**
 * `diagram` renderer: inline SVG so the drawing follows the theme tokens,
 * stays a reviewed commit, and scrolls inside its figure instead of the page.
 * A new kind needs an option in `src/blocks/Diagram.ts` and a case here.
 */

type Kind = 'figmaToProduction' | 'oneEngineFleet' | 'invoicingRoutes'

type Props = {
  kind?: Kind | null
  eyebrow?: string | null
  title?: string | null
  caption?: string | null
  locale: Locale
}

type FigmaLabels = { a: string; aSub: string; b: string; bSub: string; c: string; cSub: string }
type FleetLabels = { engine: string; fix: string; sites: string; release: string }
type RouteLabels = {
  a: string
  b: string
  client: string
  partner: string
  rinsly: string
  list: string
  net: string
  share: string
  own: string
  agreement: string
}

const T: Record<'nl' | 'en', { figma: FigmaLabels; fleet: FleetLabels; routes: RouteLabels }> = {
  nl: {
    figma: { a: 'Ontwerp', aSub: 'jullie leveren aan', b: 'Rinsly bouwt', bSub: 'op onze gedeelde basis', c: 'Live site', cSub: 'snelle hosting · eigen beheer' },
    fleet: { engine: 'Gedeelde Rinsly-basis', fix: 'één update', sites: 'elke klantsite', release: 'één uitrol' },
    routes: {
      a: 'Rinsly factureert',
      b: 'Partner factureert',
      client: 'eindklant',
      partner: 'partner',
      rinsly: 'Rinsly',
      list: '€39,95 lijstprijs',
      net: '€31,96 (min 20%)',
      share: '€7,99 aandeel',
      own: 'eigen prijs',
      agreement: 'overeenkomst: altijd Rinsly ⟷ eindklant',
    },
  },
  en: {
    figma: { a: 'Design', aSub: 'you deliver', b: 'Rinsly builds', bSub: 'on our shared foundation', c: 'Live site', cSub: 'fast hosting · easy editing' },
    fleet: { engine: 'Shared Rinsly foundation', fix: 'one update', sites: 'every client site', release: 'one rollout' },
    routes: {
      a: 'Rinsly invoices',
      b: 'Partner invoices',
      client: 'end client',
      partner: 'partner',
      rinsly: 'Rinsly',
      list: '€39.95 list',
      net: '€31.96 (less 20%)',
      share: '€7.99 share',
      own: 'their own price',
      agreement: 'agreement: always Rinsly ⟷ end client',
    },
  },
}

/** A rounded node. `accent` marks the one Rinsly operates. */
function Node({
  x,
  y,
  w = 150,
  h = 54,
  label,
  sub,
  accent = false,
}: {
  x: number
  y: number
  w?: number
  h?: number
  label: string
  sub?: string
  accent?: boolean
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={11}
        className={accent ? 'fill-accent/10 stroke-accent' : 'fill-card stroke-hair'}
        strokeWidth={1.5}
      />
      <text
        x={x + w / 2}
        y={sub ? y + h / 2 - 3 : y + h / 2 + 4}
        textAnchor="middle"
        className={accent ? 'fill-accent text-[12.5px] font-bold' : 'fill-ink text-[12.5px] font-semibold'}
      >
        {label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 14}
          textAnchor="middle"
          className="fill-muted text-[10.5px]"
        >
          {sub}
        </text>
      )}
    </g>
  )
}

/** A horizontal arrow with an optional label above it. */
function Arrow({ x1, x2, y, label }: { x1: number; x2: number; y: number; label?: string }) {
  return (
    <g>
      <line x1={x1} y1={y} x2={x2 - 7} y2={y} className="stroke-hair" strokeWidth={1.5} />
      <path
        d={`M${x2 - 7},${y - 4} L${x2},${y} L${x2 - 7},${y + 4}`}
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {label && (
        <text x={(x1 + x2) / 2} y={y - 8} textAnchor="middle" className="fill-muted text-[10.5px]">
          {label}
        </text>
      )}
    </g>
  )
}

function FigmaToProduction({ t }: { t: FigmaLabels }) {
  return (
    <svg viewBox="0 0 640 100" role="img" aria-hidden="true" className="w-full min-w-[560px]">
      <Node x={0} y={23} label={t.a} sub={t.aSub} />
      <Arrow x1={155} x2={240} y={50} />
      <Node x={245} y={23} label={t.b} sub={t.bSub} accent />
      <Arrow x1={400} x2={485} y={50} />
      <Node x={490} y={23} label={t.c} sub={t.cSub} />
    </svg>
  )
}

function OneEngineFleet({ t }: { t: FleetLabels }) {
  const sites = [0, 1, 2, 3]
  const siteW = 128
  const gap = 42
  const totalW = sites.length * siteW + (sites.length - 1) * gap
  return (
    <svg viewBox="0 0 700 190" role="img" aria-hidden="true" className="w-full min-w-[620px]">
      {/* the engine */}
      <Node x={(700 - 300) / 2} y={0} w={300} h={54} label={t.engine} sub={t.fix} accent />
      {/* one release fans out */}
      <text x={350} y={82} textAnchor="middle" className="fill-muted text-[10.5px]">
        {t.release}
      </text>
      {sites.map((i) => {
        const cx = (700 - totalW) / 2 + i * (siteW + gap) + siteW / 2
        return (
          <g key={i}>
            <path
              d={`M350,58 C350,80 ${cx},78 ${cx},112`}
              className="fill-none stroke-hair"
              strokeWidth={1.5}
            />
            <path
              d={`M${cx - 4},105 L${cx},112 L${cx + 4},105`}
              className="fill-none stroke-hair"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )
      })}
      {sites.map((i) => (
        <Node
          key={i}
          x={(700 - totalW) / 2 + i * (siteW + gap)}
          y={114}
          w={siteW}
          h={44}
          label={`site ${i + 1}`}
        />
      ))}
      <text x={350} y={180} textAnchor="middle" className="fill-muted text-[10.5px]">
        {t.sites}
      </text>
    </svg>
  )
}

function DownArrow({ x, y1, y2, label }: { x: number; y1: number; y2: number; label: string }) {
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2 - 7} className="stroke-hair" strokeWidth={1.5} />
      <path
        d={`M${x - 4},${y2 - 7} L${x},${y2} L${x + 4},${y2 - 7}`}
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text x={x + 12} y={(y1 + y2) / 2 + 4} textAnchor="start" className="fill-muted text-[10.5px]">
        {label}
      </text>
    </g>
  )
}

function InvoicingRoutesMobile({ t }: { t: RouteLabels }) {
  return (
    <svg viewBox="0 0 300 490" role="img" aria-hidden="true" className="block w-full sm:hidden">
      <text x={0} y={14} className="fill-ink text-[11.5px] font-bold">
        A · {t.a}
      </text>
      <Node x={82} y={26} w={136} h={44} label={t.rinsly} accent />
      <path d="M112,70 C112,86 70,84 70,98" className="fill-none stroke-hair" strokeWidth={1.5} />
      <text x={70} y={111} textAnchor="middle" className="fill-muted text-[10.5px]">
        {t.list}
      </text>
      <line x1={70} y1={117} x2={70} y2={127} className="stroke-hair" strokeWidth={1.5} />
      <path
        d="M66,127 L70,134 L74,127"
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Node x={4} y={136} w={132} h={44} label={t.client} />
      <path
        d="M188,70 C188,86 230,84 230,98"
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      <text x={230} y={111} textAnchor="middle" className="fill-muted text-[10.5px]">
        {t.share}
      </text>
      <line
        x1={230}
        y1={117}
        x2={230}
        y2={127}
        className="stroke-hair"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      <path
        d="M226,127 L230,134 L234,127"
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Node x={164} y={136} w={132} h={44} label={t.partner} />

      <text x={0} y={216} className="fill-ink text-[11.5px] font-bold">
        B · {t.b}
      </text>
      <Node x={75} y={228} w={150} h={44} label={t.rinsly} accent />
      <DownArrow x={150} y1={274} y2={314} label={t.net} />
      <Node x={75} y={316} w={150} h={44} label={t.partner} />
      <DownArrow x={150} y1={362} y2={402} label={t.own} />
      <Node x={75} y={404} w={150} h={44} label={t.client} />

      <text x={0} y={478} className="fill-muted text-[10.5px] italic">
        {t.agreement}
      </text>
    </svg>
  )
}

function InvoicingRoutes({ t }: { t: RouteLabels }) {
  return (
    <>
      <InvoicingRoutesMobile t={t} />
      <svg viewBox="0 0 660 250" role="img" aria-hidden="true" className="hidden w-full min-w-[580px] sm:block">
      {/* Route A */}
      <text x={0} y={12} className="fill-ink text-[11.5px] font-bold">
        A · {t.a}
      </text>
      <Node x={0} y={24} w={130} h={46} label={t.rinsly} accent />
      <Arrow x1={135} x2={250} y={47} label={t.list} />
      <Node x={255} y={24} w={130} h={46} label={t.client} />
      <path
        d="M65,72 C65,96 470,96 470,52"
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      <path
        d="M466,59 L470,52 L474,59"
        className="fill-none stroke-hair"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Node x={405} y={24} w={130} h={46} label={t.partner} />
      <text x={470} y={106} textAnchor="middle" className="fill-muted text-[10.5px]">
        {t.share}
      </text>

      {/* Route B */}
      <text x={0} y={148} className="fill-ink text-[11.5px] font-bold">
        B · {t.b}
      </text>
      <Node x={0} y={160} w={130} h={46} label={t.rinsly} accent />
      <Arrow x1={135} x2={250} y={183} label={t.net} />
      <Node x={255} y={160} w={130} h={46} label={t.partner} />
      <Arrow x1={390} x2={505} y={183} label={t.own} />
      <Node x={510} y={160} w={130} h={46} label={t.client} />

      {/* what never moves */}
      <text x={0} y={238} className="fill-muted text-[10.5px] italic">
        {t.agreement}
      </text>
    </svg>
    </>
  )
}

export function Diagram({ kind, eyebrow, title, caption, locale }: Props) {
  const t = T[locale === 'en' ? 'en' : 'nl']

  const drawing =
    kind === 'oneEngineFleet' ? (
      <OneEngineFleet t={t.fleet} />
    ) : kind === 'invoicingRoutes' ? (
      <InvoicingRoutes t={t.routes} />
    ) : (
      <FigmaToProduction t={t.figma} />
    )

  return (
    <Section className="py-block-md">
      <SectionHeading header={{ eyebrow, title }} />
      <figure className={eyebrow || title ? 'mt-7' : undefined} data-reveal>
        {/* The drawing scrolls inside its own box rather than widening the page.
            Focusable, so keyboard users can scroll it (axe scrollable-region-focusable). */}
        <div
          role="region"
          tabIndex={0}
          aria-label={caption ?? title ?? undefined}
          className="overflow-x-auto rounded-2xl border border-hair bg-card p-6 outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-8"
        >
          {drawing}
        </div>
        {caption && (
          <figcaption className="mt-3 max-w-[70ch] text-xs leading-relaxed text-muted">
            {caption}
          </figcaption>
        )}
      </figure>
    </Section>
  )
}
