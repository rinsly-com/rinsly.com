import { createHash, createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import {
  contestRateLimitIpKey,
  hashContestIp,
  isUniqueConstraintError,
} from '../../src/lib/contestIp'

const SECRET = 'test-hmac-secret-not-for-prod'

describe('contestRateLimitIpKey', () => {
  it('keeps IPv4 addresses as-is', () => {
    expect(contestRateLimitIpKey('203.0.113.7')).toBe('203.0.113.7')
  })

  it('buckets IPv6 addresses on the /64 (first four hextets)', () => {
    const a = contestRateLimitIpKey('2001:db8:1:2:3:4:5:6')
    const b = contestRateLimitIpKey('2001:db8:1:2:9:9:9:9')
    const c = contestRateLimitIpKey('2001:db8:1:3::1')
    expect(a).toBe('2001:0db8:0001:0002:')
    expect(a).toBe(b)
    expect(c).toBe('2001:0db8:0001:0003:')
    expect(a).not.toBe(c)
  })
})

describe('hashContestIp', () => {
  it('is HMAC-SHA-256 of the rate-limit key, first 16 bytes as hex', async () => {
    const hash = await hashContestIp('203.0.113.7', SECRET)
    const expected = createHmac('sha256', SECRET)
      .update('rinsly-actie:203.0.113.7')
      .digest()
      .subarray(0, 16)
      .toString('hex')
    expect(hash).toBe(expected)
    expect(hash).toMatch(/^[0-9a-f]{32}$/)
    const unsalted = createHash('sha256')
      .update('rinsly-actie:203.0.113.7')
      .digest()
      .subarray(0, 16)
      .toString('hex')
    expect(hash).not.toBe(unsalted)
    await expect(hashContestIp('203.0.113.7', '')).rejects.toThrow(/CONTEST_IP_HMAC_SECRET/)
  })

  it('hashes two IPv6 addresses in the same /64 to the same value', async () => {
    expect(await hashContestIp('2001:db8:1:2:3:4:5:6', SECRET)).toBe(
      await hashContestIp('2001:db8:1:2:ffff::1', SECRET),
    )
  })
})

describe('isUniqueConstraintError', () => {
  it('recognises sqlite unique-constraint failures', () => {
    expect(
      isUniqueConstraintError(
        new Error(
          'UNIQUE constraint failed: actie_inzendingen.actie, actie_inzendingen.kvk_nummer',
        ),
      ),
    ).toBe(true)
    expect(isUniqueConstraintError(new Error('D1 exploded'))).toBe(false)
    expect(isUniqueConstraintError('nope')).toBe(false)
  })
})
