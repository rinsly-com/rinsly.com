/**
 * LOCAL ONLY: create the two 'Ouderwetste website van Woerden' pages (BD-20)
 * in the local D1 mock, for tests and screenshots.
 *
 *   pnpm payload run scripts/seed-contest-woerden-local.ts
 *       → clearly marked [PLACEHOLDER] texts (no real copy), NL + EN landing,
 *         NL terms, NL + EN privacy (EN terms stay a 404 until a translation
 *         exists; both languages are in scope at launch).
 *   pnpm payload run scripts/seed-contest-woerden-local.ts -- --fixture=/path/draft.json
 *       → a fixture of the same shape (e.g. a Marketeer DRAFT, kept outside git).
 *
 * Refuses to run when the Payload CLI would talk to remote D1
 * (NODE_ENV=production) or when SEED_TARGET/SEED_COMMAND name accp. This is
 * not the accp bootstrap seed (scripts/seed.ts) and never runs there: the real
 * pages are made by people in the accp admin, with Marketeer's final copy.
 * Both pages are written noindex (meta.noindex) and are not linked from nav.
 */
import { readFileSync } from 'node:fs'

import { getPayload } from 'payload'

import config from '../src/payload.config'
import { CONTEST_PAGES, contestPath } from '../src/lib/contestSlugs'

type Locale = 'nl' | 'en'
type ProseNode = { h: string } | { p: string } | { ul: string[] } | { ol: string[] }
type Section = { eyebrow?: string; title: string; anchor?: string; prose: ProseNode[] }

export type ContestFormFixture = {
  eyebrow?: string
  title: string
  intro?: string
  labels: Record<'email' | 'kvkNummer' | 'website', string> &
    Partial<Record<'emailPlaceholder' | 'kvkNummerPlaceholder' | 'kvkNummerHelper' | 'websitePlaceholder', string>>
  boxes: { terms: string; termsLinkLabel: string; publicity: string; publicityLinkLabel: string }
  privacyLine: string
  privacyLineLinkLabel: string
  declineNote?: string
  submitLabel: string
  errors: Record<
    | 'emailRequired'
    | 'emailInvalid'
    | 'kvkRequired'
    | 'kvkFormat'
    | 'websiteRequired'
    | 'websiteInvalid'
    | 'termsRequired'
    | 'publicityRequired',
    string
  >
  messages: Record<
    'missing' | 'successTitle' | 'successText' | 'error' | 'notYetOpen' | 'closed' | 'rateLimited',
    string
  > & {
    verifySent?: { title: string; text: string; noMail?: string }
    verified?: { title: string; text: string }
    verifyExpired?: { title: string; text: string }
    verifyConfirm?: { title: string; text: string; confirmLabel: string }
  }
  verifyEmail?: { subject: string; body: string; outro?: string }
  share?: {
    title?: string
    text?: string
    buttonLabel?: string
    shareText?: string
    copyLabel?: string
    copiedLabel?: string
  }
  organiser: string
}

export type ContestFixture = {
  landing: Partial<
    Record<
      Locale,
      {
        banner: string
        pageTitle: string
        hero: { eyebrow?: string; title: string; intro?: string }
        sections: Section[]
        faq?: { title: string; items: Array<{ q: string; a: string }> }
        form: ContestFormFixture
      }
    >
  >
  terms: Partial<Record<Locale, { banner: string; pageTitle: string; sections: Section[] }>>
  privacy: Partial<Record<Locale, { banner: string; pageTitle: string; sections: Section[] }>>
}

const env = process.env
if (
  env.NODE_ENV === 'production' ||
  /accp/i.test(env.SEED_TARGET ?? '') ||
  /accp/i.test(env.SEED_COMMAND ?? '')
) {
  console.error(
    '[seed-contest-woerden-local] refusing: local D1 only (NODE_ENV=production or an accp target is set)',
  )
  process.exit(2)
}

const P = '[PLACEHOLDER]'
const placeholderLocale = (locale: Locale): NonNullable<ContestFixture['landing']['nl']> => ({
  banner: `${P} Lokale testpagina, geen echte tekst (${locale}).`,
  pageTitle: `${P} Ouderwetste website van Woerden`,
  hero: {
    eyebrow: `${P} bovenlabel`,
    title: `${P} titel`,
    intro: `${P} intro en organisatorregel`,
  },
  sections: [
    { title: `${P} hoe het werkt`, prose: [{ p: `${P} tekst` }] },
    // Judging criteria (Yaron 2 Dec 14:13): look, SEO, speed, quality, story.
    // Labels and texts are CMS content; these are stand-ins only.
    {
      title: `${P} criteria`,
      prose: [
        { ol: ['look', 'SEO', 'speed', 'quality', 'story'].map((c) => `${P} criterium: ${c}`) },
      ],
    },
  ],
  faq: { title: `${P} vragen`, items: [{ q: `${P} vraag`, a: `${P} antwoord` }] },
  form: {
    title: `${P} formuliertitel`,
    intro: `${P} formulierintro`,
    labels: {
      email: `${P} e-mail`,
      kvkNummer: `${P} KvK-nummer`,
      website: `${P} deelnemende website`,
    },
    boxes: {
      terms: `${P} vakje 1 eigenaar + {link}`,
      termsLinkLabel: `${P} actievoorwaarden`,
      publicity: `${P} vakje 2 winnaars openbaar (zie de {link})`,
      publicityLinkLabel: `${P} actievoorwaarden`,
    },
    privacyLine: `${P} privacyregel {link}`,
    privacyLineLinkLabel: `${P} privacyverklaring`,
    declineNote: `${P} inzending kan worden geweigerd`,
    submitLabel: `${P} doe mee`,
    errors: {
      emailRequired: `${P} e-mail leeg`,
      emailInvalid: `${P} e-mail ongeldig`,
      kvkRequired: `${P} KvK leeg`,
      kvkFormat: `${P} KvK 8 cijfers`,
      websiteRequired: `${P} website leeg`,
      websiteInvalid: `${P} website ongeldig`,
      termsRequired: `${P} vakje 1`,
      publicityRequired: `${P} vakje 2`,
    },
    messages: {
      missing: `${P} vul alle velden in`,
      successTitle: `${P} ontvangen`,
      successText: `${P} bedankt`,
      error: `${P} fout`,
      notYetOpen: `${P} nog niet open`,
      closed: `${P} gesloten`,
      rateLimited: `${P} Probeer het later opnieuw of mail naar contact@rinsly.com.`,
      verifySent: {
        title: `${P} kijk in uw e-mail`,
        text: `${P} we hebben een bevestigingslink gestuurd (7 dagen, uiterlijk tot de sluiting)`,
        noMail: `${P} Geen mail ontvangen? Mail ons op contact@rinsly.com.`,
      },
      verified: {
        title: `${P} inzending bevestigd`,
        text: `${P} dank u, uw inzending is bevestigd`,
      },
      verifyExpired: {
        title: `${P} link niet geldig`,
        text: `${P} deze bevestigingslink is ongeldig of verlopen`,
      },
      verifyConfirm: {
        title: `${P} bevestig uw inzending`,
        text: `${P} klik op de knop om te bevestigen`,
        confirmLabel: `${P} bevestigen`,
      },
    },
    verifyEmail: {
      subject: `${P} bevestig je inzending`,
      // Plain prose only (round 6): the link, label, details and privacy link are added by the code.
      body: `${P} u bevestigt deze inzending`,
      outro: `${P} niet jij? negeer deze mail`,
    },
    share: {
      title: `${P} tip een bedrijf`,
      text: `${P} deel de link`,
      buttonLabel: `${P} tip een bedrijf`,
      shareText: `${P} deeltekst`,
      copyLabel: `${P} kopieer link`,
      copiedLabel: `${P} gekopieerd`,
    },
    organiser: `${P} organisatorregel`,
  },
})

const placeholderFixture: ContestFixture = {
  landing: { nl: placeholderLocale('nl'), en: placeholderLocale('en') },
  terms: {
    nl: {
      banner: `${P} Lokale testpagina, geen echte tekst.`,
      pageTitle: `${P} Actievoorwaarden`,
      sections: [
        {
          title: `${P} actievoorwaarden`,
          prose: [
            { p: `${P} tekst` },
            {
              p: `${P} De privacyverklaring staat op een eigen pagina: [privacyverklaring](${contestPath('privacy', 'nl')}).`,
            },
          ],
        },
      ],
    },
  },
  privacy: {
    nl: {
      banner: `${P} Lokale testpagina, geen echte tekst.`,
      pageTitle: `${P} Privacyverklaring bij deze prijsvraag`,
      sections: [{ title: `${P} privacyverklaring`, prose: [{ p: `${P} tekst` }] }],
    },
    en: {
      banner: `${P} Local test page, not real copy.`,
      pageTitle: `${P} Privacy notice for this contest`,
      sections: [{ title: `${P} privacy notice`, prose: [{ p: `${P} text` }] }],
    },
  },
}

const fixtureArg = process.argv.find((arg) => arg.startsWith('--fixture='))
const fixture: ContestFixture = fixtureArg
  ? (JSON.parse(readFileSync(fixtureArg.slice('--fixture='.length), 'utf8')) as ContestFixture)
  : placeholderFixture

/** Lexical JSON with **bold** spans; enough for local fixtures. */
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
const base = { format: '', indent: 0, version: 1, direction: 'ltr' }
function rich(nodes: ProseNode[]) {
  return {
    root: {
      type: 'root',
      ...base,
      children: nodes.map((n) => {
        if ('h' in n) return { type: 'heading', tag: 'h3', ...base, children: inline(n.h) }
        if ('ul' in n || 'ol' in n) {
          const ordered = 'ol' in n
          const items = 'ol' in n ? n.ol : n.ul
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
        return { type: 'paragraph', ...base, textFormat: 0, textStyle: '', children: inline(n.p) }
      }),
    },
  }
}

const sectionBlock = (s: Section) => ({
  blockType: 'richText',
  width: 'narrow',
  header: { eyebrow: s.eyebrow, title: s.title },
  content: rich(s.prose),
  ...(s.anchor ? { anchor: s.anchor } : {}),
})

const payload = await getPayload({ config })

async function upsert(slug: string, locale: Locale, title: string, layout: unknown[]) {
  const existing = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const data = { title, slug, layout, meta: { noindex: true }, _status: 'published' as const }
  if (existing.docs[0]) {
    await payload.update({
      collection: 'pages',
      id: existing.docs[0].id,
      locale,
      data: data as never,
      overrideAccess: true,
    })
    return existing.docs[0].id
  }
  const created = await payload.create({
    collection: 'pages',
    locale,
    data: data as never,
    overrideAccess: true,
  })
  return created.id
}

let termsId: number | string | undefined
for (const locale of ['nl', 'en'] as const) {
  const terms = fixture.terms[locale]
  if (!terms) continue
  termsId = await upsert(CONTEST_PAGES.terms.cmsSlug, locale, terms.pageTitle, [
    { blockType: 'note', text: terms.banner },
    ...terms.sections.map(sectionBlock),
  ])
}
if (termsId === undefined) throw new Error('fixture has no terms page')

for (const locale of ['nl', 'en'] as const) {
  const privacy = fixture.privacy[locale]
  if (!privacy) continue
  await upsert(CONTEST_PAGES.privacy.cmsSlug, locale, privacy.pageTitle, [
    { blockType: 'note', text: privacy.banner },
    ...privacy.sections.map(sectionBlock),
  ])
}

for (const locale of ['nl', 'en'] as const) {
  const landing = fixture.landing[locale]
  if (!landing) continue
  const { form } = landing
  await upsert(CONTEST_PAGES.landing.cmsSlug, locale, landing.pageTitle, [
    { blockType: 'note', text: landing.banner },
    { blockType: 'hero', variant: 'default', header: landing.hero },
    ...landing.sections.map(sectionBlock),
    ...(landing.faq
      ? [
          {
            blockType: 'accordion',
            anchor: 'vragen',
            header: { title: landing.faq.title },
            items: landing.faq.items.map((item) => ({
              title: item.q,
              body: rich([{ p: item.a }]),
            })),
          },
        ]
      : []),
    {
      blockType: 'contestEntry',
      anchor: 'meedoen',
      eyebrow: form.eyebrow,
      title: form.title,
      intro: form.intro,
      labels: form.labels,
      boxes: form.boxes,
      privacyLine: form.privacyLine,
      privacyLineLinkLabel: form.privacyLineLinkLabel,
      declineNote: form.declineNote,
      submitLabel: form.submitLabel,
      messages: form.messages,
      errors: form.errors,
      verifyEmail: form.verifyEmail,
      share: form.share,
      organiser: form.organiser,
    },
  ])
}

console.log(
  `[seed-contest-woerden-local] wrote ${contestPath('landing', 'nl')}, ${contestPath('terms', 'nl')}` +
    (fixture.privacy.nl ? `, ${contestPath('privacy', 'nl')}` : '') +
    (fixture.landing.en ? `, ${contestPath('landing', 'en')}` : '') +
    (fixture.terms.en ? `, ${contestPath('terms', 'en')}` : '') +
    (fixture.privacy.en ? `, ${contestPath('privacy', 'en')}` : '') +
    ' (noindex)',
)
process.exit(0)
