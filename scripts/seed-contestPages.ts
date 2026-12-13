/**
 * Seed the three Woerden contest CMS pages (prijsvraag,
 * prijsvraag-actievoorwaarden, prijsvraag-privacy) as drafts, with NL and EN
 * locales. Default: draft:true and _status 'draft'. Never uses
 * publishSpecificLocale unless CONTEST_SEED_PUBLISH=1 or --publish is set
 * (off by default; the accp workflow must not set it).
 *
 * Reuses beginSeed / RINSLY_HANDED_OVER / seedLock. Touches only those three
 * pages: it never writes the header or footer globals, it never writes a
 * slug that already has a published page (any locale), and it never
 * overwrites a non-empty title or any other filled field (a title-only
 * draft stub keeps its title).
 *
 * onContentPublished (→ triggerDeploy) is not fired for a draft-only write:
 * site-core's withPagesPublishHooks only calls the callback when doc or
 * previousDoc has _status === 'published' (@rinsly-com/site-core/src/config/buildSiteConfig.ts,
 * withPagesPublishHooks afterChange). This script also refuses to run if
 * DEPLOY_DISPATCH_URL or DEPLOY_DISPATCH_TOKEN is set, and blanks them
 * before getPayload, so triggerDeploy can only log 'skipped'.
 *
 * Copy: scripts/seed-contest-copy.ts.
 */

import type { Payload } from 'payload'

import { CONTEST_PAGES, type ContestLocale } from '../src/lib/contestSlugs'
import { idRowSchema } from '../src/lib/rows'
import { CONTEST_FORM_V1213_COPY } from '../src/lib/contestFormCopy'
import { CONTEST_SEED_COPY, type ProseNode } from './seed-contest-copy'
import {
  CONTEST_SEED_SLUGS,
  pageHasPublishedLocale,
  planLocaleWrite,
  seedLocaleWriteData,
  type LocaleDoc,
} from './seed-contestLib'

type Locale = ContestLocale
type PayloadInstance = Payload

function inline(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)
    .filter(Boolean)
    .flatMap((part): object[] => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
      if (link) {
        return [
          {
            type: 'link',
            fields: { linkType: 'custom', url: link[2], newTab: false },
            children: [
              {
                type: 'text',
                text: link[1],
                format: 0,
                detail: 0,
                mode: 'normal',
                style: '',
                version: 1,
              },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 3,
          },
        ]
      }
      const bold = part.startsWith('**') && part.endsWith('**')
      return [
        {
          type: 'text',
          text: bold ? part.slice(2, -2) : part,
          format: bold ? 1 : 0,
          detail: 0,
          mode: 'normal',
          style: '',
          version: 1,
        },
      ]
    })
}

const base = { format: '', indent: 0, version: 1, direction: 'ltr' as const }

export function proseToLexical(nodes: readonly ProseNode[]) {
  return {
    root: {
      type: 'root',
      ...base,
      children: nodes.map((node) => {
        if ('h' in node) return { type: 'heading', tag: 'h3', ...base, children: inline(node.h) }
        if ('ul' in node || 'ol' in node) {
          const ordered = 'ol' in node
          const items = 'ol' in node ? node.ol : node.ul
          return {
            type: 'list',
            listType: ordered ? 'number' : 'bullet',
            tag: ordered ? 'ol' : 'ul',
            start: 1,
            ...base,
            children: items.map((text, i) => ({
              type: 'listitem',
              value: i + 1,
              ...base,
              children: inline(text),
            })),
          }
        }
        return { type: 'paragraph', ...base, textFormat: 0, textStyle: '', children: inline(node.p) }
      }),
    },
  }
}

const sectionBlock = (section: { title: string; prose: readonly ProseNode[]; anchor?: string }) => ({
  blockType: 'richText',
  width: 'narrow',
  header: { title: section.title },
  content: proseToLexical(section.prose),
  ...(section.anchor ? { anchor: section.anchor } : {}),
})

function landingLayout(locale: Locale): Record<string, unknown>[] {
  const page = CONTEST_SEED_COPY.landing[locale]
  const form = page.form
  const blocks: Record<string, unknown>[] = [
    { blockType: 'hero', variant: 'default', header: page.hero },
    ...page.sections.map(sectionBlock),
  ]
  blocks.push(
    sectionBlock({
      title: form.title,
      prose: [{ p: page.formLead }],
      anchor: 'meedoen',
    }),
  )
  blocks.push({
    blockType: 'accordion',
    anchor: 'vragen',
    header: { title: page.faq.title },
    items: page.faq.items.map((item) => ({
      title: item.q,
      body: proseToLexical([{ p: item.a }]),
    })),
  })
  const v1213 = CONTEST_FORM_V1213_COPY[locale]
  blocks.push({
    blockType: 'contestEntry',
    title: form.title,
    intro: form.intro,
    labels: v1213.labels,
    boxes: v1213.boxes,
    privacyLine: v1213.privacyLine,
    privacyLineLinkLabel: v1213.privacyLineLinkLabel,
    declineNote: form.declineNote,
    submitLabel: v1213.submitLabel,
    messages: form.messages,
    errors: v1213.errors,
    verifyEmail: form.verifyEmail,
    share: v1213.share,
    organiser: form.organiser,
  })
  return blocks
}

function legalLayout(
  kind: 'terms' | 'privacy',
  locale: Locale,
): Record<string, unknown>[] {
  const page = CONTEST_SEED_COPY[kind][locale]
  return page.sections.map((section) => sectionBlock(section))
}

function pageTitle(slug: string, locale: Locale): string {
  if (slug === CONTEST_PAGES.landing.cmsSlug) return CONTEST_SEED_COPY.landing[locale].pageTitle
  if (slug === CONTEST_PAGES.terms.cmsSlug) return CONTEST_SEED_COPY.terms[locale].pageTitle
  return CONTEST_SEED_COPY.privacy[locale].pageTitle
}

/** SEO description per page (C1 v3 spec §3); the migration sets the same texts on live drafts. */
export function pageMetaDescription(slug: string, locale: Locale): string {
  const map = CONTEST_SEED_COPY.metaDescriptions
  if (slug === CONTEST_PAGES.landing.cmsSlug) return map.prijsvraag[locale]
  if (slug === CONTEST_PAGES.terms.cmsSlug) return map['prijsvraag-actievoorwaarden'][locale]
  return map['prijsvraag-privacy'][locale]
}

export function pageLayout(slug: string, locale: Locale): Record<string, unknown>[] {
  if (slug === CONTEST_PAGES.landing.cmsSlug) return landingLayout(locale)
  if (slug === CONTEST_PAGES.terms.cmsSlug) return legalLayout('terms', locale)
  return legalLayout('privacy', locale)
}

export type SeededPageReport = {
  slug: string
  id: number
  nl: string
  en: string
  action: 'created' | 'updated' | 'kept'
  /** Present when the slug was skipped (e.g. a published page already exists). */
  note?: string
}

async function readLocale(
  payload: PayloadInstance,
  pageId: number,
  locale: Locale,
  draft: boolean,
): Promise<LocaleDoc> {
  const found = await payload.find({
    collection: 'pages',
    where: { id: { equals: pageId } },
    locale,
    fallbackLocale: false,
    draft,
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return found.docs[0]
}

/** Prefer the published row when a locale has been published; else the draft status. */
export function reportLocaleStatus(published: LocaleDoc, draft: LocaleDoc): string {
  if (published?._status === 'published') return 'published'
  if (typeof draft?._status === 'string') return draft._status
  if (typeof published?._status === 'string') return published._status
  return 'unknown'
}

/**
 * Create or finish the three contest pages. Exported for tests that inject a
 * Payload instance (or a compatible mock).
 */
export async function seedContestPages(
  payload: PayloadInstance,
  options?: { publish?: boolean; user?: { id?: unknown } | null },
): Promise<SeededPageReport[]> {
  const publishRequested = options?.publish ?? false
  const user = options?.user
  const reports: SeededPageReport[] = []

  for (const slug of CONTEST_SEED_SLUGS) {
    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: slug } },
      draft: true,
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const found = existing.docs.at(0)
    let pageId: number | undefined
    if (found !== undefined) {
      const stored = idRowSchema.safeParse(found)
      if (!stored.success) throw new Error(`seed-contest: page row ${slug} failed validation`)
      pageId = stored.data.id
    }
    let action: SeededPageReport['action'] = 'kept'
    if (pageId === undefined) {
      const createdRow = idRowSchema.safeParse(
        await payload.create({
          collection: 'pages',
          draft: true,
          locale: 'nl',
          overrideAccess: true,
          ...(user ? { user } : {}),
          data: {
            slug,
            title: pageTitle(slug, 'nl'),
            meta: { noindex: true, description: pageMetaDescription(slug, 'nl') },
            _status: 'draft',
          },
        }),
      )
      if (!createdRow.success) throw new Error(`seed-contest: created page ${slug} failed validation`)
      pageId = createdRow.data.id
      action = 'created'
    }

    const published = {
      nl: await readLocale(payload, pageId, 'nl', false),
      en: await readLocale(payload, pageId, 'en', false),
    }
    const drafts = {
      nl: await readLocale(payload, pageId, 'nl', true),
      en: await readLocale(payload, pageId, 'en', true),
    }

    // A published page (any locale) must not be written: even filling the
    // empty locale would fire onContentPublished because previousDoc is
    // published. Skip the slug and report clearly.
    let note: string | undefined
    if (pageHasPublishedLocale([published.nl, published.en])) {
      note = 'skipped: a published page with this slug already exists'
      const afterPublished = published
      const afterDraft = drafts
      reports.push({
        slug,
        id: pageId,
        nl: reportLocaleStatus(afterPublished.nl, afterDraft.nl),
        en: reportLocaleStatus(afterPublished.en, afterDraft.en),
        action: 'kept',
        note,
      })
      continue
    }

    for (const locale of ['nl', 'en'] as const) {
      const plan = planLocaleWrite(published[locale], drafts[locale], publishRequested)
      if (plan.write) {
        const data = seedLocaleWriteData(drafts[locale] ?? published[locale], {
          title: pageTitle(slug, locale),
          layout: pageLayout(slug, locale),
          meta: { noindex: true, description: pageMetaDescription(slug, locale) },
          _status: 'draft',
        })
        await payload.update({
          collection: 'pages',
          id: pageId,
          locale,
          draft: true,
          overrideAccess: true,
          ...(user ? { user } : {}),
          data,
        })
        if (action === 'kept') action = 'updated'
      }
      if (plan.publish) {
        // Publish only. Do not rewrite layout. publishSpecificLocale keeps
        // the other locale's draft unpublished.
        await payload.update({
          collection: 'pages',
          id: pageId,
          locale,
          draft: false,
          publishAllLocales: false,
          publishSpecificLocale: locale,
          overrideAccess: true,
          ...(user ? { user } : {}),
          data: { _status: 'published' } as never,
        })
        if (action === 'kept') action = 'updated'
      }
    }

    const afterPublished = {
      nl: await readLocale(payload, pageId, 'nl', false),
      en: await readLocale(payload, pageId, 'en', false),
    }
    const afterDraft = {
      nl: await readLocale(payload, pageId, 'nl', true),
      en: await readLocale(payload, pageId, 'en', true),
    }
    reports.push({
      slug,
      id: pageId,
      nl: reportLocaleStatus(afterPublished.nl, afterDraft.nl),
      en: reportLocaleStatus(afterPublished.en, afterDraft.en),
      action,
      ...(note ? { note } : {}),
    })
  }
  return reports
}
