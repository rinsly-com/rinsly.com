import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'

import robots from '@/app/robots'
import {
  applyNonIndexableRobotsHeader,
  buildRobotsConfig,
  isProductionIndexableHost,
  NON_INDEXABLE_ROBOTS_HEADER,
} from '@/lib/robotsPolicy'
import { siteConfig } from '@/site.config'

const originalBuildStatic = process.env.BUILD_STATIC

afterEach(() => {
  if (originalBuildStatic === undefined) {
    delete process.env.BUILD_STATIC
  } else {
    process.env.BUILD_STATIC = originalBuildStatic
  }
})

describe('robots.txt policy (accp vs prod)', () => {
  it('disallows all crawlers and omits sitemap when BUILD_STATIC is unset (accp)', () => {
    delete process.env.BUILD_STATIC
    const result = robots()
    expect(result.rules).toEqual({ userAgent: '*', disallow: '/' })
    expect(result.sitemap).toBeUndefined()
    expect(result).not.toHaveProperty('host')
  })

  it('fails closed to Disallow: / for non-true BUILD_STATIC values', () => {
    for (const value of ['false', '0', 'accp', '']) {
      process.env.BUILD_STATIC = value
      const result = robots()
      expect(result.rules).toEqual({ userAgent: '*', disallow: '/' })
      expect(result.sitemap).toBeUndefined()
    }
  })

  it('allows indexing and includes sitemap only when BUILD_STATIC=true (prod static export)', () => {
    process.env.BUILD_STATIC = 'true'
    const result = robots()
    expect(result.rules).toEqual([
      { userAgent: '*', allow: '/' },
      {
        userAgent: ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended'],
        disallow: '/',
      },
      {
        userAgent: [
          'OAI-SearchBot',
          'Claude-SearchBot',
          'PerplexityBot',
          'Bingbot',
          'Googlebot',
          'ChatGPT-User',
        ],
        allow: '/',
      },
    ])
    expect(result.sitemap).toBe(`${siteConfig.url}/sitemap.xml`)
    expect(result).not.toHaveProperty('host')
  })

  it('buildRobotsConfig mirrors prod vs non-prod explicitly', () => {
    expect(buildRobotsConfig({ isStaticExport: false, siteConfig })).toEqual({
      rules: { userAgent: '*', disallow: '/' },
    })
    expect(buildRobotsConfig({ isStaticExport: true, siteConfig })).toEqual({
      rules: [
        { userAgent: '*', allow: '/' },
        {
          userAgent: ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended'],
          disallow: '/',
        },
        {
          userAgent: [
            'OAI-SearchBot',
            'Claude-SearchBot',
            'PerplexityBot',
            'Bingbot',
            'Googlebot',
            'ChatGPT-User',
          ],
          allow: '/',
        },
      ],
      sitemap: `${siteConfig.url}/sitemap.xml`,
    })
  })
})

describe('X-Robots-Tag host policy', () => {
  it('recognizes only rinsly.com and www.rinsly.com as production indexable hosts', () => {
    expect(isProductionIndexableHost('rinsly.com')).toBe(true)
    expect(isProductionIndexableHost('www.rinsly.com')).toBe(true)
    expect(isProductionIndexableHost('RINSLY.COM')).toBe(true)
    expect(isProductionIndexableHost('rinsly.com:443')).toBe(true)
    expect(isProductionIndexableHost('www.rinsly.com:443')).toBe(true)

    expect(isProductionIndexableHost('accp.rinsly.com')).toBe(false)
    expect(isProductionIndexableHost('accp.rinsly.com:443')).toBe(false)
    expect(isProductionIndexableHost('rinsly-accp.example.workers.dev')).toBe(false)
    expect(isProductionIndexableHost('preview.rinsly.com')).toBe(false)
    expect(isProductionIndexableHost('rinsly.com.evil.example')).toBe(false)
    expect(isProductionIndexableHost('localhost:3000')).toBe(false)
    expect(isProductionIndexableHost('')).toBe(false)
    expect(isProductionIndexableHost(null)).toBe(false)
    expect(isProductionIndexableHost(undefined)).toBe(false)
  })

  it('sets X-Robots-Tag: noindex, nofollow on accp and preview hosts, never on prod hosts', () => {
    expect(NON_INDEXABLE_ROBOTS_HEADER).toEqual({
      key: 'X-Robots-Tag',
      value: 'noindex, nofollow',
    })

    for (const host of ['accp.rinsly.com', 'rinsly-accp.example.workers.dev', 'localhost:3000', null]) {
      const headers = new Headers()
      applyNonIndexableRobotsHeader(headers, host)
      applyNonIndexableRobotsHeader(headers, host)
      expect(headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    }

    for (const host of ['rinsly.com', 'www.rinsly.com']) {
      const headers = new Headers()
      applyNonIndexableRobotsHeader(headers, host)
      expect(headers.get('X-Robots-Tag')).toBeNull()
    }
  })

  it('wires X-Robots-Tag into accp next.config headers and middleware terminal redirects, not static _headers', () => {
    const nextCfg = readFileSync('next.config.ts', 'utf8')
    expect(nextCfg).toContain('NON_INDEXABLE_ROBOTS_HEADER')

    const middleware = readFileSync('src/middleware.ts', 'utf8')
    expect(middleware).toContain('applyNonIndexableRobotsHeader')

    const buildStatic = readFileSync('scripts/build-static.mjs', 'utf8')
    expect(buildStatic).not.toContain('X-Robots-Tag')
  })
})
