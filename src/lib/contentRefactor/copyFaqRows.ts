/**
 * Copy corrections of 29 Dec 2026, FAQ rows 15-20 and the Op maat bullet (item 33).
 * Approved as a content-only migration to be merged on publication day
 * (Commander card t2096s9486, 29 Dec 2026 16:46).
 *
 * - Homepage FAQ (NL + EN): append items 15, 16 and 20, in that order.
 * - Pricing FAQ (NL + EN): append items 17, 18 and 19, in that order.
 * - Op maat / Custom card (NL + EN): delete the feature row
 *   v5-20261127-{locale}-prijzen-plan-4-f2 only while its text is still
 *   "Alles uit Growth" / "Everything in Growth".
 *
 * A row whose question is already present is not added again, so a fresh
 * database whose seed already has rows 17-19 is left alone, and a second run
 * changes nothing. The edits look only at the FAQ items and that one feature
 * row, so they do not depend on whether the copy-corrections field edits were
 * applied before or after this migration.
 *
 * A page + locale whose latest draft differs from its published version holds
 * unpublished edits; publishing it would publish those too, so it is skipped
 * and logged. down() is a no-op: a rollback must not remove the approved rows
 * or put the bullet back.
 */
import type { Payload, PayloadRequest } from 'payload'

import { type Json, type Obj, lexicalParagraphs, sameValue } from './edit'
import type { Locale, PageDoc } from './pages'
import { pageIds } from './run'

const LOCALES: readonly Locale[] = ['nl', 'en']

type FaqRow = { id: string; title: string; body: string }

const HOME_FAQ: Record<Locale, FaqRow[]> = {
  nl: [
    {
      id: 'copy-20261229-nl-home-faq-cost',
      title: 'Wat kost het om je website te laten bouwen?',
      body: 'De bouw kost vanaf €500 exclusief btw. De eindprijs staat in je offerte. Neem je minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.',
    },
    {
      id: 'copy-20261229-nl-home-faq-included',
      title: 'Wat krijg je voor de bouwkosten?',
      body: 'Voor de basisbouw verwerken we je huisstijl en bouwen we de standaardpagina’s, zoals je homepage, informatiepagina’s, nieuws en contactpagina. Je kunt je website daarna zelf aanpassen. Je vult je teksten en foto’s zelf in. Extra functies, zoals online afspraken maken of een koppeling met een ander programma, zetten we apart in je offerte.',
    },
    {
      id: 'copy-20261229-nl-home-faq-ownership',
      title: 'Van wie is je website?',
      body: 'Je teksten, foto’s en andere gegevens zijn van jou. Je krijgt ze altijd mee als je stopt, ook als er nog een betaling openstaat. Heb je je openstaande facturen en een eventueel uitstapbedrag betaald, dan dragen we je website en de code die we speciaal voor jou maakten aan je over. Je mag dan ook de algemene onderdelen van Rinsly blijven gebruiken voor je website. Voor het ontwerp van een ontwerpstudio gelden de afspraken die je met die studio hebt gemaakt. Lees artikel 10 van de algemene voorwaarden.',
    },
  ],
  en: [
    {
      id: 'copy-20261229-en-home-faq-cost',
      title: 'What does it cost to have your website built?',
      body: 'Building your website starts at €500 excluding VAT. The final price is stated in your quote. If you take hosting for at least 36 months, you pay €0 for the build. This is available on every plan.',
    },
    {
      id: 'copy-20261229-en-home-faq-included',
      title: 'What is included in the build?',
      body: 'In the base build, we apply your brand and build the standard pages, such as your homepage, content pages, news and contact page. You can then edit your website yourself. You add your own text and photos. Additional features, such as online appointments or an integration with another program, are quoted separately.',
    },
    {
      id: 'copy-20261229-en-home-faq-ownership',
      title: 'Who owns your website?',
      body: 'Your text, photos and other data belong to you. You always receive them when you stop, even if a payment is still outstanding. Once you have paid any outstanding invoices and any exit amount, we transfer your website and the code we made specifically for you. You can then also keep using Rinsly’s general components for your website. For a design made by a design studio, the agreements between you and that studio apply. Read article 10 of the general terms.',
    },
  ],
}

const PRICING_FAQ: Record<Locale, FaqRow[]> = {
  nl: [
    {
      id: 'copy-20261229-nl-prijzen-faq-hosting',
      title: 'Wat zit er in je hosting?',
      body: 'Hosting kost vanaf €19,95 per maand voor One-pager, €39,95 per maand voor Care en €99,95 per maand voor Growth, exclusief btw. Bij elk pakket houden we je website online, controleren we of hij bereikbaar is en voeren we updates uit. We maken elke nacht een kopie van je foto’s en bestanden en kunnen de inhoud van je website terugzetten. De kosten van één gewone domeinnaam voor je website zitten erbij; Rinsly levert geen mailboxen. Bij Growth passen we daarnaast tot één uur per maand dingen aan en heb je één vast aanspreekpunt. Voor Op maat vragen we je contact met ons op te nemen.',
    },
    {
      id: 'copy-20261229-nl-prijzen-faq-term',
      title: 'Hoe lang zit je vast aan je abonnement?',
      body: 'Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je voor de bouw en betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd. Kies je voor €0 bouwkosten, dan neem je hosting voor minimaal 36 maanden. Daarna geldt de opzegtermijn die bij je maandelijkse of jaarlijkse betaling hoort.',
    },
    {
      id: 'copy-20261229-nl-prijzen-faq-exit',
      title: 'Wat als je eerder stopt met het abonnement van 36 maanden?',
      body: 'Kies je voor €0 bouwkosten en stop je binnen 36 maanden, dan betaal je een uitstapbedrag. Je betaalt een deel van de bouwwaarde uit je offerte, naar verhouding van de maanden die nog over zijn. Je betaalt nooit meer dan de hosting voor die resterende maanden. Je gegevens krijg je altijd mee.',
    },
  ],
  en: [
    {
      id: 'copy-20261229-en-prijzen-faq-hosting',
      title: 'What is included in your hosting?',
      body: 'Hosting starts at €19.95 a month for One-pager, and costs €39.95 a month for Care and €99.95 a month for Growth, excluding VAT. With every plan, we keep your website online, monitor whether it is available and carry out updates. We copy your photos and files every night and can restore your website’s content. The cost of one standard domain name for your website is included; Rinsly does not provide mailboxes. With Growth, we also make up to one hour of changes a month and you have one dedicated contact. For a custom plan, contact us.',
    },
    {
      id: 'copy-20261229-en-prijzen-faq-term',
      title: 'How long is your subscription commitment?',
      body: 'If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay for the build and pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year. If you choose a €0 build, you take hosting for at least 36 months. After that, the cancellation terms for your monthly or yearly billing apply.',
    },
    {
      id: 'copy-20261229-en-prijzen-faq-exit',
      title: 'What if you stop your 36-month subscription early?',
      body: 'If you choose a €0 build and stop within 36 months, you pay an exit amount. You pay part of the build value in your quote, in proportion to the months remaining. You never pay more than the hosting for those remaining months. You always receive your data.',
    },
  ],
}

const BULLET_TEXT: Record<Locale, string> = {
  nl: 'Alles uit Growth',
  en: 'Everything in Growth',
}

const bulletId = (locale: Locale): string => `v5-20261127-${locale}-prijzen-plan-4-f2`

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const norm = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''

export type CopyRowsEdit = {
  doc: PageDoc
  changed: boolean
  conflicts: string[]
  notes: string[]
}

function faqBlocks(doc: PageDoc): Obj[] {
  return doc.layout.filter(
    (block): block is Obj =>
      isObj(block) && (block['blockType'] === 'accordion' || block['blockType'] === 'faq'),
  )
}

/** The page's FAQ accordion: the block anchored "faq", else the only FAQ block. */
function findFaq(doc: PageDoc): Obj | undefined | 'ambiguous' {
  const blocks = faqBlocks(doc)
  const anchored = blocks.filter((block) => block['anchor'] === 'faq')
  if (anchored.length === 1) return anchored[0]
  if (anchored.length > 1) return 'ambiguous'
  if (blocks.length === 1) return blocks[0]
  if (blocks.length > 1) return 'ambiguous'
  return undefined
}

function appendFaqRows(doc: PageDoc, rows: FaqRow[], notes: string[], conflicts: string[]): boolean {
  const faq = findFaq(doc)
  if (faq === undefined) {
    notes.push('no FAQ block, rows not added')
    return false
  }
  if (faq === 'ambiguous') {
    conflicts.push('more than one FAQ block, rows not added')
    return false
  }
  const items = faq['items']
  if (!Array.isArray(items)) {
    conflicts.push('FAQ items are not a list, rows not added')
    return false
  }
  let changed = false
  for (const row of rows) {
    const present = items.some((item) => isObj(item) && norm(item['title']) === norm(row.title))
    if (present) {
      notes.push(`already present: ${row.title}`)
      continue
    }
    const idTaken = items.some((item) => isObj(item) && item['id'] === row.id)
    if (idTaken) {
      conflicts.push(`row id ${row.id} is used by another question`)
      continue
    }
    items.push({ id: row.id, title: row.title, body: lexicalParagraphs(row.body) })
    changed = true
  }
  return changed
}

function removeBullet(doc: PageDoc, locale: Locale, notes: string[], conflicts: string[]): boolean {
  const id = bulletId(locale)
  const expected = BULLET_TEXT[locale]
  let found = false
  let changed = false
  for (const block of doc.layout) {
    if (!isObj(block)) continue
    if (block['blockType'] !== 'pricingCards' && block['blockType'] !== 'pricing') continue
    for (const key of ['plans', 'tiers']) {
      const plans = block[key]
      if (!Array.isArray(plans)) continue
      for (const plan of plans) {
        if (!isObj(plan) || !Array.isArray(plan['features'])) continue
        const features = plan['features']
        const index = features.findIndex((feature) => isObj(feature) && feature['id'] === id)
        if (index < 0) continue
        found = true
        const feature = features[index]
        if (!isObj(feature)) continue
        if (norm(feature['text']) !== expected) {
          conflicts.push(`${id} no longer reads "${expected}", left in place`)
          continue
        }
        features.splice(index, 1)
        changed = true
      }
    }
  }
  if (!found) notes.push('Op maat bullet already absent')
  return changed
}

export function editCopyFaqRows(slug: string, locale: Locale, doc: PageDoc): CopyRowsEdit {
  const next = clone(doc)
  const notes: string[] = []
  const conflicts: string[] = []
  let changed = false
  if (slug === 'home') {
    changed = appendFaqRows(next, HOME_FAQ[locale], notes, conflicts) || changed
  }
  if (slug === 'prijzen') {
    changed = appendFaqRows(next, PRICING_FAQ[locale], notes, conflicts) || changed
    changed = removeBullet(next, locale, notes, conflicts) || changed
  }
  if (conflicts.length) {
    return { doc: clone(doc), changed: false, conflicts, notes }
  }
  return { doc: changed ? next : clone(doc), changed, conflicts, notes }
}

export const COPY_FAQ_SLUGS: readonly string[] = ['home', 'prijzen']

export type CopyRowsReport = { written: string[]; unchanged: string[]; skipped: string[] }

type RawPage = Obj & { layout?: Json[]; meta?: Obj }

const VOLATILE_KEYS = new Set(['updatedAt', 'createdAt', '_status'])

function comparable(raw: RawPage): Obj {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !VOLATILE_KEYS.has(key)))
}

export async function runCopyFaqRows({
  payload,
  req,
}: {
  payload: Payload
  req?: PayloadRequest
}): Promise<CopyRowsReport> {
  const report: CopyRowsReport = { written: [], unchanged: [], skipped: [] }
  const { idBySlug } = await pageIds(payload, req)
  const writes: { where: string; write: () => Promise<unknown> }[] = []

  for (const slug of COPY_FAQ_SLUGS) {
    const id = idBySlug.get(slug)
    for (const locale of LOCALES) {
      const where = `${slug}.${locale}`
      if (id === undefined) {
        report.skipped.push(`${where}: page not found`)
        continue
      }
      const read = async (draft: boolean) =>
        (await payload.findByID({
          collection: 'pages',
          id,
          locale,
          fallbackLocale: false,
          depth: 0,
          draft,
          req,
        })) as unknown as RawPage
      const published = await read(false)
      const latest = await read(true)
      if (!sameValue(comparable(published), comparable(latest))) {
        report.skipped.push(
          `${where}: latest draft differs from the published version, not publishing it`,
        )
        continue
      }
      const content: PageDoc = {
        layout: published.layout ?? [],
        meta: published.meta ?? {},
      }
      const edit = editCopyFaqRows(slug, locale, content)
      if (edit.conflicts.length) {
        report.skipped.push(`${where}: ${edit.conflicts.join('; ')}`)
        continue
      }
      if (!edit.changed) {
        report.unchanged.push(edit.notes.length ? `${where}: ${edit.notes.join('; ')}` : where)
        continue
      }
      writes.push({
        where,
        write: () =>
          payload.update({
            collection: 'pages',
            id,
            locale,
            depth: 0,
            draft: false,
            publishAllLocales: false,
            publishSpecificLocale: locale,
            req,
            data: {
              layout: edit.doc.layout,
              meta: edit.doc.meta,
              _status: 'published',
            } as never,
          }),
      })
    }
  }

  for (const { where, write } of writes) {
    await write()
    report.written.push(where)
    payload.logger.info(`[copy-faq-rows] published ${where}`)
  }
  for (const line of report.unchanged) payload.logger.info(`[copy-faq-rows] unchanged ${line}`)
  for (const line of report.skipped) payload.logger.warn(`[copy-faq-rows] SKIPPED ${line}`)
  return report
}
