import { describe, expect, it } from 'vitest'

import {
  parseAnnouncedAt,
  planContestRetention,
  retentionCutoff,
} from '../../src/lib/contestRetention'

const rows = [
  { id: 1, winner: false },
  { id: 2, winner: true },
  { id: 3, winner: null },
]

describe('D7 retention: 3 months after the announcement, winners kept', () => {
  it('nothing is due without an announcement date (not decided yet)', () => {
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
