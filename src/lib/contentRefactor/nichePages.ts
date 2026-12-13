/**
 * The four niche landing pages (Yaron's OK, 12 Dec 2026 23:44 Amsterdam, relayed by Management):
 * /website-voor-cultuur, /website-voor-praktijken, /website-voor-kantoren and
 * /voor-ontwerpstudios, NL and EN. Copy: nichePagesCopy.ts (Marketeer's drafts, Lawyer GO).
 * Layout model: the Woerden page (id 11): hero (2 buttons) → services (5 cards) → note
 * (footnote ¹) → accordion (4 FAQ) → cta.
 *
 * The content endpoint cannot create pages, so migration 20261213_001000_niche_landing_pages
 * creates them here, as drafts only:
 *  - A page is created only when no page (draft or published) has its slug. A page that
 *    exists is never written: unchanged when its latest draft is exactly what this builds,
 *    otherwise skipped and logged (edited by hand, or already published).
 *  - Every page is created with `_status: 'draft'` and `meta.noindex: true`. Nothing is
 *    published: anonymous reads (`authenticatedOrPublished`), the static prod build and the
 *    sitemap never see a draft. Yaron publishes in the accp CMS after his OK.
 *  - Block and row ids are fixed (`v1-20261212-<locale>-<page>-<part>`), so the content
 *    allowlist can pin them before the pages are ever published
 *    (scripts/content-allowlist-ids.mjs, NICHE_PAGES; tests/unit/nichePages.unit.spec.ts
 *    checks both sides agree).
 *  - Links go to the contact page and the secondary target by page id. When one of those pages
 *    is missing (a fresh database before the seed) nothing is created and the run says why.
 *
 * Eyebrows: Yaron, 13 Dec 2026 01:11 Amsterdam: "Also i would like you to remove most
 * eyebrows. Only when they are absolutely needed (which is almost never)". The hero and CTA
 * eyebrows are seeded empty. Both renderers skip an empty eyebrow, and the hero picture
 * (StoryHero) depends on the eyebrow only for /platform and /over, so no niche page changes
 * beyond the label. The eyebrow paths stay allowlisted, so one can be added later.
 *
 * FAQ answers are rich text, which the endpoint refuses, so this seeds the full copy. The
 * endpoint also refuses any write on a page whose current state is a draft (conflict), so
 * plain-text changes through the endpoint start after Yaron publishes.
 */
import type { Payload, PayloadRequest } from 'payload'

import { type Json, type Obj, lexicalParagraphs, sameValue } from './edit'
import type { Locale } from './pages'
import { fromSlugRefs, toSlugRefs } from './refs'
import { pageIds } from './run'
import { NICHE_PAGES, type NicheKey, type NichePageDef } from './nichePagesCopy'

export { NICHE_PAGES }

export const NICHE_LOCALES: readonly Locale[] = ['nl', 'en']

/** Fixed row id. Fits the allowlist generator's readable-id shape (`v<n>-<date>-<locale>-...`). */
export const nicheId = (locale: Locale, key: NicheKey, part: string): string =>
  `v1-20261212-${locale}-${key}-${part}`

/** Contact page slug: every primary button and every closing CTA button goes there. */
export const NICHE_CONTACT_SLUG = 'contact'

const pageRef = (slug: string): Json => `@${slug}`

/** The layout of one niche page in one locale, with `@slug` page references. */
export function buildNicheLayout(def: NichePageDef, locale: Locale): Json[] {
  const c = def.copy[locale]
  const id = (part: string) => nicheId(locale, def.key, part)
  const secondary: Obj =
    'page' in def.secondary
      ? {
          id: id('hero-btn-2'),
          label: c.buttons[1],
          type: 'internal',
          page: pageRef(def.secondary.page),
          variant: 'secondary',
        }
      : {
          id: id('hero-btn-2'),
          label: c.buttons[1],
          type: 'external',
          url: def.secondary.url,
          newTab: false,
          variant: 'secondary',
        }
  return [
    {
      id: id('hero'),
      blockType: 'hero',
      variant: 'quiet',
      header: { eyebrow: '', title: c.title, intro: c.intro },
      buttons: [
        {
          id: id('hero-btn-1'),
          label: c.buttons[0],
          type: 'internal',
          page: pageRef(NICHE_CONTACT_SLUG),
          variant: 'primary',
        },
        secondary,
      ],
    },
    {
      id: id('services'),
      blockType: 'services',
      cards: c.cards.map((card, i) => ({
        id: id(`card-${String(i + 1)}`),
        title: card.title,
        description: card.description,
      })),
    },
    { id: id('note'), blockType: 'note', text: c.note },
    {
      id: id('faq'),
      blockType: 'accordion',
      items: c.faq.map((item, i) => ({
        id: id(`faq-${String(i + 1)}`),
        title: item.q,
        body: lexicalParagraphs(item.a),
      })),
    },
    {
      id: id('cta'),
      blockType: 'cta',
      eyebrow: '',
      title: c.ctaTitle,
      text: c.ctaText,
      button: {
        label: c.ctaButton,
        type: 'internal',
        page: pageRef(NICHE_CONTACT_SLUG),
        variant: 'primary',
      },
    },
  ]
}

export type NichePageDoc = { title: string; layout: Json[]; meta: Obj }

/** Title, layout and meta of one niche page in one locale (`@slug` references). */
export function buildNichePage(def: NichePageDef, locale: Locale): NichePageDoc {
  const c = def.copy[locale]
  return {
    title: def.pageTitle[locale],
    layout: buildNicheLayout(def, locale),
    meta: { title: c.metaTitle, description: c.metaDescription, noindex: true },
  }
}

/** Slugs every niche page links to by page id. */
export function nicheLinkSlugs(): string[] {
  const slugs = new Set<string>([NICHE_CONTACT_SLUG])
  for (const def of NICHE_PAGES) if ('page' in def.secondary) slugs.add(def.secondary.page)
  return [...slugs].sort()
}

export type NicheReport = { created: string[]; unchanged: string[]; skipped: string[] }

const comparable = (raw: Obj, slugById: Map<number, string>): NichePageDoc =>
  toSlugRefs(
    {
      title: typeof raw.title === 'string' ? raw.title : '',
      layout: (raw.layout ?? []) as Json[],
      meta: (raw.meta ?? {}) as Obj,
    },
    slugById,
  )

/** Up: create the missing niche pages as drafts. Never publishes, never overwrites. */
export async function runNichePages({
  payload,
  req,
}: {
  payload: Payload
  req?: PayloadRequest
}): Promise<NicheReport> {
  const report: NicheReport = { created: [], unchanged: [], skipped: [] }
  const say = (line: string) => {
    payload.logger.info(`[niche-pages] ${line}`)
  }
  const { idBySlug, slugById } = await pageIds(payload, req)

  const missingLinks = nicheLinkSlugs().filter((slug) => !idBySlug.has(slug))
  if (missingLinks.length > 0) {
    for (const def of NICHE_PAGES) {
      report.skipped.push(
        `${def.slug}: link target page(s) ${missingLinks.join(', ')} not found (fresh database?), nothing created`,
      )
    }
  } else {
    for (const def of NICHE_PAGES) {
      const existing = idBySlug.get(def.slug)
      if (existing !== undefined) {
        let same = true
        let live = false
        for (const locale of NICHE_LOCALES) {
          const raw = (await payload.findByID({
            collection: 'pages',
            id: existing,
            locale,
            fallbackLocale: false,
            depth: 0,
            draft: true,
            req,
          })) as unknown as Obj
          if (raw._status !== 'draft') live = true
          if (!sameValue(comparable(raw, slugById), buildNichePage(def, locale))) same = false
        }
        if (same && !live) report.unchanged.push(def.slug)
        else
          report.skipped.push(
            `${def.slug}: page already exists (${live ? 'published' : 'edited'}), not overwriting`,
          )
        continue
      }
      const data = (locale: Locale) => ({
        ...fromSlugRefs(buildNichePage(def, locale), idBySlug),
        _status: 'draft',
      })
      const created = (await payload.create({
        collection: 'pages',
        locale: 'nl',
        draft: true,
        depth: 0,
        req,
        data: { slug: def.slug, ...data('nl') } as never,
      })) as unknown as { id: number }
      await payload.update({
        collection: 'pages',
        id: created.id,
        locale: 'en',
        draft: true,
        depth: 0,
        req,
        data: data('en') as never,
      })
      report.created.push(`${def.slug} (id ${String(created.id)}, nl+en draft)`)
    }
  }
  for (const line of report.created) say(`created ${line}`)
  for (const line of report.unchanged) say(`unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[niche-pages] SKIPPED ${line}`)
  return report
}
