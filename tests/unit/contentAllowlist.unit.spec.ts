// @vitest-environment node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Import site-core's exact allowlist matcher and schema walker so tests exercise
// the same code path that POST /api/rinsly/content runs.
import {
  isAllowlisted,
  isDocumentAllowlisted,
  parseAllowlist,
} from '../../node_modules/@rinsly-com/site-core/src/content/allowlist'
import { isWritableLeafPath } from '../../node_modules/@rinsly-com/site-core/src/content/fields'
import type { ConfigField } from '../../node_modules/@rinsly-com/site-core/src/content/fields'
import { buildPages } from '../../node_modules/@rinsly-com/site-core/src/collections/Pages'
import { Header } from '../../node_modules/@rinsly-com/site-core/src/globals/Header'
import { Footer } from '../../node_modules/@rinsly-com/site-core/src/globals/Footer'

import { contentAllowlist } from '@/contentAllowlist'
import { editorExtraBlocks } from '@/lib/editorScope'
import {
  ID_RE,
  LEGAL_SLUGS,
  LOCALES,
  MARKETING_BLOCK_DOCUMENT_FIELDS,
  MARKETING_BLOCK_TEXT_FIELDS,
  MARKETING_GLOBAL_FIELDS,
  PAGE_SCALARS,
  collectDocumentPins,
  collectGlobalPins,
  collectNichePins,
  collectPins,
  parseArgs,
  renderModule,
} from '../../scripts/content-allowlist-ids.mjs'

type Locale = (typeof LOCALES)[number]
type SnapshotBlock = { id: string; blockType: string; [key: string]: unknown }
type SnapshotDoc = { id: number; slug: string; layout: SnapshotBlock[] }
type SnapshotGlobal = {
  id: number
  navItems?: { id: string; label?: string }[]
  menuItems?: { id: string; label?: string }[]
  infoLinks?: { id: string; label?: string }[]
  cta?: { label?: string }
  tagline?: string
  copyright?: string
}
type LocaleResponses = {
  docs: SnapshotDoc[]
  globals: { header: SnapshotGlobal; footer: SnapshotGlobal }
}
type Responses = Record<Locale, LocaleResponses>

const root = resolve(__dirname, '../..')
const read = (file: string) => readFileSync(resolve(root, file), 'utf8')
const readJson = (file: string): unknown => JSON.parse(read(file))

const loadAccpSnapshots = (): Responses => ({
  nl: {
    docs: (readJson('tests/unit/fixtures/accp-pages-nl.json') as { docs: SnapshotDoc[] }).docs,
    globals: {
      header: readJson('tests/unit/fixtures/accp-header-nl.json') as SnapshotGlobal,
      footer: readJson('tests/unit/fixtures/accp-footer-nl.json') as SnapshotGlobal,
    },
  },
  en: {
    docs: (readJson('tests/unit/fixtures/accp-pages-en.json') as { docs: SnapshotDoc[] }).docs,
    globals: {
      header: readJson('tests/unit/fixtures/accp-header-en.json') as SnapshotGlobal,
      footer: readJson('tests/unit/fixtures/accp-footer-en.json') as SnapshotGlobal,
    },
  },
})

const pagesSchema = buildPages({ blocks: editorExtraBlocks })
const pagesFields: ConfigField[] = [
  ...(pagesSchema.fields as ConfigField[]),
  // @payloadcms/plugin-seo appends the localized meta group at runtime in buildSiteConfig.
  {
    name: 'meta',
    type: 'group',
    fields: [
      { name: 'title', type: 'text' },
      { name: 'description', type: 'textarea' },
      { name: 'image', type: 'upload' },
      { name: 'noindex', type: 'checkbox' },
    ],
  },
]
const headerFields = Header.fields as ConfigField[]
const footerFields = Footer.fields as ConfigField[]

const pagePaths = contentAllowlist.collections.pages as readonly string[]
const pinnedPagePaths = pagePaths.filter((path) => path.startsWith('layout.'))
const headerPaths = contentAllowlist.globals.header as readonly string[]
const footerPaths = contentAllowlist.globals.footer as readonly string[]
const documentPagePaths = contentAllowlist.documents.collections.pages as readonly string[]

const target = (path: string, slug = 'pages', kind: 'collection' | 'global' = 'collection') => ({
  kind,
  slug,
  path,
})
const allowed = (
  path: string,
  slug = 'pages',
  kind: 'collection' | 'global' = 'collection',
  fields?: readonly ConfigField[],
) => isAllowlisted(contentAllowlist, target(path, slug, kind), fields)

const docAllowed = (
  path: string,
  slug = 'pages',
  kind: 'collection' | 'global' = 'collection',
  fields?: readonly ConfigField[],
) => isDocumentAllowlisted(contentAllowlist, target(path, slug, kind), fields)

describe('src/contentAllowlist.ts', () => {
  it('parses with site-core parseAllowlist without losing any entry', () => {
    const parsed = parseAllowlist(contentAllowlist)
    expect(parsed).not.toBeNull()
    expect(parsed?.collections?.pages).toEqual(pagePaths)
    expect(parsed?.globals).toEqual({ header: headerPaths, footer: footerPaths })
    expect(parsed?.documents?.collections?.pages).toEqual(documentPagePaths)
    expect(parsed?.documents?.globals).toEqual({})
  })

  it('has exact top-level structure: pages collection, header+footer globals, and pages documents', () => {
    expect(Object.keys(contentAllowlist)).toEqual(['collections', 'globals', 'documents'])
    expect(Object.keys(contentAllowlist.collections)).toEqual(['pages'])
    expect(Object.keys(contentAllowlist.globals)).toEqual(['header', 'footer'])
    expect(Object.keys(contentAllowlist.documents)).toEqual(['collections'])
    expect(Object.keys(contentAllowlist.documents.collections)).toEqual(['pages'])
    expect(pagePaths.slice(0, PAGE_SCALARS.length)).toEqual(PAGE_SCALARS)
    expect(new Set(pagePaths).size).toBe(pagePaths.length)
    expect(new Set(headerPaths).size).toBe(headerPaths.length)
    expect(new Set(footerPaths).size).toBe(footerPaths.length)
    expect(new Set(documentPagePaths).size).toBe(documentPagePaths.length)
  })

  it('contains zero wildcards or numeric row indexes; every row pin uses a valid row id', () => {
    const allPaths = [...pagePaths, ...headerPaths, ...footerPaths, ...documentPagePaths]
    for (const path of allPaths) {
      expect(path.includes('*'), path).toBe(false)
      expect(/\.\d+(?:\.|$)/.test(path), path).toBe(false)
    }
    for (const path of [...pinnedPagePaths, ...documentPagePaths]) {
      const blockId = path.split('.')[1] ?? ''
      expect(ID_RE.test(blockId), path).toBe(true)
    }
  })

  it('every allowlisted path is a real writable leaf in rinsly.com Payload schemas', () => {
    for (const path of pagePaths) {
      expect(isWritableLeafPath(pagesFields, path), `pages: ${path}`).toBe(true)
      expect(allowed(path, 'pages', 'collection', pagesFields), `allowed pages: ${path}`).toBe(true)
    }
    for (const path of documentPagePaths) {
      expect(isWritableLeafPath(pagesFields, path), `doc pages: ${path}`).toBe(true)
      expect(docAllowed(path, 'pages', 'collection', pagesFields), `docAllowed: ${path}`).toBe(true)
      expect(allowed(path, 'pages', 'collection', pagesFields), `plain rejected: ${path}`).toBe(
        false,
      )
    }
    for (const path of headerPaths) {
      expect(isWritableLeafPath(headerFields, path), `header: ${path}`).toBe(true)
      expect(allowed(path, 'header', 'global', headerFields), `allowed header: ${path}`).toBe(
        true,
      )
    }
    for (const path of footerPaths) {
      expect(isWritableLeafPath(footerFields, path), `footer: ${path}`).toBe(true)
      expect(allowed(path, 'footer', 'global', footerFields), `allowed footer: ${path}`).toBe(
        true,
      )
    }
  })

  it('covers all 13 marketing pages, SEO metadata, globals, pricing, niche landings, CTAs, and rich-text documents', () => {
    const snaps = loadAccpSnapshots()
    const marketingSlugs = snaps.nl.docs
      .map((doc) => doc.slug)
      .filter((slug) => !LEGAL_SLUGS.includes(slug))
      .sort()

    expect(marketingSlugs).toEqual([
      'contact',
      'home',
      'over',
      'partnerprogramma',
      'platform',
      'prijsvraag',
      'prijzen',
      'voor-ontwerpstudios',
      'website',
      'website-laten-maken-woerden',
      'website-voor-cultuur',
      'website-voor-kantoren',
      'website-voor-praktijken',
    ])

    // Every marketing page has at least one pinned block path in both NL and EN.
    for (const locale of LOCALES) {
      for (const slug of marketingSlugs) {
        const doc = snaps[locale].docs.find((d) => d.slug === slug)
        expect(doc, `${locale} /${slug}`).toBeTruthy()
        const blockIds = new Set((doc?.layout ?? []).map((b) => b.id))
        const covered = pinnedPagePaths.some((p) => blockIds.has(p.split('.')[1] ?? ''))
        expect(covered, `${locale} /${slug} has pinned marketing paths`).toBe(true)
      }
    }

    // Header and footer globals cover nav labels, CTA label, tagline, copyright, menu/info labels.
    expect(headerPaths).toContain('cta.label')
    expect(headerPaths.filter((p) => p.startsWith('navItems.'))).toHaveLength(10)
    expect(footerPaths).toContain('tagline')
    expect(footerPaths).toContain('copyright')
    expect(footerPaths.filter((p) => p.startsWith('menuItems.'))).toHaveLength(14)
    expect(footerPaths.filter((p) => p.startsWith('infoLinks.'))).toHaveLength(4)

    // Rich-text documents cover both richText.content and accordion.items.*.body on marketing pages.
    expect(documentPagePaths.some((p) => p.endsWith('.content'))).toBe(true)
    expect(documentPagePaths.some((p) => p.endsWith('.body'))).toBe(true)
    expect(documentPagePaths.length).toBeGreaterThanOrEqual(100)

    // Niche pins remain fully present.
    for (const pin of collectNichePins() as { path: string }[]) {
      expect(pagePaths).toContain(pin.path)
    }
  })


  it('covers every Batch B marketing content field (B-06..B-13, B-15, B-16) while keeping B-14 legal pages refused', () => {
    const batchBPlain = [
      // B-06 (/prijzen note)
      'layout.6b087164bb5dd40a0f68b062.text',
      'layout.6b087167bb5dd40a0f68b08d.text',
      // B-07 (/home hero H1, primary CTA, doors, steps, trust)
      'layout.v5-20261127-nl-home-hero.title',
      'layout.v5-20261127-nl-home-hero.buttons.v5-20261127-nl-home-hero-b1.label',
      'layout.v5-20261127-nl-home-doors.doors.v5-20261127-nl-home-door-2.finePrint',
      'layout.v5-20261127-nl-home-doors.doors.v5-20261127-nl-home-door-2.bullets.v8-20261127-nl-home-door-2-b-1.text',
      'layout.v5-20261127-nl-home-steps.steps.v5-20261127-nl-home-step-1.title',
      'layout.v5-20261127-nl-home-steps.steps.v5-20261127-nl-home-step-3.text',
      'layout.v5-20261127-nl-home-trust.items.v5-20261127-nl-home-trust-1.text',
      'layout.v5-20261127-nl-home-trust.items.v5-20261127-nl-home-trust-3.text',
      // B-08 (/website service cards & features)
      'layout.6b087172bb5dd40a0f68b0c1.cards.6b087172bb5dd40a0f68b0ba.description',
      'layout.6b087172bb5dd40a0f68b0c1.cards.6b087172bb5dd40a0f68b0ba.features.6b087172bb5dd40a0f68b0b8.text',
      // B-09 (/prijzen limitsNote & stagingLabel)
      'layout.v5-20261127-nl-prijzen-plans.limitsNote',
      'layout.v5-20261127-nl-prijzen-hero.showcase.stagingLabel',
      // B-12 (/contact hero intro)
      'layout.6b087194bb5dd40a0f68b106.header.intro',
      // B-13 (/partnerprogramma step 3)
      'layout.v5-20261127-nl-partner-steps.steps.v5-20261127-nl-partner-step-3.text',
      'layout.v5-20261127-en-partner-steps.steps.v5-20261127-en-partner-step-3.text',
      // B-16 (/home NL contestBar)
      'layout.6b1ea02629477c41d6b31fce.eyebrow',
      'layout.6b1ea02629477c41d6b31fce.title',
      'layout.6b1ea02629477c41d6b31fce.detail',
      'layout.6b1ea02629477c41d6b31fce.buttonLabel',
    ]
    for (const path of batchBPlain) {
      expect(allowed(path, 'pages', 'collection', pagesFields), `Batch B plain: ${path}`).toBe(true)
    }

    const batchBDocuments = [
      // B-08 (/website richText)
      'layout.6b087172bb5dd40a0f68b0c2.content',
      'layout.6b087175bb5dd40a0f68b0d3.content',
      // B-09 (/prijzen FAQ richText answers)
      'layout.6b087164bb5dd40a0f68b089.items.6b087164bb5dd40a0f68b088.body',
      'layout.6b087164bb5dd40a0f68b089.items.6b087164bb5dd40a0f68b086.body',
      'layout.6b087164bb5dd40a0f68b089.items.6b087164bb5dd40a0f68b085.body',
      // B-10 (/platform FAQ richText answers)
      'layout.6b087159bb5dd40a0f68b047.items.6b087159bb5dd40a0f68b041.body',
      'layout.6b087159bb5dd40a0f68b047.items.6b087159bb5dd40a0f68b043.body',
      // B-11 (/over richText)
      'layout.6b087189bb5dd40a0f68b0f1.content',
      'layout.6b08718bbb5dd40a0f68b0fc.content',
      // B-15 (niche FAQ richText answers)
      'layout.v1-20261212-nl-cultuur-faq.items.v1-20261212-nl-cultuur-faq-2.body',
      'layout.v1-20261212-nl-kantoren-faq.items.v1-20261212-nl-kantoren-faq-2.body',
      'layout.v1-20261212-nl-kantoren-faq.items.v1-20261212-nl-kantoren-faq-4.body',
    ]
    for (const path of batchBDocuments) {
      expect(docAllowed(path, 'pages', 'collection', pagesFields), `Batch B doc: ${path}`).toBe(
        true,
      )
    }

    // B-14: legal pages remain strictly refused for both plain text and rich-text documents.
    expect(allowed('layout.6b0871a7bb5dd40a0f68b126.header.eyebrow', 'pages', 'collection', pagesFields)).toBe(false)
    expect(docAllowed('layout.6b0871a7bb5dd40a0f68b126.content', 'pages', 'collection', pagesFields)).toBe(false)
    expect(allowed('layout.6b0871afbb5dd40a0f68b128.header.eyebrow', 'pages', 'collection', pagesFields)).toBe(false)
    expect(docAllowed('layout.6b0871afbb5dd40a0f68b128.content', 'pages', 'collection', pagesFields)).toBe(false)
  })

  it('allows the new FAQ rows 15-20 and refuses the removed Op maat bullet', () => {
    const addedTitles = [
      'layout.v5-20261127-nl-home-faq.items.copy-20261229-nl-home-faq-cost.title',
      'layout.v5-20261127-nl-home-faq.items.copy-20261229-nl-home-faq-included.title',
      'layout.v5-20261127-nl-home-faq.items.copy-20261229-nl-home-faq-ownership.title',
      'layout.6b087164bb5dd40a0f68b089.items.copy-20261229-nl-prijzen-faq-exit.title',
      'layout.6b087164bb5dd40a0f68b089.items.copy-20261229-nl-prijzen-faq-hosting.title',
      'layout.6b087164bb5dd40a0f68b089.items.copy-20261229-nl-prijzen-faq-term.title',
      'layout.v5-20261127-en-home-faq.items.copy-20261229-en-home-faq-cost.title',
      'layout.v5-20261127-en-home-faq.items.copy-20261229-en-home-faq-included.title',
      'layout.v5-20261127-en-home-faq.items.copy-20261229-en-home-faq-ownership.title',
      'layout.6b087167bb5dd40a0f68b0b4.items.copy-20261229-en-prijzen-faq-exit.title',
      'layout.6b087167bb5dd40a0f68b0b4.items.copy-20261229-en-prijzen-faq-hosting.title',
      'layout.6b087167bb5dd40a0f68b0b4.items.copy-20261229-en-prijzen-faq-term.title',
    ]
    const addedBodies = [
      'layout.v5-20261127-nl-home-faq.items.copy-20261229-nl-home-faq-cost.body',
      'layout.v5-20261127-nl-home-faq.items.copy-20261229-nl-home-faq-included.body',
      'layout.v5-20261127-nl-home-faq.items.copy-20261229-nl-home-faq-ownership.body',
      'layout.6b087164bb5dd40a0f68b089.items.copy-20261229-nl-prijzen-faq-exit.body',
      'layout.6b087164bb5dd40a0f68b089.items.copy-20261229-nl-prijzen-faq-hosting.body',
      'layout.6b087164bb5dd40a0f68b089.items.copy-20261229-nl-prijzen-faq-term.body',
      'layout.v5-20261127-en-home-faq.items.copy-20261229-en-home-faq-cost.body',
      'layout.v5-20261127-en-home-faq.items.copy-20261229-en-home-faq-included.body',
      'layout.v5-20261127-en-home-faq.items.copy-20261229-en-home-faq-ownership.body',
      'layout.6b087167bb5dd40a0f68b0b4.items.copy-20261229-en-prijzen-faq-exit.body',
      'layout.6b087167bb5dd40a0f68b0b4.items.copy-20261229-en-prijzen-faq-hosting.body',
      'layout.6b087167bb5dd40a0f68b0b4.items.copy-20261229-en-prijzen-faq-term.body',
    ]
    const removed = [
      'layout.v5-20261127-nl-prijzen-plans.plans.v5-20261127-nl-prijzen-plan-4.features.v5-20261127-nl-prijzen-plan-4-f2.text',
      'layout.v5-20261127-en-prijzen-plans.plans.v5-20261127-en-prijzen-plan-4.features.v5-20261127-en-prijzen-plan-4-f2.text',
    ]
    for (const path of addedTitles)
      expect(allowed(path, 'pages', 'collection', pagesFields), path).toBe(true)
    for (const path of addedBodies)
      expect(docAllowed(path, 'pages', 'collection', pagesFields), path).toBe(true)
    for (const path of removed)
      expect(allowed(path, 'pages', 'collection', pagesFields), path).toBe(false)
  })

  it('refuses the deleted contact phone labels', () => {
    for (const path of [
      'layout.6b087194bb5dd40a0f68b10a.items.6b087194bb5dd40a0f68b108.label',
      'layout.6b087195bb5dd40a0f68b10f.items.6b087195bb5dd40a0f68b10d.label',
    ]) {
      expect(allowed(path, 'pages', 'collection', pagesFields), path).toBe(false)
    }
  })

  it('matches the output regenerated from the committed accp snapshots verbatim', () => {
    const snaps = loadAccpSnapshots()
    const expected = renderModule(
      collectPins(snaps),
      collectGlobalPins(snaps),
      collectDocumentPins(snaps),
    )
    expect(read('src/contentAllowlist.ts')).toBe(expected)
  })

  it('wires contentAllowlist into src/payload.config.ts', () => {
    const config = read('src/payload.config.ts')
    expect(config).toMatch(/^\s*contentAllowlist,$/m)
    expect(config).toMatch(/import \{ contentAllowlist \} from '\.\/contentAllowlist'/)
  })
})

describe('content endpoint default-deny & security rejections', () => {
  it('refuses every non-content, auth, system, and form-submission collection', () => {
    const deniedCollections = [
      'users',
      'user',
      'media',
      'settings',
      'config',
      'auth',
      'content-audit',
      'content-replay',
      'payload-migrations',
      'payload-preferences',
      'payload-locked-documents',
      'payload-folders',
      'payload-kv',
      'offertes',
      'check-aanvragen',
      'check-runs',
      'partner-aanvragen',
      'actie-inzendingen',
      'actie-inzending-pogingen',
    ]
    for (const slug of deniedCollections) {
      expect(allowed('title', slug, 'collection'), slug).toBe(false)
      expect(allowed('email', slug, 'collection'), slug).toBe(false)
      expect(allowed('meta.title', slug, 'collection'), slug).toBe(false)
      expect(docAllowed('content', slug, 'collection'), slug).toBe(false)
    }
  })

  it('refuses auth, secret, token, and prototype-pollution path segments on every surface', () => {
    const dangerousSegments = [
      'password',
      'hash',
      'salt',
      'roles',
      'role',
      'totpSecret',
      'apiKey',
      'secret',
      'token',
      'session',
      'accessToken',
      'refreshToken',
      '__proto__',
      'constructor',
      'prototype',
    ]
    for (const seg of dangerousSegments) {
      expect(allowed(seg, 'pages', 'collection'), seg).toBe(false)
      expect(allowed(`meta.${seg}`, 'pages', 'collection'), seg).toBe(false)
      expect(allowed(seg, 'header', 'global'), seg).toBe(false)
      expect(allowed(seg, 'footer', 'global'), seg).toBe(false)
      expect(docAllowed(seg, 'pages', 'collection'), seg).toBe(false)
    }
  })

  it('refuses non-content, styling, structural, URL, and admin fields on pages, header, and footer', () => {
    const snaps = loadAccpSnapshots()
    const homeHeroId = snaps.nl.docs.find((d) => d.slug === 'home')?.layout[0]?.id ?? ''
    const pricingBlockId =
      snaps.nl.docs.find((d) => d.slug === 'prijzen')?.layout.find((b) => b.blockType === 'pricingCards')
        ?.id ?? ''
    const headerNavId = snaps.nl.globals.header.navItems?.[0]?.id ?? ''
    const footerMenuId = snaps.nl.globals.footer.menuItems?.[0]?.id ?? ''
    const footerInfoId = snaps.nl.globals.footer.infoLinks?.[0]?.id ?? ''

    const deniedPagePaths = [
      'slug',
      'title',
      'meta.noindex',
      'meta.image',
      'workflowStatus',
      '_status',
      'layout.0.header.title',
      'layout.*.header.title',
      `layout.${homeHeroId}.variant`,
      `layout.${homeHeroId}.anchor`,
      `layout.${homeHeroId}.showcase.url`,
      `layout.${homeHeroId}.showcase.kind`,
      `layout.${homeHeroId}.showcase.showPhone`,
      `layout.${pricingBlockId}.anchor`,
      `layout.${pricingBlockId}.plans.0.featured`,
    ]
    for (const path of deniedPagePaths) {
      expect(allowed(path, 'pages', 'collection', pagesFields), path).toBe(false)
      expect(docAllowed(path, 'pages', 'collection', pagesFields), path).toBe(false)
    }

    const deniedHeaderPaths = [
      'logo',
      'cta.url',
      'cta.anchor',
      'cta.type',
      'cta.page',
      'cta.newTab',
      `navItems.${headerNavId}.url`,
      `navItems.${headerNavId}.anchor`,
      `navItems.${headerNavId}.type`,
      `navItems.${headerNavId}.page`,
      `navItems.${headerNavId}.newTab`,
      'navItems.0.label',
    ]
    for (const path of deniedHeaderPaths) {
      expect(allowed(path, 'header', 'global', headerFields), path).toBe(false)
    }

    const deniedFooterPaths = [
      'logo',
      'email',
      'phone',
      'address',
      'kvk',
      'btw',
      `menuItems.${footerMenuId}.url`,
      `infoLinks.${footerInfoId}.url`,
      'menuItems.0.label',
    ]
    for (const path of deniedFooterPaths) {
      expect(allowed(path, 'footer', 'global', footerFields), path).toBe(false)
    }

    expect(allowed('title', 'unknown-global', 'global')).toBe(false)
  })

  it('refuses company identity values in contact blocks on /contact and /over (email, phone, address, KvK, BTW)', () => {
    const snaps = loadAccpSnapshots()
    let checked = 0
    for (const locale of LOCALES) {
      for (const slug of ['contact', 'over']) {
        const doc = snaps[locale].docs.find((d) => d.slug === slug)
        const contact = doc?.layout.find((b) => b.blockType === 'contact')
        const items = (contact?.items ?? []) as { id: string }[]
        expect(items.length, `${locale} /${slug} contact items`).toBeGreaterThan(0)
        for (const item of items) {
          const path = `layout.${contact?.id ?? ''}.items.${item.id}.value`
          expect(allowed(path, 'pages', 'collection', pagesFields), path).toBe(false)
          expect(docAllowed(path, 'pages', 'collection', pagesFields), path).toBe(false)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(8)
    expect(MARKETING_BLOCK_TEXT_FIELDS.contact).not.toContain('items.*.value')
    expect(pagePaths.some((path) => path.endsWith('.value'))).toBe(false)
    for (const field of ['email', 'phone', 'address', 'kvk', 'btw']) {
      expect(footerPaths).not.toContain(field)
      expect(pagePaths.some((path) => path.split('.').includes(field)), field).toBe(false)
    }
  })

  it('refuses every block and rich-text document on all legal pages (NL + EN)', () => {
    const snaps = loadAccpSnapshots()
    const legalBlockIds: string[] = []
    for (const locale of LOCALES) {
      for (const slug of LEGAL_SLUGS) {
        const doc = snaps[locale].docs.find((d) => d.slug === slug)
        if (!doc) continue
        for (const block of doc.layout) {
          legalBlockIds.push(block.id)
          for (const leaf of ['content', 'header.title', 'header.intro', 'header.eyebrow', 'text']) {
            const p = `layout.${block.id}.${leaf}`
            expect(allowed(p, 'pages', 'collection', pagesFields), `${locale} /${slug} ${p}`).toBe(
              false,
            )
            expect(
              docAllowed(p, 'pages', 'collection', pagesFields),
              `${locale} /${slug} doc ${p}`,
            ).toBe(false)
          }
        }
      }
    }
    expect(legalBlockIds.length).toBeGreaterThanOrEqual(8)
    const raw = read('src/contentAllowlist.ts')
    for (const id of legalBlockIds) {
      expect(raw, `legal block id ${id} leaked`).not.toContain(id)
    }
  })

  it('refuses Lawyer-mandated legal consent and transactional email fields on contestEntry', () => {
    const snaps = loadAccpSnapshots()
    for (const locale of LOCALES) {
      const contest = snaps[locale].docs.find((d) => d.slug === 'prijsvraag')
      const entry = contest?.layout.find((b) => b.blockType === 'contestEntry')
      expect(entry, `${locale} contestEntry`).toBeTruthy()
      const id = entry?.id ?? ''
      const denied = [
        `layout.${id}.boxes.terms`,
        `layout.${id}.boxes.termsLinkLabel`,
        `layout.${id}.boxes.publicity`,
        `layout.${id}.boxes.publicityLinkLabel`,
        `layout.${id}.privacyLine`,
        `layout.${id}.privacyLineLinkLabel`,
        `layout.${id}.organiser`,
        `layout.${id}.verifyEmail.subject`,
        `layout.${id}.verifyEmail.body`,
        `layout.${id}.verifyEmail.outro`,
        `layout.${id}.errors.emailRequired`,
        `layout.${id}.labels.email`,
        `layout.${id}.messages.closed`,
      ]
      for (const p of denied) {
        expect(allowed(p, 'pages', 'collection', pagesFields), p).toBe(false)
      }
      // Marketing copy on contestEntry is allowed.
      expect(allowed(`layout.${id}.title`, 'pages', 'collection', pagesFields)).toBe(true)
      expect(allowed(`layout.${id}.submitLabel`, 'pages', 'collection', pagesFields)).toBe(true)
      expect(allowed(`layout.${id}.share.title`, 'pages', 'collection', pagesFields)).toBe(true)
    }
  })
})

describe('scripts/content-allowlist-ids.mjs', () => {
  it('covers all 20 block types in MARKETING_BLOCK_TEXT_FIELDS with zero non-content leaks', () => {
    const layoutField = pagesSchema.fields.find((f) => 'name' in f && f.name === 'layout') as
      | { blocks?: { slug: string }[] }
      | undefined
    const allSlugs = layoutField?.blocks?.map((b) => b.slug) ?? []
    expect(Object.keys(MARKETING_BLOCK_TEXT_FIELDS).sort()).toEqual(allSlugs.sort())
    expect(Object.keys(MARKETING_BLOCK_DOCUMENT_FIELDS).sort()).toEqual(['accordion', 'richText'])
    expect(Object.keys(MARKETING_GLOBAL_FIELDS).sort()).toEqual(['footer', 'header'])
  })

  it('produces identical output regardless of API page or block ordering', () => {
    const snaps = loadAccpSnapshots()
    const reversed: Responses = {
      nl: {
        docs: snaps.nl.docs
          .slice()
          .reverse()
          .map((d) => ({ ...d, layout: d.layout.slice().reverse() })),
        globals: snaps.nl.globals,
      },
      en: {
        docs: snaps.en.docs
          .slice()
          .reverse()
          .map((d) => ({ ...d, layout: d.layout.slice().reverse() })),
        globals: snaps.en.globals,
      },
    }
    expect(collectPins(reversed)).toEqual(collectPins(snaps))
    expect(collectDocumentPins(reversed)).toEqual(collectDocumentPins(snaps))
    expect(collectGlobalPins(reversed)).toEqual(collectGlobalPins(snaps))
  })

  it('fails closed on unknown blockType, bad row id, or missing globals/docs', () => {
    const badBlock = loadAccpSnapshots()
    badBlock.nl.docs[0]?.layout.push({ id: '6b087172bb5dd40a0f68b999', blockType: 'evilScript' })
    expect(() => { collectPins(badBlock) }).toThrow(/unknown blockType "evilScript"/)

    const badRowId = loadAccpSnapshots()
    if (badRowId.nl.globals.header.navItems?.[0]) {
      badRowId.nl.globals.header.navItems[0].id = '0'
    }
    expect(() => collectGlobalPins(badRowId)).toThrow(/no usable row id/)

    expect(() => { collectPins({ nl: {}, en: {} }) }).toThrow(/no docs array/)
    expect(() => collectGlobalPins({ nl: {}, en: {} })).toThrow(/no globals/)
    expect(() =>
      collectGlobalPins({ nl: { globals: { footer: {} } }, en: { globals: { footer: {} } } }),
    ).toThrow(/no global "header"/)
  })

  it('parseArgs validates flags and refuses --write with fixture files', () => {
    expect(parseArgs([])).toEqual({ mode: 'print', url: 'https://accp.rinsly.com', files: {} })
    expect(parseArgs(['--write', '--url', 'http://localhost:3000'])).toEqual({
      mode: 'write',
      url: 'http://localhost:3000',
      files: {},
    })
    expect(parseArgs(['--check', '--nl', 'a.json', '--en', 'b.json'])).toEqual({
      mode: 'check',
      url: 'https://accp.rinsly.com',
      files: { nl: 'a.json', en: 'b.json' },
    })
    expect(() => parseArgs(['--nl', 'a.json'])).toThrow(/pass both --nl and --en/)
    expect(() => parseArgs(['--write', '--nl', 'a.json', '--en', 'b.json'])).toThrow(
      /--write needs --url/,
    )
    expect(() => parseArgs(['--nope'])).toThrow(/unknown argument/)
  })
})
