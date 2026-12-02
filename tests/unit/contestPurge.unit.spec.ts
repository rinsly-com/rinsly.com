/* eslint-disable @typescript-eslint/no-non-null-assertion, @typescript-eslint/no-unnecessary-type-assertion, @typescript-eslint/no-unsafe-return -- test file */
import { describe, expect, it } from 'vitest'
import type { Payload } from 'payload'

import { purgeExpiredAttempts, purgeExpiredPending } from '../../src/lib/contestPurge'
import { createFakePayload } from './helpers/contestFakePayload'

const NOW = new Date('2027-02-10T10:00:00.000Z')
const asPayload = (fake: ReturnType<typeof createFakePayload>) =>
  fake.payload as unknown as Pick<Payload, 'find' | 'delete'>

async function seed(fake: ReturnType<typeof createFakePayload>) {
  const base = { actie: 'ouderwetste-website-woerden' }
  await fake.payload.create({
    collection: 'actie-inzendingen',
    data: { ...base, kvkNummer: '1', email: 'a@x.nl', verifiedAt: null, verifyExpiresAt: '2027-02-01T00:00:00.000Z' },
  })
  await fake.payload.create({
    collection: 'actie-inzendingen',
    data: { ...base, kvkNummer: '2', email: 'b@x.nl', verifiedAt: '2027-01-20T00:00:00.000Z', verifyExpiresAt: '2027-01-27T00:00:00.000Z' },
  })
  await fake.payload.create({
    collection: 'actie-inzendingen',
    data: { ...base, kvkNummer: '3', email: 'c@x.nl', verifiedAt: null, verifyExpiresAt: '2027-02-15T00:00:00.000Z' },
  })
}

describe('purge (Security L-3: the delete re-checks its conditions)', () => {
  it('deletes expired pending rows only; verified and fresh pending rows stay', async () => {
    const fake = createFakePayload()
    await seed(fake)
    const result = await purgeExpiredPending(asPayload(fake), NOW)
    expect(result.deleted).toBe(1)
    expect(fake.entries().map((r) => r['kvkNummer'])).toEqual(['2', '3'])
  })

  it('a row refreshed after the selection is kept: every delete repeats the conditions in its where', async () => {
    const fake = createFakePayload()
    await seed(fake)
    const find = fake.payload.find.getMockImplementation()!
    fake.payload.find.mockImplementationOnce(async (arg) => {
      const found = await find(arg) // selection holds row 1 (expired)
      await fake.payload.update({
        collection: 'actie-inzendingen',
        id: 1,
        data: { verifyExpiresAt: '2027-02-17T00:00:00.000Z' }, // ... then it is replaced: fresh expiry
      })
      return found
    })
    const result = await purgeExpiredPending(asPayload(fake), NOW)
    expect(result.deleted).toBe(0)
    expect(fake.entries()).toHaveLength(3)
    const deleteWhere = JSON.stringify(fake.payload.delete.mock.calls[0]?.[0])
    expect(deleteWhere).toContain('verifyExpiresAt')
    expect(deleteWhere).toContain('verifiedAt')
  })

  it('drops submit-log rows older than 24 h and keeps newer ones', async () => {
    const fake = createFakePayload()
    for (const age of [30, 25, 23, 1]) {
      const row = await fake.payload.create({
        collection: 'actie-inzending-pogingen',
        data: { actie: 'x', ipHash: 'h', kvkHash: 'k', recipientHash: 'r' },
      })
      fake.attempts()[Number(row['id']) - 1]!['createdAt'] = new Date(NOW.getTime() - age * 3600_000).toISOString()
    }
    const result = await purgeExpiredAttempts(asPayload(fake), NOW)
    expect(result.deleted).toBe(2)
    expect(fake.attempts()).toHaveLength(2)
  })
})
