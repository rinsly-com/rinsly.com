import type { Payload } from 'payload'

import {
  CONTEST_WOERDEN_KEY,
  contestConflictNoticeText,
  contestConflictSubject,
  contestMailSubject,
  contestNotificationText,
} from './contestWoerden'

export type VerifiedRow = {
  id: number | string
  bedrijfsnaam: string
  kvkNummer: string
  emailDomainMismatch?: boolean | null
}

/**
 * Internal notices to contact@ after a claim became verified, by link or by
 * hand (never awaited by the public endpoint): the usual one, plus a conflict
 * notice when another claim for the same KvK is already verified.
 */
export async function notifyContestVerified(payload: Payload, row: VerifiedRow): Promise<void> {
  const send = (subject: string, text: string) =>
    payload.sendEmail({ to: 'contact@rinsly.com', subject, text }).catch((err: unknown) => {
      payload.logger.error({
        msg: '[actie-inzending] notification mail failed',
        err: err instanceof Error ? err.message : String(err),
      })
    })
  await send(
    contestMailSubject(row.bedrijfsnaam),
    contestNotificationText({ bedrijfsnaam: row.bedrijfsnaam }),
  )
  try {
    // Only already-verified claims for this KvK: unverified junk claims cannot
    // push a verified one out of the window (Security round 6, NEW-M2). The row
    // itself is verified too, so one extra is asked for and self is dropped in
    // code (no `id not_equals`, which not every query layer supports): at most
    // 10 other ids. The total of all claims is read from a second one-row find.
    const found = await payload.find({
      collection: 'actie-inzendingen',
      where: {
        and: [
          { actie: { equals: CONTEST_WOERDEN_KEY } },
          { kvkNummer: { equals: row.kvkNummer } },
          { verifiedAt: { exists: true } },
        ],
      },
      limit: 11,
      depth: 0,
      overrideAccess: true,
    })
    const others = found.docs.filter((doc) => doc.id !== row.id).slice(0, 10)
    if (others.length === 0) return
    const claimCount = await payload.find({
      collection: 'actie-inzendingen',
      where: {
        and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { kvkNummer: { equals: row.kvkNummer } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    await send(
      contestConflictSubject(row.kvkNummer),
      contestConflictNoticeText({
        kvkNummer: row.kvkNummer,
        verifiedId: row.id,
        otherVerifiedIds: others.map((doc) => doc.id),
        claimCount: claimCount.totalDocs,
        emailDomainMismatch: Boolean(row.emailDomainMismatch),
      }),
    )
  } catch (err) {
    payload.logger.error({
      msg: '[actie-inzending] conflict check failed',
      err: err instanceof Error ? err.message : String(err),
    })
  }
}
