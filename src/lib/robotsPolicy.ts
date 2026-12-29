import type { MetadataRoute } from 'next'

import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'

export const NON_INDEXABLE_ROBOTS_HEADER = {
  key: 'X-Robots-Tag',
  value: 'noindex, nofollow',
} as const

const PRODUCTION_INDEXABLE_HOSTS: ReadonlySet<string> = new Set([
  'rinsly.com',
  'www.rinsly.com',
])

function normalizeHostname(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase()
  if (trimmed === '' || trimmed.startsWith('[')) {
    return trimmed
  }
  const colonIndex = trimmed.indexOf(':')
  return colonIndex === -1 ? trimmed : trimmed.slice(0, colonIndex)
}

export function isProductionIndexableHost(host: string | null | undefined): boolean {
  if (!host) {
    return false
  }
  return PRODUCTION_INDEXABLE_HOSTS.has(normalizeHostname(host))
}

export function applyNonIndexableRobotsHeader(
  headers: Headers,
  host: string | null | undefined,
): void {
  if (!isProductionIndexableHost(host)) {
    headers.set(NON_INDEXABLE_ROBOTS_HEADER.key, NON_INDEXABLE_ROBOTS_HEADER.value)
  }
}

/** Crawlers used to collect training data. Blocked on the public static site. */
export const AI_TRAINING_CRAWLERS = [
  'GPTBot',
  'ClaudeBot',
  'CCBot',
  'Google-Extended',
  'Applebot-Extended',
] as const

/** Search and answer crawlers that stay allowed on the public static site. */
export const SEARCH_CRAWLERS = [
  'OAI-SearchBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'Bingbot',
  'Googlebot',
  'ChatGPT-User',
] as const

export function buildRobotsConfig(options: {
  isStaticExport: boolean
  siteConfig: Parameters<typeof absoluteUrl>[0]
}): MetadataRoute.Robots {
  if (!options.isStaticExport) {
    return {
      rules: { userAgent: '*', disallow: '/' },
    }
  }
  return {
    // No `Disallow: /check` (plan 003 K-03): crawlers must read /check to see its noindex meta tag.
    // Training crawlers are blocked. Search and answer crawlers stay allowed,
    // including the existing allow-all for every other crawler.
    rules: [
      { userAgent: '*', allow: '/' },
      { userAgent: [...AI_TRAINING_CRAWLERS], disallow: '/' },
      { userAgent: [...SEARCH_CRAWLERS], allow: '/' },
    ],
    sitemap: absoluteUrl(options.siteConfig, '/sitemap.xml'),
  }
}
