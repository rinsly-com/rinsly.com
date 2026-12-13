// @vitest-environment node
// The content-endpoint allowlist (src/contentAllowlist.ts) and the script that
// generates it (scripts/content-allowlist-ids.mjs). The endpoint is default-deny:
// these tests pin down what it may write, against the real pages schema.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// site-core only exports its content module's index; the matcher itself is the
// exact code the endpoint runs, so import that file directly.
import {
  isAllowlisted,
  parseAllowlist,
} from '../../node_modules/@rinsly-com/site-core/src/content/allowlist'
import { isWritableLeafPath } from '../../node_modules/@rinsly-com/site-core/src/content/fields'
import type { ConfigField } from '../../node_modules/@rinsly-com/site-core/src/content/fields'

import { contentAllowlist } from '@/contentAllowlist'
import {
  LEGAL_SLUGS,
  PAGE_SCALARS,
  PINNED_BLOCKS,
  PINNED_GLOBALS,
  collectGlobalPins,
  collectNichePins,
  collectPins,
  findBlock,
  parseArgs,
  pinsForBlock,
  pinsForGlobal,
  renderModule,
} from '../../scripts/content-allowlist-ids.mjs'

const root = resolve(__dirname, '../..')
const read = (file: string) => readFileSync(resolve(root, file), 'utf8')

const pagePaths = contentAllowlist.collections.pages as readonly string[]
const pinnedPaths = pagePaths.filter((path) => path.startsWith('layout.'))
const footerPaths = contentAllowlist.globals.footer as readonly string[]
const target = (path: string, slug = 'pages', kind: 'collection' | 'global' = 'collection') => ({
  kind,
  slug,
  path,
})
const allowed = (path: string, slug?: string, kind?: 'collection' | 'global') =>
  isAllowlisted(contentAllowlist, target(path, slug, kind))

/** Depth-first lookup through tabs, groups and rows. */
function findField(
  fields: readonly ConfigField[] | undefined,
  name: string,
): ConfigField | undefined {
  for (const field of fields ?? []) {
    if (field.name === name) return field
    const nested =
      findField(field.fields, name) ??
      findField(
        field.tabs?.flatMap((tab) => tab.fields ?? []),
        name,
      )
    if (nested) return nested
  }
  return undefined
}

const ROW = '[0-9a-f]{24}'
// Rows written by the 3 Dec redesign migration carry readable ids.
const V5_ROW = 'v5-20261127-(?:nl|en)-[a-z0-9-]+'
const ANY_ROW = `(?:${ROW}|${V5_ROW})`
const PINNED_PATH_RE = new RegExp(
  `^layout\\.${ANY_ROW}\\.(header\\.(title|eyebrow|intro)|text|eyebrow|title|showcase\\.badge|priceChip\\.amount|cards\\.${ROW}\\.(title|description)|items\\.${ROW}\\.title|plans\\.${V5_ROW}\\.(title|tag|tagline|price|period|priceNote)|plans\\.${V5_ROW}\\.features\\.${V5_ROW}\\.text|invoiceRows\\.${V5_ROW}\\.(label|amount)|doors\\.${V5_ROW}\\.price)$`,
)
// Niche landing pages (migration 20261213_001000): drafts with fixed readable ids, pinned by
// construction (tests/unit/nichePages.unit.spec.ts checks them against the migration's pages).
const NICHE_ROW = 'v1-20261212-(?:nl|en)-[a-z0-9-]+'
const NICHE_PATH_RE = new RegExp(
  `^layout\\.${NICHE_ROW}\\.(header\\.(eyebrow|title|intro)|buttons\\.${NICHE_ROW}\\.label|cards\\.${NICHE_ROW}\\.(title|description)|items\\.${NICHE_ROW}\\.title|text|eyebrow|title|button\\.label)$`,
)
const isNichePath = (path: string) => (path.split('.')[1] ?? '').startsWith('v1-20261212-')
const nichePinPaths = () => (collectNichePins() as { path: string }[]).map((pin) => pin.path)
const FOOTER_PATH_RE = new RegExp(`^(copyright|menuItems\\.${ROW}\\.label)$`)

describe('src/contentAllowlist.ts', () => {
  it('parses as an allowlist and loses no entry to the endpoint parser', () => {
    const parsed = parseAllowlist(contentAllowlist)
    expect(parsed).not.toBeNull()
    expect(parsed?.collections?.pages).toEqual(pagePaths)
    expect(parsed?.globals).toEqual({ footer: footerPaths })
  })

  it('covers only pages and the footer global, with SEO text plus the pinned block and row paths', () => {
    expect(Object.keys(contentAllowlist)).toEqual(['collections', 'globals'])
    expect(Object.keys(contentAllowlist.collections)).toEqual(['pages'])
    expect(Object.keys(contentAllowlist.globals)).toEqual(['footer'])
    expect(pagePaths.slice(0, 2)).toEqual(['meta.title', 'meta.description'])
    expect(pagePaths).toHaveLength(PAGE_SCALARS.length + pinnedPaths.length)
    expect(new Set(pagePaths).size).toBe(pagePaths.length)
    // Locales plus array rows (Woerden cards and FAQ questions) expand the spec.
    expect(pinnedPaths.length).toBeGreaterThan(PINNED_BLOCKS.length)
  })

  it('has no wildcard, index or env-style entry, only exact row ids', () => {
    for (const path of pinnedPaths) {
      expect(path).toMatch(isNichePath(path) ? NICHE_PATH_RE : PINNED_PATH_RE)
    }
    expect(pinnedPaths.filter(isNichePath)).toEqual(nichePinPaths())
    expect(pagePaths.some((path) => path.includes('*'))).toBe(false)
    expect(pagePaths.some((path) => /layout\.\d+\./.test(path))).toBe(false)
    for (const path of footerPaths) expect(path).toMatch(FOOTER_PATH_RE)
    expect(footerPaths.some((path) => path.includes('*') || /\.\d+\./.test(path))).toBe(false)
    expect(new Set(footerPaths).size).toBe(footerPaths.length)
    // One menu label per locale plus the shared `copyright` path.
    expect(footerPaths).toHaveLength(3)
  })

  it('does not pin legal-page blocks or any rich-text leaf', () => {
    const pages = new Set(PINNED_BLOCKS.map((spec) => spec.page))
    for (const slug of LEGAL_SLUGS) expect(pages.has(slug)).toBe(false)
    expect(pages).toEqual(
      new Set([
        'website',
        'contact',
        'partnerprogramma',
        'website-laten-maken-woerden',
        'prijzen',
        'home',
        'over',
        'platform',
      ]),
    )
    expect(PINNED_GLOBALS.map((spec) => spec.global)).toEqual(['footer', 'footer'])
    for (const spec of PINNED_GLOBALS) {
      expect(['label', 'copyright']).toContain(spec.field)
    }
    for (const spec of PINNED_BLOCKS) {
      expect(
        spec.field === 'content' || spec.field === 'body' || /\.(content|body)$/.test(spec.field),
      ).toBe(false)
    }
    for (const path of pinnedPaths) {
      expect(path.endsWith('.content') || path.endsWith('.body')).toBe(false)
    }
    const text = read('src/contentAllowlist.ts')
    expect(text).not.toMatch(/privacy|voorwaarden/i)
  })

  it('accepts exactly the listed paths', () => {
    for (const path of pagePaths) expect(allowed(path)).toBe(true)
  })

  it('rejects other fields, rows, indexes and wildcards on pages', () => {
    const id = pinnedPaths[0]?.split('.')[1] ?? ''
    const rejected = [
      'title',
      'slug',
      'layout',
      'meta',
      'meta.noindex',
      'meta.image',
      'meta.title.extra',
      `layout.${id}.header.eyebrow`,
      `layout.${id}.header`,
      `layout.${id}.content`,
      `layout.${id}.header.title.extra`,
      `layout.0.header.title`,
      `layout.0@${id}.header.title`,
      `layout.*.header.title`,
      `layout.*.text`,
      'layout.000000000000000000000000.header.title',
      'layout.ffffffffffffffffffffffff.header.title',
      `layout.${id}.header.title `,
      `layout.${id.toUpperCase()}.header.title`,
      '__proto__.title',
      'meta.token',
    ]
    for (const path of rejected) expect(allowed(path), path).toBe(false)
  })

  it('rejects rich-text and privacy/legal paths that #107 must not unlock', () => {
    const privacyNl = IDS.privacy.nl
    const privacyEn = IDS.privacy.en
    const voorwaardenNl = IDS.voorwaarden.nl
    const voorwaardenEn = IDS.voorwaarden.en
    const faqItem = pinnedPaths.find((path) => path.includes('.items.'))?.split('.') ?? []
    const accordionId = faqItem[1]
    const itemId = faqItem[3]
    const rejected = [
      `layout.${privacyNl}.content`,
      `layout.${privacyEn}.content`,
      `layout.${privacyNl}.header.title`,
      `layout.${privacyEn}.header.title`,
      `layout.${privacyNl}.header.eyebrow`,
      `layout.${voorwaardenNl}.content`,
      `layout.${voorwaardenEn}.content`,
      `layout.${voorwaardenNl}.header.title`,
      `layout.${voorwaardenEn}.header.title`,
      `layout.*.content`,
      `layout.*.items.*.body`,
    ]
    if (accordionId && itemId) {
      rejected.push(`layout.${accordionId}.items.${itemId}.body`)
      rejected.push(`layout.${accordionId}.content`)
    }
    for (const path of rejected) expect(allowed(path), path).toBe(false)
  })

  it('rejects the other partner CTA and Woerden rich-text body', () => {
    // Pins mention the check-CTA in comments; any other 24-hex CTA id is denied.
    const checkCta = pinnedPaths.find((path) => path.endsWith('.text'))
    expect(checkCta).toBeTruthy()
    const otherCta = '6b087147bb5dd40a0f68aff7' // partner closing CTA (nl), not the check button
    expect(allowed(`layout.${otherCta}.text`), 'other partner CTA').toBe(false)
    expect(allowed(`layout.${otherCta}.title`)).toBe(false)
    const woerdenRichTextNl = '6b08719cbb5dd40a0f68b116'
    const woerdenRichTextEn = '6b08719fbb5dd40a0f68b121'
    expect(allowed(`layout.${woerdenRichTextNl}.content`)).toBe(false)
    expect(allowed(`layout.${woerdenRichTextEn}.content`)).toBe(false)
    expect(allowed(`layout.${woerdenRichTextNl}.header.eyebrow`)).toBe(true)
    expect(allowed(`layout.${woerdenRichTextNl}.header.title`)).toBe(true)
    const woerdenCtaNl = '6b08719cbb5dd40a0f68b11a'
    expect(allowed(`layout.${woerdenCtaNl}.eyebrow`)).toBe(true)
    expect(allowed(`layout.${woerdenCtaNl}.title`)).toBe(true)
    expect(allowed(`layout.${woerdenCtaNl}.text`)).toBe(true)
    expect(allowed(`layout.${woerdenCtaNl}.button`)).toBe(false)
    expect(allowed(`layout.${woerdenCtaNl}.button.label`)).toBe(false)
  })

  it('rejects pricelist v2 neighbours: buttons, flags, other plans, prices, rows and index paths', () => {
    const nl = 'v5-20261127-nl-prijzen'
    const plans = `layout.${nl}-plans.plans`
    expect(allowed(`${plans}.${nl}-plan-1.price`)).toBe(true)
    expect(allowed(`${plans}.${nl}-plan-2.tag`)).toBe(true)
    expect(allowed(`${plans}.${nl}-plan-4.title`)).toBe(true)
    expect(allowed(`${plans}.${nl}-plan-1.features.${nl}-plan-1-f9.text`)).toBe(true)
    expect(allowed(`layout.${nl}-showcase.invoiceRows.${nl}-row-4.amount`)).toBe(true)
    const rejected = [
      // Buttons, links, flags and booleans on a plan card stay closed.
      `${plans}.${nl}-plan-1.button`,
      `${plans}.${nl}-plan-1.button.label`,
      `${plans}.${nl}-plan-1.button.url`,
      `${plans}.${nl}-plan-2.featured`,
      `${plans}.${nl}-plan-1.features.${nl}-plan-1-f1.included`,
      `${plans}.${nl}-plan-1.features`,
      `${plans}.${nl}-plan-1`,
      // Only plan 2 has a tag; Op maat has no price or period in v2.
      `${plans}.${nl}-plan-1.tag`,
      `${plans}.${nl}-plan-3.tag`,
      `${plans}.${nl}-plan-4.price`,
      `${plans}.${nl}-plan-4.period`,
      // Unknown rows, index paths and wildcards.
      `${plans}.${nl}-plan-5.title`,
      `${plans}.${nl}-plan-1.features.${nl}-plan-1-f10.text`,
      `${plans}.${nl}-plan-1.features.${nl}-plan-2-f1.text`,
      `${plans}.0.title`,
      `${plans}.0@${nl}-plan-1.title`,
      `${plans}.*.title`,
      `${plans}.${nl}-plan-1.features.*.text`,
      `layout.*.plans.*.price`,
      `layout.${nl}-plans.header.title`,
      `layout.${nl}-showcase.invoiceRows.${nl}-row-5.amount`,
      `layout.${nl}-showcase.title`,
      `layout.${nl}-hero.showcase.title`,
      `layout.${nl}-hero.intro`,
      `layout.${nl}-hero.buttons.0.label`,
      // Home: only the hero price chip amount and door 2's price.
      'layout.v5-20261127-nl-home-hero.priceChip.suffix',
      'layout.v5-20261127-nl-home-hero.title',
      'layout.v5-20261127-nl-home-doors.doors.v5-20261127-nl-home-door-1.price',
      'layout.v5-20261127-nl-home-doors.doors.v5-20261127-nl-home-door-2.title',
      'layout.v5-20261127-nl-home-doors.doors.1.price',
      // A plan path on another locale's block id does not exist.
      `layout.${nl}-plans.plans.v5-20261127-en-prijzen-plan-1.price`,
    ]
    for (const path of rejected) expect(allowed(path), path).toBe(false)
  })

  it('accepts exactly the footer menu label per locale and copyright, and nothing else on globals', () => {
    for (const path of footerPaths) expect(allowed(path, 'footer', 'global'), path).toBe(true)
    // A page-collection path never carries over to a global, and vice versa.
    expect(allowed('copyright')).toBe(false)
    for (const path of pagePaths) expect(allowed(path, 'footer', 'global'), path).toBe(false)
    const menu = footerPaths.find((path) => path.startsWith('menuItems.')) ?? ''
    const row = menu.split('.')[1] ?? ''
    const rejected = [
      // footer identity (P2-23) and other fields
      'kvk',
      'btw',
      'email',
      'phone',
      'address',
      'tagline',
      'logo',
      'infoLinks',
      'infoLinks.0.label',
      'copyright.extra',
      'menuItems',
      'label',
      `menuItems.${row}.url`,
      `menuItems.${row}`,
      `menuItems.${row}.label.extra`,
      'menuItems.3.label',
      'menuItems.0.label',
      'menuItems.*.label',
      `menuItems.0@${row}.label`,
      'menuItems.6b0871b9bb5dd40a0f68b134.label', // another menu row (Platform)
      'menuItems.6b0871b9bb5dd40a0f68b13a.label', // another menu row (Contact)
      'updatedAt',
      'globalType',
    ]
    for (const path of rejected) expect(allowed(path, 'footer', 'global'), path).toBe(false)
    // The header global and any other global stay closed, even for the footer's own paths.
    for (const slug of ['header', 'settings', 'config', 'pages']) {
      for (const path of footerPaths)
        expect(allowed(path, slug, 'global'), `${slug} ${path}`).toBe(false)
      expect(allowed('label', slug, 'global')).toBe(false)
    }
  })

  it('rejects every other collection and every global', () => {
    for (const slug of [
      'users',
      'media',
      'offertes',
      'check-aanvragen',
      'check-runs',
      'partner-aanvragen',
      'content-audit',
      'content-replay',
      'payload-preferences',
      'payload-kv',
    ]) {
      expect(allowed('meta.title', slug), slug).toBe(false)
    }
    for (const slug of ['header', 'footer', 'pages']) {
      expect(allowed('meta.title', slug, 'global'), slug).toBe(false)
      expect(allowed('label', slug, 'global'), slug).toBe(false)
    }
  })

  it('points at writable text leaves in the real pages schema', async () => {
    const config = await (await import('@/payload.config')).default
    const pages = config.collections.find((collection) => collection.slug === 'pages')
    expect(pages).toBeTruthy()
    const fields = pages?.fields as unknown as ConfigField[]
    for (const path of pagePaths) expect(isWritableLeafPath(fields, path), path).toBe(true)
    // The pinned heading exists on the block types the pins were generated from.
    const layout = findField(fields, 'layout')
    for (const spec of PINNED_BLOCKS as readonly BlockSpec[]) {
      const block = layout?.blocks?.find((candidate) => candidate.slug === spec.blockType)
      expect(block, spec.blockType).toBeTruthy()
      const alone: ConfigField[] = [{ name: 'layout', type: 'blocks', blocks: [block as never] }]
      const pick = (spec.pick ?? []).map((step) => `${step.rows}.rowX`).join('.')
      const leaf = spec.rows
        ? `layout.row1.${pick ? `${pick}.` : ''}${spec.rows}.row2.${spec.field}`
        : pick
          ? `layout.row1.${pick}.${spec.field}`
          : `layout.row1.${spec.field}`
      expect(isWritableLeafPath(alone, leaf), `${spec.blockType} ${spec.field}`).toBe(true)
    }
    // The footer global: its two pinned leaves are writable text in the real schema.
    const footer = config.globals.find((global) => global.slug === 'footer')
    expect(footer).toBeTruthy()
    const footerFields = footer?.fields as unknown as ConfigField[]
    for (const path of footerPaths) {
      const schemaPath = path.startsWith('menuItems.') ? 'menuItems.row1.label' : path
      expect(isWritableLeafPath(footerFields, schemaPath), path).toBe(true)
    }
    // Nested rich text is a schema-writable leaf (the walk still refuses a
    // value that is not one plain paragraph). The allowlist is what keeps
    // these paths closed until Part C; they must not be pinned.
    const accordion = layout?.blocks?.find((candidate) => candidate.slug === 'accordion')
    const richText = layout?.blocks?.find((candidate) => candidate.slug === 'richText')
    expect(
      isWritableLeafPath(
        [{ name: 'layout', type: 'blocks', blocks: [accordion as never] }],
        'layout.row1.items.row2.body',
      ),
    ).toBe(true)
    expect(
      isWritableLeafPath(
        [{ name: 'layout', type: 'blocks', blocks: [richText as never] }],
        'layout.row1.content',
      ),
    ).toBe(true)
    // Not writable even if somebody allowlisted them: non-text leaves.
    expect(isWritableLeafPath(fields, 'meta.noindex')).toBe(false)
    expect(isWritableLeafPath(fields, 'meta.image')).toBe(false)
  }, 20_000)

  it('is wired into the Payload config, and the env override is never set in the repo', () => {
    expect(read('src/payload.config.ts')).toMatch(/^\s*contentAllowlist,$/m)
    expect(read('src/payload.config.ts')).toMatch(
      /import \{ contentAllowlist \} from '\.\/contentAllowlist'/,
    )
    for (const file of ['wrangler.jsonc', 'wrangler.static.jsonc']) {
      expect(read(file).replace(/\/\/.*$/gm, ''), file).not.toContain('RINSLY_CONTENT_ALLOWLIST')
    }
    expect(read('wrangler.jsonc').replace(/\/\/.*$/gm, '')).not.toContain('RINSLY_CONTENT_ENABLED')
  })

  it('is byte-for-byte what the generator renders for its own pins (no hand edits)', () => {
    const text = read('src/contentAllowlist.ts')
    const pins = [...text.matchAll(/^\s+'(layout\.[^']+)', \/\/ (.+)$/gm)].map((match) => ({
      path: match[1],
      comment: match[2],
    }))
    expect(pins).toHaveLength(pinnedPaths.length)
    const globalPins = [
      ...text.matchAll(/^\s+'((?:copyright|menuItems\.[^']+))', \/\/ (.+)$/gm),
    ].map((match) => ({ path: match[1], comment: match[2] }))
    expect(globalPins).toHaveLength(footerPaths.length)
    expect(renderModule(pins, globalPins)).toBe(text)
  })
})

type Locale = 'nl' | 'en'
type Pin = { path: string; comment: string }
type Button = { url?: string; page?: number }
type Card = { id?: string; title: string; description: string }
type FaqItem = { id?: string; title: string; body: unknown }
type Feature = { id?: string; text: string }
type Plan = {
  id?: string
  title: string
  tag?: string
  featured?: boolean
  tagline?: string
  price?: string
  period?: string
  priceNote?: string
  button?: { label: string; url?: string }
  features?: (Feature & { included?: boolean })[]
}
type InvoiceRow = { id?: string; label: string; amount: string }
type Door = { id?: string; title: string; price?: string }
/** One pinned-block spec as the generator reads it. */
type BlockSpec = {
  page: string
  blockType: string
  field: string
  label: string
  rows?: string
  pick?: { rows: string; index: number }[]
  match?: { path: string; equals: string | number }
}
type HeroButton = { id?: string; label: string; url?: string }
type Block = {
  blockType: string
  id?: string
  header?: { eyebrow?: string; title?: string; intro?: string }
  eyebrow?: string
  title?: string
  text?: string
  button?: Button
  buttons?: HeroButton[]
  cards?: Card[]
  items?: FaqItem[]
  intro?: string
  showcase?: { title?: string; badge?: string }
  priceChip?: { amount?: string; suffix?: string }
  plans?: Plan[]
  invoiceRows?: InvoiceRow[]
  doors?: Door[]
  content?: unknown
}
type Doc = { id: number; slug: string; layout: Block[] }
type MenuItem = { id?: string; label: string; url: string }
type Footer = { copyright?: string; kvk?: string; menuItems?: MenuItem[] }
type LocaleResponse = { docs: Doc[]; globals: { footer: Footer } }
type Responses = { nl: LocaleResponse; en: LocaleResponse }

const IDS = {
  website: { nl: 'aaaaaaaaaaaaaaaaaaaa0001', en: 'aaaaaaaaaaaaaaaaaaaa0002' },
  contact: { nl: 'bbbbbbbbbbbbbbbbbbbb0001', en: 'bbbbbbbbbbbbbbbbbbbb0002' },
  checkCta: { nl: 'cccccccccccccccccccc0001', en: 'cccccccccccccccccccc0002' },
  otherCta: { nl: 'cccccccccccccccccccc0003', en: 'cccccccccccccccccccc0004' },
  woerdenHero: { nl: 'dddddddddddddddddddd0001', en: 'dddddddddddddddddddd0002' },
  woerdenServices: { nl: 'dddddddddddddddddddd0010', en: 'dddddddddddddddddddd0011' },
  woerdenCards: {
    nl: ['dddddddddddddddddddd0020', 'dddddddddddddddddddd0021', 'dddddddddddddddddddd0022'],
    en: ['dddddddddddddddddddd0023', 'dddddddddddddddddddd0024', 'dddddddddddddddddddd0025'],
  },
  woerdenFaq: { nl: 'dddddddddddddddddddd0030', en: 'dddddddddddddddddddd0031' },
  woerdenFaqItems: {
    nl: ['dddddddddddddddddddd0040', 'dddddddddddddddddddd0041'],
    en: ['dddddddddddddddddddd0042', 'dddddddddddddddddddd0043'],
  },
  woerdenRichText: { nl: 'dddddddddddddddddddd0050', en: 'dddddddddddddddddddd0051' },
  woerdenCta: { nl: 'dddddddddddddddddddd0060', en: 'dddddddddddddddddddd0061' },
  // The real accp privacy (page 2) and voorwaarden (page 3) richText block ids, not made-up ones.
  privacy: { nl: '6b0871a7bb5dd40a0f68b126', en: '6b0871a9bb5dd40a0f68b127' },
  voorwaarden: { nl: '6b0871afbb5dd40a0f68b128', en: '6b0871b0bb5dd40a0f68b129' },
}

function woerden(locale: 'nl' | 'en'): Doc {
  const cards = IDS.woerdenCards[locale].map((id, index) => ({
    id,
    title: `card ${index + 1} ${locale}`,
    description: `desc ${index + 1} ${locale}`,
  }))
  const items = IDS.woerdenFaqItems[locale].map((id, index) => ({
    id,
    title: `question ${index + 1} ${locale}`,
    body: { root: { type: 'root', children: [] } },
  }))
  return {
    id: 11,
    slug: 'website-laten-maken-woerden',
    layout: [
      {
        blockType: 'hero',
        id: IDS.woerdenHero[locale],
        header: { eyebrow: `eyebrow ${locale}`, title: `hero ${locale}`, intro: `intro ${locale}` },
      },
      {
        blockType: 'services',
        id: IDS.woerdenServices[locale],
        header: {
          eyebrow: `svc-eye ${locale}`,
          title: `svc ${locale}`,
          intro: `svc-intro ${locale}`,
        },
        cards,
      },
      {
        blockType: 'richText',
        id: IDS.woerdenRichText[locale],
        header: { eyebrow: `regio ${locale}`, title: `regio title ${locale}` },
        content: { root: { type: 'root', children: [] } },
      },
      {
        blockType: 'accordion',
        id: IDS.woerdenFaq[locale],
        header: { eyebrow: `faq-eye ${locale}`, title: `faq ${locale}` },
        items,
      },
      {
        blockType: 'cta',
        id: IDS.woerdenCta[locale],
        eyebrow: `cta-eye ${locale}`,
        title: `cta ${locale}`,
        text: `cta text ${locale}`,
      },
    ],
  }
}

/** A 24-char lowercase hex row id that differs per locale, tag and number. */
const bid = (locale: Locale, tag: string, n = 0) =>
  `${locale === 'nl' ? 'f1' : 'f2'}${tag}${n.toString(16).padStart(20, '0')}`
const rowsOf = (locale: Locale, tag: string, count: number) =>
  Array.from({ length: count }, (_, n) => bid(locale, tag, n))

/** Feature rows per v2 plan card (One-pager, Care, Growth, Op maat). */
const PLAN_FEATURES = [3, 2, 2, 2] as const
const featureId = (locale: Locale, plan: number, n: number) => bid(locale, '03', plan * 16 + n)

/** The v5 `pricingCards` block on /prijzen: four plans, only plan 2 tagged, Op maat unpriced. */
function pricingCardsBlock(locale: Locale): Block {
  return {
    blockType: 'pricingCards',
    id: bid(locale, '01'),
    header: { title: `Vier pakketten ${locale}` },
    plans: PLAN_FEATURES.map((count, plan) => ({
      id: bid(locale, '02', plan + 1),
      title: `plan ${plan + 1} ${locale}`,
      ...(plan === 1 ? { tag: `Aanbevolen ${locale}`, featured: true } : {}),
      tagline: `tagline ${plan + 1} ${locale}`,
      ...(plan < 3 ? { price: `€${plan + 1}9,95`, period: `per maand ${locale}` } : {}),
      priceNote: `note ${plan + 1} ${locale}`,
      button: { label: `button ${plan + 1}`, url: '/contact' },
      features: Array.from({ length: count }, (_, n) => ({
        id: featureId(locale, plan, n),
        text: `feature ${plan + 1}.${n + 1} ${locale}`,
        included: true,
      })),
    })),
  }
}

function faqItems(locale: Locale, tag: string, count: number): FaqItem[] {
  return rowsOf(locale, tag, count).map((id, n) => ({
    id,
    title: `q ${tag}${n} ${locale}`,
    body: { root: { type: 'root', children: [] } },
  }))
}

/** Pages Batch A reads (prijzen, platform, over, home) for one locale. */
function batchPages(locale: Locale): Doc[] {
  return [
    {
      id: 6,
      slug: 'prijzen',
      layout: [
        {
          blockType: 'productHero',
          id: bid(locale, '13'),
          eyebrow: `Prijzen eyebrow ${locale}`,
          title: `Prijzen ${locale}`,
          intro: `intro ${locale}`,
          showcase: { title: `frame ${locale}`, badge: `One-pager €19,95 ${locale}` },
        },
        pricingCardsBlock(locale),
        {
          blockType: 'productShowcase',
          id: bid(locale, '14'),
          title: `showcase ${locale}`,
          invoiceRows: rowsOf(locale, '17', 2).map((id, n) => ({
            id,
            label: `row ${n + 1} ${locale}`,
            amount: `€${n + 1}9,95`,
          })),
        },
        {
          blockType: 'accordion',
          id: bid(locale, '08'),
          header: { title: `faq ${locale}` },
          items: faqItems(locale, '06', 6),
        },
        {
          blockType: 'cta',
          id: bid(locale, '07'),
          title: `prijzen cta ${locale}`,
          text: `prijzen cta text ${locale}`,
          button: { page: 9 },
        },
      ],
    },
    {
      id: 5,
      slug: 'platform',
      layout: [
        {
          blockType: 'accordion',
          id: bid(locale, '0f'),
          header: { title: `tech ${locale}` },
          items: faqItems(locale, '10', 6),
        },
        { blockType: 'diagram', id: bid(locale, '11'), title: `diagram ${locale}` },
      ],
    },
    {
      id: 8,
      slug: 'over',
      layout: [
        {
          blockType: 'contact',
          id: bid(locale, '0e'),
          header: {
            eyebrow: `Gegevens ${locale}`,
            title: `Rinsly ${locale}`,
            intro: `over intro ${locale}`,
          },
        },
      ],
    },
    {
      id: 1,
      slug: 'home',
      layout: [
        {
          blockType: 'productHero',
          id: bid(locale, '0b'),
          title: `home ${locale}`,
          priceChip: { amount: '€19,95', suffix: `per maand ${locale}` },
        },
        {
          blockType: 'doorCards',
          id: bid(locale, '15'),
          doors: rowsOf(locale, '16', 3).map((id, n) => ({
            id,
            title: `door ${n + 1} ${locale}`,
            price: `vanaf €${n + 1}9,95`,
          })),
        },
        {
          blockType: 'cta',
          id: bid(locale, '0d', 0),
          title: 'check',
          text: 'x',
          button: { url: '/check' },
        },
        {
          blockType: 'cta',
          id: bid(locale, '0d', 1),
          title: `platform cta ${locale}`,
          text: `platform text ${locale}`,
          button: { page: 5 },
        },
        {
          blockType: 'cta',
          id: bid(locale, '0d', 2),
          title: 'contact',
          text: 'y',
          button: { page: 9 },
        },
      ],
    },
  ]
}

function footerDoc(locale: Locale): Footer {
  return {
    copyright: `(c) ${locale}`,
    kvk: '12345678',
    menuItems: rowsOf(locale, '12', 7).map((id, n) => ({
      id,
      label: `menu ${n} ${locale}`,
      url: `/${locale}/page-${n}`,
    })),
  }
}

function partner(locale: 'nl' | 'en'): Doc {
  return {
    id: 4,
    slug: 'partnerprogramma',
    layout: [
      {
        blockType: 'hero',
        id: bid(locale, '09'),
        header: { title: `partner ${locale}`, intro: `partner intro ${locale}` },
      },
      { blockType: 'revenueCalculator', id: bid(locale, '0a'), title: `calc ${locale}` },
      {
        blockType: 'cta',
        id: IDS.otherCta[locale],
        title: `closing ${locale}`,
        text: `closing text ${locale}`,
        button: { url: '/contact' },
      },
      {
        blockType: 'cta',
        id: IDS.checkCta[locale],
        title: `check ${locale}`,
        text: `check text ${locale}`,
        button: { url: '/check' },
      },
    ],
  }
}

/** A trimmed copy of what GET /api/pages?depth=0 returns, per locale. */
function response(locale: 'nl' | 'en', ids: { website: string; contact: string }): LocaleResponse {
  return {
    globals: { footer: footerDoc(locale) },
    docs: [
      ...batchPages(locale),
      {
        id: 2,
        slug: 'privacy',
        layout: [
          {
            blockType: 'richText',
            id: IDS.privacy[locale],
            header: { title: `privacy ${locale}` },
            content: { root: { type: 'root', children: [] } },
          },
        ],
      },
      {
        id: 7,
        slug: 'website',
        layout: [
          {
            blockType: 'hero',
            id: ids.website,
            header: { title: `h1 ${locale}`, intro: `website intro ${locale}` },
          },
          { blockType: 'services', id: 'b2', header: { title: 'other' } },
          { blockType: 'cta', id: bid(locale, '08', 9), title: 'w', text: `website cta ${locale}` },
        ],
      },
      {
        id: 9,
        slug: 'contact',
        layout: [
          { blockType: 'hero', id: 'c1', header: { title: 'x' } },
          { blockType: 'contact', id: ids.contact, header: { title: `form ${locale}` } },
        ],
      },
      partner(locale),
      woerden(locale),
    ],
  }
}

const fixture = (): Responses => ({
  nl: response('nl', { website: IDS.website.nl, contact: IDS.contact.nl }),
  en: response('en', { website: IDS.website.en, contact: IDS.contact.en }),
})

function pageOf(res: Responses, locale: 'nl' | 'en', slug: string): Doc {
  const doc = res[locale].docs.find((candidate) => candidate.slug === slug)
  if (!doc) throw new Error(`fixture has no ${slug}`)
  return doc
}

function blockOf(res: Responses, locale: 'nl' | 'en', slug: string, blockType: string): Block {
  const block = pageOf(res, locale, slug).layout.find(
    (candidate) => candidate.blockType === blockType,
  )
  if (!block) throw new Error(`fixture has no ${blockType} on ${slug}`)
  return block
}

function pinsOf(responses: Responses): Pin[] {
  return collectPins(responses) as Pin[]
}

function expectedFixturePaths(): string[] {
  const locales: readonly Locale[] = ['nl', 'en']
  const paths = [
    `layout.${IDS.website.nl}.header.title`,
    `layout.${IDS.website.en}.header.title`,
    `layout.${IDS.contact.nl}.header.title`,
    `layout.${IDS.contact.en}.header.title`,
    `layout.${IDS.woerdenHero.nl}.header.eyebrow`,
    `layout.${IDS.woerdenHero.en}.header.eyebrow`,
    `layout.${IDS.woerdenHero.nl}.header.title`,
    `layout.${IDS.woerdenHero.en}.header.title`,
    `layout.${IDS.woerdenHero.nl}.header.intro`,
    `layout.${IDS.woerdenHero.en}.header.intro`,
    `layout.${IDS.woerdenServices.nl}.header.eyebrow`,
    `layout.${IDS.woerdenServices.en}.header.eyebrow`,
    `layout.${IDS.woerdenServices.nl}.header.title`,
    `layout.${IDS.woerdenServices.en}.header.title`,
    `layout.${IDS.woerdenServices.nl}.header.intro`,
    `layout.${IDS.woerdenServices.en}.header.intro`,
  ]
  for (const locale of locales) {
    const blockId = IDS.woerdenServices[locale]
    for (const cardId of [...IDS.woerdenCards[locale]].sort()) {
      paths.push(`layout.${blockId}.cards.${cardId}.title`)
    }
  }
  for (const locale of locales) {
    const blockId = IDS.woerdenServices[locale]
    for (const cardId of [...IDS.woerdenCards[locale]].sort()) {
      paths.push(`layout.${blockId}.cards.${cardId}.description`)
    }
  }
  paths.push(
    `layout.${IDS.woerdenFaq.nl}.header.eyebrow`,
    `layout.${IDS.woerdenFaq.en}.header.eyebrow`,
    `layout.${IDS.woerdenFaq.nl}.header.title`,
    `layout.${IDS.woerdenFaq.en}.header.title`,
  )
  for (const locale of locales) {
    const blockId = IDS.woerdenFaq[locale]
    for (const itemId of [...IDS.woerdenFaqItems[locale]].sort()) {
      paths.push(`layout.${blockId}.items.${itemId}.title`)
    }
  }
  paths.push(
    `layout.${IDS.woerdenRichText.nl}.header.eyebrow`,
    `layout.${IDS.woerdenRichText.en}.header.eyebrow`,
    `layout.${IDS.woerdenRichText.nl}.header.title`,
    `layout.${IDS.woerdenRichText.en}.header.title`,
    `layout.${IDS.woerdenCta.nl}.eyebrow`,
    `layout.${IDS.woerdenCta.en}.eyebrow`,
    `layout.${IDS.woerdenCta.nl}.title`,
    `layout.${IDS.woerdenCta.en}.title`,
    `layout.${IDS.woerdenCta.nl}.text`,
    `layout.${IDS.woerdenCta.en}.text`,
  )
  return [...paths, ...expectedBatchAPaths(), ...nichePinPaths()]
}

/** Batch A: spec order, nl then en per spec, resolved to row ids. */
function expectedBatchAPaths(): string[] {
  const both = (build: (locale: Locale) => string): string[] => [build('nl'), build('en')]
  return [
    // P2-02 /prijzen FAQ question 6 (now at position 1), CTA title, CTA text
    ...both((l) => `layout.${bid(l, '08')}.items.${bid(l, '06', 1)}.title`),
    ...both((l) => `layout.${bid(l, '07')}.title`),
    ...both((l) => `layout.${bid(l, '07')}.text`),
    // P2-02 /website CTA text, P2-04 /website hero intro
    ...both((l) => `layout.${bid(l, '08', 9)}.text`),
    ...both((l) => `layout.${l === 'nl' ? IDS.website.nl : IDS.website.en}.header.intro`),
    // P2-16 calculator title
    ...both((l) => `layout.${bid(l, '0a')}.title`),
    // P2-10 /over data title and intro
    ...both((l) => `layout.${bid(l, '0e')}.header.title`),
    ...both((l) => `layout.${bid(l, '0e')}.header.intro`),
    // P2-11 platform FAQ question 5, P2-14 diagram title
    ...both((l) => `layout.${bid(l, '0f')}.items.${bid(l, '10', 4)}.title`),
    ...both((l) => `layout.${bid(l, '11')}.title`),
    ...expectedPricelistV2Paths(),
  ]
}

/** Pricelist v2 (B1): spec order, nl then en per spec. */
function expectedPricelistV2Paths(): string[] {
  const both = (build: (locale: Locale) => string): string[] => [build('nl'), build('en')]
  const plan = (l: Locale, index: number) =>
    `layout.${bid(l, '01')}.plans.${bid(l, '02', index + 1)}`
  const paths = [
    ...both((l) => `layout.${bid(l, '13')}.title`),
    ...both((l) => `layout.${bid(l, '13')}.showcase.badge`),
  ]
  for (const index of [0, 1, 2, 3]) paths.push(...both((l) => `${plan(l, index)}.title`))
  paths.push(...both((l) => `${plan(l, 1)}.tag`))
  for (const index of [0, 1, 2, 3]) paths.push(...both((l) => `${plan(l, index)}.tagline`))
  for (const index of [0, 1, 2]) paths.push(...both((l) => `${plan(l, index)}.price`))
  for (const index of [0, 1, 2]) paths.push(...both((l) => `${plan(l, index)}.period`))
  for (const index of [0, 1, 2, 3]) paths.push(...both((l) => `${plan(l, index)}.priceNote`))
  for (const index of [0, 1, 2, 3]) {
    for (const l of ['nl', 'en'] as const) {
      for (let n = 0; n < PLAN_FEATURES[index]; n++) {
        paths.push(`${plan(l, index)}.features.${featureId(l, index, n)}.text`)
      }
    }
  }
  for (const field of ['label', 'amount']) {
    for (const l of ['nl', 'en'] as const) {
      for (const id of rowsOf(l, '17', 2)) {
        paths.push(`layout.${bid(l, '14')}.invoiceRows.${id}.${field}`)
      }
    }
  }
  paths.push(...both((l) => `layout.${bid(l, '0b')}.priceChip.amount`))
  paths.push(...both((l) => `layout.${bid(l, '15')}.doors.${bid(l, '16', 1)}.price`))
  // BD-31: /prijzen hero eyebrow and /over data eyebrow
  paths.push(...both((l) => `layout.${bid(l, '13')}.eyebrow`))
  paths.push(...both((l) => `layout.${bid(l, '0e')}.header.eyebrow`))
  return paths
}

const expectedFooterPaths = (): string[] => [
  `menuItems.${bid('nl', '12', 3)}.label`,
  `menuItems.${bid('en', '12', 3)}.label`,
  'copyright',
]

function globalPinsOf(responses: Responses): Pin[] {
  return collectGlobalPins(responses)
}

describe('scripts/content-allowlist-ids.mjs', () => {
  it('pins the website, contact, partner check-CTA, #107 Woerden and Batch A plain-text fields in a fixed order', () => {
    expect(pinsOf(fixture()).map((pin) => pin.path)).toEqual(expectedFixturePaths())
  })

  it('pins the footer menu label and copyright by row id, merging the shared copyright across locales', () => {
    const pins = globalPinsOf(fixture())
    expect(pins.map((pin) => pin.path)).toEqual(expectedFooterPaths())
    expect(pins[0]?.comment).toBe('nl P2-06 footer menu item 4 label')
    expect(pins[2]?.comment).toBe('nl+en P2-22 footer copyright')
    // Different copyright per locale: both are kept, never merged.
    const split = fixture()
    split.en.globals.footer.copyright = 'something else'
    expect(globalPinsOf(split).map((pin) => pin.path)).toEqual([
      ...expectedFooterPaths().slice(0, 2),
      'copyright',
    ])
    expect(globalPinsOf(split).filter((pin) => pin.path === 'copyright')).toHaveLength(1)
  })

  it('stops instead of guessing when a footer row, label or the global is missing', () => {
    const noMenu = fixture()
    noMenu.nl.globals.footer.menuItems = noMenu.nl.globals.footer.menuItems?.slice(0, 3)
    expect(() => {
      collectGlobalPins(noMenu)
    }).toThrow(/menuItems\[3\]/)

    const badRow = fixture()
    const row = badRow.en.globals.footer.menuItems?.[3]
    if (row) row.id = '3'
    expect(() => {
      collectGlobalPins(badRow)
    }).toThrow(/no usable row id/)

    const emptyLabel = fixture()
    const label = emptyLabel.nl.globals.footer.menuItems?.[3]
    if (label) label.label = ' '
    expect(() => {
      collectGlobalPins(emptyLabel)
    }).toThrow(/empty or not text/)

    const emptyCopy = fixture()
    emptyCopy.en.globals.footer.copyright = ''
    expect(() => {
      collectGlobalPins(emptyCopy)
    }).toThrow(/empty or not text/)

    expect(() => {
      collectGlobalPins({ nl: {}, en: {} })
    }).toThrow(/no globals/)
    expect(() => {
      collectGlobalPins({ nl: { globals: {} }, en: { globals: {} } })
    }).toThrow(/no global "footer"/)
  })

  it('refuses a global spec for the header, an unknown global, a rich-text leaf or a bad pick', () => {
    const footer = fixture().nl.globals.footer
    const spec = { global: 'footer', field: 'copyright', label: 'x' }
    expect(pinsForGlobal(footer, spec, 'nl')).toHaveLength(1)
    expect(() => pinsForGlobal(footer, { ...spec, global: 'header' }, 'nl')).toThrow(
      /unsupported global "header"/,
    )
    expect(() => pinsForGlobal(footer, { ...spec, field: 'body' }, 'nl')).toThrow(/rich-text/)
    expect(() => pinsForGlobal(footer, { ...spec, field: 'content' }, 'nl')).toThrow(/rich-text/)
    expect(() =>
      pinsForGlobal(
        footer,
        { ...spec, pick: [{ rows: 'infoLinks', index: 0 }], field: 'label' },
        'nl',
      ),
    ).toThrow(/unsupported pick step/)
    expect(() =>
      pinsForGlobal(
        footer,
        { ...spec, pick: [{ rows: 'menuItems', index: -1 }], field: 'label' },
        'nl',
      ),
    ).toThrow(/unsupported pick step/)
    expect(PINNED_GLOBALS.every((entry) => entry.global === 'footer')).toBe(true)
  })

  it('walks pick steps by position at generation time and pins the row ids, so a reorder cannot retarget a pin', () => {
    const before = pinsOf(fixture()).map((pin) => pin.path)
    // Reordering the live rows after generation does not change what a committed path means:
    // the pin names the row id, which stays attached to the same text.
    const res = fixture()
    const cards = blockOf(res, 'nl', 'prijzen', 'pricingCards')
    const care = cards.plans?.[1]
    expect(care?.id).toBe(bid('nl', '02', 2))
    expect(before).toContain(`layout.${bid('nl', '01')}.plans.${bid('nl', '02', 2)}.tag`)
    // A pick that points past the end or at a row without an id stops the generator.
    cards.plans = cards.plans?.slice(0, 3)
    expect(() => {
      collectPins(res)
    }).toThrow(/has no plans\[3\]; refusing to pin it/)

    const noRowId = fixture()
    const accordion = blockOf(noRowId, 'en', 'platform', 'accordion')
    if (accordion.items?.[4]) delete accordion.items[4].id
    expect(() => {
      collectPins(noRowId)
    }).toThrow(/no usable row id/)

    const emptyText = fixture()
    const faq = blockOf(emptyText, 'nl', 'prijzen', 'accordion')
    if (faq.items?.[1]) faq.items[1].title = ' '
    expect(() => {
      collectPins(emptyText)
    }).toThrow(/empty or not text/)

    // Op maat (plan 4) has no price in v2; a missing priced-plan price stops the generator.
    const noPrice = fixture()
    const plan = blockOf(noPrice, 'en', 'prijzen', 'pricingCards').plans?.[2]
    if (plan) delete plan.price
    expect(() => {
      collectPins(noPrice)
    }).toThrow(/empty or not text/)

    // A tag on another plan is not pinned; only plan 2's tag is.
    const tagged = fixture()
    const first = blockOf(tagged, 'nl', 'prijzen', 'pricingCards').plans?.[0]
    if (first) first.tag = 'Nieuw'
    expect(pinsOf(tagged).some((pin) => pin.path.endsWith(`${bid('nl', '02', 1)}.tag`))).toBe(false)
  })

  it('pick then rows: pins every feature of one plan by row id, sorted, and stops on a bad row', () => {
    const pins = pinsOf(fixture()).map((pin) => pin.path)
    const planPath = `layout.${bid('nl', '01')}.plans.${bid('nl', '02', 1)}.features.`
    expect(pins.filter((path) => path.startsWith(planPath))).toEqual(
      [0, 1, 2].map((n) => `${planPath}${featureId('nl', 0, n)}.text`),
    )
    // Reversed rows give the same pins (sorted by id).
    const reversed = fixture()
    blockOf(reversed, 'nl', 'prijzen', 'pricingCards').plans?.[0]?.features?.reverse()
    expect(pinsOf(reversed).map((pin) => pin.path)).toEqual(pins)

    const noFeatures = fixture()
    const plan = blockOf(noFeatures, 'nl', 'prijzen', 'pricingCards').plans?.[3]
    if (plan) plan.features = []
    expect(() => {
      collectPins(noFeatures)
    }).toThrow(/expected features under prijzen pricingCards plans\.[0-9a-f]{24}, found 0/)

    const badFeature = fixture()
    const feature = blockOf(badFeature, 'en', 'prijzen', 'pricingCards').plans?.[1]?.features?.[0]
    if (feature) feature.id = 'not an id'
    expect(() => {
      collectPins(badFeature)
    }).toThrow(/no usable row id/)

    const emptyFeature = fixture()
    const empty = blockOf(emptyFeature, 'en', 'prijzen', 'pricingCards').plans?.[2]?.features?.[1]
    if (empty) empty.text = ''
    expect(() => {
      collectPins(emptyFeature)
    }).toThrow(/empty or not text/)
  })

  it('accepts the readable v5 migration row ids and nothing looser', () => {
    const ok = [
      'v5-20261127-nl-prijzen-plan-1',
      'v5-20261127-en-prijzen-plan-1-f9',
      'v12-20270101-en-home-door-2',
    ]
    const bad = [
      'v5-20261127-de-prijzen-plan-1',
      'V5-20261127-nl-prijzen-plan-1',
      'v5-2026112-nl-prijzen',
      'v5-20261127-nl',
      'v5-20261127-nl-',
      'v5-20261127-nl-prijzen_plan',
      'v5-20261127-nl-prijzen.plan',
      `v5-20261127-nl-${'a'.repeat(60)}`,
      'refactor-20261127-nl-prijzen-faq-dpa',
      'plans',
    ]
    for (const id of [...ok, ...bad]) {
      const res = fixture()
      blockOf(res, 'nl', 'website', 'hero').id = id
      const run = () => {
        collectPins(res)
      }
      if (ok.includes(id)) expect(run, id).not.toThrow()
      else expect(run, id).toThrow(/no usable row id/)
    }
  })

  it('is deterministic: same output however the API orders pages and blocks, and on repeat runs', () => {
    const a = fixture()
    const b = fixture()
    for (const locale of ['nl', 'en'] as const) {
      b[locale].docs.reverse()
      for (const doc of b[locale].docs) {
        doc.layout.reverse()
        for (const block of doc.layout) {
          // `rows` mode (all cards or FAQ rows of a Woerden block) sorts by row id.
          // `pick` mode (Batch A) follows the document position by design: only that
          // generation-time position is order sensitive, never the committed row-id pin.
          if (block.cards) block.cards.reverse()
          if (block.items && doc.slug === 'website-laten-maken-woerden') block.items.reverse()
        }
      }
    }
    const first = renderModule(pinsOf(a), globalPinsOf(a))
    expect(renderModule(pinsOf(b), globalPinsOf(b))).toBe(first)
    expect(renderModule(pinsOf(a), globalPinsOf(a))).toBe(first)
    expect(first.endsWith('\n')).toBe(true)
    expect(first).not.toMatch(/\d{4}-\d{2}-\d{2}|Date\(|undefined/)
  })

  it('renders a module whose entries pass the endpoint matcher and nothing else does', () => {
    const text = renderModule(pinsOf(fixture()), globalPinsOf(fixture()))
    const [pagesText = '', globalsText = ''] = text.split('globals:')
    const listed = (source: string) =>
      [...source.matchAll(/^\s+'([^']+)',/gm)].map((match) => match[1])
    const paths = listed(pagesText)
    expect(paths).toEqual(['meta.title', 'meta.description', ...expectedFixturePaths()])
    expect(listed(globalsText)).toEqual(expectedFooterPaths())
    const list = parseAllowlist({
      collections: { pages: paths },
      globals: { footer: listed(globalsText) },
    })
    expect(list).not.toBeNull()
    const ok = (path: string) => isAllowlisted(list as never, target(path))
    for (const path of paths) expect(ok(path)).toBe(true)
    const okGlobal = (path: string) =>
      isAllowlisted(list as never, target(path, 'footer', 'global'))
    for (const path of listed(globalsText)) expect(okGlobal(path)).toBe(true)
    expect(okGlobal('kvk')).toBe(false)
    expect(okGlobal('menuItems.0.label')).toBe(false)
    expect(okGlobal(`menuItems.${bid('nl', '12', 2)}.label`)).toBe(false)
    expect(ok(`layout.${bid('nl', '01')}.plans.${bid('nl', '02', 1)}.button.label`)).toBe(false)
    expect(ok(`layout.${bid('nl', '01')}.plans.${bid('nl', '02', 4)}.price`)).toBe(false)
    expect(
      ok(
        `layout.${bid('nl', '01')}.plans.${bid('nl', '02', 2)}.features.${featureId('nl', 0, 0)}.text`,
      ),
    ).toBe(false)
    expect(ok(`layout.${bid('nl', '08')}.items.${bid('nl', '06', 1)}.body`)).toBe(false)
    expect(ok(`layout.${bid('nl', '15')}.doors.${bid('nl', '16', 0)}.price`)).toBe(false)
    expect(ok(`layout.${bid('nl', '0b')}.priceChip.suffix`)).toBe(false)
    expect(ok('layout.b2.header.title')).toBe(false)
    expect(ok(`layout.${IDS.website.nl}.header.eyebrow`)).toBe(false)
    expect(ok(`layout.${IDS.otherCta.nl}.text`)).toBe(false)
    expect(ok(`layout.${IDS.otherCta.en}.text`)).toBe(false)
    expect(ok(`layout.${IDS.woerdenFaq.nl}.items.${IDS.woerdenFaqItems.nl[0]}.body`)).toBe(false)
    expect(ok(`layout.${IDS.woerdenRichText.nl}.content`)).toBe(false)
    expect(ok(`layout.${IDS.woerdenRichText.nl}.header.eyebrow`)).toBe(true)
    expect(ok(`layout.${IDS.woerdenCta.nl}.text`)).toBe(true)
    expect(ok(`layout.${IDS.woerdenCta.nl}.button`)).toBe(false)
    expect(ok(`layout.${IDS.privacy.nl}.content`)).toBe(false)
    expect(ok(`layout.${IDS.privacy.nl}.header.title`)).toBe(false)
    expect(ok(`layout.${IDS.privacy.en}.content`)).toBe(false)
  })

  it('a `match` spec picks one block by a field value and stops when that match is ambiguous or missing', () => {
    // No live spec uses `match` since the 3 Dec redesign (the partner check-CTA and home
    // platform CTA blocks are gone); the generator keeps it, so test it on a custom spec.
    const spec = {
      page: 'partnerprogramma',
      blockType: 'cta',
      match: { path: 'button.url', equals: '/check' },
      field: 'text',
      label: 'test check CTA',
    }
    expect(PINNED_BLOCKS.some((entry) => 'match' in entry)).toBe(false)
    const res = fixture()
    expect((findBlock(res.nl.docs, spec, 'nl') as Block).id).toBe(IDS.checkCta.nl)
    expect(pinsForBlock(findBlock(res.en.docs, spec, 'en'), spec, 'en') as Pin[]).toEqual([
      { path: `layout.${IDS.checkCta.en}.text`, comment: 'en test check CTA' },
    ])
    const byPage = { ...spec, page: 'home', match: { path: 'button.page', equals: 5 } }
    expect((findBlock(res.nl.docs, byPage, 'nl') as Block).id).toBe(bid('nl', '0d', 1))

    pageOf(res, 'nl', 'partnerprogramma').layout.push({
      blockType: 'cta',
      id: 'cccccccccccccccccccc00ff',
      text: 'also check',
      button: { url: '/check' },
    })
    expect(() => {
      findBlock(res.nl.docs, spec, 'nl')
    }).toThrow(
      /expected one "cta" block on "partnerprogramma" matching button.url="\/check", found 2/,
    )
    const block = pageOf(res, 'en', 'partnerprogramma').layout.find(
      (candidate) => candidate.id === IDS.checkCta.en,
    )
    if (block?.button) block.button.url = '/elsewhere'
    expect(() => {
      findBlock(res.en.docs, spec, 'en')
    }).toThrow(
      /expected one "cta" block on "partnerprogramma" matching button.url="\/check", found 0/,
    )
    expect(() => {
      findBlock(res.nl.docs, { ...spec, match: { path: '', equals: '/check' } }, 'nl')
    }).toThrow(/unusable match/)
  })

  it('stops instead of guessing when a page or block is missing or ambiguous', () => {
    const missingPage = fixture()
    missingPage.nl.docs = missingPage.nl.docs.filter((doc) => doc.slug !== 'contact')
    expect(() => {
      collectPins(missingPage)
    }).toThrow(/nl: expected one page with slug "contact"/)

    const twoPages = fixture()
    twoPages.en.docs.push(structuredClone(pageOf(twoPages, 'en', 'website')))
    expect(() => {
      collectPins(twoPages)
    }).toThrow(/en: expected one page with slug "website", found 2/)

    const twoBlocks = fixture()
    pageOf(twoBlocks, 'nl', 'website').layout.push({
      blockType: 'hero',
      id: 'dup',
      header: { title: 'again' },
    })
    expect(() => {
      collectPins(twoBlocks)
    }).toThrow(/expected one "hero" block on "website", found 2/)

    const noBlock = fixture()
    const contact = pageOf(noBlock, 'en', 'contact')
    contact.layout = contact.layout.filter((block) => block.blockType !== 'contact')
    expect(() => {
      collectPins(noBlock)
    }).toThrow(/found 0/)
  })

  it('refuses a block with no usable id or an empty heading, and a response with no docs', () => {
    const badId = fixture()
    blockOf(badId, 'nl', 'website', 'hero').id = '../x'
    expect(() => {
      collectPins(badId)
    }).toThrow(/no usable row id/)

    for (const bad of ['42', 'AAAAAAAAAAAAAAAAAAAA0001', 'aaaaaaaaaaaaaaaaaaaa001']) {
      const res = fixture()
      blockOf(res, 'nl', 'website', 'hero').id = bad
      expect(() => {
        collectPins(res)
      }).toThrow(/no usable row id/)
    }

    const noId = fixture()
    delete blockOf(noId, 'nl', 'website', 'hero').id
    expect(() => {
      collectPins(noId)
    }).toThrow(/no usable row id/)

    const empty = fixture()
    const hero = blockOf(empty, 'en', 'website', 'hero')
    if (hero.header) hero.header.title = '  '
    expect(() => {
      collectPins(empty)
    }).toThrow(/empty or not text/)

    const emptyCard = fixture()
    const services = blockOf(emptyCard, 'nl', 'website-laten-maken-woerden', 'services')
    if (services.cards?.[0]) services.cards[0].title = '  '
    expect(() => {
      collectPins(emptyCard)
    }).toThrow(/empty or not text/)

    const badRowId = fixture()
    const services2 = blockOf(badRowId, 'nl', 'website-laten-maken-woerden', 'services')
    if (services2.cards?.[0]) services2.cards[0].id = '42'
    expect(() => {
      collectPins(badRowId)
    }).toThrow(/no usable row id/)

    const noRows = fixture()
    const services3 = blockOf(noRows, 'en', 'website-laten-maken-woerden', 'services')
    services3.cards = []
    expect(() => {
      collectPins(noRows)
    }).toThrow(/expected cards/)

    expect(() => {
      collectPins({ nl: {}, en: {} })
    }).toThrow(/no docs array/)
    expect(() => {
      findBlock([], PINNED_BLOCKS[0], 'nl')
    }).toThrow()
  })

  it('refuses to pin a legal page or a rich-text leaf, even if a caller passes that spec', () => {
    expect(() => {
      findBlock(
        fixture().nl.docs,
        {
          page: 'privacy',
          blockType: 'richText',
          field: 'header.title',
          label: 'should not pin',
        },
        'nl',
      )
    }).toThrow(/legal page "privacy"/)
    expect(() => {
      pinsForBlock(
        { id: IDS.woerdenFaq.nl, blockType: 'accordion', items: [] },
        {
          page: 'website-laten-maken-woerden',
          blockType: 'accordion',
          rows: 'items',
          field: 'body',
          label: 'should not pin',
        },
        'nl',
      )
    }).toThrow(/rich-text field "body"/)
    expect(() => {
      findBlock(
        fixture().nl.docs,
        {
          page: 'voorwaarden',
          blockType: 'richText',
          field: 'header.title',
          label: 'should not pin',
        },
        'nl',
      )
    }).toThrow(/legal page "voorwaarden"/)
  })

  it('has a write-safe CLI: --write only from the real API, both fixture files or none', () => {
    expect(parseArgs([]).mode).toBe('print')
    expect(parseArgs(['--check']).mode).toBe('check')
    expect(parseArgs(['--write', '--url', 'http://localhost:3000']).url).toBe(
      'http://localhost:3000',
    )
    expect(() => {
      parseArgs(['--write', '--nl', 'a.json', '--en', 'b.json'])
    }).toThrow(/needs --url/)
    expect(() => {
      parseArgs(['--nl', 'a.json'])
    }).toThrow(/both/)
    expect(() => {
      parseArgs(['--bogus'])
    }).toThrow(/unknown argument/)
  })

  it('only reads: no write, delete or credential code besides the generated module', () => {
    const source = read('scripts/content-allowlist-ids.mjs')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
    expect(source).not.toMatch(/method:\s*['"](POST|PUT|PATCH|DELETE)/i)
    expect(source).not.toMatch(/process\.env|authorization|wrangler|\bD1\b/i)
    expect(source.match(/writeFileSync\(/g)).toHaveLength(1)
  })
})

type SnapRow = { id?: string; [key: string]: unknown }
type SnapBlock = { id: string; blockType: string; [key: string]: unknown }
type SnapDoc = { id: number; slug: string; layout: SnapBlock[] }
type SnapFooter = { menuItems: SnapRow[]; infoLinks: SnapRow[]; copyright: string }
type Snapshot = { docs: SnapDoc[]; globals: { footer: SnapFooter } }
const snapshot = (locale: Locale): Snapshot => ({
  ...(JSON.parse(read(`tests/unit/fixtures/accp-pages-${locale}.json`)) as { docs: SnapDoc[] }),
  globals: {
    footer: JSON.parse(read(`tests/unit/fixtures/accp-footer-${locale}.json`)) as SnapFooter,
  },
})

describe('page ownership of the pinned ids (accp snapshot, depth 0)', () => {
  const locales: readonly Locale[] = ['nl', 'en']
  const snaps = { nl: snapshot('nl'), en: snapshot('en') }

  /** Which page of the snapshot holds a block id, found by scanning every page. */
  const ownersOf = (locale: Locale, blockId: string) =>
    snaps[locale].docs.filter((doc) => doc.layout.some((block) => block.id === blockId))

  /** The generator's own source map: pin path to the page its spec names. */
  const buildSourceMap = () => {
    const sourceMap = new Map<string, { page: string; locale: Locale }>()
    for (const locale of locales) {
      for (const spec of PINNED_BLOCKS) {
        const block = findBlock(snaps[locale].docs, spec, locale) as SnapBlock
        for (const pin of pinsForBlock(block, spec, locale) as Pin[]) {
          sourceMap.set(pin.path, { page: spec.page, locale })
        }
      }
    }
    return sourceMap
  }

  const allCommitted = [
    ...read('src/contentAllowlist.ts').matchAll(/^\s+'(layout\.[^']+)', \/\/ (nl|en) /gm),
  ].map((match) => ({ path: match[1], locale: match[2] as Locale }))
  // The niche pages are drafts, so they are not in this published snapshot; their ownership
  // is checked against the pages the migration builds (tests/unit/nichePages.unit.spec.ts).
  const committed = allCommitted.filter((pin) => !isNichePath(pin.path))
  const snapshotPinned = pinnedPaths.filter((path) => !isNichePath(path))

  it('snapshot regenerates exactly the committed allowlist (the snapshot is not stale)', () => {
    expect(allCommitted.map((pin) => pin.path)).toEqual(pinnedPaths)
    expect(renderModule(collectPins(snaps) as Pin[], collectGlobalPins(snaps) as Pin[])).toBe(
      read('src/contentAllowlist.ts'),
    )
    expect([...buildSourceMap().keys()].sort()).toEqual([...snapshotPinned].sort())
  })

  it('block ids are unique across pages and locales, so an id names exactly one page', () => {
    const seen = new Set<string>()
    for (const locale of locales) {
      for (const doc of snaps[locale].docs) {
        for (const block of doc.layout) {
          expect(seen.has(block.id), block.id).toBe(false)
          seen.add(block.id)
        }
      }
    }
  })

  it('each pinned block id belongs to the page its spec names, in its own locale', () => {
    expect(committed).toHaveLength(snapshotPinned.length)
    const sourceMap = buildSourceMap()
    for (const { path, locale } of committed) {
      const [, blockId] = path.split('.')
      const expected = sourceMap.get(path)
      expect(expected, path).toBeTruthy()
      expect(expected?.locale, path).toBe(locale)
      const other = locales.find((candidate) => candidate !== locale) as Locale
      const owners = ownersOf(locale, blockId)
      expect(
        owners.map((doc) => doc.slug),
        path,
      ).toEqual([expected?.page])
      // An nl row id is never an en row id: the other locale does not hold this block.
      expect(ownersOf(other, blockId), path).toHaveLength(0)
    }
  })

  it('each pinned row id is a row of that block, and the leaf is non-empty text', () => {
    for (const { path, locale } of committed) {
      const [, blockId, ...rest] = path.split('.')
      const block = ownersOf(locale, blockId)[0]?.layout.find(
        (candidate) => candidate.id === blockId,
      )
      expect(block, path).toBeTruthy()
      let node: unknown = block
      const leaf = rest.pop() as string
      // Walk `field`, or `header.field`, or `<array>.<rowId>.field`.
      for (let index = 0; index < rest.length; index += 1) {
        const segment = rest[index]
        const next = (node as Record<string, unknown>)[segment]
        if (Array.isArray(next)) {
          const rowId = rest[index + 1]
          const row = (next as SnapRow[]).find((candidate) => candidate.id === rowId)
          expect(row, `${path} row ${rowId}`).toBeTruthy()
          node = row
          index += 1
        } else {
          node = next
        }
      }
      const text = (node as Record<string, unknown>)[leaf]
      expect(typeof text === 'string' && text.trim() !== '', path).toBe(true)
    }
  })

  it('each pinned footer menu row belongs to the footer of its own locale, and the leaves are text', () => {
    const globalPins = [
      ...read('src/contentAllowlist.ts').matchAll(
        /^\s+'((?:copyright|menuItems\.[^']+))', \/\/ (nl\+en|nl|en) /gm,
      ),
    ].map((match) => ({ path: match[1], locales: match[2].split('+') as Locale[] }))
    expect(globalPins.map((pin) => pin.path)).toEqual([...footerPaths])
    for (const pin of globalPins) {
      for (const locale of pin.locales) {
        const footer = snaps[locale].globals.footer
        if (pin.path === 'copyright') {
          expect(footer.copyright.trim() !== '', `${locale} copyright`).toBe(true)
          continue
        }
        const [, rowId] = pin.path.split('.')
        const row = footer.menuItems.find((candidate) => candidate.id === rowId)
        expect(row, `${locale} ${pin.path}`).toBeTruthy()
        expect(typeof row?.label === 'string' && row.label.trim() !== '').toBe(true)
        // A footer menu row id is not a row of the other locale's footer, nor an infoLinks row.
        const other = locales.find((candidate) => candidate !== locale) as Locale
        expect(snaps[other].globals.footer.menuItems.some((r) => r.id === rowId)).toBe(false)
        expect(footer.infoLinks.some((r) => r.id === rowId)).toBe(false)
      }
    }
    // The shared copyright pin is only valid because both locales hold the same text path.
    expect(globalPins.find((pin) => pin.path === 'copyright')?.locales).toEqual(['nl', 'en'])
  })

  it('no pinned id is on a legal page, and the real privacy ids are refused', () => {
    const real = {
      nl: { privacy: '6b0871a7bb5dd40a0f68b126', voorwaarden: '6b0871afbb5dd40a0f68b128' },
      en: { privacy: '6b0871a9bb5dd40a0f68b127', voorwaarden: '6b0871b0bb5dd40a0f68b129' },
    }
    expect(IDS.privacy).toEqual({ nl: real.nl.privacy, en: real.en.privacy })
    expect(IDS.voorwaarden).toEqual({ nl: real.nl.voorwaarden, en: real.en.voorwaarden })
    for (const locale of locales) {
      const fixtureLegal = ['privacy', 'voorwaarden'] as const
      for (const slug of fixtureLegal) {
        const doc = snaps[locale].docs.find((candidate) => candidate.slug === slug)
        const ids = doc?.layout.map((block) => block.id)
        expect(ids, `${locale} ${slug}`).toEqual([real[locale][slug]])
        for (const pin of pinnedPaths) expect(pin).not.toContain(real[locale][slug])
        for (const leaf of ['content', 'header.title', 'header.intro', 'header.eyebrow', 'text']) {
          expect(allowed(`layout.${real[locale][slug]}.${leaf}`)).toBe(false)
        }
      }
    }
    expect(read('src/contentAllowlist.ts')).not.toMatch(
      /6b0871a7bb5dd40a0f68b126|6b0871a9bb5dd40a0f68b127|6b0871afbb5dd40a0f68b128|6b0871b0bb5dd40a0f68b129/,
    )
  })
})
