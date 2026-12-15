import type { Locale } from '@rinsly-com/site-core'
import { Eyebrow, Section } from '@rinsly-com/site-core/ui'

import { contestWindowState } from '@/lib/contestSlugs'
import { contestEntriesOpen } from '@/lib/contestWoerden'

import { ContestEnterButton } from './ContestEnterButton'
import { ContestJump } from './ContestJump'
import { ContestLens } from './ContestLens'

const CONTEST_TITLES = new Set([
  'Ouderwetste bedrijfswebsite',
  'Most old-fashioned business website',
])

type HeroBlock = {
  header?: { eyebrow?: string | null; title?: string | null; intro?: string | null } | null
}

export function isContestHero(block: HeroBlock): boolean {
  const title = block.header?.title
  return typeof title === 'string' && CONTEST_TITLES.has(title)
}

/** The opening question, then the rest of the same intro. No new words. */
function splitAsk(intro: string | null | undefined): { ask: string; rest: string } {
  const text = intro?.trim() ?? ''
  const at = text.indexOf('?')
  if (at < 0 || at > 160) return { ask: '', rest: text }
  return { ask: text.slice(0, at + 1), rest: text.slice(at + 1).trim() }
}

/** A dated page beside a current one. The hero copy already says which is which. */
function ThenAndNow() {
  return (
    <div aria-hidden className="grid grid-cols-2 items-end gap-3 sm:gap-4">
      <div className="contest-old overflow-hidden rounded-xl border-4 border-double border-ink/30 bg-card">
        <div className="flex flex-col items-center gap-2 px-3 py-4 text-center">
          <span className="block h-2.5 w-4/5 rounded-sm bg-ink/80" />
          <span className="block h-px w-full bg-ink/20" />
          <span className="block h-1.5 w-3/5 rounded-full bg-hair" />
          <span className="block h-1.5 w-2/3 rounded-full bg-hair" />
          <div className="mt-1 grid w-full grid-cols-2 gap-1.5">
            <span className="block h-8 border border-ink/20 bg-paper" />
            <span className="block h-8 border border-ink/20 bg-paper" />
          </div>
          <span className="mt-1 flex gap-0.5">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} className="block size-2.5 border border-ink/25 bg-paper" />
            ))}
          </span>
        </div>
      </div>
      <div className="contest-new overflow-hidden rounded-xl border border-accent bg-card">
        <div className="flex items-center gap-1 border-b border-hair px-2 py-1.5">
          <i className="block size-1.5 rounded-full bg-hair" />
          <i className="block size-1.5 rounded-full bg-hair" />
          <i className="block size-1.5 rounded-full bg-hair" />
        </div>
        <div className="flex flex-col gap-2 bg-paper p-3">
          <div className="flex items-center gap-1.5">
            <span className="block size-2.5 rounded-[3px] bg-accent" />
            <span className="block h-1.5 w-8 rounded-full bg-hair" />
          </div>
          <span className="block h-2.5 w-4/5 rounded-full bg-ink/90" />
          <span className="block h-1.5 w-1/2 rounded-full bg-muted/40" />
          <div className="relative h-16 overflow-hidden rounded-lg bg-gradient-to-br from-accent-soft to-accent/70">
            <span className="absolute -top-5 -right-2 block size-14 rounded-full bg-card/50" />
          </div>
          <span className="block h-3 w-14 rounded-pill bg-accent" />
        </div>
      </div>
    </div>
  )
}

export function ContestHero({ block, locale }: { block: HeroBlock; locale: Locale }) {
  const header = block.header
  const { ask, rest } = splitAsk(header?.intro)
  const enter = locale === 'en' ? 'Enter' : 'Doe mee'
  // While the entries flag is off (the same flag as the API and the dialog): K3, Lawyer closed-state list.
  const soon = locale === 'en' ? 'Opens soon' : 'Opent binnenkort'
  const closed = locale === 'en' ? 'Closed' : 'Gesloten'
  return (
    <div data-hero className="contest-dated">
      <ContestLens />
      <Section className="pt-12 pb-6 sm:pt-16">
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex max-w-xl flex-col items-start lg:col-start-1 lg:row-start-1">
            {header?.eyebrow && <Eyebrow>{header.eyebrow}</Eyebrow>}
            {header?.title && (
              <h1
                data-hero-title
                className={[
                  header.eyebrow ? 'mt-3' : '',
                  'text-[clamp(36px,5vw,56px)] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {header.title}
              </h1>
            )}
            {ask && <p className="mt-4 text-xl leading-snug font-semibold text-ink">{ask}</p>}
          </div>
          <div className="lg:col-start-2 lg:row-start-1">
            <ThenAndNow />
          </div>
          <ContestEnterButton
            entriesOpen={contestEntriesOpen()}
            labels={{ open: enter, soon, closed }}
            serverClosed={contestWindowState(new Date()) === 'closed'}
          />
          {rest && (
            <p className="text-[15px] leading-relaxed text-muted lg:col-span-2 lg:row-start-3">
              {rest}
            </p>
          )}
        </div>
        {/* Phones: ContestLens puts the style switch and its label here, in the
            page flow, so nothing floats over the text. Fixed height: no shift. */}
        <div data-contest-switch-slot className="mt-6 flex h-12 items-center gap-3 sm:hidden" />
        <ContestJump />
      </Section>
    </div>
  )
}
