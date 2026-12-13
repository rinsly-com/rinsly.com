import type { ReactNode } from 'react'

import type { BlockRenderer, Locale } from '@rinsly-com/site-core'
import { Buttons, Eyebrow, Section } from '@rinsly-com/site-core/ui'
import { Hero } from '../../../node_modules/@rinsly-com/site-core/src/components/frontend/blocks/Hero'

import { ContestHero, isContestHero } from '@/components/contest/ContestHero'

import { BrowserFrame, MiniBusinessSite } from './product/Frames'

export type HeroBlock = {
  id?: string | null
  variant?: string | null
  header?: { eyebrow?: string | null; title?: string | null; intro?: string | null } | null
  buttons?: Parameters<typeof Buttons>[0]['buttons']
  edit?: unknown
}

export type Story = 'website' | 'platform' | 'about'

const ABOUT: Record<Locale, [string, string][]> = {
  nl: [
    ['Ontwerp', 'Blijft bij de studio'],
    ['Bouw', 'Wordt de applicatie'],
    ['Hosting', 'Blijft draaien'],
  ],
  en: [
    ['Design', 'Stays with the studio'],
    ['Build', 'Becomes the application'],
    ['Hosting', 'Keeps running'],
  ],
}

/**
 * Row ids of the /platform and /over hero blocks (NL and EN). The ids are stable (the seed lock
 * never rewrites a row id), so the picture no longer depends on any copy: blanking or rewording
 * the eyebrow, title or intro, in the admin or through the content endpoint, keeps it.
 */
const STORY_BY_BLOCK_ID: Partial<Record<string, Story>> = {
  '6b087159bb5dd40a0f68b032': 'platform', // /platform NL
  '6b08715bbb5dd40a0f68b049': 'platform', // /platform EN
  '6b087189bb5dd40a0f68b0f0': 'about', // /over NL
  '6b08718bbb5dd40a0f68b0fb': 'about', // /over EN
}

/**
 * Fallback for a database that holds these two pages under other row ids (a local seed from
 * scripts/seed.ts publishes them with these eyebrows). The block id wins; nothing else depends
 * on the eyebrow.
 */
function legacyStoryOf(eyebrow: string | null | undefined): Story | null {
  if (eyebrow === 'Het platform' || eyebrow === 'The platform') return 'platform'
  if (eyebrow === 'Over Rinsly' || eyebrow === 'About Rinsly') return 'about'
  return null
}

/**
 * The text hero is shared by several pages. These three are the only ones
 * that should open with their own picture: website is the only `offset`
 * hero, and the other two are picked by their block id (STORY_BY_BLOCK_ID),
 * not by the text they publish.
 */
export function storyOf(block: HeroBlock): Story | null {
  if (block.variant === 'offset') return 'website'
  // Object.hasOwn: a block id like "constructor" or "toString" must not match Object.prototype.
  const byId = block.id && Object.hasOwn(STORY_BY_BLOCK_ID, block.id) ? STORY_BY_BLOCK_ID[block.id] : undefined
  return byId ?? legacyStoryOf(block.header?.eyebrow)
}

function Copy({
  header,
  buttons,
  locale,
  align = 'start',
}: {
  header: HeroBlock['header']
  buttons: HeroBlock['buttons']
  locale: Locale
  align?: 'start' | 'center'
}) {
  const center = align === 'center'
  return (
    <div className={center ? 'mx-auto flex max-w-2xl flex-col items-center text-center' : 'flex max-w-xl flex-col items-start'}>
      {header?.eyebrow && (
        <span data-hero-el style={{ animationDelay: '0.05s' }}>
          <Eyebrow>{header.eyebrow}</Eyebrow>
        </span>
      )}
      {header?.title && (
        <h1
          data-hero-title
          className={[
            header.eyebrow ? 'mt-3' : '',
            'text-[clamp(32px,4.4vw,46px)] font-extrabold leading-[1.06] tracking-[-0.025em] text-ink',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {header.title}
        </h1>
      )}
      {header?.intro && (
        <p
          data-hero-el
          style={{ animationDelay: '0.14s' }}
          className="mt-3 max-w-[54ch] text-[17px] leading-relaxed text-muted"
        >
          {header.intro}
        </p>
      )}
      {buttons?.length ? (
        <div data-hero-el style={{ animationDelay: '0.28s' }} className="mt-6">
          <Buttons buttons={buttons} locale={locale} className={center ? 'flex flex-wrap items-center justify-center gap-5' : undefined} />
        </div>
      ) : null}
    </div>
  )
}

function WebsiteHero({ block, locale }: { block: HeroBlock; locale: Locale }) {
  return (
    <div data-hero className="relative">
      <Section className="pt-12 pb-8 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
          <figure className="relative hidden lg:block">
            <div aria-hidden className="absolute -top-3 left-8 h-[220px] w-[78%] rounded-2xl border-2 border-dashed border-hair" />
            <BrowserFrame url="example.nl" className="relative mt-6 h-[280px]">
              <div className="h-[240px]">
                <MiniBusinessSite />
              </div>
            </BrowserFrame>
          </figure>
          <Copy header={block.header} buttons={block.buttons} locale={locale} />
          {/* Phones (< lg): a simpler frame under the copy, fixed height, no dashed back card (BD-31). */}
          <figure data-testid="hero-mobile-mockup" className="relative lg:hidden">
            <BrowserFrame url="example.nl" className="h-[268px]">
              <div className="h-[228px]">
                <MiniBusinessSite withPhone={false} />
              </div>
            </BrowserFrame>
          </figure>
        </div>
      </Section>
    </div>
  )
}

/** One shared engine, three different sites plugged into it. No words. */
function EngineFleet() {
  return (
    <div aria-hidden className="w-full">
      <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
        <SiteFrame className="h-[148px] sm:h-[176px]">
          <QuietSite />
        </SiteFrame>
        <SiteFrame live className="z-10 h-[200px] sm:h-[244px]">
          <StudioSite />
        </SiteFrame>
        <SiteFrame className="h-[132px] sm:h-[156px]">
          <ListSite />
        </SiteFrame>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <span className="mx-auto block h-5 w-px bg-hair" />
        <span className="mx-auto block h-5 w-px bg-accent" />
        <span className="mx-auto block h-5 w-px bg-hair" />
      </div>
      <div className="flex items-center gap-3 rounded-2xl bg-slate px-4 py-4 sm:px-5">
        <span className="block size-4 shrink-0 rounded-[4px] bg-accent" />
        <span className="block h-px flex-1 bg-slate-ink/35" />
        <span className="block h-px w-10 bg-slate-ink/20 sm:w-16" />
      </div>
    </div>
  )
}

function SiteFrame({
  className,
  live = false,
  children,
}: {
  className: string
  live?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={[
        'flex flex-col overflow-hidden rounded-xl border bg-card',
        live ? 'border-accent' : 'border-hair',
        className,
      ].join(' ')}
    >
      <div className="flex items-center gap-1 border-b border-hair px-2 py-1.5">
        <i className="block size-1.5 rounded-full bg-hair" />
        <i className="block size-1.5 rounded-full bg-hair" />
        <i className="block size-1.5 rounded-full bg-hair" />
        <span className="ml-1.5 block h-2 flex-1 rounded-full bg-paper" />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  )
}

function QuietSite() {
  return (
    <div className="flex h-full flex-col gap-2 bg-paper p-2.5">
      <span className="block h-2 w-2/5 rounded-full bg-ink/80" />
      <span className="block h-1.5 w-3/5 rounded-full bg-hair" />
      <span className="block h-1.5 w-1/2 rounded-full bg-hair" />
      <span className="mt-auto block h-10 rounded-md bg-accent-soft" />
    </div>
  )
}

function StudioSite() {
  return (
    <div className="flex h-full flex-col gap-2 bg-paper p-2.5">
      <div className="flex items-center gap-1.5">
        <span className="block size-2.5 rounded-[3px] bg-accent" />
        <span className="block h-1.5 w-6 rounded-full bg-hair" />
        <span className="block h-1.5 w-6 rounded-full bg-hair" />
      </div>
      <span className="block h-2.5 w-4/5 rounded-full bg-ink/90" />
      <span className="block h-2 w-1/2 rounded-full bg-ink/50" />
      <div className="relative h-14 overflow-hidden rounded-lg bg-gradient-to-br from-accent-soft to-accent/70">
        <span className="absolute -top-4 -right-2 block size-12 rounded-full bg-card/50" />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="block h-6 rounded-md border border-hair bg-card" />
        ))}
      </div>
    </div>
  )
}

function ListSite() {
  return (
    <div className="flex h-full flex-col bg-paper px-2.5 py-2">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="flex items-center gap-1.5 border-t border-hair py-1.5 first:border-t-0">
          <i className="block size-2 shrink-0 rounded-[2px] bg-accent/70" />
          <i className="block h-1.5 flex-1 rounded-full bg-hair" />
        </span>
      ))}
    </div>
  )
}

function PlatformHero({ block, locale }: { block: HeroBlock; locale: Locale }) {
  return (
    <div data-hero className="relative">
      <Section className="pt-12 pb-8 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <Copy header={block.header} buttons={block.buttons} locale={locale} />
          <EngineFleet />
        </div>
      </Section>
    </div>
  )
}

function AboutHero({ block, locale }: { block: HeroBlock; locale: Locale }) {
  const rows = ABOUT[locale]
  return (
    <div data-hero className="relative">
      <Section className="pt-12 pb-8 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <Copy header={block.header} buttons={block.buttons} locale={locale} />
          <ol className="flex flex-col">
            {rows.map(([label, line], index) => (
              <li key={label} className="flex gap-4 border-t border-hair py-4 first:border-t-0">
                <span className="w-6 text-sm font-bold tabular-nums text-accent-strong">0{index + 1}</span>
                <span className="flex flex-col">
                  <span className="text-sm font-bold text-ink">{label}</span>
                  <span className="text-sm text-muted">{line}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </Section>
    </div>
  )
}

const STORY: Record<Story, (block: HeroBlock, locale: Locale) => ReactNode> = {
  website: (block, locale) => <WebsiteHero block={block} locale={locale} />,
  platform: (block, locale) => <PlatformHero block={block} locale={locale} />,
  about: (block, locale) => <AboutHero block={block} locale={locale} />,
}

export const storyRenderers: Record<string, BlockRenderer> = {
  hero: (block, locale) => {
    const hero = block as unknown as HeroBlock
    if (isContestHero(hero)) return <ContestHero block={hero} locale={locale} />
    const story = storyOf(hero)
    if (!story) return <Hero {...(block as unknown as Parameters<typeof Hero>[0])} locale={locale} />
    return STORY[story](hero, locale)
  },
}
