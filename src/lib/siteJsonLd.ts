/**
 * Site-wide structured data that rinsly.com adds on top of site-core.
 *
 * ProfessionalService (refactor plan 003 T-01, Lawyer §17.1): only the fields
 * Lawyer cleared — name Rinsly, address, vatID, KvK as identifier,
 * areaServed NL and the per-locale description. `legalName` and `founder` are
 * on HOLD (KvK extract) and must not be added here.
 *
 * It uses the same `@id` as site-core's Organization node
 * (`<site>/#organization`), so consumers merge the two into one entity
 * (ProfessionalService is a LocalBusiness subtype). site-core 0.26.10 has no
 * option to replace its node; that is a Core follow-up.
 *
 * BreadcrumbList (T-02): Home → page, on every page except home.
 */

export type JsonLdLocale = 'nl' | 'en'

/**
 * One organization description per locale, shared by site-core's LocalBusiness
 * node and this ProfessionalService node (same `@id`). Existing published
 * wording from this ProfessionalService node; not a new claim.
 */
export const ORGANIZATION_DESCRIPTION: Record<JsonLdLocale, string> = {
  nl: 'Rinsly bouwt en host websites voor zakelijke opdrachtgevers.',
  en: 'Rinsly builds and hosts websites for business clients.',
}

const HOME_NAME: Record<JsonLdLocale, string> = { nl: 'Home', en: 'Home' }

function base(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, '')
}

export function buildProfessionalServiceJsonLd(
  siteUrl: string,
  locale: JsonLdLocale,
): Record<string, unknown> {
  const root = base(siteUrl)
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    '@id': `${root}/#organization`,
    name: 'Rinsly',
    url: root,
    description: ORGANIZATION_DESCRIPTION[locale],
    vatID: 'NL004117041B25',
    identifier: { '@type': 'PropertyValue', propertyID: 'KvK', value: '85578835' },
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Kazernestraat 6',
      postalCode: '3441 BB',
      addressLocality: 'Woerden',
      addressCountry: 'NL',
    },
    areaServed: 'NL',
  }
}

export function buildBreadcrumbJsonLd(
  siteUrl: string,
  locale: JsonLdLocale,
  slug: string,
  title: string,
): Record<string, unknown> | null {
  const name = title.trim()
  if (!name || slug === 'home') return null
  const root = base(siteUrl)
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: HOME_NAME[locale], item: `${root}/${locale}` },
      { '@type': 'ListItem', position: 2, name, item: `${root}/${locale}/${slug}` },
    ],
  }
}

/**
 * hreflang `x-default` (T-02): points at the Dutch URL, the default locale.
 * Adds it to whatever `alternates.languages` the engine built.
 */
export function withXDefault<M extends object>(metadata: M): M {
  const alternates = (metadata as { alternates?: unknown }).alternates as
    | { languages?: Record<string, string> | null; [key: string]: unknown }
    | null
    | undefined
  const languages = alternates?.languages
  const nl = languages?.['nl-NL'] ?? languages?.['nl']
  if (!alternates || !languages || !nl) return metadata
  return { ...metadata, alternates: { ...alternates, languages: { ...languages, 'x-default': nl } } }
}

const SPLIT_ADDRESS: Record<string, string> = {
  '@type': 'PostalAddress',
  streetAddress: 'Kazernestraat 6',
  postalCode: '3441 BB',
  addressLocality: 'Woerden',
  addressCountry: 'NL',
}

function jsonLdLocale(locale: string): JsonLdLocale {
  return locale === 'en' ? 'en' : 'nl'
}

/**
 * Align site-core's organization node with the ProfessionalService node:
 * the same per-locale description, and the address split into street,
 * postal code and city. site-core always writes the Dutch SEO description
 * and puts the whole footer address in streetAddress. Generated in Core,
 * corrected here because rinsly.com owns the document shell.
 *
 * Does not add legalName, founder or sameAs.
 */
export function unifyOrganizationJsonLd(
  data: Record<string, unknown>,
  locale: string,
): Record<string, unknown> {
  const graph: unknown = data['@graph']
  if (!Array.isArray(graph)) return data
  const nodes: unknown[] = graph
  const description = ORGANIZATION_DESCRIPTION[jsonLdLocale(locale)]
  return {
    ...data,
    '@graph': nodes.map((node) => {
      if (!node || typeof node !== 'object') return node
      const record = node as Record<string, unknown>
      const id = record['@id']
      if (typeof id !== 'string' || !id.endsWith('/#organization')) return node
      const address = record['address']
      let nextAddress = address
      if (address && typeof address === 'object') {
        const street = (address as { streetAddress?: unknown }).streetAddress
        if (typeof street === 'string' && street.includes('Kazernestraat 6')) {
          nextAddress = { ...SPLIT_ADDRESS }
        }
      }
      return { ...record, description, address: nextAddress }
    }),
  }
}
