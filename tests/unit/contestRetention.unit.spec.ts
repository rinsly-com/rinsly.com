import { CONTEST_WINDOW } from '../../src/lib/contestSlugs'
import { describe, expect, it } from 'vitest'

import { CONTEST_ANNOUNCED_AT } from '../../src/lib/contestSlugs'
import {
  chunkIds,
  CONTEST_RETENTION_DELETE_CHUNK,
  parseAnnouncedAt,
  planContestRetention,
  planExpiredUnverified,
  retentionCutoff,
} from '../../src/lib/contestRetention'

const rows = [
  { id: 1, winner: false },
  { id: 2, winner: true },
  { id: 3, winner: null },
]

describe('D7 retention: 3 months after the announcement, winners kept', () => {
  it('the firm announcement date cuts off on 2027-08-07', () => {
    expect(CONTEST_ANNOUNCED_AT).toBe('2027-05-07')
    const announced = parseAnnouncedAt(CONTEST_ANNOUNCED_AT)
    expect(announced).toBeInstanceOf(Date)
    if (!announced) return
    expect(retentionCutoff(announced).toISOString()).toBe('2027-08-07T00:00:00.000Z')
    expect(planContestRetention(rows, announced, new Date('2027-08-06T23:59:59.000Z')).due).toBe(
      false,
    )
    expect(planContestRetention(rows, announced, new Date('2027-08-07T00:00:00.000Z'))).toEqual({
      due: true,
      cutoff: '2027-08-07T00:00:00.000Z',
      ids: [1, 3],
      keptWinners: 1,
    })
  })

  it('nothing is due without an announcement date', () => {
    expect(planContestRetention(rows, null, new Date('2030-01-01'))).toEqual({
      due: false,
      reason: 'no_announcement',
      ids: [],
    })
    expect(parseAnnouncedAt(undefined)).toBeNull()
    expect(parseAnnouncedAt('6 maart')).toBeNull()
  })

  it('nothing is due before the cutoff', () => {
    const announced = new Date('2027-03-06T12:00:00Z')
    const plan = planContestRetention(rows, announced, new Date('2027-06-06T11:59:59Z'))
    expect(plan).toEqual({
      due: false,
      reason: 'not_yet',
      cutoff: '2027-06-06T12:00:00.000Z',
      ids: [],
    })
  })

  it('at the cutoff every non-winner is due and the winner is kept', () => {
    const announced = parseAnnouncedAt('2027-03-06T12:00:00Z')
    const plan = planContestRetention(rows, announced, new Date('2027-06-06T12:00:00Z'))
    expect(plan).toEqual({
      due: true,
      cutoff: '2027-06-06T12:00:00.000Z',
      ids: [1, 3],
      keptWinners: 1,
    })
  })

  it('clamps to the last day of a shorter month', () => {
    expect(retentionCutoff(new Date('2027-11-30T00:00:00Z')).toISOString()).toBe(
      '2028-02-29T00:00:00.000Z',
    )
  })
})

describe('chunkIds (D1 100-parameter limit)', () => {
  it('splits ids into chunks of 50 so winner=null rows can be deleted safely', () => {
    expect(CONTEST_RETENTION_DELETE_CHUNK).toBe(50)
    const ids = Array.from({ length: 101 }, (_, i) => i + 1)
    const chunks = chunkIds(ids)
    expect(chunks).toHaveLength(3)
    expect(chunks[0]).toHaveLength(50)
    expect(chunks[1]).toHaveLength(50)
    expect(chunks[2]).toEqual([101])
    expect(chunks.flat()).toEqual(ids)
  })
})

describe('expired unverified entries (7 days, capped at close)', () => {
  it('deletes a pending row once its verifyExpiresAt has passed, and keeps a verified row', () => {
    const now = new Date('2027-02-10T10:00:00.000Z')
    const plan = planExpiredUnverified(
      [
        { id: 1, verifiedAt: null, verifyExpiresAt: '2027-02-10T10:00:00.000Z' },
        { id: 2, verifiedAt: null, verifyExpiresAt: '2027-02-11T10:00:00.000Z' },
        {
          id: 3,
          verifiedAt: '2027-02-02T10:00:00.000Z',
          verifyExpiresAt: '2027-02-09T10:00:00.000Z',
        },
      ],
      now,
    )
    expect(plan.ids).toEqual([1])
  })

  it('treats the entry close as the latest possible expiry when the stored date is missing', () => {
    const close = new Date('2027-04-12T15:00:00.000Z')
    const plan = planExpiredUnverified(
      [{ id: 8, verifiedAt: null, createdAt: '2027-04-11T15:00:00.000Z' }],
      close,
    )
    expect(plan.ids).toEqual([8])
  })

  it('keeps mailCapped unverified rows until the entry close, then lists them as due (same job)', () => {
    const rows = [
      { id: 1, verifiedAt: null, mailCapped: true, verifyExpiresAt: null, createdAt: '2027-02-01T10:00:00.000Z' },
      { id: 2, verifiedAt: null, mailCapped: false, verifyExpiresAt: '2027-02-08T10:00:00.000Z' },
      { id: 3, verifiedAt: null, verifyExpiresAt: '2027-02-08T10:00:00.000Z' },
      { id: 4, verifiedAt: '2027-02-02T10:00:00.000Z', mailCapped: true },
    ]
    const before = new Date('2027-03-01T10:00:00.000Z')
    expect(planExpiredUnverified(rows, before).ids).toEqual([2, 3])
    const justBefore = new Date(new Date(CONTEST_WINDOW.closesAt).getTime() - 1)
    expect(planExpiredUnverified(rows, justBefore).ids).toEqual([2, 3])
    const atClose = new Date(CONTEST_WINDOW.closesAt)
    expect(planExpiredUnverified(rows, atClose).ids).toEqual([1, 2, 3])
    expect(planExpiredUnverified(rows, new Date('2027-04-13T00:00:00.000Z')).ids).toEqual([1, 2, 3])
  })
})
