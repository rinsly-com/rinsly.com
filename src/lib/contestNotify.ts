import type { Payload } from 'payload'

import {
  CONTEST_WOERDEN_KEY,
  contestConflictNoticeText,
  contestConflictSubject,
  contestMailSubject,
  contestNotificationText,
} from './contestWoerden'
import { isPendingEntry } from './contestVerify'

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
    const claims = await payload.find({
      collection: 'actie-inzendingen',
      where: {
        and: [
          { actie: { equals: CONTEST_WOERDEN_KEY } },
          { kvkNummer: { equals: row.kvkNummer } },
        ],
      },
      limit: 50,
      depth: 0,
      overrideAccess: true,
    })
    const otherVerified = claims.docs.filter((doc) => doc.id !== row.id && !isPendingEntry(doc))
    if (otherVerified.length === 0) return
    await send(
      contestConflictSubject(row.kvkNummer),
      contestConflictNoticeText({
        kvkNummer: row.kvkNummer,
        verifiedId: row.id,
        otherVerifiedIds: otherVerified.map((doc) => doc.id),
        claimCount: claims.totalDocs,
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
