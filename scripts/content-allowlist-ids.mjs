#!/usr/bin/env node
/**
 * Generates src/contentAllowlist.ts: the full marketing content-endpoint
 * allowlist for rinsly.com, with every block and array row id pinned.
 *
 *   node scripts/content-allowlist-ids.mjs                 print the module (accp public API)
 *   node scripts/content-allowlist-ids.mjs --write         rewrite src/contentAllowlist.ts
 *   node scripts/content-allowlist-ids.mjs --check         exit 1 when src/contentAllowlist.ts is stale
 *   --url <origin>      read pages/globals from <origin> (default https://accp.rinsly.com).
 *   --nl <file> --en <file>
 *                       read the two REST responses from files instead (offline, tests).
 *                       Each file is `{ docs, globals: { header, footer } }`.
 *
 * Read-only: only GET requests against the public pages and globals APIs
 * (published documents, no credentials) or local files.
 *
 * Why ids are pinned: site-core's allowlist cannot scope a wildcard pattern to
 * exclude legal pages, so pinning every marketing block/row id keeps legal
 * pages (/privacy, /voorwaarden, /prijsvraag-actievoorwaarden,
 * /prijsvraag-privacy) completely closed while covering all marketing pages
 * and globals.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const LOCALES = ['nl', 'en']

/**
 * Document-level localized fields on pages. Top-level paths cannot be scoped
 * to one page; slug, meta.noindex, meta.image and workflow fields stay closed.
 */
export const PAGE_SCALARS = ['meta.title', 'meta.description']

/** Legal pages: never pin any block or rich-text document on these slugs. */
export const LEGAL_SLUGS = [
  'privacy',
  'voorwaarden',
  'domeinnaamregistratie',
  'prijsvraag-actievoorwaarden',
  'prijsvraag-privacy',
]

const LEGAL_SLUG_SET = new Set(LEGAL_SLUGS)

/**
 * Strictly marketing plain-text leaves per block type.
 * Layout/style enums (variant, layout, alignment, width, kind, frameKind,
 * showForm, showPhone, featured, recommended, included, newTab), link targets
 * (url, page, type, anchor), icons, and Lawyer-reviewed contest legal/email
 * fields (boxes, privacyLine, organiser, verifyEmail, errors, labels, messages)
 * are intentionally omitted.
 */
export const MARKETING_BLOCK_TEXT_FIELDS = {
  hero: ['header.eyebrow', 'header.title', 'header.intro', 'buttons.*.label'],
  services: [
    'header.eyebrow',
    'header.title',
    'header.intro',
    'cards.*.title',
    'cards.*.description',
    'cards.*.features.*.text',
  ],
  pricing: [
    'header.eyebrow',
    'header.title',
    'header.intro',
    'tiers.*.name',
    'tiers.*.for',
    'tiers.*.price',
    'tiers.*.per',
    'tiers.*.priceNote',
    'tiers.*.badge',
    'tiers.*.features.*.text',
  ],
  cta: ['eyebrow', 'title', 'text', 'button.label'],
  contact: [
    'header.eyebrow',
    'header.title',
    'header.intro',
    'items.*.label',
    'items.*.value',
    'buttons.*.label',
  ],
  accordion: [
    'header.eyebrow',
    'header.title',
    'header.subtitle',
    'header.intro',
    'items.*.title',
  ],
  buttonRow: ['buttons.*.label'],
  richText: ['header.eyebrow', 'header.title', 'header.intro'],
  note: ['text'],
  revenueCalculator: ['eyebrow', 'title', 'intro', 'footnote'],
  diagram: ['eyebrow', 'title', 'caption'],
  productHero: [
    'eyebrow',
    'title',
    'sub',
    'priceChip.amount',
    'priceChip.suffix',
    'buttons.*.label',
    'showcase.badge',
    'showcase.caption',
    'showcase.saveLabel',
    'showcase.liveLabel',
    'showcase.stagingLabel',
  ],
  doorCards: [
    'eyebrow',
    'title',
    'doors.*.label',
    'doors.*.title',
    'doors.*.price',
    'doors.*.priceNote',
    'doors.*.howLine',
    'doors.*.bullets.*.text',
    'doors.*.finePrint',
    'doors.*.button.label',
  ],
  stepsShowcase: [
    'eyebrow',
    'title',
    'intro',
    'steps.*.label',
    'steps.*.title',
    'steps.*.text',
  ],
  trustBar: ['items.*.text'],
  pricingCards: [
    'eyebrow',
    'title',
    'plans.*.title',
    'plans.*.tag',
    'plans.*.tagline',
    'plans.*.price',
    'plans.*.period',
    'plans.*.priceNote',
    'plans.*.features.*.text',
    'plans.*.button.label',
    'sharedLine',
    'limitsNote',
  ],
  productShowcase: [
    'eyebrow',
    'title',
    'sub',
    'bullets.*.text',
    'frame.title',
    'invoiceRows.*.label',
    'invoiceRows.*.amount',
    'button.label',
  ],
  ladderSteps: [
    'eyebrow',
    'title',
    'intro',
    'rungs.*.name',
    'rungs.*.percent',
    'rungs.*.text',
    'footnote',
  ],
  contestBar: ['eyebrow', 'title', 'detail', 'buttonLabel'],
  contestEntry: [
    'eyebrow',
    'title',
    'intro',
    'submitLabel',
    'declineNote',
    'share.title',
    'share.text',
    'share.buttonLabel',
    'share.shareText',
    'share.copyLabel',
    'share.copiedLabel',
  ],
}

/**
 * Whole rich-text (Lexical) document leaves per block type, placed under
 * `documents.collections.pages` (never on LEGAL_SLUGS).
 */
export const MARKETING_BLOCK_DOCUMENT_FIELDS = {
  richText: ['content'],
  accordion: ['items.*.body'],
}

/**
 * Strictly marketing copy on globals. Identity/legal fields (kvk, btw, email,
 * phone, address), logo uploads, and link targets (url, page, type, anchor,
 * newTab) stay closed.
 */
export const MARKETING_GLOBAL_FIELDS = {
  header: ['cta.label', 'navItems.*.label'],
  footer: ['tagline', 'copyright', 'menuItems.*.label', 'infoLinks.*.label'],
}

/** Niche landing pages (migration 20261213_001000). Kept for deterministic draft pins. */
export const NICHE_PAGES = [
  { key: 'cultuur', slug: 'website-voor-cultuur' },
  { key: 'praktijken', slug: 'website-voor-praktijken' },
  { key: 'kantoren', slug: 'website-voor-kantoren' },
  { key: 'ontwerpstudios', slug: 'voor-ontwerpstudios' },
]

export const NICHE_SHAPE = { buttons: 2, cards: 5, faq: 4 }

export const nicheRowId = (locale, key, part) => `v1-20261212-${locale}-${key}-${part}`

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
      for (const field of ['eyebrow', 'title', 'text']) {
        pin(`layout.${id('cta')}.${field}`, `CTA ${field}`)
      }
      pin(`layout.${id('cta')}.button.label`, 'CTA button label')
    }
  }
  for (const { path } of pins) {
    const ids = path.split('.').filter((part) => part.startsWith('v1-'))
    for (const rowId of ids) assertId(rowId, 'niche', path)
  }
  return pins
}

// Payload ObjectIds (24 hex) and migration-written readable ids (vN/refactor-YYYYMMDD-locale-...).
// Both fit site-core's row-id alphabet and cannot collide with numeric indexes or field names.
export const ID_RE =
  /^(?:[0-9a-f]{24}|(?=.{1,64}$)(?:v\d+|refactor)-\d{8}-(?:nl|en)(?:-[a-z0-9]+)+)$/
const FETCH_TIMEOUT_MS = 15_000
const DEFAULT_URL = 'https://accp.rinsly.com'
const OUTPUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/contentAllowlist.ts')

function assertId(id, locale, label) {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    throw new Error(`${locale}: ${label} has no usable row id`)
  }
}

/**
 * Expand a dotted pattern (where `*` stands for an array row) against a live
 * object into concrete row-id paths, sorted by row id for deterministic output.
 */
function expandPattern(node, segments, prefix, locale, ctx) {
  if (segments.length === 0) return [prefix.join('.')]
  const [head, ...rest] = segments
  if (head === '*') {
    if (!Array.isArray(node)) return []
    const rows = node.slice().sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? '')))
    const out = []
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      assertId(row.id, locale, `${ctx} ${prefix.join('.')} row`)
      out.push(...expandPattern(row, rest, [...prefix, row.id], locale, ctx))
    }
    return out
  }
  if (rest.length === 0) {
    return [[...prefix, head].join('.')]
  }
  const next = node && typeof node === 'object' && Object.hasOwn(node, head) ? node[head] : undefined
  if (next === undefined || next === null) return []
  return expandPattern(next, rest, [...prefix, head], locale, ctx)
}

function collectBlockPaths(responses, fieldMap) {
  const pins = []
  const seen = new Set()
  for (const locale of LOCALES) {
    const docs = responses[locale]?.docs
    if (!Array.isArray(docs)) throw new Error(`${locale}: response has no docs array`)
    const sortedDocs = docs
      .slice()
      .sort((a, b) => String(a?.slug ?? '').localeCompare(String(b?.slug ?? '')))
    for (const doc of sortedDocs) {
      if (!doc || typeof doc.slug !== 'string' || LEGAL_SLUG_SET.has(doc.slug)) continue
      const layout = Array.isArray(doc.layout) ? doc.layout : []
      const sortedBlocks = layout
        .slice()
        .sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? '')))
      for (const block of sortedBlocks) {
        if (!block || typeof block.blockType !== 'string') continue
        const patterns = Object.hasOwn(fieldMap, block.blockType)
          ? fieldMap[block.blockType]
          : undefined
        if (!patterns) {
          if (!Object.hasOwn(MARKETING_BLOCK_TEXT_FIELDS, block.blockType)) {
            throw new Error(
              `${locale}: unknown blockType "${block.blockType}" on "/${doc.slug}"; add it to MARKETING_BLOCK_TEXT_FIELDS`,
            )
          }
          continue
        }
        assertId(block.id, locale, `"${block.blockType}" block on "/${doc.slug}"`)
        for (const pattern of patterns) {
          const paths = expandPattern(
            block,
            pattern.split('.'),
            ['layout', block.id],
            locale,
            `/${doc.slug} ${block.blockType}`,
          )
          for (const path of paths) {
            if (seen.has(path)) continue
            seen.add(path)
            pins.push({
              path,
              comment: `${locale} /${doc.slug} ${block.blockType} ${pattern}`,
            })
          }
        }
      }
    }
  }
  return pins
}

/** Pure: REST responses (`{ docs }` per locale) to the ordered plain-text page pins. */
export function collectPins(responses) {
  const nichePins = collectNichePins()
  const nicheByPath = new Map(nichePins.map((pin) => [pin.path, pin]))
  const discovered = collectBlockPaths(responses, MARKETING_BLOCK_TEXT_FIELDS)
  const pins = []
  const seen = new Set()
  for (const pin of discovered) {
    // Keep the niche migration comment verbatim so nichePages.unit.spec.ts stays exact.
    const resolved = nicheByPath.get(pin.path) ?? pin
    if (!seen.has(resolved.path)) {
      seen.add(resolved.path)
      pins.push(resolved)
    }
  }
  for (const pin of nichePins) {
    if (!seen.has(pin.path)) {
      seen.add(pin.path)
      pins.push(pin)
    }
  }
  return pins
}

/** Pure: REST responses (`{ docs }` per locale) to the ordered rich-text document pins. */
export function collectDocumentPins(responses) {
  return collectBlockPaths(responses, MARKETING_BLOCK_DOCUMENT_FIELDS)
}

/** Pure: REST responses (`{ globals }` per locale) to ordered pins per global (`header`, `footer`). */
export function collectGlobalPins(responses) {
  const out = {}
  for (const [globalSlug, patterns] of Object.entries(MARKETING_GLOBAL_FIELDS)) {
    const byPath = new Map()
    for (const locale of LOCALES) {
      const globals = responses[locale]?.globals
      if (!globals || typeof globals !== 'object') {
        throw new Error(`${locale}: response has no globals`)
      }
      const doc = globals[globalSlug]
      if (!doc || typeof doc !== 'object') {
        throw new Error(`${locale}: response has no global "${globalSlug}"`)
      }
      for (const pattern of patterns) {
        const paths = expandPattern(doc, pattern.split('.'), [], locale, `global ${globalSlug}`)
        for (const path of paths) {
          const seen = byPath.get(path)
          if (!seen) {
            byPath.set(path, { path, locales: [locale], label: `${globalSlug} ${pattern}` })
          } else if (!seen.locales.includes(locale)) {
            seen.locales.push(locale)
          }
        }
      }
    }
    out[globalSlug] = [...byPath.values()].map((pin) => ({
      path: pin.path,
      comment: `${pin.locales.join('+')} ${pin.label}`,
    }))
  }
  return out
}

/** Pure: the full text of src/contentAllowlist.ts. */
export function renderModule(pins, globalPins = {}, documentPins = []) {
  const globalEntries = Object.entries(globalPins).filter(([, list]) => list.length > 0)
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
    ...PAGE_SCALARS.map((path) => `      '${path}',`),
    ...pins.map((pin) => `      '${pin.path}', // ${pin.comment}`),
    '    ],',
    '  },',
    ...(globalEntries.length
      ? [
          '  globals: {',
          ...globalEntries.flatMap(([slug, list]) => [
            `    ${slug}: [`,
            ...list.map((pin) => `      '${pin.path}', // ${pin.comment}`),
            '    ],',
          ]),
          '  },',
        ]
      : []),
    ...(documentPins.length
      ? [
          '  documents: {',
          '    collections: {',
          '      pages: [',
          ...documentPins.map((pin) => `        '${pin.path}', // ${pin.comment}`),
          '      ],',
          '    },',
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
    if (!res.ok) {
      throw new Error(`GET ${url.origin}${url.pathname} (${locale}) -> HTTP ${res.status}`)
    }
    out[locale] = await res.json()
    const globals = {}
    for (const slug of Object.keys(MARKETING_GLOBAL_FIELDS)) {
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
  if (given.length !== 0 && given.length !== LOCALES.length) {
    throw new Error('pass both --nl and --en')
  }
  if (opts.mode === 'write' && opts.files.nl) {
    throw new Error('--write needs --url (the real pages API), not fixture files')
  }
  return opts
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const responses = opts.files.nl ? readResponses(opts.files) : await fetchResponses(opts.url)
  const text = renderModule(
    collectPins(responses),
    collectGlobalPins(responses),
    collectDocumentPins(responses),
  )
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
