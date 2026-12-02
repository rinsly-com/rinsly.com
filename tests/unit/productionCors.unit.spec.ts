import { describe, expect, it } from 'vitest'

import { stripLocalOrigins } from '../../src/lib/productionCors'

const make = () => ({
  cors: { origins: ['https://rinsly.com', 'https://accp.rinsly.com', 'http://localhost:3000'], headers: ['x-a'] },
  csrf: ['https://rinsly.com', 'http://localhost:3000'],
})

describe('production CORS allowlist (Security Info-4)', () => {
  it('drops http://localhost:3000 from cors and csrf in production', () => {
    const out = stripLocalOrigins(make(), 'production')
    expect(out.cors.origins).toEqual(['https://rinsly.com', 'https://accp.rinsly.com'])
    expect(out.cors.headers).toEqual(['x-a'])
    expect(out.csrf).toEqual(['https://rinsly.com'])
  })

  it('also handles a plain array cors', () => {
    const out = stripLocalOrigins({ cors: ['https://rinsly.com', 'http://localhost:3000'] }, 'production')
    expect(out.cors).toEqual(['https://rinsly.com'])
  })

  it('keeps it in dev, test and local runs', () => {
    for (const env of ['development', 'test', undefined]) {
      expect(stripLocalOrigins(make(), env).cors.origins).toContain('http://localhost:3000')
    }
  })

  it('leaves a config without cors or csrf alone', () => {
    expect(stripLocalOrigins({}, 'production')).toEqual({})
  })
})
