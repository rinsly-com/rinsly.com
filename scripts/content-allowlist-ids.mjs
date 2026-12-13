#!/usr/bin/env node
/**
 * Generates src/contentAllowlist.ts: the content-endpoint allowlist for
 * rinsly.com, with every block (and array row) id pinned.
 *
 *   node scripts/content-allowlist-ids.mjs                 print the module (accp public API)
 *   node scripts/content-allowlist-ids.mjs --write         rewrite src/contentAllowlist.ts
 *   node scripts/content-allowlist-ids.mjs --check         exit 1 when src/contentAllowlist.ts is stale
 *   --url <origin>      read pages from <origin>/api/pages (default https://accp.rinsly.com).
 *                       A local dev server on a seeded local D1 works the same way.
 *   --nl <file> --en <file>
 *                       read the two REST responses from files instead (offline, tests).
 *                       Each file is `{ docs, globals: { footer } }`: the pages response
 *                       plus the footer global for that locale.
 *
 * Read-only. It only does GET requests against the public pages and globals
 * APIs (published documents, no credentials) or reads files. It never touches a
 * database, a secret, or the content endpoint itself.
 *
 * Why ids are pinned: the allowlist cannot be scoped to one page, only a
 * nested field path can be pinned to one row by its Payload row id
 * (`layout.<blockId>.header.title`). Block ids are unique per row and per
 * locale and are stable since the DF1 seed lock (#100). A seed run that
 * rebuilds a layout gives its blocks new ids; the old pins then match nothing,
 * so the endpoint denies the write (fails closed). Regenerate with --write.
 *
 * Output is deterministic: it depends only on the pinned spec below and on the
 * ids found, never on the order the API returns pages or blocks.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const LOCALES = ['nl', 'en']

/**
 * Document-level SEO fields. Payload's `meta` group is localized and applies to
 * every page: the endpoint's allowlist cannot scope a top-level path to one
 * page, so `meta.title` and `meta.description` are writable on all pages
 * (including the noindex legal pages). Accepted in the plan (PLAN.md, 2).
 */
export const PAGE_SCALARS = ['meta.title', 'meta.description']

/** Legal pages: never add these slugs to PINNED_BLOCKS. */
export const LEGAL_SLUGS = ['privacy', 'voorwaarden', 'domeinnaamregistratie']

/** Array fields that a spec may expand into per-row pins, or descend into with `pick`. */
const ROW_FIELDS = new Set([
  'cards',
  'items',
  'tiers',
  'features',
  'buttons',
  'menuItems',
  // 3 Dec redesign (v5 product blocks): pricingCards, productShowcase, doorCards.
  'plans',
  'invoiceRows',
  'doors',
])

/** Leaf names that are rich text in the pages schema. Never pin them. */
const RICH_TEXT_LEAVES = new Set(['content', 'body'])

/**
 * Block fields pinned to one block row on one page, per locale. Exactly one
 * block of `blockType` must exist on the page (after `match`, if any), or the
 * script stops.
 *
 * `field` is a dotted path on the block (`header.title`, `text`) or, when
 * `rows` is set, on each array row (`title`, `description`).
 * `pick` pins one leaf under nested array rows chosen by their position in the
 * published document, one step per array: `[{ rows: 'tiers', index: 0 },
 * { rows: 'features', index: 6 }]` pins `tiers.<tierId>.features.<featureId>.<field>`.
 * The position is only read when the allowlist is generated; the pin itself is
 * the row id, so a later reorder cannot move the edit onto another row.
 * `match` disambiguates when a page has more than one block of that type
 * (`{ path, equals }`, compared with `===`: a string or a number).
 */
/**
 * Pricelist v2 plan-card pins on /prijzen (`pricingCards`, four `plans`).
 * Each plan's title, tagline and price note; the price and period of the
 * three priced plans (Op maat has none in v2); the tag of plan 2 (the only
 * card with one); every feature text of every plan. A plan field that is
 * empty in the published page is not pinned (the generator refuses empty
 * text), so these stay per plan position.
 */
function PRICING_CARD_SPECS() {
  /**
   * @param {number} index
   * @param {string} field
   * @param {string} what
   */
  const plan = (index, field, what) => ({
    page: 'prijzen',
    blockType: 'pricingCards',
    pick: [{ rows: 'plans', index }],
    field,
    label: `v2 /prijzen plan ${index + 1} ${what}`,
  })
  const specs = []
  for (const index of [0, 1, 2, 3]) specs.push(plan(index, 'title', 'title'))
  specs.push(plan(1, 'tag', 'tag'))
  for (const index of [0, 1, 2, 3]) specs.push(plan(index, 'tagline', 'tagline'))
  for (const index of [0, 1, 2]) specs.push(plan(index, 'price', 'price'))
  for (const index of [0, 1, 2]) specs.push(plan(index, 'period', 'period'))
  for (const index of [0, 1, 2, 3]) specs.push(plan(index, 'priceNote', 'price note'))
  for (const index of [0, 1, 2, 3])
    specs.push({ ...plan(index, 'text', 'feature'), rows: 'features' })
  return specs
}

export const PINNED_BLOCKS = [
  { page: 'website', blockType: 'hero', field: 'header.title', label: '/website H1' },
  {
    page: 'contact',
    blockType: 'contact',
    field: 'header.title',
    label: '/contact form section heading',
  },
  // #107: Woerden hero, services, regio header, FAQ and page-CTA plain-text
  // fields. Rich-text leaves (regio body, FAQ answers) stay out; they wait
  // for Part C.
  {
    page: 'website-laten-maken-woerden',
    blockType: 'hero',
    field: 'header.eyebrow',
    label: '/woerden hero eyebrow',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'hero',
    field: 'header.title',
    label: '/woerden hero title',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'hero',
    field: 'header.intro',
    label: '/woerden hero intro',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'services',
    field: 'header.eyebrow',
    label: '/woerden services eyebrow',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'services',
    field: 'header.title',
    label: '/woerden services title',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'services',
    field: 'header.intro',
    label: '/woerden services intro',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'services',
    rows: 'cards',
    field: 'title',
    label: '/woerden services card title',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'services',
    rows: 'cards',
    field: 'description',
    label: '/woerden services card text',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'accordion',
    field: 'header.eyebrow',
    label: '/woerden FAQ eyebrow',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'accordion',
    field: 'header.title',
    label: '/woerden FAQ title',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'accordion',
    rows: 'items',
    field: 'title',
    label: '/woerden FAQ question',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'richText',
    field: 'header.eyebrow',
    label: '/woerden regio eyebrow',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'richText',
    field: 'header.title',
    label: '/woerden regio title',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'cta',
    field: 'eyebrow',
    label: '/woerden page CTA eyebrow',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'cta',
    field: 'title',
    label: '/woerden page CTA title',
  },
  {
    page: 'website-laten-maken-woerden',
    blockType: 'cta',
    field: 'text',
    label: '/woerden page CTA text',
  },
  // Batch A (copy plan section 1, scalar text). Plan ids in the labels.
  // The Batch A /prijzen tier pins (P2-02 Care feature 7, Op maat feature 3,
  // P2-17 Care feature 9) and P2-07 pricing intro were dropped on 9 Dec 2026:
  // the 3 Dec redesign replaced the `pricing` block with `pricingCards`
  // (pricelist v2 pins below).
  // P2-02 slot 2: /prijzen FAQ question 6. P2-02 slot 4: /prijzen closing CTA.
  {
    page: 'prijzen',
    blockType: 'accordion',
    // Position 1 since the 3 Dec redesign (the support question; was 5).
    pick: [{ rows: 'items', index: 1 }],
    field: 'title',
    label: 'P2-02 /prijzen FAQ question 6',
  },
  { page: 'prijzen', blockType: 'cta', field: 'title', label: 'P2-02 /prijzen CTA title' },
  { page: 'prijzen', blockType: 'cta', field: 'text', label: 'P2-02 /prijzen CTA text' },
  // P2-02 slot 5: /website closing CTA text. P2-04: /website hero intro.
  { page: 'website', blockType: 'cta', field: 'text', label: 'P2-02 /website CTA text' },
  { page: 'website', blockType: 'hero', field: 'header.intro', label: 'P2-04 /website hero intro' },
  // P2-16: revenue calculator title. P2-03 (partner hero intro), P2-06 (home
  // hero button 2) and P2-14/P2-15 (home platform CTA) were dropped on 9 Dec
  // 2026: those blocks no longer exist after the 3 Dec redesign.
  {
    page: 'partnerprogramma',
    blockType: 'revenueCalculator',
    field: 'title',
    label: 'P2-16 /partnerprogramma calculator title',
  },
  // P2-10: /over data block heading and intro.
  { page: 'over', blockType: 'contact', field: 'header.title', label: 'P2-10 /over data title' },
  { page: 'over', blockType: 'contact', field: 'header.intro', label: 'P2-10 /over data intro' },
  // P2-11: /platform FAQ question 5. P2-14: /platform diagram title.
  {
    page: 'platform',
    blockType: 'accordion',
    pick: [{ rows: 'items', index: 4 }],
    field: 'title',
    label: 'P2-11 /platform FAQ question 5',
  },
  {
    page: 'platform',
    blockType: 'diagram',
    field: 'title',
    label: 'P2-14 /platform diagram title',
  },
  // Pricelist v2 (Yaron, 9 Dec 2026; change plan B1): /prijzen hero, plan cards,
  // invoice rows, and the two home €49 fields. Plain text and textarea leaves only.
  { page: 'prijzen', blockType: 'productHero', field: 'title', label: 'v2 /prijzen hero title' },
  {
    page: 'prijzen',
    blockType: 'productHero',
    field: 'showcase.badge',
    label: 'v2 /prijzen hero badge',
  },
  ...PRICING_CARD_SPECS(),
  {
    page: 'prijzen',
    blockType: 'productShowcase',
    rows: 'invoiceRows',
    field: 'label',
    label: 'v2 /prijzen invoice row label',
  },
  {
    page: 'prijzen',
    blockType: 'productShowcase',
    rows: 'invoiceRows',
    field: 'amount',
    label: 'v2 /prijzen invoice row amount',
  },
  {
    page: 'home',
    blockType: 'productHero',
    field: 'priceChip.amount',
    label: 'v2 / hero price chip',
  },
  {
    page: 'home',
    blockType: 'doorCards',
    pick: [{ rows: 'doors', index: 1 }],
    field: 'price',
    label: 'v2 / door 2 price',
  },
  // BD-31 eyebrows (Marketeer's accp review, 9 Dec 2026; Yaron 13:31): an eyebrow
  // must not repeat its heading. Marketeer writes the new texts after merge.
  {
    page: 'prijzen',
    blockType: 'productHero',
    field: 'eyebrow',
    label: 'BD-31 /prijzen hero eyebrow',
  },
  {
    page: 'over',
    blockType: 'contact',
    field: 'header.eyebrow',
    label: 'BD-31 /over data eyebrow',
  },
]

/**
 * Footer global fields (same row-id pinning). The footer identity fields
 * (email, phone, address, kvk, btw, tagline, logo, infoLinks) and the menu
 * URLs are not content for this endpoint and are never listed.
 */
export const PINNED_GLOBALS = [
  {
    global: 'footer',
    pick: [{ rows: 'menuItems', index: 3 }],
    field: 'label',
    label: 'P2-06 footer menu item 4 label',
  },
  { global: 'footer', field: 'copyright', label: 'P2-22 footer copyright' },
]

/**
 * Niche landing pages (migration 20261213_001000_niche_landing_pages, Yaron's OK 12 Dec 2026).
 * The migration creates them as drafts, so the published pages API cannot show their ids.
 * It writes fixed row ids instead (src/lib/contentRefactor/nichePages.ts, `nicheId`), and
 * these pins are built from the same scheme without reading the API.
 * tests/unit/nichePages.unit.spec.ts checks that every pin is a plain-text leaf of the page the
 * migration builds, in its own locale, and that every plain-text leaf there is pinned. FAQ
 * answers (`body`, rich text) are seeded by the migration and never pinned. Until Yaron
 * publishes a page the endpoint refuses writes to it anyway (a draft is a conflict).
 */
export const NICHE_PAGES = [
  { key: 'cultuur', slug: 'website-voor-cultuur' },
  { key: 'praktijken', slug: 'website-voor-praktijken' },
  { key: 'kantoren', slug: 'website-voor-kantoren' },
  { key: 'ontwerpstudios', slug: 'voor-ontwerpstudios' },
]

/** Rows per niche page and locale: hero buttons, service cards, FAQ items. */
export const NICHE_SHAPE = { buttons: 2, cards: 5, faq: 4 }

/** The fixed row id the niche migration writes (same scheme as nicheId in nichePages.ts). */
export const nicheRowId = (locale, key, part) => `v1-20261212-${locale}-${key}-${part}`

/** Pins for the niche pages, in a fixed order: page, locale, block order. */
export function collectNichePins() {
  const pins = []
  for (const page of NICHE_PAGES) {
    for (const locale of LOCALES) {
      const id = (part) => nicheRowId(locale, page.key, part)
      const at = `${locale} niche /${page.slug}`
      const pin = (path, what) => pins.push({ path, comment: `${at} ${what}` })
      const hero = id('hero')
      for (const field of ['eyebrow', 'title', 'intro']) {
        pin(`layout.${hero}.header.${field}`, `hero ${field}`)
      }
      for (let n = 1; n <= NICHE_SHAPE.buttons; n++) {
        pin(`layout.${hero}.buttons.${id(`hero-btn-${n}`)}.label`, `hero button ${n} label`)
      }
      for (const field of ['title', 'description']) {
        for (let n = 1; n <= NICHE_SHAPE.cards; n++) {
          pin(`layout.${id('services')}.cards.${id(`card-${n}`)}.${field}`, `card ${n} ${field}`)
        }
      }
      pin(`layout.${id('note')}.text`, 'footnote')
      for (let n = 1; n <= NICHE_SHAPE.faq; n++) {
        pin(`layout.${id('faq')}.items.${id(`faq-${n}`)}.title`, `FAQ question ${n}`)
      }
      for (const field of ['eyebrow', 'title', 'text'])
        pin(`layout.${id('cta')}.${field}`, `CTA ${field}`)
      pin(`layout.${id('cta')}.button.label`, 'CTA button label')
    }
  }
  for (const { path } of pins) {
    const ids = path.split('.').filter((part) => part.startsWith('v1-'))
    for (const rowId of ids) assertId(rowId, 'niche', path)
  }
  return pins
}

// Payload row ids on D1 are 24-char lowercase hex (ObjectId-style). Rows written by the
// 3 Dec redesign migration carry readable ids of one fixed shape
// (`v5-20261127-nl-prijzen-plan-1`: version, date, locale, lowercase words). Both fit
// site-core's row-id alphabet (src/content/path.ts) and can never read as an index or a
// field name. Anything else is refused.
const ID_RE = /^(?:[0-9a-f]{24}|(?=.{1,64}$)v\d+-\d{8}-(?:nl|en)(?:-[a-z0-9]+)+)$/
const FETCH_TIMEOUT_MS = 15_000
const DEFAULT_URL = 'https://accp.rinsly.com'
const OUTPUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/contentAllowlist.ts')

/** Read a dotted path on a plain object. Missing segments yield undefined. */
export function readField(value, path) {
  if (typeof path !== 'string' || path === '') return undefined
  let current = value
  for (const segment of path.split('.')) {
    if (current == null || typeof current !== 'object' || !Object.hasOwn(current, segment)) {
      return undefined
    }
    current = current[segment]
  }
  return current
}

function leafName(field) {
  const parts = typeof field === 'string' ? field.split('.') : []
  return parts[parts.length - 1] ?? ''
}

function assertSpec(spec) {
  if (LEGAL_SLUGS.includes(spec.page)) {
    throw new Error(`refusing to pin a field on legal page "${spec.page}"`)
  }
  if (RICH_TEXT_LEAVES.has(leafName(spec.field))) {
    throw new Error(
      `refusing to pin rich-text field "${spec.field}" on "${spec.page ?? spec.global}"`,
    )
  }
  if (spec.rows && !ROW_FIELDS.has(spec.rows)) {
    throw new Error(`unsupported rows field "${spec.rows}" on "${spec.page ?? spec.global}"`)
  }
  for (const step of spec.pick ?? []) {
    if (!ROW_FIELDS.has(step.rows) || !Number.isInteger(step.index) || step.index < 0) {
      throw new Error(`unsupported pick step on "${spec.page ?? spec.global}"`)
    }
  }
}

function describeMatch(spec) {
  if (!spec.match) return ''
  return ` matching ${spec.match.path}=${JSON.stringify(spec.match.equals)}`
}

function assertText(value, locale, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${locale}: ${label} is empty or not text; refusing to pin it`)
  }
}

function assertId(id, locale, label) {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    throw new Error(`${locale}: ${label} has no usable row id`)
  }
}

/** The block row of a page that a spec entry points at. Throws unless there is exactly one. */
export function findBlock(docs, spec, locale) {
  assertSpec(spec)
  const pages = docs.filter((doc) => doc && doc.slug === spec.page)
  if (pages.length !== 1) {
    throw new Error(`${locale}: expected one page with slug "${spec.page}", found ${pages.length}`)
  }
  const layout = Array.isArray(pages[0].layout) ? pages[0].layout : []
  let blocks = layout.filter((block) => block && block.blockType === spec.blockType)
  if (spec.match) {
    const { path, equals } = spec.match
    if (
      typeof path !== 'string' ||
      path === '' ||
      (typeof equals !== 'string' && typeof equals !== 'number')
    ) {
      throw new Error(`${locale}: "${spec.blockType}" on "${spec.page}" has an unusable match`)
    }
    blocks = blocks.filter((block) => readField(block, path) === equals)
  }
  if (blocks.length !== 1) {
    throw new Error(
      `${locale}: expected one "${spec.blockType}" block on "${spec.page}"${describeMatch(spec)}, found ${blocks.length}`,
    )
  }
  const block = blocks[0]
  assertId(block.id, locale, `"${spec.blockType}" block on "${spec.page}"`)
  if (!spec.rows && !spec.pick) {
    assertText(readField(block, spec.field), locale, `${spec.page} ${spec.blockType} ${spec.field}`)
  }
  return block
}

/**
 * Walk `pick` steps from a document or block down to one row. Returns the row id
 * segments (`tiers.<id>.features.<id>`) and the row. Throws when a step is missing.
 */
function walkPick(root, spec, locale, where) {
  let node = root
  const segments = []
  for (const step of spec.pick ?? []) {
    const rows = node && Array.isArray(node[step.rows]) ? node[step.rows] : []
    const row = rows[step.index]
    if (!row || typeof row !== 'object') {
      throw new Error(`${locale}: ${where} has no ${step.rows}[${step.index}]; refusing to pin it`)
    }
    assertId(row.id, locale, `${where} ${step.rows}[${step.index}] row`)
    segments.push(step.rows, row.id)
    node = row
  }
  return { segments, node }
}

/** Pins for one spec on one already-located block, including array rows. */
export function pinsForBlock(block, spec, locale) {
  assertSpec(spec)
  const where = `${spec.page} ${spec.blockType}`
  if (spec.pick && spec.rows) {
    // `pick` down to one row, then pin `field` on every row of its `rows` array
    // (pricelist v2: every feature text of one plan card).
    const { segments, node } = walkPick(block, spec, locale, where)
    const rows = Array.isArray(node[spec.rows]) ? node[spec.rows].slice() : []
    if (rows.length === 0) {
      throw new Error(
        `${locale}: expected ${spec.rows} under ${where} ${segments.join('.')}, found 0`,
      )
    }
    rows.sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? '')))
    return rows.map((row, index) => {
      assertId(row.id, locale, `${where} ${segments.join('.')} ${spec.rows} row`)
      assertText(
        readField(row, spec.field),
        locale,
        `${where} ${segments.join('.')}.${spec.rows}.${spec.field}`,
      )
      return {
        path: `layout.${block.id}.${segments.join('.')}.${spec.rows}.${row.id}.${spec.field}`,
        comment: `${locale} ${spec.label} ${index + 1}`,
      }
    })
  }
  if (spec.pick) {
    const { segments, node } = walkPick(block, spec, locale, where)
    assertText(readField(node, spec.field), locale, `${where} ${segments.join('.')}.${spec.field}`)
    return [
      {
        path: `layout.${block.id}.${segments.join('.')}.${spec.field}`,
        comment: `${locale} ${spec.label}`,
      },
    ]
  }
  if (!spec.rows) {
    return [
      {
        path: `layout.${block.id}.${spec.field}`,
        comment: `${locale} ${spec.label}`,
      },
    ]
  }
  const rows = Array.isArray(block[spec.rows]) ? block[spec.rows].slice() : []
  if (rows.length === 0) {
    throw new Error(
      `${locale}: expected ${spec.rows} on "${spec.page}" ${spec.blockType}, found ${rows.length}`,
    )
  }
  // Sort by id so the module does not depend on the API's array order.
  rows.sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? '')))
  return rows.map((row, index) => {
    assertId(row.id, locale, `${spec.page} ${spec.blockType} ${spec.rows} row`)
    assertText(
      readField(row, spec.field),
      locale,
      `${spec.page} ${spec.blockType} ${spec.rows}.${spec.field}`,
    )
    return {
      path: `layout.${block.id}.${spec.rows}.${row.id}.${spec.field}`,
      comment: `${locale} ${spec.label} ${index + 1}`,
    }
  })
}

function assertGlobalSpec(spec) {
  if (RICH_TEXT_LEAVES.has(leafName(spec.field))) {
    throw new Error(`refusing to pin rich-text field "${spec.field}" on global "${spec.global}"`)
  }
  if (spec.global !== 'footer') {
    throw new Error(`unsupported global "${spec.global}"`)
  }
  for (const step of spec.pick ?? []) {
    if (!ROW_FIELDS.has(step.rows) || !Number.isInteger(step.index) || step.index < 0) {
      throw new Error(`unsupported pick step on global "${spec.global}"`)
    }
  }
}

/** Pins for one global spec in one locale. The global document has no row id of its own. */
export function pinsForGlobal(doc, spec, locale) {
  assertGlobalSpec(spec)
  if (!doc || typeof doc !== 'object') {
    throw new Error(`${locale}: response has no global "${spec.global}"`)
  }
  const where = `global ${spec.global}`
  const { segments, node } = walkPick(doc, spec, locale, where)
  assertText(readField(node, spec.field), locale, `${where} ${[...segments, spec.field].join('.')}`)
  return [
    {
      path: [...segments, spec.field].join('.'),
      comment: `${locale} ${spec.label}`,
    },
  ]
}

/** Pure: REST responses (`{ docs }` per locale) to the ordered pin list. */
export function collectPins(responses) {
  const pins = []
  for (const spec of PINNED_BLOCKS) {
    for (const locale of LOCALES) {
      const docs = responses[locale]?.docs
      if (!Array.isArray(docs)) throw new Error(`${locale}: response has no docs array`)
      const block = findBlock(docs, spec, locale)
      pins.push(...pinsForBlock(block, spec, locale))
    }
  }
  // Draft pages with fixed ids: not in the published API, pinned by construction.
  pins.push(...collectNichePins())
  return pins
}

/** Pure: REST responses (`{ globals }` per locale) to the ordered global pin list. */
export function collectGlobalPins(responses) {
  const pins = []
  for (const spec of PINNED_GLOBALS) {
    for (const locale of LOCALES) {
      const globals = responses[locale]?.globals
      if (!globals || typeof globals !== 'object') {
        throw new Error(`${locale}: response has no globals`)
      }
      pins.push(...pinsForGlobal(globals[spec.global], spec, locale))
    }
  }
  // A path with no row id (`copyright`) is the same string in both locales: list it once.
  const byPath = new Map()
  for (const pin of pins) {
    const seen = byPath.get(pin.path)
    if (!seen) {
      byPath.set(pin.path, {
        ...pin,
        locales: [pin.comment.split(' ')[0]],
        rest: pin.comment.split(' ').slice(1).join(' '),
      })
    } else {
      seen.locales.push(pin.comment.split(' ')[0])
    }
  }
  return [...byPath.values()].map((pin) => ({
    path: pin.path,
    comment: `${pin.locales.join('+')} ${pin.rest}`,
  }))
}

/** Pure: the full text of src/contentAllowlist.ts. */
export function renderModule(pins, globalPins = []) {
  const lines = [
    '// GENERATED by scripts/content-allowlist-ids.mjs --write. Do not edit by hand:',
    '// `node scripts/content-allowlist-ids.mjs --check` fails when this file is stale.',
    '// How and when to regenerate: docs/content-endpoint.md.',
    "import type { ContentAllowlist } from '@rinsly-com/site-core/content'",
    '',
    '/**',
    ' * What the content endpoint may write on rinsly.com (POST /api/rinsly/content).',
    ' * Anything not listed is denied. RINSLY_CONTENT_ALLOWLIST stays unset: when it',
    ' * is set it replaces this list, and a secret cannot be reviewed in a PR.',
    ' */',
    'export const contentAllowlist = {',
    '  collections: {',
    '    pages: [',
    '      // SEO title and description, localized. Applies to every page: a top-level',
    '      // path cannot be scoped to one page.',
    ...PAGE_SCALARS.map((path) => `      '${path}',`),
    '      // Pinned to one block row by its Payload row id (per locale).',
    ...pins.map((pin) => `      '${pin.path}', // ${pin.comment}`),
    '    ],',
    '  },',
    ...(globalPins.length
      ? [
          '  globals: {',
          '    footer: [',
          '      // Pinned to one menu row by its Payload row id (per locale).',
          ...globalPins.map((pin) => `      '${pin.path}', // ${pin.comment}`),
          '    ],',
          '  },',
        ]
      : []),
    '} as const satisfies ContentAllowlist',
    '',
  ]
  return lines.join('\n')
}

async function fetchResponses(origin) {
  const out = {}
  for (const locale of LOCALES) {
    const url = new URL('/api/pages', origin)
    url.search = new URLSearchParams({
      limit: '100',
      depth: '0',
      pagination: 'false',
      draft: 'false',
      locale,
    }).toString()
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!res.ok)
      throw new Error(`GET ${url.origin}${url.pathname} (${locale}) -> HTTP ${res.status}`)
    out[locale] = await res.json()
    const globals = {}
    for (const slug of new Set(PINNED_GLOBALS.map((spec) => spec.global))) {
      const gurl = new URL(`/api/globals/${slug}`, origin)
      gurl.search = new URLSearchParams({ depth: '0', draft: 'false', locale }).toString()
      const gres = await fetch(gurl, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
      if (!gres.ok) {
        throw new Error(`GET ${gurl.origin}${gurl.pathname} (${locale}) -> HTTP ${gres.status}`)
      }
      globals[slug] = await gres.json()
    }
    out[locale].globals = globals
  }
  return out
}

function readResponses(files) {
  const out = {}
  for (const locale of LOCALES) out[locale] = JSON.parse(readFileSync(files[locale], 'utf8'))
  return out
}

export function parseArgs(argv) {
  const opts = { mode: 'print', url: DEFAULT_URL, files: {} }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--write') opts.mode = 'write'
    else if (arg === '--check') opts.mode = 'check'
    else if (arg === '--url') opts.url = argv[++i]
    else if (arg === '--nl' || arg === '--en') opts.files[arg.slice(2)] = argv[++i]
    else throw new Error(`unknown argument: ${arg}`)
  }
  const given = LOCALES.filter((locale) => opts.files[locale])
  if (given.length !== 0 && given.length !== LOCALES.length)
    throw new Error('pass both --nl and --en')
  if (opts.mode === 'write' && opts.files.nl) {
    // Fixture files are not accp: writing pins from them would be a quiet mistake.
    throw new Error('--write needs --url (the real pages API), not fixture files')
  }
  return opts
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const responses = opts.files.nl ? readResponses(opts.files) : await fetchResponses(opts.url)
  const text = renderModule(collectPins(responses), collectGlobalPins(responses))
  if (opts.mode === 'print') {
    process.stdout.write(text)
  } else if (opts.mode === 'write') {
    writeFileSync(OUTPUT, text)
    console.log(`wrote ${OUTPUT}`)
  } else {
    const current = readFileSync(OUTPUT, 'utf8')
    if (current === text) console.log('src/contentAllowlist.ts is up to date')
    else {
      console.error('src/contentAllowlist.ts is stale: run with --write and review the diff')
      process.exitCode = 1
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
