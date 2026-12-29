/**
 * Seed the Rinsly site as a ONE-PAGER: a single `home` page whose sections carry
 * anchors, with the nav scrolling to them. The multi-page infrastructure (Pages
 * collection + /[locale]/[slug] route) stays intact — add more pages in the
 * admin any time and link to them from the nav.
 *
 * The page is PARTNER-FIRST: it sells the partner proposition to design studios,
 * and the subscription tiers are shown so a partner can sell them on to their own
 * client. End customers arriving directly are the secondary audience.
 *
 * Copy here must follow ~/Rinsly/Marketing (POSITIONING.md, PRICING.md,
 * MESSAGING.md) — that folder is the commercial source of truth, this file is what
 * the world sees. Two rules that are easy to break: "Partner" means a design
 * studio and never a subscription tier (the €249 tier is **Growth**), and
 * "maandelijks opzegbaar" is only true on the paid-build route.
 *
 * Run with:  pnpm seed        (= payload run scripts/seed.ts)
 *
 * Bootstrap only (DF1, 26 Nov 2026). accp D1 is the source of truth for the copy:
 * Marketeer edits it through the content endpoint and the editor. This seed
 * creates pages that do not exist yet, finishes an incomplete stub (a title-only
 * draft, a published locale with no layout blocks and no editor draft, a
 * header/footer locale that was never saved), and never rewrites a locale that
 * already has content (see scripts/seedLock.ts). A never-published draft that
 * already has layout is treated as editor-owned: it is kept, not published or
 * overwritten. Finishing a missing locale on an already-published page writes
 * that locale onto the published version (locale + _status) and does not
 * publish the document, so another locale's unpublished draft stays
 * unpublished and onContentPublished does not fire for that draft. Changing
 * copy below therefore does NOT change an existing finished page. A
 * seed-accp, SEED_TARGET=accp, or NODE_ENV=production run is refused once
 * RINSLY_HANDED_OVER is 1/true/yes. The flag is default-open by design
 * (unset/empty/0/false/no); any other value fails closed before any database
 * access, including on a local seed. In production the seed also skips
 * orphan-version repair and oldest-user admin promotion.
 *
 * noindex: the placeholder-noindex helper is applied to a page row created by
 * this run, and to an existing placeholder stub with no noindex stored yet. A
 * seed rerun never flips a stored meta.noindex on an existing page; for
 * /cases and the Woerden page, dropping noindex goes through the content
 * endpoint or the admin.
 *
 * Known limit: a deleted page is recreated with a new id; kept pages' header
 * and in-page links to it are not relinked (see seedLock.ts).
 *
 * On a fresh DB an admin is created from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD,
 * falling back to the dev credentials dev@rinsly.local / rinsly-dev. To rebuild
 * a LOCAL database from this file, delete it and seed again.
 */
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'

import config from '../src/payload.config'
import { readServerEnv } from '../src/lib/env'
import { logCaught } from '../src/lib/logCaught'
import { LOCAL_PAGE_SLUG } from '../src/lib/localPageJsonLd'
import { partnerProgrammeCopy } from '../src/lib/partnerLadder'
import { idRowSchema, userRowSchema } from '../src/lib/rows'
import {
  beginSeed,
  globalIsUnseeded,
  pageSeedPlan,
  recreateLinkWarning,
  unrelinkedPaths,
  type GlobalLinks,
  placeholderNoindexMeta,
  seedNoindexMeta,
  type PageSeedAction,
} from './seedLock'

type PayloadInstance = Awaited<ReturnType<typeof getPayload>>
type Block = Record<string, unknown>
type Locale = 'nl' | 'en'

const t = <T,>(locale: Locale, nl: T, en: T): T => (locale === 'nl' ? nl : en)

/** Split a string on `**bold**` markers into Lexical text nodes. */
const inlineText = (s: string) =>
  s
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('**') && part.endsWith('**')
        ? { type: 'text', detail: 0, format: 1, mode: 'normal', style: '', text: part.slice(2, -2), version: 1 }
        : { type: 'text', detail: 0, format: 0, mode: 'normal', style: '', text: part, version: 1 },
    )

/** Lexical richText value: one paragraph per string; `**bold**` is parsed inline. */
const richBody = (...paragraphs: string[]) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: paragraphs.map((text) => ({
      type: 'paragraph',
      format: '' as const,
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      textFormat: 0,
      textStyle: '',
      children: inlineText(text),
    })),
  },
})

/* -------------------------------------------------------------------------- */
/* Pages                                                                      */
/*                                                                            */
/* The site is a small set of pages, not a one-pager. Every one of them is a   */
/* row in the Pages collection, so `scripts/build-static.mjs` finds them by    */
/* querying published pages and prerenders `[slug]` from them — adding a page  */
/* here needs no route file.                                                  */
/*                                                                            */
/* Internal links need the TARGET PAGE'S ID, so `run()` creates every page     */
/* first, collects the ids into a `PageIds` map, and only then writes layouts. */
/* That is why every layout function takes `ids`.                             */
/* -------------------------------------------------------------------------- */

/** Slug → page id, filled in by `run()` before any layout is built. */
type PageIds = Record<string, number>

const SLUG = {
  home: 'home',
  partner: 'partnerprogramma',
  platform: 'platform',
  prijzen: 'prijzen',
  cases: 'cases',
  website: 'website',
  over: 'over',
  contact: 'contact',
  woerden: LOCAL_PAGE_SLUG,
} as const

/** Link to another page, optionally to an anchor inside it. */
const pageLink = (
  label: string,
  ids: PageIds,
  slug: string,
  opts: { anchor?: string; variant?: string } = {},
): Block => ({
  label,
  type: 'internal',
  page: ids[slug],
  ...(opts.anchor ? { anchor: opts.anchor } : {}),
  ...(opts.variant ? { variant: opts.variant } : {}),
})

const externalLink = (
  label: string,
  url: string,
  opts: { variant?: string; newTab?: boolean } = {},
): Block => ({
  label,
  type: 'external',
  url,
  newTab: opts.newTab ?? false,
  ...(opts.variant ? { variant: opts.variant } : {}),
})

const checkCta = (locale: Locale): Block => ({
  blockType: 'cta',
  anchor: 'websitecheck',
  eyebrow: t(locale, 'Meten', 'Measure'),
  title: t(locale, 'Vijf rapportcijfers in een halve minuut', 'Five grades in half a minute'),
  text: t(
    locale,
    'Vijf rapportcijfers voor elke site in een halve minuut. Probeer het op elke URL, gratis en zonder account.',
    'Five grades for any site in half a minute. Try it on any URL, free and without an account.',
  ),
  button: externalLink(t(locale, 'Gratis websitecheck', 'Free website check'), '/check', { variant: 'secondary' }),
})

const partnerCheckCta = (locale: Locale): Block => ({
  blockType: 'cta',
  eyebrow: t(locale, 'Proef onze meting', 'Try our measurement'),
  title: t(locale, 'Meet een site in een halve minuut', 'Measure a site in half a minute'),
  text: t(
    locale,
    'Probeer de meting zelf op elke URL. Vijf rapportcijfers, gratis en zonder account.',
    'Try the measurement yourself on any URL. Five grades, free and without an account.',
  ),
  button: externalLink(t(locale, 'Gratis websitecheck', 'Free website check'), '/check', { variant: 'secondary' }),
})

const feature = (text: string, included = true) => ({ text, included })

/**
 * A page's own opening block. `hero` is not home-only — it works anywhere.
 *
 * `variant` is art direction from the engine (0.7.3+): it changes how loud the
 * hero is and where its glow sits, nothing else. Each page gets a different one
 * so they stop opening identically, and **`spotlight` is used once**, on the home
 * page — it is the only variant whose title outgrows the section headings, which
 * is what makes the home page read as the front door.
 */
const pageHero = (
  variant: 'default' | 'spotlight' | 'offset' | 'centered' | 'quiet',
  eyebrow: string,
  title: string,
  intro: string,
  buttons: Block[] = [],
): Block => ({
  blockType: 'hero',
  variant,
  header: { eyebrow, title, intro },
  ...(buttons.length ? { buttons } : {}),
})

/** A schematic from `src/components/custom/Diagram.tsx`, picked by name. */
const diagram = (kind: string, eyebrow: string, title: string, caption: string): Block => ({
  blockType: 'diagram',
  kind,
  eyebrow,
  title,
  caption,
})

const cta = (locale: Locale, ids: PageIds, eyebrow: string, title: string, text: string): Block => ({
  blockType: 'cta',
  eyebrow,
  title,
  text,
  button: pageLink(t(locale, 'Neem contact op', 'Get in touch'), ids, SLUG.contact, { variant: 'primary' }),
})

/* ------------------------------- / (home) --------------------------------- */
/* Deliberately short. It sells the idea and sends each audience onward; the  */
/* arguments live on the pages that own them.                                */

const homeLayout = (locale: Locale, ids: PageIds): Block[] => [
  pageHero(
    'spotlight',
    t(locale, 'Bouw & hosting voor ontwerpstudio’s', 'Build & hosting for design studios'),
    t(
      locale,
      'Jullie ontwerpen. Wij bouwen het en houden het draaiend.',
      'You design. We build it and keep it running.',
    ),
    t(
      locale,
      'Rinsly is de bouw- en beheerafdeling die ontwerpstudio’s niet hebben. Jullie leveren het ontwerp aan, wij bouwen de site en houden hem draaiend: snelle hosting, updates en dagelijkse back-ups (inhoud terugzetten naar een eerder moment en elke nacht een kopie van je foto’s en bestanden). Bouw vanaf €500 excl. btw, hosting vanaf €19,95 per maand excl. btw. Elke keer dat de klant betaalt, gaat er een deel naar jullie.',
      'Rinsly is the build-and-run department design studios don’t have. You deliver the design, we build the site and keep it running: fast hosting, updates and daily backups (restore content to an earlier moment and a nightly backup of your photos and files). Build from €500 excl. VAT, hosting from €19.95 a month excl. VAT. Every time the client pays, a share of it comes to you.',
    ),
    [
      pageLink(t(locale, 'Word partner', 'Become a partner'), ids, SLUG.partner, { variant: 'primary' }),
      pageLink(t(locale, 'Ik wil zelf een website', 'I just want a website'), ids, SLUG.website, { variant: 'secondary' }),
    ],
  ),
  {
    blockType: 'services',
    anchor: 'platform',
    header: {
      eyebrow: t(locale, 'Het platform', 'The platform'),
      title: t(locale, 'Eén engine, al onze sites', 'One engine, every site'),
      intro: t(
        locale,
        'Geen thema en geen pagebuilder. Elke site is een applicatie op één gedeelde, geversioneerde engine. Daarom kan een beveiligingsfix één keer gemaakt worden en over alle sites tegelijk uitgerold.',
        'No theme, no page builder. Every site is an application on one shared, versioned engine, which is why a security fix can be made once and rolled out across every site at the same time.',
      ),
    },
    cards: [
      {
        icon: 'IconBrush',
        title: t(locale, 'Van design system naar productie', 'From design system to production'),
        description: t(
          locale,
          'Wij bouwen vanuit het design system. Type-scale, spacing, responsive gedrag en motion zitten in de engine, dus het ontwerp overleeft de bouw.',
          'We build from the design system. Type scale, spacing, responsive behaviour and motion live in the engine, so the design survives the build.',
        ),
        features: [
          feature(t(locale, 'Next.js met Rinsly CMS', 'Next.js with Rinsly CMS')),
          feature(t(locale, 'Meertalig, toegankelijk, gecontroleerd voordat het live gaat', 'Multilingual, accessible, checked before it goes live')),
        ],
      },
      {
        icon: 'IconPackages',
        title: t(locale, 'Eén geversioneerde engine', 'One versioned engine'),
        description: t(
          locale,
          'Een beveiligingsfix maken we één keer en rollen we uit over al onze sites. Geen plugin-sprawl, geen WordPress.',
          'A security fix is made once and rolled out to every site. No plugin sprawl, no WordPress.',
        ),
        features: [
          feature(t(locale, 'Fix in één release', 'Fixed in one release')),
          feature(t(locale, 'Elke site houdt zijn eigen ontwerp', 'Every site keeps its own design')),
        ],
      },
      {
        icon: 'IconServer2',
        title: t(locale, 'Snel en veilig online', 'Fast and secure online'),
        description: t(
          locale,
          'Eén eigen omgeving per site, met duidelijke grenzen die we gewoon opschrijven.',
          'One dedicated environment per site, with clear limits we simply write down.',
        ),
        features: [
          feature(t(locale, 'Snelle hosting en veilig slotje (HTTPS)', 'Fast hosting and secure padlock (HTTPS)')),
          feature(t(locale, 'Dagelijkse back-ups (inhoud terugzetten naar een eerder moment en elke nacht een kopie van je foto’s en bestanden)', 'Daily backups (restore content to an earlier moment and a nightly backup of your photos and files)')),
        ],
      },
    ],
  },
  checkCta(locale),
  {
    blockType: 'cta',
    eyebrow: t(locale, 'De techniek', 'The technical part'),
    title: t(locale, 'Eén fix, al onze sites', 'One fix, every site'),
    text: t(
      locale,
      'Hoe die engine werkt, wat er in een release gebeurt en waar de data staat. Dat leggen we liever uit dan dat we het samenvatten.',
      'How that engine works, what happens in a release, and where the data lives: we would rather explain it than summarise it.',
    ),
    button: pageLink(t(locale, 'Zo werkt het platform', 'How the platform works'), ids, SLUG.platform, { variant: 'primary' }),
  },
  {
    blockType: 'richText',
    width: 'wide',
    header: {
      eyebrow: t(locale, 'Twee deuren', 'Two doors'),
      title: t(locale, 'Voor wie is Rinsly?', 'Who is Rinsly for?'),
    },
    content: proseRich(
      locale === 'nl'
        ? [
            { p: '**Ontwerpstudio’s en freelance ontwerpers.** Jullie ontwerpen, wij bouwen en hosten, en van de doorlopende hostingomzet gaat een deel naar jullie, zolang die klant blijft. Eén ontwerp dat blijft betalen, in plaats van één keer factureren en klaar. Dit is waar onze aandacht naartoe gaat.' },
            { p: '**Bedrijven die zelf een site willen.** Dat kan gewoon, op precies dezelfde voorwaarden en voor dezelfde prijs. Zoek je nog een ontwerper, dan brengen we je in contact met een van onze partners. Wij verkopen zelf geen ontwerp.' },
          ]
        : [
            { p: '**Design studios and freelance designers.** You design, we build and host, and a share of the recurring hosting revenue comes to you for as long as that client stays. One design that keeps paying, instead of invoicing once and moving on. This is where our attention goes.' },
            { p: '**Businesses that want a site of their own.** That works too, on exactly the same terms and for the same price. Still looking for a designer? We’ll introduce you to one of our partners: we don’t sell design ourselves.' },
          ],
    ),
  },
  cta(
    locale,
    ids,
    t(locale, 'Aan de slag', 'Get started'),
    t(locale, 'Klaar om samen te werken?', 'Ready to work together?'),
    t(
      locale,
      'Vertel wat je maakt en hoe je het nu oplevert, dan zeggen we eerlijk of dit iets voor je is.',
      'Tell us what you make and how you deliver it today: we’ll tell you honestly whether this is for you.',
    ),
  ),
]

/* --------------------------- /partnerprogramma ---------------------------- */
/* The pitch, broken into small blocks. It used to be one enormous richText   */
/* on the home page, which nobody reads.                                     */

const partnerLayout = (locale: Locale, ids: PageIds): Block[] => {
  const partner = partnerProgrammeCopy(locale)
  // Presentation only. The rung text and the percentages come from
  // src/lib/partnerLadder.ts, which is the published copy of the ladder.
  const ladderIcons = [
    'IconTargetArrow',
    'IconRefresh',
    'IconBolt',
    'IconPackages',
    'IconRocket',
    'IconSeeding',
  ]
  return [
  pageHero(
    'offset',
    partner.hero.eyebrow,
    partner.hero.title,
    partner.hero.intro,
    [
      pageLink(t(locale, 'Vraag een partnergesprek aan', 'Request a partner call'), ids, SLUG.contact, { variant: 'primary' }),
      pageLink(t(locale, 'Bekijk de ladder', 'See the ladder'), ids, SLUG.partner, { anchor: 'ladder', variant: 'secondary' }),
    ],
  ),
  {
    blockType: 'services',
    anchor: 'ladder',
    header: {
      eyebrow: partner.ladder.eyebrow,
      title: partner.ladder.title,
      intro: partner.ladder.intro,
    },
    cards: partner.ladder.rungs.map((rung, index) => ({
      icon: ladderIcons[index],
      title: `${rung.kind === 'base' ? '' : '+'}${rung.pct}% ${rung.title}`,
      description: rung.detail,
      features: [feature(partner.ladder.kindLabel[rung.kind])],
    })),
  },
  {
    blockType: 'richText',
    anchor: 'basis',
    width: 'wide',
    header: {
      eyebrow: partner.rules.eyebrow,
      title: partner.rules.title,
    },
    content: proseRich(partner.rules.paragraphs.map((paragraph) => ({ p: paragraph }))),
  },
  {
    blockType: 'services',
    anchor: 'waarom',
    header: {
      eyebrow: t(locale, 'Waarom Rinsly', 'Why Rinsly'),
      title: t(locale, 'Niet nog een websitebouwer', 'Not another website builder'),
      intro: t(
        locale,
        'Geen thema, geen pagebuilder, geen tien losse WordPress-installaties. Eén geversioneerde engine voor al onze sites, en cijfers in plaats van bijvoeglijke naamwoorden.',
        'No theme, no page builder, no ten separate WordPress installs. One versioned engine for every site, and numbers instead of adjectives.',
      ),
    },
    cards: [
      {
        icon: 'IconPackages',
        title: t(locale, 'Eén engine, al onze sites', 'One engine, every site'),
        description: t(
          locale,
          'Elke site deelt één engine en houdt zijn eigen ontwerp. Een beveiligingsfix maken we één keer en rollen uit over alle klanten tegelijk.',
          'Every site shares one engine and keeps its own design. A security fix is made once and rolled out to every client at once.',
        ),
        features: [
          feature(t(locale, 'Geen plugin-sprawl', 'No plugin sprawl')),
          feature(t(locale, 'Fix in één release', 'Fixed in one release')),
        ],
      },
      {
        icon: 'IconBrush',
        title: t(locale, 'Van design system naar productie', 'From design system to production'),
        description: t(
          locale,
          'We bouwen vanuit het design system: type-scale, spacing en motion zitten in de engine, dus het ontwerp overleeft de bouw.',
          'We build from the design system: type scale, spacing and motion live in the engine, so the design survives the build.',
        ),
        features: [
          feature(t(locale, 'Next.js met Rinsly CMS', 'Next.js with Rinsly CMS')),
          feature(t(locale, 'Gecontroleerd voordat het live gaat', 'Checked before it goes live')),
        ],
      },
      {
        icon: 'IconBolt',
        title: t(locale, 'Gemeten snelheid', 'Measured speed'),
        description: t(
          locale,
          'Performance is geen marketingwoord maar een meting. Vijf rapportcijfers op elke URL, gratis via onze websitecheck.',
          'Performance is not a marketing word but a measurement. Five grades on any URL, free through our website check.',
        ),
        features: [
          feature(t(locale, 'Edge-hosting, geen WordPress-bloat', 'Edge hosting, no WordPress bloat')),
          feature(t(locale, 'Gratis websitecheck op /check', 'Free website check at /check')),
        ],
      },
      {
        icon: 'IconServer2',
        title: t(locale, 'Operatie met harde cijfers', 'Operations in hard numbers'),
        description: t(
          locale,
          'Limieten in gigabytes en requests, elke nacht een kopie van je site en terugzetten naar een eerder moment. Geen "ruime opslag", geen kleine letters.',
          'Limits in gigabytes and requests, nightly backup of your site and restore to an earlier point in time. No "generous storage", no fine print.',
        ),
        features: [
          feature(t(locale, 'Staging bij elke site', 'Staging on every site')),
          feature(t(locale, 'Klant krijgt site, gegevens en broncode mee bij beëindiging', 'Client receives the site, data and source code on termination')),
        ],
      },
    ],
  },
  {
    blockType: 'services',
    anchor: 'framer',
    header: {
      eyebrow: t(locale, 'Eerlijk vergelijken', 'An honest comparison'),
      title: t(locale, 'Framer of Rinsly?', 'Framer or Rinsly?'),
      intro: t(
        locale,
        'Het hangt af van wat je klant nodig heeft. Een goed gesprek begint met de vraag welke van de twee past.',
        'It depends on what your client needs. A good conversation starts with which of the two fits.',
      ),
    },
    cards: [
      {
        icon: 'IconBrush',
        title: t(locale, 'Framer past bij een portfolio of campagne', 'Framer fits a portfolio or a campaign'),
        description: t(
          locale,
          'Bouw je het ontwerp zelf in Framer? Dan heb je een goed gereedschap voor een portfolio of een campagnepagina. Je bent dan zelf verantwoordelijk voor bouw, beheer en support.',
          'Do you build the design yourself in Framer? Then you have a good tool for a portfolio or a campaign page. You are then responsible for build, management and support yourself.',
        ),
        features: [
          feature(t(locale, 'Portfolio of showcase', 'Portfolio or showcase')),
          feature(t(locale, 'Campagnepagina', 'Campaign page')),
        ],
      },
      {
        icon: 'IconPackages',
        title: t(locale, 'Rinsly past bij een studio die niet zelf bouwt en beheert', 'Rinsly fits a studio that does not itself build and manage sites'),
        description: t(
          locale,
          'Jij ontwerpt en levert het design system. Wij bouwen het als applicatie, hosten en onderhouden het, en jij verdient mee aan het abonnement, afhankelijk van wat je oppakt (zie de ladder).',
          'You design and deliver the design system. We build it as an application, host and maintain it, and you earn a share of the subscription, depending on what you take on (see the ladder).',
        ),
        features: [
          feature(t(locale, 'Bouw en hosting door Rinsly', 'Build and hosting by Rinsly')),
          feature(t(locale, 'Beheer en updates door Rinsly', 'Management and updates by Rinsly')),
        ],
      },
    ],
  },
  {
    blockType: 'note',
    text: t(
      locale,
      'Framer is een merk van de eigenaar. Rinsly is niet verbonden aan Framer. Informatie over Framer gecontroleerd op framer.com, 26 november 2026.',
      'Framer is a brand of its owner. Rinsly is not affiliated with Framer. Information about Framer checked on framer.com, 26 November 2026.',
    ),
  },
  {
    blockType: 'services',
    anchor: 'hoe',
    header: {
      eyebrow: t(locale, 'Hoe het werkt', 'How it works'),
      title: t(locale, 'Jullie ontwerpen, wij doen de rest', 'You design, we do the rest'),
    },
    cards: [
      {
        icon: 'IconBrush',
        title: t(locale, '1. Jullie ontwerpen', '1. You design'),
        description: t(
          locale,
          'Wat jullie al doen: het design system. Partners leveren een design system aan; de tool is aan jullie, en het verandert het percentage niet.',
          'What you already do: the design system. Partners deliver a design system; the tool is up to you, and it does not change the percentage.',
        ),
        features: [feature(t(locale, 'Jullie leveren het design system aan', 'You deliver the design system'))],
      },
      {
        icon: 'IconCode',
        title: t(locale, '2. Wij bouwen en zetten live', '2. We build and launch'),
        description: t(
          locale,
          'Wij maken van jouw ontwerp een website en zetten die live. De klant sluit de overeenkomst bij Rinsly.',
          'We turn your design into a website and take it live. The client’s agreement is with Rinsly.',
        ),
        features: [feature(
            t(
              locale,
              'Geen bouwkosten voor de klant bij 36 maanden hosting (zie voorwaarden en het uitstapbedrag op /prijzen)',
              'No build fee for the client on 36 months of hosting (see the terms and the exit amount on the pricing page)',
            ),
          ),],
      },
      {
        icon: 'IconRefresh',
        title: t(locale, '3. Wij draaien het', '3. We run it'),
        description: t(
          locale,
          'Snelle, veilige hosting en updates, die we voor al onze websites tegelijk uitvoeren.',
          'Fast, secure hosting and updates, which we carry out for all our websites at the same time.',
        ),
        features: [
          feature(t(locale, 'Aandeel van de doorlopende abonnementsomzet', 'A share of the recurring subscription revenue')),
        ],
      },
    ],
  },
  diagram(
    'figmaToProduction',
    t(locale, 'Van ontwerp naar live', 'From design to live'),
    t(locale, 'Drie stappen, en maar één ervan is van jou', 'Three steps, and only one of them is yours'),
    t(
      locale,
      'Jullie leveren het design system aan. Rinsly bouwt het als een echte applicatie op de gedeelde engine en zet het live, en draait daarna edge-hosting, SSL, uptime-monitoring, elke nacht een kopie van je site en terugzetten naar een eerder moment, beveiliging en CMS-updates.',
      'You deliver the design system. Rinsly builds it as a real application on the shared engine and takes it live, then runs edge hosting, SSL, uptime monitoring, nightly backup of your site and restore to an earlier point in time, security and CMS updates.',
    ),
  ),
  {
    blockType: 'revenueCalculator',
    anchor: 'rekenen',
    eyebrow: t(locale, 'Rekenen', 'Do the maths'),
    title: t(locale, 'Wat zou jij eraan overhouden?', 'What would you take home?'),
    intro: t(
      locale,
      'Kies een pakket, schuif het aantal klanten en vink aan wat je zou oppakken. Het tarief en je aandeel rekenen mee.',
      'Pick a plan, drag the number of clients and tick what you would take on. The rate and your share follow along.',
    ),
    footnote: partner.calculatorFootnote,
  },
  {
    blockType: 'richText',
    anchor: 'facturatie',
    width: 'wide',
    header: {
      eyebrow: partner.invoicing.eyebrow,
      title: partner.invoicing.title,
    },
    content: proseRich(partner.invoicing.blocks),
  },
  diagram(
    'invoicingRoutes',
    '',
    t(locale, 'Wie stuurt welke factuur', 'Who sends which invoice'),
    t(
      locale,
      'Rinsly stuurt je klant rechtstreeks de factuur tegen de normale prijs. Nadat je klant heeft betaald, betaalt Rinsly jouw aandeel uit. Betaalt je klant per maand, dan ontvang je je aandeel per maand. Betaalt je klant per jaar, dan ontvang je je aandeel voor dat jaar in één keer. Je ontvangt dit zolang je klant blijft en je aan de voorwaarden voor je percentage voldoet. De overeenkomst loopt altijd tussen Rinsly en je klant.',
      'Rinsly invoices your client directly at the standard price. After your client has paid, Rinsly pays your share. If your client pays monthly, you receive your share monthly. If your client pays yearly, you receive your share for that year in one payment. You receive this for as long as your client stays and you meet the conditions for your percentage. The agreement always runs between Rinsly and your client.',
    ),
  ),
  partnerCheckCta(locale),
  {
    blockType: 'accordion',
    anchor: 'faq',
    header: {
      eyebrow: t(locale, 'Veelgestelde vragen', 'FAQ'),
      title: t(locale, 'Eerlijk antwoord', 'Straight answers'),
    },
    items: [
      {
        title: t(locale, 'Zijn jullie dan niet mijn concurrent?', 'Aren’t you my competitor?'),
        body: richBody(
          t(
            locale,
            'Nee. Wij verkopen geen ontwerp. Komt er een klant bij ons die een ontwerper zoekt, dan verwijzen we door naar een partner. We hebben jullie nodig: een hostingbedrijf zonder iets om te hosten is niets.',
            'No: we don’t sell design. If a client comes to us needing a designer, we refer them to a partner. We need you to exist: a hosting company with nothing to host is nothing.',
          ),
        ),
      },
      {
        title: t(locale, 'Ik bouw zelf websites. Is dit dan iets voor mij?', 'I build websites myself. Is this for me?'),
        body: richBody(
          t(
            locale,
            'Eerlijk gezegd minder. Dit werkt als bouwen niet is wat je wilt doen: als het het deel is dat je week opeet en niet betaalt zoals ontwerpen betaalt. Bouw je graag, blijf dan bouwen.',
            'Honestly, less so. This works when building isn’t what you want to be doing: when it’s the part that eats your week and doesn’t pay like design does. If you like building, keep building.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat als jullie omvallen?', 'What if you disappear?'),
        body: richBody(
          t(
            locale,
            'Je klant krijgt zijn teksten, foto’s en andere gegevens altijd mee, ook als er nog een betaling openstaat. Zodra je klant alle openstaande facturen en een eventueel uitstapbedrag heeft betaald, draagt Rinsly de website en de code die we speciaal voor je klant maakten over. Je klant mag dan ook de algemene onderdelen van Rinsly blijven gebruiken voor die website. Dit staat in artikel 10 van de algemene voorwaarden.',
            'Your client always receives its text, photos and other data, even if a payment is still outstanding. Once your client has paid all outstanding invoices and any exit amount, Rinsly transfers the website and the code we made specifically for your client. Your client may then also keep using Rinsly’s general components for that website. This is set out in article 10 of the general terms.',
          ),
        ),
      },
      {
        title: t(locale, 'Mag ik het als mijn eigen dienst verkopen?', 'Can I sell it as my own service?'),
        body: richBody(
          t(
            locale,
            'Nee. Rinsly stuurt je klant altijd rechtstreeks de factuur en je klant heeft een overeenkomst met Rinsly. Je blijft wel het aanspreekpunt van je klant voor het ontwerp. Je kunt zeggen dat de website bij Rinsly wordt gehost.',
            'No. Rinsly always invoices your client directly, and your client has an agreement with Rinsly. You remain your client’s contact for the design. You can say that the website is hosted by Rinsly.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat verdien ik als partner?', 'What do I earn as a partner?'),
        body: richBody(
          t(
            locale,
            'Je ontvangt standaard 10% van de abonnementsbedragen die Rinsly van je klant heeft ontvangen, exclusief btw en na aftrek van de kosten van de betaaldienst. Je aandeel kan oplopen tot 35%. Je klant betaalt rechtstreeks aan Rinsly. Over eenmalige bouwkosten, extra werk of een uitstapbedrag krijg je geen aandeel, tenzij dat schriftelijk is afgesproken.',
            'You receive a standard 10% of the subscription payments Rinsly has received from your client, excluding VAT and after deducting payment provider fees. Your share can go up to 35%. Your client pays Rinsly directly. You receive no share of one-off build fees, additional work or an exit amount, unless agreed in writing.',
          ),
        ),
      },
    ],
  },
  cta(
    locale,
    ids,
    t(locale, 'Aan de slag', 'Get started'),
    t(locale, 'Zullen we het gewoon bespreken?', 'Shall we just talk it through?'),
    t(
      locale,
      'Vertel wat je maakt en hoe je het nu oplevert. Past het niet, dan zeggen we dat.',
      'Tell us what you make and how you deliver it today. If it doesn’t fit, we’ll say so.',
    ),
  ),
  ]
}

/* -------------------------------- /platform ------------------------------- */

const platformLayout = (locale: Locale, _ids: PageIds): Block[] => [
  pageHero(
    'default',
    t(locale, 'Het platform', 'The platform'),
    t(locale, 'Al onze websites draaien op dezelfde software voor één maandbedrag', 'All our websites run on the same software for one monthly fee'),
    t(
      locale,
      'We bouwen elke website met dezelfde software van Rinsly. Daardoor kunnen we al onze websites tegelijk onderhouden en verbeteren.',
      'We build every website with the same Rinsly software. That lets us maintain and improve all our websites at the same time.',
    ),
  ),
  {
    blockType: 'services',
    anchor: 'stack',
    header: {
      eyebrow: t(locale, 'De stack', 'The stack'),
      title: t(locale, 'Waar het op draait', 'What it runs on'),
    },
    cards: [
      {
        icon: 'IconBrush',
        title: t(locale, 'Van jouw ontwerp naar een werkende website', 'From your design to a working website'),
        description: t(
          locale,
          'We bouwen vanuit je ontwerp. Onze software legt lettergroottes, tussenruimte en de weergave op mobiel vast, zodat je website eruitziet zoals hij is ontworpen.',
          'We build from your design. Our software sets the font sizes, spacing and mobile layout, so your website looks the way it was designed.',
        ),
        features: [
          feature(t(locale, 'Next.js met Rinsly CMS', 'Next.js with Rinsly CMS')),
          feature(t(locale, 'Meertalig en toegankelijk', 'Multilingual and accessible')),
          feature(t(locale, 'Gecontroleerd voordat het live gaat', 'Checked before it goes live')),
        ],
      },
      {
        icon: 'IconPackages',
        title: t(locale, 'Eén verbetering voor alle websites', 'One improvement for every website'),
        description: t(
          locale,
          'Al onze websites gebruiken dezelfde software en houden elk hun eigen ontwerp. Een beveiligingsprobleem lossen we één keer op voor alle websites.',
          'All our websites use the same software and each keeps its own design. We fix a security problem once for every website.',
        ),
        features: [
          feature(t(locale, 'Fix in één release, uitrol over al onze sites', 'Fixed in one release, rolled out to every site')),
          feature(t(locale, 'Geen plugin-sprawl, geen WordPress', 'No plugin sprawl, no WordPress')),
          feature(t(locale, 'Elke site houdt zijn eigen ontwerp', 'Every site keeps its own design')),
        ],
      },
      {
        icon: 'IconServer2',
        title: t(locale, 'Eén betrouwbaar platform', 'One reliable platform'),
        description: t(
          locale,
          'Elke website heeft zijn eigen omgeving. Daar bewaren we je teksten, foto’s en bestanden. Je hoeft zelf geen server te beheren.',
          'Each website has its own environment. That is where we store your text, photos and files. You don’t have to manage a server yourself.',
        ),
        features: [
          feature(t(locale, 'Snelle hosting met veilig slotje (HTTPS)', 'Fast hosting with a secure padlock (HTTPS)')),
          feature(t(locale, 'Dagelijkse back-ups (inhoud terugzetten naar een eerder moment en elke nacht een kopie van je foto’s en bestanden)', 'Daily backups (restore content to an earlier moment and a nightly backup of your photos and files)')),
          feature(t(locale, 'Duidelijke ruimte voor foto’s en bezoekers', 'Clear room for photos and visitors')),
        ],
      },
    ],
  },
  diagram(
    'oneEngineFleet',
    t(locale, 'Al onze sites', 'Every site'),
    t(locale, 'Eén update voor al onze websites', 'One update for all our websites'),
    t(
      locale,
      'Al onze websites gebruiken dezelfde software en houden elk hun eigen ontwerp. Een beveiligingsverbetering maken we één keer en voeren we door op alle websites.',
      'All our websites use the same software and each keeps its own design. We make a security improvement once and apply it to every website.',
    ),
  ),
  {
    blockType: 'accordion',
    anchor: 'techniek',
    header: {
      eyebrow: t(locale, 'Goed om te weten', 'Good to know'),
      title: t(locale, 'De techniek, zonder omhaal', 'The technical part, plainly'),
    },
    items: [
      {
        title: t(locale, 'Hoe beheer ik mijn site?', 'How do I manage my site?'),
        body: richBody(
          t(
            locale,
            'Elke site heeft een volwaardig beheerscherm: je beheert teksten, pagina’s en foto’s zelf. Vanaf Care krijgt elke site daarnaast een eigen voorvertoning, zodat je wijzigingen kunt bekijken vóór ze live gaan. Je website laadt snel voor bezoekers over de hele wereld. Je wijzigingen komen pas online als je ze zelf publiceert.',
            'Every site has a full dashboard: you manage text, pages and photos yourself. From Care, each site also gets its own preview, so you can review changes before they go live. Your website loads quickly for visitors around the world. Your changes only go online when you publish them yourself.',
          ),
        ),
      },
      {
        title: t(locale, 'Waarom geen WordPress?', 'Why not WordPress?'),
        body: richBody(
          t(
            locale,
            'Omdat al onze websites dezelfde software gebruiken. Een beveiligingsprobleem lossen we één keer op voor alle websites. Tien losse WordPress-installaties met elk hun eigen plugins kun je zo niet onderhouden. Daarom is onderhoud daarop óf duur, óf gebeurt het niet.',
            'Because all our websites use the same software. We fix a security problem once for every website. Ten separate WordPress installs, each with its own plugins, cannot be maintained that way, which is why maintenance on them is either expensive or simply not happening.',
          ),
        ),
      },
      {
        title: t(locale, 'Hoe zit het met dagelijkse back-ups en storingen?', 'What about daily backups and outages?'),
        body: richBody(
          t(
            locale,
            'Dagelijkse back-ups horen bij elk pakket, zonder onderscheid: je inhoud kun je terugzetten naar een eerder moment, en je foto’s en bestanden worden elke nacht gekopieerd. Mediabestanden (afbeeldingen, uploads) worden elke nacht naar aparte opslag geback-upt; verwijderde en overschreven bestanden blijven herstelbaar. We draaien op een wereldwijd netwerk en spannen ons in voor goede beschikbaarheid. Een aparte controledienst controleert je website dag en nacht en waarschuwt ons als die onbereikbaar is. Dat is geen belofte van een reactie- of hersteltijd. Een gegarandeerde ononderbroken beschikbaarheid bestaat sowieso niet, en wie dat belooft moet je niet vertrouwen. Wil je wél harde reactietijden op papier, dan leggen we dat vast bij Op maat.',
            'Daily backups come with every plan, with no distinction: your content can be restored to an earlier moment, and your photos and files are copied every night. Media files (images, uploads) are backed up nightly to separate storage; deleted and overwritten files remain recoverable. We run on a global network and work hard for good availability. A separate monitoring service checks your website around the clock and alerts us when it goes down. That is not a promised response or fix time. A guaranteed uninterrupted availability does not exist regardless, and anyone promising it should not be trusted. If you do want hard response times on paper, that is agreed in writing on the Custom plan.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat krijgt de klant mee bij beëindiging?', 'What does the client get on termination?'),
        body: richBody(
          t(
            locale,
            'De teksten, foto’s en andere gegevens van de klant blijven van de klant. Die krijgt de klant altijd mee bij beëindiging, ook als er nog een betaling openstaat. Zodra de klant alle openstaande facturen en een eventueel uitstapbedrag heeft betaald, draagt Rinsly de website en de code die we speciaal voor die klant maakten aan hem over.',
            'The client’s text, photos and other data remain the client’s. The client always receives them on termination, even if a payment is still outstanding. Once the client has paid all outstanding invoices and any exit amount, Rinsly transfers the website and the code we made specifically for that client.',
          ),
          t(
            locale,
            'Rinsly blijft eigenaar van de algemene onderdelen die al onze websites gebruiken. Na die betaling mag de klant die onderdelen onbeperkt in de tijd blijven gebruiken en aanpassen, alleen voor zijn eigen website, ook bij een andere hostingpartij. Voor het ontwerp van een ontwerpstudio gelden de afspraken tussen de klant en die studio. Als de klant stopt, helpen we met de overdracht van de website, de gegevens en de domeinnaam. Na beëindiging levert Rinsly geen updates of ondersteuning meer. Lees artikel 10 van de algemene voorwaarden.',
            'Rinsly remains the owner of the general components used by all our websites. After that payment, the client may keep using and adapting those components for an indefinite period, only for its own website, including with another hosting provider. For a design made by a design studio, the agreements between the client and that studio apply. When the client stops, we help transfer the website, data and domain name. After termination, Rinsly no longer provides updates or support. Read article 10 of the general terms.',
          ),
        ),
      },
      {
        title: t(locale, 'Hoe wordt afwezigheid aangekondigd?', 'How are absences announced?'),
        body: richBody(
          t(
            locale,
            'Afwezigheid van de eigenaar van Rinsly wordt vooraf aangekondigd, zoals bij vakantie, enkele dagen van tevoren. Waar nodig wordt een geschikte vervanger aangesteld.',
            'Absences of the owner of Rinsly are announced in advance, like a holiday, a few days ahead. Where needed, a suitable replacement is appointed.',
          ),
        ),
      },
      {
        title: t(locale, 'Werken jullie ook met een andere techniek?', 'Do you work with other technology?'),
        body: richBody(
          t(
            locale,
            'Niet echt, en dat is een bewuste keuze. We kunnen veel websites tegelijk onderhouden omdat ze allemaal dezelfde software gebruiken. Als we voor één website andere techniek gebruiken, verliezen we dat voordeel.',
            'Not really, and that is a deliberate choice. We can maintain many websites at the same time because they all use the same software. If we used different technology for one website, we would lose that advantage.',
          ),
        ),
      },
    ],
  },
  {
    blockType: 'cta',
    eyebrow: t(locale, 'Meten', 'Measure'),
    title: t(locale, 'Vijf rapportcijfers in een halve minuut', 'Five grades in half a minute'),
    text: t(
      locale,
      'Probeer onze meting op elke URL. Gratis, zonder account.',
      'Try our measurement on any URL. Free, without an account.',
    ),
    button: externalLink(t(locale, 'Gratis websitecheck', 'Free website check'), '/check', { variant: 'primary' }),
  },
]

/* -------------------------------- /prijzen -------------------------------- */

const prijzenLayout = (locale: Locale, ids: PageIds): Block[] => [
  pageHero(
    'centered',
    t(locale, 'Prijzen', 'Pricing'),
    t(locale, 'Geen bouwkosten bij 36 maanden hosting', 'No build fee on 36 months of hosting'),
    t(
      locale,
      'Kiest u een hostingabonnement met een minimumlooptijd van 36 maanden (bijvoorbeeld Care: 36 × €39,95 = €1.438,20 aan hostingkosten, excl. btw, bij het huidige tarief), dan rekenen we geen bouwkosten voor een bedrijfs- of brochuresite binnen de pakketgrenzen.¹ Daarna is het abonnement bij maandelijkse facturatie maandelijks opzegbaar, met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd. Alleen voor zakelijke opdrachtgevers. Het pakket volgt niet het aantal pagina’s, maar hoeveel de site opslaat en hoeveel verkeer die trekt: pagina’s kosten niets, een mediabibliotheek en een database wel. Bij elk pakket ziet u precies waar de grens ligt voordat een upgrade nodig is.',
      'If you choose a hosting plan with a minimum term of 36 months (for example Care: 36 × €39.95 = €1,438.20 in hosting fees, excl. VAT, at the current rate), we charge no build fee for a business or brochure site within the plan limits.¹ After that, if billed monthly, the subscription can be cancelled monthly, with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal. For business clients only. The plan does not follow the number of pages but how much the site stores and how much traffic it takes: pages cost nothing, a media library and a database do. Every plan states exactly where the limit sits before an upgrade is needed.',
    ),
  ),
  // The 36-month route stays in the hero, the loudest block. The paid route is a
  // `note`, the quieter block this page already uses under the plans.
  // Not a second `pricing` block: the four tiers below are the one table D1
  // can seed (see FACILITATOR-MIGRATION.md). `services` cards have no
  // emphasis field, so two cards would read as peers.
  {
    blockType: 'richText',
    anchor: 'bouw',
    width: 'wide',
    header: {
      eyebrow: t(locale, 'De bouw', 'The build'),
      title: t(locale, 'Twee routes', 'Two routes'),
      intro: t(
        locale,
        'Route 1: geen bouwkosten bij 36 maanden hosting¹. Route 2: betaal de bouw, vanaf €500 excl. btw; bij maandelijkse facturatie is het abonnement dan maandelijks opzegbaar met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd.',
        'Route 1: no build fee on 36 months of hosting¹. Route 2: pay for the build, from €500 excl. VAT; if billed monthly, the subscription is then cancellable monthly with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal.',
      ),
    },
  },
  {
    blockType: 'note',
    text: t(
      locale,
      'De bouw kost vanaf €500 excl. btw. Daarna betaal je voor hosting per maand of per jaar. Betaal je per maand, dan is het abonnement maandelijks opzegbaar met één maand opzegtermijn. Betaal je per jaar, dan geldt een looptijd van één jaar en zeg je uiterlijk één maand voor de verlenging op. Een betaalde bouw kan desgewenst in overleg gespreid worden over het eerste jaar. De kosten van één gewone domeinnaam voor je website zitten in je hosting. Rinsly levert zelf geen mailboxen. Alle prijzen zijn exclusief 21% btw. De eindprijs van de bouw hangt af van je website en staat in je offerte.',
      'Building starts at €500 excl. VAT. After that, you pay for hosting monthly or yearly. If you pay monthly, the subscription is cancellable monthly with one month’s notice. If you pay yearly, the term is one year and you cancel at least one month before renewal. A paid build can, by arrangement, be spread over the first year. The cost of one standard domain name for your website is included in your hosting. Rinsly does not provide mailboxes itself. All prices exclude 21% VAT. The final build price depends on your website and is stated in your quote.',
    ),
  },
  {
    blockType: 'note',
    text: t(
      locale,
      '¹ Stopt u binnen de 36 maanden (gerekend vanaf de startdatum in uw offerte), dan betaalt u een uitstapbedrag: de bouwwaarde uit uw offerte × het aantal resterende maanden ÷ 36, ten hoogste de hostingkosten voor de resterende maanden. Het bedrag staat in uw offerte. Uw gegevens krijgt u altijd mee; de website en de broncode zodra het uitstapbedrag en openstaande facturen zijn betaald. Zie de algemene voorwaarden en uw offerte.',
      '¹ If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months ÷ 36, at most the hosting fees for the remaining months. The amount is in your quote. You always receive your data; the website and source code once the exit amount and any open invoices are paid. See the general terms and your quote.',
    ),
  },
  {
    blockType: 'pricing',
    anchor: 'pakketten',
    header: {
      eyebrow: t(locale, 'Wat de klant betaalt', 'What the client pays'),
      title: t(locale, 'Vier pakketten', 'Four plans'),
      intro: t(
        locale,
        'Dit is het abonnement dat de eindklant bij Rinsly afsluit: ook als een partner de site heeft ontworpen. Bij beëindiging krijgt de klant de gegevens, de website en de broncode mee, mits openstaande facturen zijn betaald (art. 10 algemene voorwaarden). Facturatie gaat vooraf, per maand of per jaar; bij jaarbetaling krijgt u een maand korting. Alle prijzen exclusief 21% btw. Dit is de prijs die u bij Rinsly betaalt.',
        'This is the subscription the end client takes with Rinsly: including when a partner designed the site. On termination the client receives the data, the website and the source code, provided outstanding invoices have been paid (article 10 of the general terms). We invoice in advance, monthly or yearly; paying yearly gets you a month free. All prices exclude 21% VAT. This is what you pay Rinsly.',
      ),
    },
    tiers: [
      {
        name: 'One-pager',
        for: t(locale, 'Voor een sterke enkelpagina-site', 'For a focused one-page site'),
        price: t(locale, '€19,95', '€19.95'),
        per: t(locale, '/ mnd', '/ mo'),
        priceNote: t(locale, 'of €219,45 per jaar (1 maand gratis)', 'or €219.45 per year (1 month free)'),
        recommended: false,
        features: [
          feature(t(locale, 'Hosting & monitoring', 'Hosting & monitoring')),
          feature(t(locale, 'Beveiligings- & CMS-updates', 'Security & CMS updates')),
          feature(t(locale, 'Dagelijkse back-ups (inhoud terugzetten naar een eerder moment en elke nacht een kopie van je foto’s en bestanden)', 'Daily backups (restore content to an earlier moment and a nightly backup of your photos and files)')),
          feature(t(locale, 'Ticketondersteuning', 'Ticket support')),
        ],
      },
      {
        name: 'Care',
        for: t(locale, 'Voor sites die wij bouwden', 'For sites we built'),
        price: t(locale, '€39,95', '€39.95'),
        per: t(locale, '/ mnd', '/ mo'),
        priceNote: t(locale, 'of €439,45 per jaar (1 maand gratis)', 'or €439.45 per year (1 month free)'),
        recommended: true,
        badge: t(locale, 'Aanbevolen', 'Recommended'),
        features: [
          feature(t(locale, 'Ruimte voor foto’s en bestanden (tot 5 GB)', 'Space for photos and files (up to 5 GB)')),
          feature(t(locale, 'Ruimte voor teksten en pagina’s (tot 250 MB)', 'Space for text and pages (up to 250 MB)')),
          feature(t(locale, 'Ruimte voor bezoekers (tot 1 miljoen aanvragen/mnd)', 'Room for visitors (up to 1 million hits/mo)')),
          feature(t(locale, 'Snelle hosting en veilig slotje (HTTPS)', 'Fast hosting and secure padlock (HTTPS)')),
          feature(t(locale, 'Beveiligings- en software-updates inbegrepen', 'Security and software updates included')),
          feature(t(locale, 'Dagelijkse back-ups (inhoud terugzetten naar een eerder moment en elke nacht een kopie van je foto’s en bestanden)', 'Daily backups (restore content to an earlier moment and a nightly backup of your photos and files)')),
          feature(t(locale, 'E-mailantwoord op vragen binnen een week', 'Email reply to questions within a week')),
          feature(t(locale, 'Staging-omgeving', 'Staging environment')),
          feature(t(locale, 'Wijzigingen inbegrepen', 'Changes included'), false),
        ],
      },
      {
        name: 'Growth',
        for: t(locale, 'Voor sites die moeten groeien', 'For sites that need to grow'),
        price: t(locale, '€99,95', '€99.95'),
        per: t(locale, '/ mnd', '/ mo'),
        priceNote: t(locale, 'of €1.099,45 per jaar (1 maand gratis)', 'or €1,099.45 per year (1 month free)'),
        recommended: false,
        features: [
          feature(t(locale, 'Ruimte voor foto’s en bestanden (tot 100 GB)', 'Space for photos and files (up to 100 GB)')),
          feature(t(locale, 'Ruimte voor teksten en pagina’s (tot 5 GB)', 'Space for text and pages (up to 5 GB)')),
          feature(t(locale, 'Ruimte voor bezoekers (tot 25 miljoen aanvragen/mnd)', 'Room for visitors (up to 25 million hits/mo)')),
          feature(t(locale, 'Alles uit Care', 'Everything in Care')),
          feature(t(locale, 'Tot 1 uur/mnd wijzigingen', 'Up to 1 hr/mo changes')),
          feature(t(locale, 'Eén vast aanspreekpunt', 'One dedicated point of contact')),
          feature(t(locale, 'Tot 4 uur/mnd doorontwikkeling', 'Up to 4 hrs/mo development')),
          feature(t(locale, 'SEO- & performance-optimalisatie', 'SEO & performance optimisation')),
          feature(t(locale, 'Kwartaalreview & roadmap', 'Quarterly review & roadmap')),
        ],
      },
      {
        name: t(locale, 'Op maat', 'Custom'),
        for: t(locale, 'Grotere organisaties', 'Larger organisations'),
        price: t(locale, 'vanaf €499', 'from €499'),
        per: t(locale, '/ mnd', '/ mo'),
        priceNote: t(locale, 'opslag en verkeer naar volume', 'storage and traffic to volume'),
        recommended: false,
        features: [
          feature(t(locale, 'Opslag, database en verkeer op maat', 'Storage, database and traffic to measure')),
          feature(t(locale, 'SLA met gegarandeerde reactietijden', 'SLA with guaranteed response times')),
          feature(t(locale, 'Verwerkersovereenkomst (AVG)', 'Data-processing agreement (GDPR)')),
        ],
      },
    ],
  },
  {
    blockType: 'note',
    text: t(
      locale,
      'Over een limiet? Dan melden we dat vooraf en kies je: bijbetalen per eenheid (€1 per extra GB voor foto’s en bestanden, €5 per extra GB voor teksten en pagina’s, €2 per extra miljoen keer dat je website wordt opgevraagd per maand) of een pakket omhoog.',
      'Over a limit? We tell you in advance and you choose: pay per unit (€1 per extra GB for photos and files, €5 per extra GB for text and pages, €2 per extra million requests to your website a month) or move up a plan.',
    ),
  },
  {
    blockType: 'accordion',
    anchor: 'faq',
    header: {
      eyebrow: t(locale, 'Veelgestelde vragen', 'FAQ'),
      title: t(locale, 'Over prijs en looptijd', 'On price and term'),
    },
    items: [
      {
        title: t(locale, 'Wat kost het bouwen van de website?', 'What does building the website cost?'),
        body: richBody(
          t(
            locale,
            '**Geen bouwkosten bij 36 maanden hosting:** kiest u een hostingabonnement met een minimumlooptijd van 36 maanden, dan rekenen we geen bouwkosten voor een bedrijfs- of brochuresite binnen de pakketgrenzen.¹ Daarna is het abonnement bij maandelijkse facturatie maandelijks opzegbaar, met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd. Alleen voor zakelijke opdrachtgevers.',
            '**No build fee on 36 months of hosting:** if you choose a hosting plan with a minimum term of 36 months, we charge no build fee for a business or brochure site within the plan limits.¹ After that, if billed monthly, the subscription can be cancelled monthly, with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal. For business clients only.',
          ),
          t(
            locale,
            '**Betaal de bouw:** vanaf €500 (excl. btw). De prijs schaalt met de complexiteit. Bij maandelijkse facturatie is het hostingabonnement doorlopend en maandelijks opzegbaar met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd. Een betaalde bouw kan desgewenst in overleg gespreid worden over het eerste jaar.',
            '**Pay the build:** from €500 (excl. VAT). The price scales with complexity. If billed monthly, the hosting subscription is ongoing and cancellable monthly with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal. A paid build can, by arrangement, be spread over the first year.',
          ),
          t(
            locale,
            'Beide routes bestaan echt. Na de minimumlooptijd van 36 maanden loopt het abonnement door: bij maandelijkse facturatie is het dan maandelijks opzegbaar, met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd. Stopt u binnen de 36 maanden (gerekend vanaf de startdatum in uw offerte), dan betaalt u een uitstapbedrag: de bouwwaarde uit uw offerte × het aantal resterende maanden ÷ 36, ten hoogste de hostingkosten voor de resterende maanden. Het bedrag staat in uw offerte. Uw gegevens krijgt u altijd mee; de website en de broncode zodra het uitstapbedrag en openstaande facturen zijn betaald. Zie de algemene voorwaarden en uw offerte.',
            'Both routes are real. After the 36-month minimum term the subscription continues: if billed monthly, it is then cancellable monthly, with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal. If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months ÷ 36, at most the hosting fees for the remaining months. The amount is in your quote. You always receive your data; the website and source code once the exit amount and any open invoices are paid. See the general terms and your quote.',
          ),
        ),
      },
      {
        title: t(locale, 'Zit ik ergens aan vast?', 'Am I locked in?'),
        body: richBody(
          t(
            locale,
            'Dat hangt af van welke route u kiest. Kiest u de route zonder bouwkosten bij 36 maanden hosting, dan geldt een minimumlooptijd van 36 maanden op het abonnement. Na die 36 maanden is het bij maandelijkse facturatie maandelijks opzegbaar, met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt het telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd. Stopt u binnen de 36 maanden (gerekend vanaf de startdatum in uw offerte), dan betaalt u een uitstapbedrag: de bouwwaarde uit uw offerte × het aantal resterende maanden ÷ 36, ten hoogste de hostingkosten voor de resterende maanden. Het bedrag staat in uw offerte. Uw gegevens krijgt u altijd mee; de website en de broncode zodra het uitstapbedrag en openstaande facturen zijn betaald. Zie de algemene voorwaarden en uw offerte. Betaalt u de bouw, dan is de overeenkomst bij maandelijkse facturatie doorlopend en maandelijks opzegbaar met een opzegtermijn van één maand; bij jaarlijkse facturatie geldt een looptijd van één jaar en wordt de overeenkomst telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlenging schriftelijk is opgezegd.',
            'That depends on the route you choose. If you choose the route with no build fee on 36 months of hosting, a minimum term of 36 months applies to the subscription. After those 36 months, if billed monthly, it is cancellable monthly, with one month’s notice; if billed yearly, the term is one year and it is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal. If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months ÷ 36, at most the hosting fees for the remaining months. The amount is in your quote. You always receive your data; the website and source code once the exit amount and any open invoices are paid. See the general terms and your quote. If you pay for the build, the agreement is, if billed monthly, ongoing and cancellable monthly with one month’s notice; if billed yearly, the term is one year and the agreement is tacitly renewed for one year each time, unless cancelled in writing at least one month before renewal.',
          ),
        ),
      },
      {
        title: t(locale, 'Van wie krijgen we de factuur?', 'Who sends us the invoice?'),
        body: richBody(
          t(
            locale,
            'Van Rinsly. Uw overeenkomst over de website loopt via Rinsly, en dat is precies wat u beschermt: stopt de studio ermee, dan gaat uw site zonder onderbreking bij ons verder.',
            'From Rinsly. Your agreement about the website runs through Rinsly, which is what protects you: if the studio stops, your site carries on with us without interruption.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat valt onder de inbegrepen wijzigingen?', 'What counts as included changes?'),
        body: richBody(
          t(
            locale,
            'Bij **Growth** zit een vast aantal uren per maand voor klein layout- en bugfixwerk door ons. Teksten, foto’s en pagina’s beheert u zelf in het CMS; dat is de bedoeling. Wilt u dat wij content aanpassen, dan kan dat binnen die uren, maar het komt uit dezelfde pot. Ongebruikte uren vervallen aan het eind van de maand. Bij **Care** zit geen inbegrepen tijd: u doet content zelf, en technisch werk offreren we apart.',
            'On **Growth**, a fixed number of hours each month covers small layout and bugfix work by us. Words, pictures and pages you manage yourself in the CMS; that is the design. If you want us to change content, we can do that within those hours, but it draws from the same pool. Unused hours expire at the end of the month. **Care** has no included time: you handle content yourself, and we quote technical work separately.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat kost werk buiten het abonnement?', 'What does work outside the plan cost?'),
        body: richBody(
          t(
            locale,
            'Alles buiten de inbegrepen uren, en al het werk op **Care**, is **meerwerk** tegen **€95 per uur** (excl. btw), vooraf afgestemd. Grote uitbreidingen of nieuwe functionaliteit offreren we apart, met een heldere scope.',
            'Anything beyond the included hours, and all work on **Care**, is **additional work** at **€95 an hour** (excl. VAT), agreed up front. Larger extensions or new functionality we quote separately, with a clear scope.',
          ),
        ),
      },
      {
        title: t(locale, 'Gaat de week ook over storingen?', 'Does the week cover outages too?'),
        body: richBody(
          t(
            locale,
            'Op Care is de week de reactietijd voor gewone vragen. Storingen lopen niet op die termijn.',
            'On Care, the week is the reply time for normal questions. Outages are not handled on that timeline.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat zit er in je hosting?', 'What is included in your hosting?'),
        body: richBody(
          t(
            locale,
            'Hosting kost vanaf €19,95 per maand voor One-pager, €39,95 per maand voor Care en €99,95 per maand voor Growth, exclusief btw. Bij elk pakket houden we je website online, controleren we of hij bereikbaar is en voeren we updates uit. We maken elke nacht een kopie van je foto’s en bestanden en kunnen de inhoud van je website terugzetten. De kosten van één gewone domeinnaam voor je website zitten erbij; Rinsly levert geen mailboxen. Bij Growth passen we daarnaast tot één uur per maand dingen aan en heb je één vast aanspreekpunt. Voor Op maat vragen we je contact met ons op te nemen.',
            'Hosting starts at €19.95 a month for One-pager, and costs €39.95 a month for Care and €99.95 a month for Growth, excluding VAT. With every plan, we keep your website online, monitor whether it is available and carry out updates. We copy your photos and files every night and can restore your website’s content. The cost of one standard domain name for your website is included; Rinsly does not provide mailboxes. With Growth, we also make up to one hour of changes a month and you have one dedicated contact. For a custom plan, contact us.',
          ),
        ),
      },
      {
        title: t(locale, 'Hoe lang zit je vast aan je abonnement?', 'How long is your subscription commitment?'),
        body: richBody(
          t(
            locale,
            'Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je voor de bouw en betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd. Kies je voor €0 bouwkosten, dan neem je hosting voor minimaal 36 maanden. Daarna geldt de opzegtermijn die bij je maandelijkse of jaarlijkse betaling hoort.',
            'If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay for the build and pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year. If you choose a €0 build, you take hosting for at least 36 months. After that, the cancellation terms for your monthly or yearly billing apply.',
          ),
        ),
      },
      {
        title: t(locale, 'Wat als je eerder stopt met het abonnement van 36 maanden?', 'What if you stop your 36-month subscription early?'),
        body: richBody(
          t(
            locale,
            'Kies je voor €0 bouwkosten en stop je binnen 36 maanden, dan betaal je een uitstapbedrag. Je betaalt een deel van de bouwwaarde uit je offerte, naar verhouding van de maanden die nog over zijn. Je betaalt nooit meer dan de hosting voor die resterende maanden. Je gegevens krijg je altijd mee.',
            'If you choose a €0 build and stop within 36 months, you pay an exit amount. You pay part of the build value in your quote, in proportion to the months remaining. You never pay more than the hosting for those remaining months. You always receive your data.',
          ),
        ),
      },
    ],
  },
  cta(
    locale,
    ids,
    t(locale, 'Aan de slag', 'Get started'),
    t(locale, 'Een offerte binnen een dag', 'A quote within a day'),
    t(
      locale,
      'Vertel wat u nodig hebt: u krijgt een heldere offerte, geen verrassingen achteraf.',
      'Tell us what you need: you’ll get a clear quote, with no surprises later.',
    ),
  ),
]

/* -------------------------------- /website -------------------------------- */
/* The end customer who found us directly. Secondary audience, first-class    */
/* treatment: same engine, same prices, same terms.                          */

const websiteLayout = (locale: Locale, ids: PageIds): Block[] => [
  pageHero(
    'offset',
    t(locale, 'Direct bij Rinsly', 'Directly from Rinsly'),
    t(locale, 'Een website bij ons, zonder tussenpersoon? Dat kan gewoon.', 'A website from us, without a middleman? That works fine.'),
    t(
      locale,
      'Rinsly werkt vooral samen met ontwerpstudio’s, maar je kunt net zo goed zelf aankloppen. Je krijgt dezelfde techniek, dezelfde duidelijke afspraken en dezelfde prijzen: er verandert niets aan de dienst omdat je er direct om vraagt.',
      'Rinsly mostly works with design studios, but you are just as welcome to come to us directly. You get the same engine, the same limits and the same prices: nothing about the service changes because you asked for it yourself.',
    ),
    [pageLink(t(locale, 'Vraag een offerte aan', 'Request a quote'), ids, SLUG.contact, { variant: 'primary' })],
  ),
  {
    blockType: 'services',
    anchor: 'wat',
    header: {
      eyebrow: t(locale, 'Wat je krijgt', 'What you get'),
      title: t(locale, 'Een site die blijft werken', 'A site that keeps working'),
    },
    cards: [
      {
        icon: 'IconCode',
        title: t(locale, 'Gebouwd, niet in elkaar geklikt', 'Built, not clicked together'),
        description: t(
          locale,
          'Je site wordt op maat gebouwd op ons platform: geen thema met twintig plug-ins die elkaar in de weg zitten.',
          'Your site becomes a real application on our platform: not a theme with twenty plugins tripping over each other.',
        ),
        features: [
          feature(t(locale, 'Een eigen beheerscherm om je website aan te passen', 'Your own dashboard to edit your website')),
          feature(t(locale, 'Snel, ook op een telefoon', 'Fast, on a phone too')),
        ],
      },
      {
        icon: 'IconServer2',
        title: t(locale, 'Hosting en onderhoud inbegrepen', 'Hosting and maintenance included'),
        description: t(
          locale,
          'Eén maandbedrag voor snelle hosting, veilig slotje (HTTPS), dagelijkse back-ups (inhoud terugzetten naar een eerder moment en elke nacht een kopie van je foto’s en bestanden) en updates. Geen losse rekeningen voor een plugin-update.',
          'One monthly fee for fast hosting, secure padlock (HTTPS), daily backups (restore content to an earlier moment and a nightly backup of your photos and files) and updates. No separate bills for a plugin update.',
        ),
        features: [
          feature(t(locale, 'Vaste limieten, vooraf bekend', 'Stated limits, known up front')),
          feature(t(locale, 'Staging vóór elke livegang', 'Staging before every go-live')),
        ],
      },
      {
        icon: 'IconUsers',
        title: t(locale, 'Nog geen ontwerper?', 'No designer yet?'),
        description: t(
          locale,
          'Wij ontwerpen zelf niet. Heb je geen ontwerper, dan brengen we je in contact met een van onze partners: daar kies je zelf uit.',
          'We don’t design ourselves. If you have no designer, we’ll introduce you to one of our partners, and you choose.',
        ),
        features: [
          feature(t(locale, 'Vrijblijvend doorverwezen', 'Introduced with no obligation')),
          feature(t(locale, 'Of lever je eigen ontwerp aan', 'Or supply your own design')),
        ],
      },
    ],
  },
  {
    blockType: 'richText',
    anchor: 'hoe',
    width: 'wide',
    header: {
      eyebrow: t(locale, 'Hoe het gaat', 'How it goes'),
      title: t(locale, 'Van eerste gesprek tot live', 'From first conversation to live'),
    },
    content: proseRich(
      locale === 'nl'
        ? [
            { ol: [
              'Je vertelt wat je nodig hebt. Wij zeggen wat het kost: vanaf €500 excl. btw voor de bouw. Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je per jaar, dan loopt je abonnement een jaar. Neem je minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.',
              'Er komt een ontwerp: van je eigen ontwerper, van een partner van ons, of op basis van wat je aanlevert.',
              'Wij bouwen de website en zetten hem live. De kosten van één gewone domeinnaam voor je website zitten in je hosting. Wil je een extra of bijzondere domeinnaam, dan staat dat in je offerte. We zorgen er ook voor dat e-mail aan je domeinnaam wordt doorgestuurd. Rinsly levert zelf geen mailboxen.',
              'Daarna draaien wij het. Je beheert de teksten en foto’s zelf in je eigen beheerscherm; het technische deel hoef je nooit aan te raken.',
            ] },
          ]
        : [
            { ol: [
              'You tell us what you need. We tell you what it costs: from €500 excl. VAT for the build. If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay yearly, your subscription runs for one year. If you take hosting for at least 36 months, you pay €0 for the build. This is available on every plan.',
              'A design appears: from your own designer, from one of our partners, or based on what you supply.',
              'We build the website and take it live. The cost of one standard domain name for your website is included in your hosting. If you want an extra or special domain name, that is stated in your quote. We also make sure email to your domain name is forwarded. Rinsly does not provide mailboxes itself.',
              'After that we run it. You manage the text and photos yourself in your own dashboard; you never have to touch the technical part.',
            ] },
          ],
    ),
  },
  {
    blockType: 'buttonRow',
    alignment: 'left',
    buttons: [
      pageLink(t(locale, 'Bekijk de prijzen', 'See the pricing'), ids, SLUG.prijzen, { variant: 'primary' }),
      externalLink(t(locale, 'Gratis websitecheck', 'Free website check'), '/check', { variant: 'secondary' }),
    ],
  },
  cta(
    locale,
    ids,
    t(locale, 'Aan de slag', 'Get started'),
    t(locale, 'Klaar om online te gaan?', 'Ready to go live?'),
    t(
      locale,
      'Vertel ons over je project: je krijgt snel een helder antwoord.',
      'Tell us about your project: you’ll get a clear answer quickly.',
    ),
  ),
]

/* ------------------------------- /cases ------------------------------------ */
/* Yaron 26 Nov 15:59: a cases page is OK for burojazz.nl and Up2Brand. Before */
/* this page existed /nl/cases answered 404. Structure by Builder. ALL COPY    */
/* BELOW IS PLACEHOLDER: Marketeer writes the final text (then Lawyer). No     */
/* quotes, numbers or results are attributed to a client. Slots:               */
/* ~/Rinsly/marketing/copy-slots-cases.md                                      */
/* IMAGE SLOT: no block in the CMS takes a picture yet (needs a new block +    */
/* migration, so Yaron decides). Until then each case has a "Beeld" card with  */
/* a placeholder line where the screenshot goes.                               */

const caseBlocks = (
  locale: Locale,
  c: { anchor: string; client: string; url: string; host: string },
): Block[] => [
  {
    blockType: 'services',
    anchor: c.anchor,
    header: {
      eyebrow: t(locale, `[Concept] Case ${c.client}`, `[Draft] Case ${c.client}`),
      title: t(
        locale,
        `${c.client}: titel volgt van Marketeer`,
        `${c.client}: title to follow from Marketeer`,
      ),
      intro: t(
        locale,
        'Korte inleiding op deze case volgt van Marketeer.',
        'A short introduction to this case follows from Marketeer.',
      ),
    },
    cards: [
      {
        icon: 'IconUsers',
        title: t(locale, 'Klant', 'Client'),
        description: t(
          locale,
          `${c.client}. Omschrijving van de klant volgt.`,
          `${c.client}. Description of the client follows.`,
        ),
      },
      {
        icon: 'IconCode',
        title: t(locale, 'Wat we bouwden', 'What we built'),
        description: t(
          locale,
          'Omschrijving van wat Rinsly voor deze klant bouwde volgt van Marketeer.',
          'A description of what Rinsly built for this client follows from Marketeer.',
        ),
      },
      {
        icon: 'IconBrush',
        title: t(locale, 'Beeld', 'Image'),
        description: t(
          locale,
          'IMAGE SLOT: hier komt een screenshot van de website.',
          'IMAGE SLOT: a screenshot of the website goes here.',
        ),
      },
    ],
  },
  {
    blockType: 'cta',
    eyebrow: t(locale, '[Concept] Bekijk de site', '[Draft] See the site'),
    title: t(locale, `Bekijk ${c.host}`, `Visit ${c.host}`),
    text: t(
      locale,
      'Tekst bij de link volgt van Marketeer.',
      'Text for the link follows from Marketeer.',
    ),
    button: externalLink(t(locale, `Naar ${c.host}`, `Go to ${c.host}`), c.url, {
      variant: 'primary',
      newTab: true,
    }),
  },
]

const casesLayout = (locale: Locale, ids: PageIds): Block[] => [
  pageHero(
    'quiet',
    t(locale, '[Concept] Cases', '[Draft] Cases'),
    t(locale, 'Websites die we bouwden en hosten', 'Websites we built and host'),
    t(
      locale,
      'Twee voorbeelden van een ontwerp dat als website live ging. Introductie volgt van Marketeer.',
      'Two examples of a design that went live as a website. Introduction follows from Marketeer.',
    ),
  ),
  ...caseBlocks(locale, { anchor: 'burojazz', client: 'Burojazz', url: 'https://burojazz.nl', host: 'burojazz.nl' }),
  ...caseBlocks(locale, { anchor: 'up2brand', client: 'Up2Brand', url: 'https://up2brand.com', host: 'up2brand.com' }),
  cta(
    locale,
    ids,
    t(locale, '[Concept] Contact', '[Draft] Contact'),
    t(locale, 'Een ontwerp dat live moet?', 'A design that needs to go live?'),
    t(
      locale,
      'Stuur een bericht en we kijken samen naar jouw ontwerp.',
      'Send a message and we look at your design together.',
    ),
  ),
]

/* --------------------------------- /over ---------------------------------- */

const overLayout = (locale: Locale, ids: PageIds): Block[] => [
  pageHero(
    'quiet',
    t(locale, 'Over Rinsly', 'About Rinsly'),
    t(locale, 'Een technisch bedrijf, geen websitebouwer', 'A technical company, not a website maker'),
    t(
      locale,
      'Rinsly bouwt en onderhoudt websites voor ontwerpstudio’s die dat zelf niet doen. Wij verkopen geen ontwerp. Dat doen onze partners. Wij bouwen hun ontwerp als website en zorgen dat die blijft werken.',
      'Rinsly builds and maintains websites for design studios that don’t do this themselves. We don’t sell design: our partners do that. We build their design as a website and keep it running.',
    ),
  ),
  {
    blockType: 'richText',
    width: 'narrow',
    header: {
      eyebrow: t(locale, 'Hoe we werken', 'How we work'),
      title: t(locale, 'Korte lijnen, harde cijfers', 'Short lines, hard numbers'),
    },
    content: richBody(
      t(
        locale,
        'Rinsly is één persoon met echte infrastructuur. Dat is eerlijker dan een bedrijfsstem die doet alsof er twaalf mensen achter zitten, en het betekent korte lijnen: je spreekt degene die het bouwt en beheert.',
        'Rinsly is one person with real infrastructure. That is more honest than a company voice pretending twelve people are behind it, and it means short lines: you speak to the person who builds and runs it.',
      ),
      t(
        locale,
        'We zeggen ook wat we niet doen: geen ontwerp, geen WordPress, geen mailboxen. En we schrijven de limieten voor opslag en verkeer in cijfers op: je weet dus vooraf waar je aan toe bent.',
        'We are equally clear about what we don’t do: no design, no WordPress, no mailboxes. And we write down the limits for storage and traffic in figures, so you know up front where you stand.',
      ),
      t(
        locale,
        'Vijf rapportcijfers voor elke site in een halve minuut: probeer de gratis websitecheck op deze site.',
        'Five grades for any site in half a minute: try the free website check on this site.',
      ),
    ),
  },
  {
    blockType: 'buttonRow',
    alignment: 'left',
    buttons: [
      externalLink(t(locale, 'Gratis websitecheck', 'Free website check'), '/check', { variant: 'primary' }),
      pageLink(t(locale, 'Neem contact op', 'Get in touch'), ids, SLUG.contact, { variant: 'secondary' }),
    ],
  },
  {
    blockType: 'contact',
    anchor: 'gegevens',
    header: {
      eyebrow: t(locale, 'Gegevens', 'Details'),
      title: t(locale, 'Rinsly', 'Rinsly'),
      intro: t(
        locale,
        'Rinsly, webontwikkeling & hosting.',
        'Rinsly, web development & hosting.',
      ),
    },
    showForm: false,
    items: [
      { kind: 'email', label: 'E-mail', value: 'contact@rinsly.com' },
      { kind: 'address', label: t(locale, 'Adres', 'Address'), value: 'Kazernestraat 6, 3441 BB Woerden' },
      { kind: 'text', label: 'KvK', value: '85578835' },
      { kind: 'text', label: t(locale, 'BTW', 'VAT'), value: 'NL004117041B25' },
    ],
    buttons: [pageLink(t(locale, 'Neem contact op', 'Get in touch'), ids, SLUG.contact, { variant: 'primary' })],
  },
]

/* -------------------------------- /contact -------------------------------- */

const contactLayout = (locale: Locale): Block[] => [
  pageHero(
    'quiet',
    'Contact',
    t(locale, 'Waar kunnen we mee helpen?', 'What can we help with?'),
    t(
      locale,
      'Ontwerpstudio en nieuwsgierig naar het partnerprogramma, of ondernemer met een site in gedachten? Kies hieronder wie je bent, dan stellen we de juiste vragen en geen enkele overbodige.',
      'A design studio curious about the partner programme, or a business with a site in mind? Choose below who you are, then we ask the right questions and none of the pointless ones.',
    ),
  ),
  {
    blockType: 'contact',
    anchor: 'formulier',
    header: {
      eyebrow: t(locale, 'Stuur een bericht', 'Send a message'),
      title: t(locale, 'Vertel wat je nodig hebt', 'Tell us what you need'),
    },
    showForm: true,
    items: [
      { kind: 'email', label: 'E-mail', value: 'contact@rinsly.com' },
    ],
    buttons: [
      { label: t(locale, 'Mail ons direct', 'Email us directly'), variant: 'secondary', type: 'external', url: 'mailto:contact@rinsly.com' },
    ],
  },
]

/* ----------------- /website-laten-maken-woerden (local page) ---------------- */
/* Yaron 26 Nov 15:59: remote only from Woerden, no in-person Utrecht service. */
/* Structure by Builder. Copy: Marketeer's final text (LW-01..LW-30), checked by  */
/* Lawyer (marketing-copy-check §12). Source: copy-local-woerden-final.md.        */
/* Word for word; do not edit copy here without the same change in that file.     */

const localWoerdenMeta = (locale: Locale) => ({
  title: t(
    locale,
    'Website laten bouwen, op afstand vanuit Woerden · Rinsly',
    'Website building, remotely from Woerden · Rinsly',
  ),
  description: t(
    locale,
    'Rinsly bouwt en host websites voor ontwerpstudio’s in de provincie Utrecht, op afstand vanuit Woerden. Alleen voor zakelijke opdrachtgevers.',
    'Rinsly builds and hosts websites for design studios in the province of Utrecht, remotely from Woerden. For business clients only.',
  ),
})

const localWoerdenLayout = (locale: Locale, ids: PageIds): Block[] => [
  pageHero(
    'quiet',
    t(locale, 'Vanuit Woerden', 'From Woerden'),
    t(
      locale,
      'Websites bouwen en hosten, op afstand vanuit Woerden',
      'Building and hosting websites, remotely from Woerden',
    ),
    t(
      locale,
      'Rinsly zit in Woerden. Voor ontwerpstudio’s in de provincie Utrecht werken we op afstand: kennismaken per telefoon of video, bouwen en beheren zonder dat iemand hoeft te reizen.',
      'Rinsly is based in Woerden. For design studios in the province of Utrecht we work remotely: an intro by phone or video, building and managing without anyone having to travel.',
    ),
    [pageLink(t(locale, 'Neem contact op', 'Get in touch'), ids, SLUG.contact, { variant: 'primary' })],
  ),
  {
    blockType: 'services',
    anchor: 'werkwijze',
    header: {
      eyebrow: t(locale, 'Op afstand', 'Remote'),
      title: t(locale, 'Zo werken we samen', 'How we work together'),
      intro: t(
        locale,
        'We werken op afstand. Dat houdt het eenvoudig, ook als je studio in de stad Utrecht of elders in de provincie zit.',
        'We work remotely. That keeps it simple, whether your studio is in the city of Utrecht or elsewhere in the province.',
      ),
    },
    cards: [
      {
        icon: 'IconUsers',
        title: t(locale, 'Kennismaken op afstand', 'An intro, remotely'),
        description: t(
          locale,
          'We plannen een gesprek per telefoon of video om te horen wat je studio nodig heeft.',
          'We schedule a call by phone or video to hear what your studio needs.',
        ),
      },
      {
        icon: 'IconCode',
        title: t(locale, 'Bouwen op afstand', 'Building, remotely'),
        description: t(
          locale,
          'Je levert het ontwerp aan, wij bouwen het als website en delen de voortgang online.',
          'You deliver the design, we build it as a website and share progress online.',
        ),
      },
      {
        icon: 'IconRefresh',
        title: t(locale, 'Hosting en beheer op afstand', 'Hosting and management, remotely'),
        description: t(
          locale,
          'Na livegang hosten en onderhouden we de website en passen we aan waar nodig, via e-mail of een kort gesprek.',
          'After launch we host and maintain the website and adjust where needed, by email or a short call.',
        ),
      },
    ],
  },
  {
    blockType: 'richText',
    anchor: 'regio',
    width: 'narrow',
    header: {
      eyebrow: t(locale, 'Regio', 'Region'),
      title: t(locale, 'Voor ontwerpstudio’s in de provincie Utrecht', 'For design studios in the province of Utrecht'),
    },
    content: richBody(
      ...t(
        locale,
        [
          'Rinsly is gevestigd in Woerden. We werken voor ontwerpstudio’s in de provincie Utrecht, op afstand: per telefoon, video en e-mail. Er is geen dienstverlening op locatie.',
          'Wil je liever eerst praten? Plan een telefoongesprek of een videogesprek via het contactformulier.',
        ],
        [
          'Rinsly is based in Woerden. We work for design studios in the province of Utrecht, remotely: by phone, video and email. There is no on-site service.',
          'Prefer to talk first? Schedule a phone call or a video call through the contact form.',
        ],
      ),
    ),
  },
  {
    blockType: 'accordion',
    anchor: 'faq',
    header: {
      eyebrow: t(locale, 'Veelgestelde vragen', 'FAQ'),
      title: t(locale, 'Praktisch', 'Practicalities'),
    },
    items: [
      {
        title: t(locale, 'Komen jullie langs in Utrecht?', 'Do you visit us in Utrecht?'),
        body: richBody(
          t(
            locale,
            'Nee. Wij werken op afstand vanuit Woerden: per telefoon, video en e-mail. Er is geen dienstverlening op locatie.',
            'No. We work remotely from Woerden: by phone, video and email. There is no on-site service.',
          ),
        ),
      },
      {
        title: t(locale, 'Voor wie werkt Rinsly?', 'Who does Rinsly work for?'),
        body: richBody(
          t(
            locale,
            'Voor ontwerpstudio’s die hun ontwerp als website willen laten bouwen en hosten. Ook een zakelijke opdrachtgever die zelf een website wil, zonder studio, kan contact opnemen. Alleen voor zakelijke opdrachtgevers.',
            'For design studios that want their design built and hosted as a website. A business or professional that wants a website without a studio can also get in touch. For business clients only.',
          ),
        ),
      },
    ],
  },
  cta(
    locale,
    ids,
    t(locale, 'Contact', 'Contact'),
    t(locale, 'Laten we praten', 'Let’s talk'),
    t(
      locale,
      'Stuur een bericht, dan plannen we een gesprek op afstand.',
      'Send a message and we schedule a remote call.',
    ),
  ),
]

/* ------------------------------ header / footer ---------------------------- */

const headerData = (locale: Locale, ids: PageIds) => ({
  navItems: [
    pageLink(t(locale, 'Platform', 'Platform'), ids, SLUG.platform),
    pageLink(t(locale, 'Partnerprogramma', 'Partner programme'), ids, SLUG.partner),
    pageLink(t(locale, 'Prijzen', 'Pricing'), ids, SLUG.prijzen),
    pageLink(t(locale, 'Over ons', 'About'), ids, SLUG.over),
    externalLink(t(locale, 'Websitecheck', 'Website check'), '/check'),
  ],
  cta: pageLink('Contact', ids, SLUG.contact),
})

const footerLocalized = (locale: Locale) => ({
  tagline: t(
    locale,
    'Bouw & hosting voor ontwerpstudio’s. Uit Woerden.',
    'Build & hosting for design studios. From Woerden.',
  ),
  menuItems: [
    { label: t(locale, 'Platform', 'Platform'), url: `/${locale}/${SLUG.platform}` },
    { label: t(locale, 'Partnerprogramma', 'Partner programme'), url: `/${locale}/${SLUG.partner}` },
    { label: t(locale, 'Prijzen', 'Pricing'), url: `/${locale}/${SLUG.prijzen}` },
    { label: t(locale, 'Website bij Rinsly', 'A website from Rinsly'), url: `/${locale}/${SLUG.website}` },
    { label: t(locale, 'Over ons', 'About'), url: `/${locale}/${SLUG.over}` },
    { label: t(locale, 'Websitecheck', 'Website check'), url: '/check' },
    { label: 'Contact', url: `/${locale}/${SLUG.contact}` },
  ],
  infoLinks: [
    { label: t(locale, 'Privacyverklaring', 'Privacy policy'), url: `/${locale}/privacy` },
    { label: t(locale, 'Algemene voorwaarden', 'Terms & conditions'), url: `/${locale}/voorwaarden` },
    { label: t(locale, 'Domeinnaamregistratie', 'Domain name registration'), url: `/${locale}/domeinnaamregistratie` },
  ],
  copyright: t(
    locale,
    '© Rinsly 2026: Alle rechten voorbehouden.',
    '© Rinsly 2026: All rights reserved.',
  ),
})

const footerShared = {
  email: 'contact@rinsly.com',
  kvk: '85578835',
  btw: 'NL004117041B25',
}

/* -------------------------------------------------------------------------- */
/* Prose documents                                                            */
/*                                                                            */
/* A compact node list (headings / paragraphs / lists, with **bold** inline)  */
/* compiled to Lexical. Used for the legal pages at /[locale]/privacy and     */
/* /[locale]/voorwaarden, and by the home page wherever a section needs a      */
/* bulleted list that `richBody` (paragraphs only) cannot express.            */
/*                                                                            */
/* The legal texts are solid market-standard drafts and are kept consistent   */
/* with the offerte contract + verwerkersovereenkomst — have a Dutch lawyer   */
/* confirm the binding wording before relying on them.                        */
/* -------------------------------------------------------------------------- */

type ProseNode = { h: string } | { p: string } | { ul: string[] } | { ol: string[] }

const proseRich = (nodes: ProseNode[]) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: nodes.map((n) => {
      if ('h' in n) {
        return { type: 'heading', tag: 'h2', format: '', indent: 0, version: 1, direction: 'ltr', children: inlineText(n.h) }
      }
      if ('ul' in n || 'ol' in n) {
        const items = 'ul' in n ? n.ul : n.ol
        const ordered = 'ol' in n
        return {
          type: 'list',
          listType: ordered ? 'number' : 'bullet',
          tag: ordered ? 'ol' : 'ul',
          start: 1,
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr',
          children: items.map((text, i) => ({
            type: 'listitem',
            value: i + 1,
            format: '',
            indent: 0,
            version: 1,
            direction: 'ltr',
            children: inlineText(text),
          })),
        }
      }
      return {
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        textFormat: 0,
        textStyle: '',
        children: inlineText(n.p),
      }
    }),
  },
})

/** A one-block layout carrying a legal document as reading-width prose. */
const legalLayout = (eyebrow: string, title: string, nodes: ProseNode[]): Block[] => [
  { blockType: 'richText', width: 'narrow', header: { eyebrow, title }, content: proseRich(nodes) },
]

const privacyNodes: Record<Locale, ProseNode[]> = {
  nl: [
    { p: 'Laatst bijgewerkt: 29 december 2026.' },
    { p: 'Rinsly hecht veel waarde aan de bescherming van uw persoonsgegevens. In deze privacyverklaring leggen we uit welke gegevens we verwerken wanneer u onze website bezoekt of contact met ons opneemt, en ook wanneer wij de website van uw bedrijf hebben gemeten zonder dat u zich bij ons had gemeld (zie artikel 7), en ook wanneer wij uw bedrijf zakelijk benaderen (zie artikel 9), met welk doel en op welke grondslag, en welke rechten u heeft.' },
    { h: '1. Verwerkingsverantwoordelijke' },
    { p: 'Rinsly, Kazernestraat 6, 3441 BB Woerden. KvK 85578835. E-mail: contact@rinsly.com. Rinsly is de verwerkingsverantwoordelijke voor de in deze verklaring beschreven verwerkingen van persoonsgegevens.' },
    { h: '2. Welke gegevens we verwerken' },
    { ul: [
      '**Contactgegevens** die u zelf verstrekt via het contactformulier of per e-mail: uw naam, e-mailadres en de inhoud van uw bericht.',
      '**Technische gegevens** die automatisch worden vastgelegd wanneer u de site bezoekt: uw IP-adres, browsertype en technische log- en gebruiksgegevens.',
      '**Websitecheck-gegevens** wanneer u onze gratis websitecheck gebruikt: het door u opgegeven websiteadres, het gegenereerde rapport en een versleutelde (gehashte) afgeleide van uw IP-adres. Die afgeleide gebruiken we uitsluitend om misbruik te voorkomen (maximaal aantal checks per dag) en verwijderen we binnen 24 uur; het rapport bewaren we 90 dagen. Uw volledige IP-adres slaan we niet op. Vraagt u via de websitecheck om een persoonlijk voorstel, dan verwerken we ook uw naam en telefoonnummer, alleen om contact met u op te nemen over uw websitecheck.',
    ] },
    { h: '3. Doeleinden en grondslagen' },
    { p: 'We verwerken uw gegevens uitsluitend voor de volgende doeleinden:' },
    { ul: [
      'Het beantwoorden van uw vraag of het opstellen van een offerte. Grondslag: de uitvoering van of stappen voorafgaand aan een overeenkomst (art. 6 lid 1 sub b AVG).',
      'Het beveiligen, onderhouden en verbeteren van de website, waaronder het beperken van misbruik van de gratis websitecheck. Grondslag: ons gerechtvaardigd belang bij een veilige en goed werkende website (art. 6 lid 1 sub f AVG).',
      'Het voldoen aan wettelijke verplichtingen, zoals de fiscale bewaarplicht. Grondslag: een wettelijke plicht (art. 6 lid 1 sub c AVG).',
      'Het registreren en beheren van domeinnamen en het voldoen aan de daarvoor geldende wettelijke verplichtingen, zoals beschreven in artikel 8. Grondslag: de uitvoering van de overeenkomst (art. 6 lid 1 sub b AVG) en een wettelijke plicht (art. 6 lid 1 sub c AVG).',
    ] },
    { h: '4. Cookies' },
    { p: 'Deze website plaatst uitsluitend functionele en strikt noodzakelijke cookies die nodig zijn om de site goed te laten werken en te beveiligen. Hiervoor is geen toestemming vereist. Worden er in de toekomst analytische of tracking-cookies geplaatst, dan vragen we daarvoor vooraf uw toestemming.' },
    { h: '5. Bewaartermijnen' },
    { p: 'We bewaren uw gegevens niet langer dan nodig is voor de genoemde doeleinden. Contactgegevens bewaren we zolang dat nodig is om uw vraag af te handelen en gedurende een redelijke periode daarna; gegevens die onder een wettelijke bewaarplicht vallen, bewaren we gedurende de wettelijke termijn. Technische logbestanden bewaren we voor een beperkte periode.' },
    { h: '6. Verwerkers en derden' },
    { p: 'Voor de hosting en werking van de website maken we gebruik van Cloudflare, Inc., dat als verwerker in onze opdracht persoonsgegevens verwerkt. Voor de beoordelingen die we bij het meten van bedrijfswebsites opstellen (zie artikel 7) maken we daarnaast gebruik van Anthropic, PBC, dat als verwerker de gemeten gegevens en schermafbeeldingen verwerkt om die beoordeling te genereren. We verkopen de gegevens van websitebezoekers en contactpersonen niet en delen deze niet met derden, behalve wanneer dat noodzakelijk is voor de genoemde doeleinden of wanneer we daartoe wettelijk verplicht zijn. Voor bedrijfsgegevens die wij zelf verzamelen door websites te meten geldt een eigen regeling: die kunnen wij delen met onze partners, onder de voorwaarden in artikel 7. Voor de verwerkers die wij inzetten bij zakelijke benadering, zie artikel 9.' },
    { h: '7. Bedrijven waarvan wij de website hebben gemeten' },
    { p: 'Rinsly meet websites op grote schaal om te zien hoe ver ze afstaan van de huidige stand van het web. Daarbij bezoeken we openbaar toegankelijke websites en leggen we vast: het websiteadres en de bedrijfsnaam, de meetresultaten (vijf rapportcijfers en de bevindingen daarachter), een schermafbeelding van de openbare pagina, en de contactgegevens die het bedrijf zelf openbaar op die website of in een openbaar register heeft gepubliceerd. Zijn die contactgegevens die van een persoon: bij een eenmanszaak of zzp\u2019er bijvoorbeeld, dan zijn het persoonsgegevens en geldt deze paragraaf.' },
    { p: '**We hebben deze gegevens niet van u gekregen, maar zelf uit openbare bronnen verzameld.** Daarom informeren wij u hier actief, en niet pas als u het vraagt.' },
    { ul: [
      '**Doel:** beoordelen of het bedrijf gebaat is bij een nieuwe of beter onderhouden website, en het bedrijf daarover benaderen, door ons of door een van onze partners.',
      '**Grondslag:** ons gerechtvaardigd belang bij zakelijke acquisitie en dat van onze partners (art. 6 lid 1 sub f AVG). We beperken ons tot zakelijke contactgegevens en zakelijke communicatie, en verwerken geen bijzondere categorie\u00ebn persoonsgegevens.',
      '**Geautomatiseerde beoordeling:** de meetresultaten en een schermafbeelding van de website worden verwerkt door Anthropic, PBC (de aanbieder van het Claude-model) om de beoordeling te genereren. Dit betreft geen geautomatiseerde besluitvorming met rechtsgevolgen voor u: de beoordeling bepaalt alleen of en hoe we, of onze partners, contact opnemen, niet of u een dienst krijgt of tegen welke voorwaarden.',
      '**Delen met partners:** wij kunnen zo\u2019n beoordeling (een \u201clead\u201d) beschikbaar stellen aan een ontwerpstudio waarmee wij samenwerken. Die partner mag de gegevens uitsluitend gebruiken om het bedrijf te benaderen over een website, mag ze niet doorverkopen of verder verspreiden, en is voor dat eigen gebruik zelf verwerkingsverantwoordelijke.',
      '**Bewaartermijn:** wij bewaren een beoordeling zolang die actueel genoeg is om bruikbaar te zijn en in elk geval niet langer dan twaalf maanden na de meting, tenzij het bedrijf klant wordt.',
    ] },
    { p: 'U kunt hier op elk moment bezwaar tegen maken, en dat kost u niets meer dan een e-mail aan contact@rinsly.com. Bij bezwaar verwijderen we het bedrijf uit onze gegevens, benaderen we het niet meer, stellen we het niet meer aan partners beschikbaar en geven we het bezwaar door aan partners die de beoordeling al hadden ontvangen. Dezelfde rechten uit artikel 11 (inzage, rectificatie, verwijdering) gelden onverkort.' },
        { h: '8. Domeinnaamregistratie' },
    { p: 'Als Rinsly in opdracht van een opdrachtgever een domeinnaam registreert, verlengt of verhuist, verwerkt Rinsly de registratiegegevens van de houder: de domeinnaam, de registratiedatum, de naam, het e-mailadres en het telefoonnummer van de houder, en het e-mailadres en telefoonnummer van de beheerder als die anders zijn dan van de houder. Rinsly is voor deze verwerking zelf verwerkingsverantwoordelijke. Artikel 6 van deze verklaring (verwerkers voor de website) is hierop niet van toepassing.' },
    { p: 'Doel: de domeinnaam op naam van de opdrachtgever registreren en beheren, de gegevens juist en volledig houden, en voldoen aan de artikelen 49 en 50 van de Cyberbeveiligingswet, waaronder het verlenen van toegang aan een legitieme partij op een rechtmatig en gemotiveerd verzoek.' },
    { p: 'Grondslag: de uitvoering van de overeenkomst (art. 6 lid 1 sub b AVG) en een wettelijke verplichting (art. 6 lid 1 sub c AVG), namelijk de Cyberbeveiligingswet.' },
    { p: 'Wij delen deze gegevens met Tucows (OpenSRS) als registrar, met het register van de extensie, en, op een rechtmatig verzoek, met een legitieme partij als bedoeld in artikel 50 van de Cyberbeveiligingswet. Zolang een domeinnaam nog via TransIP loopt, delen wij de gegevens ook met TransIP. Tucows is gevestigd buiten de Europese Economische Ruimte (Canada). Wij geven gegevens alleen door onder passende waarborgen als bedoeld in artikel 46 AVG, zoals vastgelegd in de overeenkomst met Tucows.' },
    { p: 'Wij bewaren deze gegevens zolang de domeinnaam loopt en daarna drie jaar.' },
    { p: 'U kunt uw rechten uit artikel 11 uitoefenen via contact@rinsly.com. Een verzoek van een legitieme partij om toegang tot registratiegegevens kunt u ook naar dat adres sturen; wij beantwoorden het uiterlijk binnen 72 uur. Zie verder ons domeinnaambeleid: /nl/domeinnaamregistratie.' },
    { h: '9. Zakelijke benadering (acquisitie)' },
    { p: '**Wat wij doen.** Rinsly benadert soms bedrijven en ontwerpstudio\u2019s om onze diensten (bouw, hosting en onderhoud van websites) of ons partnerprogramma aan te bieden. Dat doen wij per post, telefonisch (alleen naar zakelijke nummers van rechtspersonen, of als u ons daarvoor toestemming gaf), via LinkedIn, en per e-mail **alleen als u daarvoor toestemming gaf** of klant bij ons bent.' },
    { p: '**Welke gegevens.** Bedrijfsnaam, rechtsvorm, KvK-nummer, zakelijk adres, zakelijk telefoonnummer, website, uw naam en functie zoals u die zakelijk publiceert, uw openbare LinkedIn-profiel, en notities over ons contact (datum, kanaal, uitkomst, eventuele afmelding).' },
    { p: '**Waar wij ze vandaan halen.** Uit het KVK Handelsregister, van uw eigen website, uit openbare branchelijsten (zoals de BNO-ledenlijst), van uw openbare LinkedIn-profiel en van uw reactie op ons bericht. Wij kopen geen e-maillijsten.' },
    { p: '**Grondslag.** Ons gerechtvaardigd belang om bedrijven over onze diensten te informeren en ontwerpstudio\u2019s voor ons partnerprogramma te benaderen (art. 6 lid 1 sub f AVG), en voor e-mail of telefoon waar de wet dat vraagt: uw toestemming (art. 6 lid 1 sub a AVG en art. 11.7 Telecommunicatiewet). U kunt uw toestemming op elk moment intrekken. Wij respecteren de KVK-aanduiding dat uw adres niet voor reclamepost gebruikt mag worden.' },
    { p: '**Hoe lang.** Gegevens van bedrijven die geen klant worden verwijderen wij 12 maanden na ons laatste contact. Als u zich afmeldt, bewaren wij alleen wat nodig is om u niet opnieuw te benaderen. Een gegeven toestemming en het bewijs daarvan bewaren wij tot 5 jaar na ons laatste bericht.' },
    { p: '**Met wie.** Alleen met partijen die in onze opdracht werken (verwerkers), zoals onze e-mail- en hostingprovider en de AI- en opslagdiensten die wij gebruiken. Zij mogen de gegevens alleen voor ons gebruiken. Wij verkopen uw gegevens niet. Sommige verwerkers zijn gevestigd buiten de Europese Economische Ruimte. De waarborgen daarvoor, en hoe u een kopie daarvan kunt krijgen, staan in artikel 10.' },
    { p: '**Afmelden en uw rechten.** U heeft te allen tijde het recht om bezwaar te maken tegen het gebruik van uw gegevens voor direct marketing (art. 21 lid 2 AVG); wij stoppen dan direct, via alle kanalen. Afmelden: mail \u201cafmelden\u201d naar contact@rinsly.com of antwoord op ons bericht. U kunt ook inzage, correctie of verwijdering vragen; wij reageren binnen een maand (zie ook artikel 11). Een klacht over uw gegevens kunt u indienen bij de Autoriteit Persoonsgegevens. Over ongevraagde commerci\u00eble berichten kunt u ook klagen bij de ACM.' },
    { h: '10. Doorgifte buiten de EER' },
    { p: 'Sommige van onze verwerkers zijn gevestigd in de Verenigde Staten. Dat geldt voor Cloudflare, Inc. (hosting en werking van de website, en onze voorzieningen voor zakelijke benadering) en voor Anthropic, PBC (alleen de websitebeoordelingen van artikel 7). Voor zover de AI- en opslagdiensten van artikel 9 persoonsgegevens buiten de Europese Economische Ruimte verwerken, geldt hetzelfde. Die doorgifte vindt plaats op basis van een adequaatheidsbesluit van de Europese Commissie (het EU-VS Data Privacy Framework), voor zover de betreffende verwerker daarvoor is gecertificeerd, en anders op basis van de modelcontractbepalingen (SCC\u2019s) van de Europese Commissie (artikel 46 AVG). Een kopie van de gebruikte waarborgen kunt u opvragen via contact@rinsly.com.' },
    { h: '11. Uw rechten' },
    { p: 'U heeft het recht op inzage, rectificatie, verwijdering, beperking van de verwerking, bezwaar tegen de verwerking en gegevensoverdraagbaarheid. Stuur uw verzoek naar contact@rinsly.com; we reageren binnen de wettelijke termijn. Bent u het niet eens met hoe we met uw gegevens omgaan, dan kunt u een klacht indienen bij de Autoriteit Persoonsgegevens.' },
    { h: '12. Beveiliging' },
    { p: 'We nemen passende technische en organisatorische maatregelen om uw persoonsgegevens te beschermen, waaronder versleutelde verbindingen (TLS), toegangsbeheer, doorlopend puntherstel van de database (Cloudflare D1 Time Travel) en een nachtelijke back-up van mediabestanden naar aparte opslag.' },
    { h: '13. Wijzigingen' },
    { p: 'We kunnen deze privacyverklaring van tijd tot tijd aanpassen. De actuele versie staat altijd op deze pagina, met de datum van de laatste wijziging bovenaan.' },
  ],
  en: [
    { p: 'Last updated: 29 December 2026.' },
    { p: 'Rinsly takes the protection of your personal data seriously. This privacy policy explains which data we process when you visit our website or contact us, and also when we have measured your company’s website without you having contacted us (see section 7) or approach your business to offer our services (see section 9), for what purpose and on what legal basis, and what rights you have.' },
    { h: '1. Controller' },
    { p: 'Rinsly, Kazernestraat 6, 3441 BB Woerden, the Netherlands. Chamber of Commerce (KvK) 85578835. Email: contact@rinsly.com. Rinsly is the controller for the processing of personal data described in this policy.' },
    { h: '2. Data we process' },
    { ul: [
      '**Contact details** you provide yourself through the contact form or by email: your name, email address and the content of your message.',
      '**Technical data** recorded automatically when you visit the site: your IP address, browser type and technical log and usage data.',
      '**Website-check data** when you use our free website check: the web address you submit, the generated report and an encrypted (hashed) derivative of your IP address. We use that derivative solely to prevent abuse (a daily maximum of checks) and delete it within 24 hours; the report is kept for 90 days. We do not store your full IP address. If you ask for a personal proposal through the website check, we also process your name and telephone number, only to contact you about your website check.',
    ] },
    { h: '3. Purposes and legal bases' },
    { p: 'We process your data only for the following purposes:' },
    { ul: [
      'Answering your question or preparing a quote. Basis: performance of, or steps prior to, a contract (art. 6(1)(b) GDPR).',
      'Securing, maintaining and improving the website, including limiting abuse of the free website check. Basis: our legitimate interest in a secure, well-functioning website (art. 6(1)(f) GDPR).',
      'Complying with legal obligations, such as tax retention rules. Basis: a legal obligation (art. 6(1)(c) GDPR).',
      'Registering and managing domain names and complying with the legal obligations that apply to that, as described in section 8. Basis: performance of the contract (art. 6(1)(b) GDPR) and a legal obligation (art. 6(1)(c) GDPR).',
    ] },
    { h: '4. Cookies' },
    { p: 'This website places only functional and strictly necessary cookies required for the site to work and to be secure. No consent is required for these. Should analytics or tracking cookies be introduced in the future, we will ask for your consent first.' },
    { h: '5. Retention' },
    { p: 'We do not keep your data longer than necessary for the purposes above. We keep contact details for as long as needed to handle your enquiry and for a reasonable period afterwards; data subject to a legal retention obligation is kept for the statutory term. Technical logs are kept for a limited period.' },
    { h: '6. Processors and third parties' },
    { p: 'For hosting and running the website we use Cloudflare, Inc., which processes personal data as our processor on our instructions. For the assessments we generate when measuring business websites (see section 7) we also use Anthropic, PBC, which processes the measured data and screenshots as our processor to generate that assessment. We do not sell your data and do not share it with third parties except where necessary for the purposes above or where legally required. For business data we collect ourselves by measuring websites, a separate arrangement applies: we may share it with our partners, under the conditions in section 7. For the processors we use in business outreach, see section 9.' },
    { h: '7. Businesses whose website we measured' },
    { p: 'Rinsly measures websites at scale to see how far they sit from current web practice. In doing so we visit publicly accessible websites and record: the web address and company name, the measurement results (five grades and the findings behind them), a screenshot of the public page, and the contact details the business itself has published on that website or in a public register. Where those contact details belong to an individual (a sole trader or freelancer, for instance) they are personal data and this section applies.' },
    { p: '**We did not obtain this data from you; we collected it ourselves from public sources.** That is why we inform you here actively, rather than only on request.' },
    { ul: [
      '**Purpose:** to assess whether the business would benefit from a new or better-maintained website, and to approach it about that, by us or by one of our partners.',
      '**Legal basis:** our legitimate interest, and that of our partners, in business acquisition (art. 6(1)(f) GDPR). We limit ourselves to business contact details and business communication, and process no special categories of personal data.',
      '**Automated assessment:** the measurement results and a screenshot of the website are processed by Anthropic, PBC (the provider of the Claude model) to generate the assessment. This is not automated decision-making with legal effects on you: the assessment only determines whether and how we, or our partners, get in touch, not whether you receive a service or on what terms.',
      '**Sharing with partners:** we may make such an assessment (a \u201clead\u201d) available to a design studio we work with. That partner may use the data only to approach the business about a website, may not resell or further distribute it, and is an independent controller for its own use.',
      '**Retention:** we keep an assessment for as long as it is current enough to be useful, and in any event no longer than twelve months after the measurement, unless the business becomes a client.',
    ] },
    { p: 'You may object to this at any time, and it costs you no more than an email to contact@rinsly.com. On objection we remove the business from our data, stop approaching it, stop making it available to partners, and pass the objection on to any partner that had already received the assessment. The rights in section 11 (access, rectification, erasure) apply in full.' },
        { h: '8. Domain name registration' },
    { p: "If Rinsly registers, renews or transfers a domain name for a client, Rinsly processes the registrant's registration data: the domain name, the registration date, the name, email address and telephone number of the registrant, and the email address and telephone number of the administrator if those differ from the registrant's. Rinsly is itself the controller for this processing. Article 6 of this policy (processors for the website) does not apply to it." },
    { p: "Purpose: to register and manage the domain name in the client's name, to keep the data accurate and complete, and to comply with articles 49 and 50 of the Cyberbeveiligingswet, including granting access to a legitimate party on a lawful and duly substantiated request." },
    { p: 'Legal basis: performance of the contract (art. 6(1)(b) GDPR) and a legal obligation (art. 6(1)(c) GDPR), namely the Cyberbeveiligingswet.' },
    { p: 'We share these data with Tucows (OpenSRS) as registrar, with the registry for the extension, and, on a lawful request, with a legitimate party within the meaning of article 50 of the Cyberbeveiligingswet. For as long as a domain name still runs via TransIP, we also share the data with TransIP. Tucows is established outside the European Economic Area (Canada). We transfer data only under appropriate safeguards as referred to in article 46 GDPR, as laid down in the agreement with Tucows.' },
    { p: 'We keep these data for as long as the domain name runs and for three years thereafter.' },
    { p: 'You may exercise your rights in section 11 via contact@rinsly.com. A request by a legitimate party for access to registration data may also be sent to that address; we answer it at the latest within 72 hours. See further our domain-name policy: /en/domeinnaamregistratie.' },
    { h: '9. Business outreach' },
    { p: '**What we do.** Rinsly sometimes contacts businesses and design studios to offer our services (website build, hosting and maintenance) or our partner programme. We do so by post, by phone (only business numbers of legal entities, or with your consent), via LinkedIn, and by e-mail **only with your consent** or if you are a client.' },
    { p: '**Data.** Business name, legal form, KvK number, business address and phone, website, your name and role as you publish them, your public LinkedIn profile, and notes about our contact (date, channel, outcome, any opt-out).' },
    { p: '**Sources.** KVK Handelsregister, your own website, public trade directories (e.g. BNO), your public LinkedIn profile, and your reply to our message. We don\u2019t buy e-mail lists.' },
    { p: '**Basis.** Our legitimate interest in informing businesses about our services and approaching design studios about our partner programme (GDPR art. 6(1)(f)); where the law requires it for e-mail or phone, your consent (GDPR art. 6(1)(a) and Dutch Telecommunications Act art. 11.7). You can withdraw consent at any time. We respect the KVK no-advertising-mail flag.' },
    { p: '**Retention.** Businesses that do not become clients are deleted 12 months after our last contact. If you opt out, we keep only what is needed to honour it. Consent and its proof are kept for up to 5 years after our last message.' },
    { p: '**Sharing.** Only with parties working on our instructions (processors), such as our e-mail and hosting provider and the AI and storage services we use. They may use the data only for us. We don\u2019t sell your data. Some processors are established outside the European Economic Area. The safeguards, and how you can obtain a copy of them, are set out in section 10.' },
    { p: '**Opt out and your rights.** You have the right to object at any time to the use of your data for direct marketing (GDPR art. 21(2)); we then stop at once on all channels. E-mail \u201cunsubscribe\u201d to contact@rinsly.com or reply to our message. Access, correction and erasure on request within one month (see also section 11). Data complaints: Autoriteit Persoonsgegevens; complaints about unsolicited commercial messages: ACM.' },
    { h: '10. Transfers outside the EEA' },
    { p: 'Some of our processors are established in the United States. That applies to Cloudflare, Inc. (hosting and operation of the website, and our business-outreach facilities) and to Anthropic, PBC (only the website assessments in section 7). Where the AI and storage services in section 9 process personal data outside the European Economic Area, the same applies. Such transfers take place on the basis of an adequacy decision of the European Commission (the EU-US Data Privacy Framework), to the extent the relevant processor is certified under it, and otherwise on the basis of the European Commission\u2019s Standard Contractual Clauses (SCCs) (GDPR Article 46). You can obtain a copy of the safeguards used by e-mailing contact@rinsly.com.' },
    { h: '11. Your rights' },
    { p: 'You have the right to access, rectification, erasure, restriction of processing, objection to processing and data portability. Send your request to contact@rinsly.com; we will respond within the statutory period. If you disagree with how we handle your data, you may lodge a complaint with the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).' },
    { h: '12. Security' },
    { p: 'We take appropriate technical and organisational measures to protect your personal data, including encrypted connections (TLS), access control, continuous point-in-time restore of the database (Cloudflare D1 Time Travel) and a nightly backup of media files to separate storage.' },
    { h: '13. Changes' },
    { p: 'We may update this privacy policy from time to time. The current version is always available on this page, with the date of the last change shown at the top.' },
  ],
}


const domeinnaamNodes: Record<Locale, ProseNode[]> = {
  nl: [
    { p: 'Laatst bijgewerkt: 1 december 2026.' },
    { p: 'Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835. Dit beleid geldt voor domeinnamen die wij via TransIP voor opdrachtgevers registreren of beheren. Registraties via OpenSRS zijn nog niet gestart. Op grond van de artikelen 49 en 50 van de Cyberbeveiligingswet houden wij registratiegegevens bij en verlenen wij toegang aan legitieme partijen.' },
    { p: '**Welke gegevens.** De domeinnaam, de registratiedatum, de naam, het e-mailadres en het telefoonnummer van de houder, en het e-mailadres en telefoonnummer van de beheerder als die anders zijn dan van de houder.' },
    { p: '**Verificatie.** Wij controleren of de gegevens volledig zijn en het juiste formaat hebben. De registrar verifieert het e-mailadres van de houder met een bevestigingsmail. Reageert de houder niet binnen de gestelde termijn, dan kan de domeinnaam worden opgeschort. Op verzoek van een register of de registrar tonen wij aan wanneer, hoe en met welk resultaat de gegevens zijn geverifieerd. Gegevens die onjuist blijken, laten wij corrigeren. Bij een verhuizing van een bestaande domeinnaam naar onze registrar controleren en corrigeren wij de gegevens bij de verhuizing.' },
    { p: '**Publicatie.** Gegevens die geen persoonsgegevens zijn publiceren wij of de registrar of het register via de openbare WHOIS/RDDS van de registrar en het register. Gegevens van natuurlijke personen, waaronder die van eenmanszaken, publiceren wij niet.' },
    { p: '**Toegang voor legitieme partijen.** Een legitieme partij (bijvoorbeeld een opsporingsinstantie of CSIRT) kan een rechtmatig en gemotiveerd verzoek sturen naar contact@rinsly.com. Vermeld wie u bent, op grond waarvan u de gegevens vraagt, om welke domeinnaam en om welke gegevens het gaat. Wij beantwoorden uw verzoek onverwijld, en uiterlijk binnen 72 uur na ontvangst. Toegang is kosteloos.' },
    { p: '**Bewaartermijn.** Wij bewaren de registratiegegevens zolang de domeinnaam loopt en daarna drie jaar.' },
    { p: '**Uw rechten.** Zie onze privacyverklaring. Klachten kunt u ook indienen bij de Autoriteit Persoonsgegevens.' },
    { p: 'OpenSRS (Tucows). Registraties via OpenSRS zijn nog niet gestart. De vermeldingen die de OpenSRS-overeenkomst op de website verlangt (wederverkoper van Tucows Services, links naar de ICANN-informatie voor houders, verlengings- en herstelkosten, en de kennisgevingen vóór en na expiratie) publiceren wij hier voordat via OpenSRS een eerste domeinnaam wordt geregistreerd of verhuisd.' },
  ],
  en: [
    { p: 'Last updated: 1 December 2026.' },
    { p: 'Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835. This policy applies to domain names that we register or manage via TransIP for clients. Registrations via OpenSRS have not started yet. Under articles 49 and 50 of the Cyberbeveiligingswet we keep registration data and grant access to legitimate parties.' },
    { p: "**Which data.** The domain name, the registration date, the name, email address and telephone number of the registrant, and the email address and telephone number of the administrator if those differ from the registrant's." },
    { p: "**Verification.** We check that the data are complete and in the correct format. The registrar verifies the registrant's email address with a confirmation email. If the registrant does not respond within the period set, the domain name may be suspended. At the request of a registry or the registrar we demonstrate when, how and with what result the data were verified. Data that turn out to be incorrect we have corrected. When an existing domain name is transferred to our registrar we check and correct the data at the transfer." },
    { p: '**Publication.** Data that are not personal data we, or the registrar or the registry, publish via the public WHOIS/RDDS of the registrar and the registry. Data of natural persons, including those of sole traders, we do not publish.' },
    { p: '**Access for legitimate parties.** A legitimate party (for example a law-enforcement authority or CSIRT) may send a lawful and duly substantiated request to contact@rinsly.com. State who you are, on what basis you are asking for the data, which domain name and which data it concerns. We answer your request without delay, and at the latest within 72 hours of receipt. Access is free of charge.' },
    { p: '**Retention period.** We keep the registration data for as long as the domain name runs and for three years thereafter.' },
    { p: '**Your rights.** See our privacy statement. You may also lodge a complaint with the Autoriteit Persoonsgegevens.' },
    { p: 'OpenSRS (Tucows). Registrations via OpenSRS have not started yet. The statements the OpenSRS agreement requires on the website (reseller of Tucows Services, links to the ICANN information for registrants, renewal and restore fees, and the notices before and after expiration) we will publish here before a first domain name is registered or transferred via OpenSRS.' },
  ],
}

const voorwaardenNodes: Record<Locale, ProseNode[]> = {
  nl: [
    { p: 'Laatst bijgewerkt: 29 december 2026.' },
    { h: 'Artikel 1: Definities' },
    { ul: [
      '**Rinsly:** Rinsly, Kazernestraat 6, 3441 BB Woerden, KvK 85578835, gebruiker van deze algemene voorwaarden.',
      '**Opdrachtgever:** de partij die met Rinsly een overeenkomst aangaat of daartoe een offerte ontvangt.',
      '**Diensten:** het bouwen van websites en/of het verzorgen van hosting en technisch onderhoud, en, indien overeengekomen, het registreren van domeinnamen als wederverkoper, zoals nader omschreven in de offerte of overeenkomst.',
      '**Meerwerk:** werkzaamheden die buiten de overeengekomen Diensten vallen.',
    ] },
    { h: 'Artikel 2: Toepasselijkheid' },
    { ol: [
      'Deze algemene voorwaarden zijn van toepassing op alle offertes, aanbiedingen en overeenkomsten tussen Rinsly en opdrachtgever.',
      'Afwijkingen gelden alleen als deze schriftelijk zijn overeengekomen.',
      'De toepasselijkheid van inkoop- of andere voorwaarden van opdrachtgever wordt uitdrukkelijk van de hand gewezen.',
      'Deze voorwaarden zijn gericht op zakelijke opdrachtgevers.',
    ] },
    { h: 'Artikel 3: Offertes en totstandkoming' },
    { ol: [
      'Offertes en op de website genoemde vanaf-prijzen zijn vrijblijvend en indicatief, tenzij uitdrukkelijk anders vermeld.',
      'Een overeenkomst komt tot stand na schriftelijke aanvaarding of ondertekening door beide partijen.',
      'Kennelijke vergissingen of fouten in een offerte binden Rinsly niet.',
    ] },
    { h: 'Artikel 4: Prijzen en betaling' },
    { ol: [
      'Alle prijzen zijn zakelijk en exclusief 21% btw.',
      'Facturatie van hosting en onderhoud vindt vooraf plaats, per maand of per jaar, naar keuze van opdrachtgever. Betaling geschiedt binnen 14 dagen na factuurdatum.',
      'Bij niet-tijdige betaling is opdrachtgever van rechtswege in verzuim en is de wettelijke handelsrente en redelijke incassokosten verschuldigd.',
      'Rinsly mag de vergoeding jaarlijks per 1 januari aanpassen aan de consumentenprijsindex (CBS). Verdergaande verhogingen worden ten minste één maand vooraf aangekondigd; is opdrachtgever het daarmee niet eens, dan kan zij de overeenkomst opzeggen tegen de ingangsdatum van de verhoging.',
    ] },
    { h: 'Artikel 5: Uitvoering' },
    { ol: [
      'Rinsly voert de Diensten naar beste inzicht en vermogen uit; het betreft een inspanningsverplichting.',
      'Opdrachtgever verstrekt tijdig de informatie, content en toegang die Rinsly redelijkerwijs nodig heeft, en staat in voor de rechtmatigheid van aangeleverde content.',
      'Genoemde termijnen zijn indicatief en niet fataal, tenzij schriftelijk anders overeengekomen.',
    ] },
    { h: 'Artikel 6: Hosting en diensten van derden' },
    { ol: [
      'De website wordt gehost op een extern hostingplatform, aan de edge. Op de diensten van die hostingpartij zijn diens eigen voorwaarden van toepassing.',
      'Rinsly is niet aansprakelijk voor storingen, wijzigingen of uitval die aan de hostingpartij of andere toeleveranciers zijn toe te rekenen.',
    ] },
    { h: 'Artikel 6a: Domeinnamen en DNS' },
    { ol: [
      'Registreert of verlengt Rinsly in opdracht van opdrachtgever een domeinnaam, dan treedt Rinsly op als wederverkoper (reseller) van Tucows (OpenSRS), of van een andere registrar die Rinsly daarvoor inzet. Nieuwe registraties lopen via dat wederverkopersaccount. De registrar en het register van de extensie stellen eigen voorwaarden en beleid. Die gelden ook voor opdrachtgever. Rinsly noemt op verzoek de registrar en geeft de voorwaarden door.',
      'De domeinnaam wordt geregistreerd of verhuisd op naam van opdrachtgever als houder (registrant). Rinsly registreert of verhuist een domeinnaam niet op eigen naam als houder. Voor .nl en andere extensies waarvoor dat verplicht is, kan dat niet anders.',
      'Opdrachtgever verstrekt juiste, volledige en actuele registratiegegevens: de naam van de houder, een e-mailadres en een telefoonnummer waarop de houder bereikbaar is, en, als het beheer van de domeinnaam bij iemand anders ligt, het e-mailadres en telefoonnummer van die beheerder. Wijzigingen geeft opdrachtgever binnen zeven dagen door.',
      'Rinsly mag de gegevens van de houder verifiëren of laten verifiëren, onder meer via een bevestigingsmail van de registrar, en mag aanvullend bewijs vragen als de registrar of het register dat verlangt. Opdrachtgever reageert binnen de door de registrar of het register gestelde termijn. Bij niet-bevestiging of onjuiste gegevens kan de domeinnaam worden opgeschort of verwijderd; Rinsly is niet aansprakelijk voor onbereikbaarheid die daaruit voortvloeit.',
      'Op grond van de Cyberbeveiligingswet verzamelt en bewaart Rinsly de registratiegegevens van domeinnamen en verleent zij op een rechtmatig en gemotiveerd verzoek van een legitieme partij, zoals een opsporingsinstantie, binnen 72 uur toegang tot specifieke gegevens. Zulke verzoeken kunnen worden gericht aan contact@rinsly.com. Gegevens van natuurlijke personen publiceert Rinsly niet. Rinsly verwerkt deze gegevens als verwerkingsverantwoordelijke op grond van een wettelijke verplichting; artikel 11 is hierop niet van toepassing. Zie het domeinnaambeleid en de privacyverklaring op rinsly.com.',
      'Rinsly wijzigt DNS-records alleen in het account bij de registrar of DNS-aanbieder (TransIP, Cloudflare of OpenSRS/Tucows) en alleen op schriftelijke opdracht van opdrachtgever. Rinsly exploiteert zelf geen naamservers en geen openbare DNS-resolver. De DNS-dienst wordt geleverd door die aanbieder; artikel 6 is van overeenkomstige toepassing.',
      'Bij beëindiging van de overeenkomst blijft de domeinnaam op naam van opdrachtgever. Rinsly verleent redelijke medewerking aan de verhuizing naar een andere registrar; artikel 10 is van overeenkomstige toepassing op die medewerking.',
    ] },
    { h: 'Artikel 7: Beschikbaarheid en onderhoud' },
    { ol: [
      'Rinsly spant zich in voor een goede beschikbaarheid van de website en voert het onderhoud met zorg uit. Rinsly controleert de beschikbaarheid van de website doorlopend met externe uptime-monitoring en krijgt een melding als de website onbereikbaar is. Een specifieke of ononderbroken beschikbaarheid, of een reactie- of hersteltijd, wordt niet gegarandeerd, tenzij daarover in een afzonderlijke service level agreement (SLA) uitdrukkelijk anders is overeengekomen.',
      'De database van de website heeft doorlopend puntherstel (Cloudflare D1 Time Travel). Mediabestanden worden elke nacht naar aparte opslag geback-upt.',
      'Storingen kunnen per e-mail worden gemeld; Rinsly reageert binnen de in de overeenkomst of SLA genoemde termijn.',
      'Afwezigheid van de eigenaar van Rinsly wordt vooraf aangekondigd, zoals bij vakantie, enkele dagen van tevoren. Waar nodig wordt een geschikte vervanger aangesteld.',
    ] },
    { h: 'Artikel 8: Meerwerk' },
    { ol: [
      'Werkzaamheden buiten de overeengekomen Diensten gelden als Meerwerk en worden vooraf afgesproken of op nacalculatie uitgevoerd tegen € 95 per uur (excl. btw).',
    ] },
    { h: 'Artikel 9: Looptijd en opzegging' },
    { ol: [
      'Onderhouds- en hostingovereenkomsten met maandelijkse facturatie worden aangegaan voor onbepaalde tijd en zijn maandelijks opzegbaar met een opzegtermijn van één maand. Onderhouds- en hostingovereenkomsten met jaarlijkse facturatie worden aangegaan voor één jaar en worden telkens stilzwijgend met één jaar verlengd, tenzij uiterlijk één maand vóór de verlengingsdatum schriftelijk is opgezegd.',
      'Is de website zonder eenmalige bouwkosten opgeleverd omdat opdrachtgever zich voor een minimumlooptijd heeft verbonden, dan geldt die minimumlooptijd van 36 maanden, tenzij de offerte uitdrukkelijk een andere termijn vermeldt. De minimumlooptijd gaat in op de startdatum die in de offerte staat. De offerte vermeldt ook de bouwwaarde. Na afloop van de minimumlooptijd loopt de overeenkomst door voor onbepaalde tijd en geldt lid 1.',
      'Zegt opdrachtgever de overeenkomst op zodat zij eindigt vóór het einde van de minimumlooptijd, dan betaalt opdrachtgever een uitstapbedrag. Het uitstapbedrag is de bouwwaarde uit de offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de hostingvergoedingen voor die resterende maanden. Resterende maanden zijn de volledige en aangebroken maanden tussen de einddatum van de overeenkomst en het einde van de minimumlooptijd. Het uitstapbedrag is 14 dagen na factuurdatum verschuldigd en wordt gefactureerd bij de beëindiging.',
      'Het uitstapbedrag is niet verschuldigd (a) als de overeenkomst eindigt door ontbinding op grond van lid 6 wegens een tekortkoming van Rinsly, en (b) als opdrachtgever opzegt op grond van artikel 4 lid 4 tegen de ingangsdatum van een verdergaande prijsverhoging.',
      'Vooruitbetaalde vergoedingen over de periode na de opzegdatum worden naar rato terugbetaald.',
      'Elke partij kan de overeenkomst met onmiddellijke ingang ontbinden bij een wezenlijke, niet-herstelde tekortkoming van de andere partij of bij diens faillissement of surseance van betaling.',
    ] },
    { h: 'Artikel 10: Intellectueel eigendom en overdracht bij beëindiging' },
    { ol: [
      'De gegevens van opdrachtgever (de inhoud van de website en de bijbehorende data) blijven van opdrachtgever. Rinsly geeft deze bij beëindiging altijd mee, ook als er nog een betaling openstaat, in een gangbaar en machineleesbaar formaat.',
      'Zodra opdrachtgever alle openstaande facturen heeft betaald en, bij beëindiging vóór het einde van de minimumlooptijd, ook het uitstapbedrag (artikel 9 lid 3), draagt Rinsly de website en de broncode over aan opdrachtgever. Rinsly draagt dan de auteursrechten over op het voor opdrachtgever gemaakte maatwerk (de specifieke code, inrichting en teksten van de website), met alle bevoegdheden daarvan, waaronder verveelvoudigen, openbaar maken, wijzigen en door derden laten hosten en onderhouden. Deze overdracht geschiedt onder de opschortende voorwaarde van die betaling. Partijen beschouwen dit artikel als de akte voor de levering als bedoeld in artikel 3:95 BW; Rinsly tekent op verzoek van opdrachtgever een afzonderlijke akte.',
      'Door Rinsly gebruikte generieke onderdelen, hulpmiddelen en kennis, waaronder de site-core-engine, blijven aan Rinsly. Rinsly verleent opdrachtgever, na de betaling in lid 2, een niet-exclusieve licentie voor onbepaalde tijd om de generieke onderdelen en de momentopname van de site-core-engine te gebruiken, te wijzigen en te laten hosten, uitsluitend voor de website van opdrachtgever.',
      'Rechten van derden, waaronder het ontwerp van een ontwerpstudio, vallen niet onder lid 2. Daarvoor gelden de afspraken tussen opdrachtgever en die derde.',
      'Bij beëindiging ontvangt opdrachtgever, onder de voorwaarden van lid 1 en 2, de gegevens, de website, de broncode daarvan en een momentopname van de versie van de site-core-engine die de site gebruikte, zodat de broncode bruikbaar blijft. Vanaf beëindiging levert Rinsly geen engine-updates, geen beveiligingsupdates en geen ondersteuning meer. Rinsly verleent redelijke medewerking aan de overdracht van de website, de gegevens en het domein en houdt de omgeving hiervoor nog dertig dagen beschikbaar.',
    ] },
    { h: 'Artikel 11: Verwerking van persoonsgegevens' },
    { ol: [
      'Voor zover Rinsly bij de Diensten persoonsgegevens verwerkt in opdracht van opdrachtgever, geldt de tussen partijen gesloten verwerkersovereenkomst, die onderdeel uitmaakt van de overeenkomst. De standaard verwerkersovereenkomst van Rinsly staat op https://trust.rinsly.com/dpa/nl.',
    ] },
    { h: 'Artikel 12: Aansprakelijkheid' },
    { ol: [
      'De aansprakelijkheid van Rinsly is beperkt tot directe schade en tot ten hoogste het bedrag dat opdrachtgever in de twaalf maanden voorafgaand aan de schadeveroorzakende gebeurtenis uit hoofde van de overeenkomst heeft betaald.',
      'Rinsly is niet aansprakelijk voor indirecte schade, waaronder gevolgschade, gederfde omzet en dataverlies dat niet kan worden hersteld via Cloudflare D1 Time Travel of de nachtelijke mediaback-up.',
      'Deze beperkingen gelden niet bij opzet of bewuste roekeloosheid van Rinsly.',
    ] },
    { h: 'Artikel 13: Overmacht' },
    { ol: [
      'Bij overmacht worden de verplichtingen opgeschort. Onder overmacht valt mede het uitvallen van of storingen bij toeleveranciers, waaronder de hostingpartij.',
    ] },
    { h: 'Artikel 14: Geheimhouding' },
    { ol: [
      'Partijen houden vertrouwelijke informatie geheim en gebruiken deze uitsluitend voor de uitvoering van de overeenkomst.',
    ] },
    { h: 'Artikel 15: Klachten' },
    { ol: [
      'Klachten over de Diensten worden binnen bekwame tijd na ontdekking schriftelijk aan Rinsly gemeld, zodat Rinsly gelegenheid heeft deze te verhelpen.',
    ] },
    { h: 'Artikel 16: Wijziging van de voorwaarden' },
    { ol: [
      'Rinsly mag deze algemene voorwaarden wijzigen. Wijzigingen gelden voor lopende overeenkomsten na aankondiging, met inachtneming van een redelijke termijn.',
    ] },
    { h: 'Artikel 17: Toepasselijk recht en geschillen' },
    { ol: [
      'Op alle overeenkomsten is Nederlands recht van toepassing.',
      'Geschillen worden voorgelegd aan de bevoegde rechter van de Rechtbank Midden-Nederland.',
    ] },
  ],
  en: [
    { p: 'Last updated: 29 December 2026.' },
    { h: 'Article 1: Definitions' },
    { ul: [
      '**Rinsly:** Rinsly, Kazernestraat 6, 3441 BB Woerden, the Netherlands, KvK 85578835, user of these terms.',
      '**Client:** the party entering into an agreement with Rinsly or receiving a quote for that purpose.',
      '**Services:** building websites and/or providing hosting and technical maintenance and, where agreed, registering domain names as a reseller, as further described in the quote or agreement.',
      '**Additional work:** work falling outside the agreed Services.',
    ] },
    { h: 'Article 2: Applicability' },
    { ol: [
      'These terms apply to all quotes, offers and agreements between Rinsly and the client.',
      'Deviations apply only where agreed in writing.',
      "The applicability of the client's purchasing or other terms is expressly rejected.",
      'These terms are intended for business clients.',
    ] },
    { h: 'Article 3: Quotes and formation' },
    { ol: [
      'Quotes and any "from" prices stated on the website are without obligation and indicative, unless expressly stated otherwise.',
      'An agreement is formed upon written acceptance or signature by both parties.',
      'Obvious mistakes or errors in a quote do not bind Rinsly.',
    ] },
    { h: 'Article 4: Prices and payment' },
    { ol: [
      'All prices are for business clients and exclude 21% VAT.',
      'Hosting and maintenance are invoiced in advance, monthly or annually, at the client’s choice. Payment is due within 14 days of the invoice date.',
      'On late payment the client is in default by operation of law and owes the statutory commercial interest and reasonable collection costs.',
      'Rinsly may adjust the fee annually on 1 January in line with the Dutch consumer price index (CBS). Increases beyond that are announced at least one month in advance; if the client does not agree, it may terminate the agreement as at the effective date of the increase.',
    ] },
    { h: 'Article 5: Performance' },
    { ol: [
      'Rinsly performs the Services to the best of its insight and ability; this is a best-efforts obligation.',
      'The client provides, in good time, the information, content and access Rinsly reasonably needs, and warrants the lawfulness of content it supplies.',
      'Stated deadlines are indicative and not strict, unless agreed otherwise in writing.',
    ] },
    { h: 'Article 6: Hosting and third-party services' },
    { ol: [
      "The website is hosted on an external hosting platform, at the edge. That provider's own terms apply to its services.",
      'Rinsly is not liable for outages, changes or downtime attributable to the hosting provider or other suppliers.',
    ] },
    { h: 'Article 6a: Domain names and DNS' },
    { ol: [
      'If Rinsly registers or renews a domain name for the client, Rinsly acts as a reseller of Tucows (OpenSRS), or of another registrar that Rinsly uses for that purpose. New registrations run through that reseller account. The registrar and the registry for the extension set their own terms and policies. Those also bind the client. On request, Rinsly names the registrar and passes on the terms.',
      "The domain name is registered or transferred in the client's name as the registrant (houder). Rinsly does not register or transfer a domain name in its own name as registrant. For .nl, and for other extensions that require it, no other arrangement is allowed.",
      "The client provides accurate, complete and current registration data: the registrant's name, an email address and a telephone number at which the registrant can be reached, and, if someone else administers the domain name, that administrator's email address and telephone number. The client reports changes within seven days.",
      "Rinsly may verify the registrant's data, or have them verified, including through a confirmation email from the registrar, and may ask for further evidence if the registrar or the registry requires it. The client responds within the period set by the registrar or the registry. If the data are not confirmed or are incorrect, the domain name may be suspended or deleted; Rinsly is not liable for unavailability that follows from that.",
      'Under the Cyberbeveiligingswet, Rinsly collects and keeps the domain-name registration data and, on a lawful and duly substantiated request by a legitimate party, such as a law-enforcement authority, grants access to specific data within 72 hours. Such requests may be sent to contact@rinsly.com. Rinsly does not publish data of natural persons. Rinsly processes these data as a controller on the basis of a legal obligation; article 11 does not apply to this processing. See the domain-name policy and the privacy statement on rinsly.com.',
      "Rinsly changes DNS records only in the account at the registrar or DNS provider (TransIP, Cloudflare or OpenSRS/Tucows) and only on the client's written instruction. Rinsly does not itself operate name servers or a public DNS resolver. The DNS service is provided by that provider; article 6 applies accordingly.",
      "When the agreement ends, the domain name remains in the client's name. Rinsly gives reasonable cooperation in transferring it to another registrar; article 10 applies accordingly to that cooperation.",
    ] },
    { h: 'Article 7: Availability and maintenance' },
    { ol: [
      'Rinsly makes reasonable efforts to keep the website available and performs maintenance with care. Rinsly continuously checks the availability of the website with external uptime monitoring and is alerted when the website is unreachable. No specific or uninterrupted availability, and no response or fix time, is guaranteed unless expressly agreed otherwise in a separate service level agreement (SLA).',
      "The website's database has continuous point-in-time restore (Cloudflare D1 Time Travel). Media files are backed up nightly to separate storage.",
      'Incidents may be reported by email; Rinsly responds within the period stated in the agreement or SLA.',
      'Absences of the owner of Rinsly are announced in advance, as with a holiday, a few days ahead. Where needed, a suitable replacement is appointed.',
    ] },
    { h: 'Article 8: Additional work' },
    { ol: [
      'Work outside the agreed Services counts as additional work and is agreed in advance or carried out on a time-and-materials basis at € 95 per hour (excl. VAT).',
    ] },
    { h: 'Article 9: Term and termination' },
    { ol: [
      "Maintenance and hosting agreements billed monthly are entered into for an indefinite term and are cancellable monthly with one month's notice. Maintenance and hosting agreements billed yearly are entered into for one year and are each time tacitly renewed for one year, unless cancelled in writing at least one month before the renewal date.",
      'Where the website was delivered without a one-off build fee because the client committed to a minimum term, that minimum term of 36 months applies, unless the quote expressly states another period. The minimum term starts on the start date stated in the quote. The quote also states the build value. After the minimum term the agreement continues for an indefinite period and paragraph 1 applies.',
      'If the client terminates the agreement so that it ends before the end of the minimum term, the client pays an exit amount. The exit amount is the build value in the quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the hosting fees for those remaining months. Remaining months are the full and started months between the end date of the agreement and the end of the minimum term. The exit amount is due 14 days after the invoice date and is invoiced on termination.',
      'The exit amount is not due (a) if the agreement ends by dissolution under paragraph 6 because of a breach by Rinsly, and (b) if the client terminates under article 4 paragraph 4, effective on the date of a further price increase.',
      'Fees prepaid for the period after the termination date are refunded pro rata.',
      'Either party may terminate the agreement with immediate effect in the event of a material, uncured breach by the other party or its bankruptcy or suspension of payment.',
    ] },
    { h: 'Article 10: Intellectual property and transfer on termination' },
    { ol: [
      "The client's data (the content of the website and the associated data) remain the client's. On termination Rinsly always hands them over, even if a payment is still outstanding, in a common, machine-readable format.",
      "Once the client has paid all outstanding invoices and, on termination before the end of the minimum term, also the exit amount (article 9 paragraph 3), Rinsly transfers the website and the source code to the client. Rinsly then transfers the copyright in the work made for the client (the specific code, set-up and texts of the website), with all the powers it carries, including reproducing, making public, modifying and having third parties host and maintain it. This transfer is made under the suspensive condition of that payment. The parties regard this article as the deed of delivery within the meaning of article 3:95 of the Dutch Civil Code; at the client's request Rinsly signs a separate deed.",
      "Generic components, tools and know-how used by Rinsly, including the site-core engine, remain with Rinsly. After the payment in paragraph 2, Rinsly grants the client a non-exclusive licence for an indefinite period to use, modify and have hosted the generic components and the snapshot of the site-core engine, solely for the client's website.",
      'Rights of third parties, including the design of a design studio, are not covered by paragraph 2. The arrangements between the client and that third party apply to them.',
      "On termination the client receives, subject to paragraphs 1 and 2, the data, the website, its source code and a snapshot of the site-core engine version the site used, so the source stays usable. From termination Rinsly provides no further engine updates, security updates or support. Rinsly gives reasonable assistance with the transfer of the website, the data and the domain and keeps the environment available for a further thirty days.",
    ] },
    { h: 'Article 11: Processing of personal data' },
    { ol: [
      "Where Rinsly processes personal data on the client's instructions as part of the Services, the data-processing agreement concluded between the parties applies and forms part of the agreement. Rinsly’s standard data processing agreement is available at https://trust.rinsly.com/dpa/en.",
    ] },
    { h: 'Article 12: Liability' },
    { ol: [
      "Rinsly's liability is limited to direct damage and to at most the amount the client paid under the agreement in the twelve months preceding the event causing the damage.",
      'Rinsly is not liable for indirect damage, including consequential loss, lost revenue and data loss that cannot be recovered via Cloudflare D1 Time Travel or the nightly media backup.',
      "These limitations do not apply in the event of intent or deliberate recklessness on Rinsly's part.",
    ] },
    { h: 'Article 13: Force majeure' },
    { ol: [
      'In the event of force majeure the obligations are suspended. Force majeure includes the failure of or disruptions at suppliers, including the hosting provider.',
    ] },
    { h: 'Article 14: Confidentiality' },
    { ol: [
      'The parties keep confidential information secret and use it only to perform the agreement.',
    ] },
    { h: 'Article 15: Complaints' },
    { ol: [
      'Complaints about the Services are reported to Rinsly in writing within a reasonable time of discovery, so that Rinsly has the opportunity to remedy them.',
    ] },
    { h: 'Article 16: Changes to these terms' },
    { ol: [
      'Rinsly may amend these terms. Changes apply to ongoing agreements after announcement, observing a reasonable period.',
    ] },
    { h: 'Article 17: Governing law and disputes' },
    { ol: [
      'All agreements are governed by Dutch law.',
      'Disputes are submitted to the competent court of the District Court of Midden-Nederland (Rechtbank Midden-Nederland).',
    ] },
  ],
}

/** Drizzle-push orphan repair (dev only; a no-op on a migrated database). */
async function repairOrphanedVersions(payload: PayloadInstance) {
  const drizzle = (
    payload.db as unknown as {
      drizzle?: { run: (query: ReturnType<typeof sql>) => Promise<unknown> }
    }
  ).drizzle
  if (!drizzle) return
  try {
    await drizzle.run(
      sql`UPDATE _pages_v SET parent_id = (SELECT p.id FROM pages p WHERE p.slug = _pages_v.version_slug)
          WHERE parent_id IS NULL AND EXISTS (SELECT 1 FROM pages p WHERE p.slug = _pages_v.version_slug)`,
    )
    await drizzle.run(sql`DELETE FROM _pages_v WHERE parent_id IS NULL`)
  } catch (err) {
    logCaught('[seed] orphaned-version repair skipped', err)
  }
}

// beginSeed() is the first statement in run(): no getPayload, repair, or writes before it.
async function run() {
  const { production } = beginSeed()
  const payload = await getPayload({ config })
  if (!production) await repairOrphanedVersions(payload)

  // Admin user
  const users = await payload.find({ collection: 'users', limit: 1, sort: 'createdAt' })
  const existingUser = users.docs[0] as (typeof users.docs)[number] | undefined
  if (existingUser !== undefined && !userRowSchema.safeParse(existingUser).success) {
    throw new Error('seed: user row failed validation')
  }
  let user = existingUser
  if (!user) {
    const env = readServerEnv()
    const email = env.SEED_ADMIN_EMAIL || 'dev@rinsly.local'
    const password = env.SEED_ADMIN_PASSWORD || 'rinsly-dev'
    user = await payload.create({
      collection: 'users',
      data: { email, password, roles: ['admin'] },
    })
    console.log(`Created admin ${email}`)
  } else if (!production && !user.roles.includes('admin')) {
    user = await payload.update({
      collection: 'users',
      id: user.id,
      data: { roles: [...user.roles, 'admin'] },
    })
  }
  console.log(`Seeding as ${user.email}`)

  // Every page in the site, in one list. Layouts are written only after all of
  // them exist, because an internal link stores the TARGET PAGE'S id — a page
  // cannot link to a sibling that has not been created yet.
  const sitePages: {
    slug: string
    title: (l: Locale) => string
    layout: (l: Locale, ids: PageIds) => Block[]
    meta?: (l: Locale) => { title: string; description: string }
  }[] = [
    { slug: SLUG.home, title: () => 'Rinsly', layout: homeLayout },
    {
      slug: SLUG.partner,
      title: (l) => t(l, 'Partnerprogramma', 'Partner programme'),
      layout: partnerLayout,
    },
    { slug: SLUG.platform, title: (l) => t(l, 'Platform', 'Platform'), layout: platformLayout },
    { slug: SLUG.prijzen, title: (l) => t(l, 'Prijzen', 'Pricing'), layout: prijzenLayout },
    {
      slug: SLUG.website,
      title: (l) => t(l, 'Website bij Rinsly', 'A website from Rinsly'),
      layout: websiteLayout,
    },
    { slug: SLUG.cases, title: (l) => t(l, 'Cases', 'Cases'), layout: casesLayout },
    { slug: SLUG.over, title: (l) => t(l, 'Over ons', 'About'), layout: overLayout },
    { slug: SLUG.contact, title: () => 'Contact', layout: (l) => contactLayout(l) },
    {
      slug: SLUG.woerden,
      title: (l) => t(l, 'Website laten maken in Woerden', 'Website building from Woerden'),
      layout: localWoerdenLayout,
      meta: localWoerdenMeta,
    },
    // The legal pages carry no internal links, but they ride along so that one
    // loop owns "which pages exist".
    {
      slug: 'privacy',
      title: (l) => t(l, 'Privacyverklaring', 'Privacy policy'),
      layout: (l) => legalLayout(t(l, 'Juridisch', 'Legal'), t(l, 'Privacyverklaring', 'Privacy policy'), privacyNodes[l]),
    },
    {
      slug: 'voorwaarden',
      title: (l) => t(l, 'Algemene voorwaarden', 'Terms & conditions'),
      layout: (l) => legalLayout(t(l, 'Juridisch', 'Legal'), t(l, 'Algemene voorwaarden', 'Terms & conditions'), voorwaardenNodes[l]),
    },
    {
      slug: 'domeinnaamregistratie',
      title: (l) => t(l, 'Domeinnaamregistratie: beleid en procedures', 'Domain name registration: policy and procedures'),
      layout: (l) =>
        legalLayout(
          t(l, 'Juridisch', 'Legal'),
          t(l, 'Domeinnaamregistratie: beleid en procedures', 'Domain name registration: policy and procedures'),
          domeinnaamNodes[l],
        ),
    },
  ]

  // Pass 1 — make sure every page row exists, and collect slug → id.
  const ids: PageIds = {}
  const created = new Set<string>()
  const finish = new Map<string, PageSeedAction>()
  const storedNoindex = new Map<string, unknown>()
  const readPageLocale = async (pageId: number, locale: Locale, draft: boolean) => {
    const found = await payload.find({
      collection: 'pages',
      where: { id: { equals: pageId } },
      locale,
      fallbackLocale: false,
      draft,
      limit: 1,
      depth: 0,
    })
    return found.docs[0] as
      | { layout?: unknown; _status?: unknown; updatedAt?: unknown; meta?: { noindex?: unknown } }
      | undefined
  }
  for (const page of sitePages) {
    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: page.slug } },
      draft: true,
      limit: 1,
      depth: 0,
    })
    const found = existing.docs[0] as (typeof existing.docs)[number] | undefined
    const stored = found === undefined ? undefined : idRowSchema.safeParse(found)
    if (stored && !stored.success) throw new Error(`seed: page row ${page.slug} failed validation`)
    let pageId = stored?.success ? stored.data.id : undefined
    if (pageId === undefined) {
      const createdRow = idRowSchema.safeParse(
        await payload.create({
          collection: 'pages',
          draft: true,
          locale: 'nl',
          data: { slug: page.slug, title: page.title('nl'), ...placeholderNoindexMeta(page.slug) },
          user,
        }),
      )
      if (!createdRow.success) throw new Error(`seed: created page ${page.slug} failed validation`)
      pageId = createdRow.data.id
      created.add(page.slug)
    }
    ids[page.slug] = pageId
    const published = {
      nl: await readPageLocale(pageId, 'nl', false),
      en: await readPageLocale(pageId, 'en', false),
    }
    // Pass 2 writes the published page, so gate noindex on the published value,
    // not on a newer draft that may disagree with it.
    if (found !== undefined) storedNoindex.set(page.slug, published.nl?.meta?.noindex)
    const drafts = {
      nl: await readPageLocale(pageId, 'nl', true),
      en: await readPageLocale(pageId, 'en', true),
    }
    const plan = pageSeedPlan(created.has(page.slug), published, drafts)
    finish.set(page.slug, plan)
  }

  const idFor = (slug: string): number => {
    const id = ids[slug] as number | undefined
    if (id === undefined) throw new Error(`seed: no page id for ${slug}`)
    return id
  }

  // Pass 2 — write only the locales that still have no layout, publishing
  // each one with locale + _status (publishSpecificLocale, publishAllLocales:
  // false). Never publish the document without a locale: `_status` is
  // document-level, and that would promote another locale's unpublished draft
  // and fire onContentPublished for it. A locale that already has blocks, or
  // an editor-owned draft, is left alone (copy lives in D1).
  for (const page of sitePages) {
    const plan = finish.get(page.slug)
    const path = `/${page.slug === SLUG.home ? '' : page.slug}`
    if (!plan || plan.action === 'keep') {
      console.log(`Kept ${path} (${plan?.reason ?? 'exists; copy lives in D1'})`)
      continue
    }
    const pageId = idFor(page.slug)
    const writeLocales = (['nl', 'en'] as const).filter((locale) => plan.locales[locale])
    for (const locale of writeLocales) {
      await payload.update({
        collection: 'pages',
        id: pageId,
        locale,
        draft: false,
        // Without this, Payload treats a published update as publish-all
        // because `_status` is not localized on pages.
        publishAllLocales: false,
        publishSpecificLocale: locale,
        data: {
          title: page.title(locale),
          layout: page.layout(locale, ids),
          // Localized meta (title/description) is written with the locale it
          // completes. noindex is document-level: see seedNoindexMeta for why
          // an existing page only gets it when nothing is stored yet.
          ...(() => {
            const noindex = seedNoindexMeta(page.slug, created.has(page.slug), storedNoindex.get(page.slug))
            return page.meta || noindex.meta
              ? { meta: { ...(page.meta ? page.meta(locale) : {}), ...noindex.meta } }
              : {}
          })(),
          _status: 'published',
        } as never,
        user,
      })
    }
    const which = writeLocales.join(', ')
    console.log(`Published ${path} (${which})`)
  }

  // Recreating a deleted page assigns a new id. Kept header/footer links to
  // the old id are not rewritten; say which ones need a hand relink.
  if (created.size) {
    const pathsFor = async (slug: string, pageId: number) => {
      const paths: string[] = []
      for (const locale of ['nl', 'en'] as Locale[]) {
        const header = (await payload.findGlobal({
          slug: 'header',
          locale,
          fallbackLocale: false,
          depth: 0,
        })) as unknown as GlobalLinks
        const footer = (await payload.findGlobal({
          slug: 'footer',
          locale,
          fallbackLocale: false,
          depth: 0,
        })) as unknown as GlobalLinks
        if (!globalIsUnseeded('header', header)) {
          paths.push(...unrelinkedPaths(slug, pageId, headerData(locale, ids), header, 'header'))
        }
        if (!globalIsUnseeded('footer', footer)) {
          const expectedFooter: GlobalLinks =
            locale === 'nl' ? { ...footerShared, ...footerLocalized('nl') } : footerLocalized('en')
          paths.push(...unrelinkedPaths(slug, pageId, expectedFooter, footer, 'footer'))
        }
      }
      return [...new Set(paths)]
    }
    for (const slug of created) {
      const warning = recreateLinkWarning(slug, idFor(slug), await pathsFor(slug, idFor(slug)))
      if (warning) console.warn(warning)
    }
  }

  // Globals: each locale is decided on its own, with fallbackLocale: false, so
  // a written NL cannot hide a missing EN. A locale that already has copy is
  // left alone.
  const seedGlobal = async (slug: 'header' | 'footer', dataFor: (locale: Locale) => Record<string, unknown>) => {
    const written: Locale[] = []
    for (const locale of ['nl', 'en'] as Locale[]) {
      const current = (await payload.findGlobal({
        slug,
        locale,
        fallbackLocale: false,
        depth: 0,
      })) as unknown as Record<string, unknown>
      if (!globalIsUnseeded(slug, current)) continue
      await payload.updateGlobal({ slug, locale, data: dataFor(locale), user })
      written.push(locale)
    }
    const title = slug === 'header' ? 'Header' : 'Footer'
    if (written.length) console.log(`${title} seeded (${written.join(', ')})`)
    else console.log(`Kept ${slug} (exists; copy lives in D1)`)
  }
  await seedGlobal('header', (locale) => headerData(locale, ids))
  await seedGlobal('footer', (locale) =>
    locale === 'nl' ? { ...footerShared, ...footerLocalized('nl') } : footerLocalized('en'),
  )

  console.log('Seed complete.')
}

try {
  await run()
  process.exit(0)
} catch (err) {
  console.error(err)
  process.exit(1)
}
