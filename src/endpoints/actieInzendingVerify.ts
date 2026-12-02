import type { PayloadHandler, PayloadRequest } from 'payload'

import { getRuntime } from '../lib/bindings'
import { CONTEST_BODY_MAX_BYTES, contestIpHmacSecret } from '../lib/contestIp'
import {
  CONTEST_WOERDEN_KEY,
  contestConflictNoticeText,
  contestConflictSubject,
  contestMailSubject,
  contestNotificationText,
} from '../lib/contestWoerden'
import { hashContestVerifyToken, isPendingEntry } from '../lib/contestVerify'
import { asJsonObject } from '../lib/json'

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

export async function readToken(req: PayloadRequest): Promise<string | null> {
  const length = Number(req.headers.get('content-length') ?? NaN)
  if (Number.isFinite(length) && length > CONTEST_BODY_MAX_BYTES) return null
  const type = req.headers.get('content-type') ?? ''
  try {
    if (type.includes('application/x-www-form-urlencoded') && typeof req.text === 'function') {
      const text = await req.text()
      if (text.length > CONTEST_BODY_MAX_BYTES) return null
      return new URLSearchParams(text).get('token')
    }
    if (typeof req.json === 'function') {
      const body = asJsonObject(await req.json())
      const token = body?.['token']
      return typeof token === 'string' ? token : null
    }
  } catch {
    return null
  }
  return null
}

/**
 * POST /api/actie-inzending/bevestigen — confirm a mailed token (M2).
 * GET of the public confirm page only shows a button; this POST does the work
 * so mail scanners cannot auto-verify. Idempotent: a second POST with the
 * same still-valid token returns the same generic `{ result: 'ok' }`.
 */
export const actieInzendingVerifyHandler: PayloadHandler = async (req: PayloadRequest) => {
  const { env, waitUntil } = await getRuntime()
  const secret = contestIpHmacSecret(env)
  if (!secret) return json({ ok: false, error: 'misconfigured' }, 503)

  const raw = (await readToken(req))?.trim() ?? ''
  if (!raw) return json({ ok: true, result: 'invalid' })

  const tokenHash = await hashContestVerifyToken(raw, secret)
  const found = await req.payload.find({
    collection: 'actie-inzendingen',
    where: {
      and: [{ actie: { equals: CONTEST_WOERDEN_KEY } }, { verifyTokenHash: { equals: tokenHash } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const row = found.docs.at(0)
  if (!row) return json({ ok: true, result: 'invalid' })

  const now = Date.now()
  const expiresAt = row.verifyExpiresAt ? Date.parse(row.verifyExpiresAt) : Number.NaN
  if (isPendingEntry(row) && (Number.isNaN(expiresAt) || expiresAt <= now)) {
    return json({ ok: true, result: 'invalid' })
  }
  if (!isPendingEntry(row)) return json({ ok: true, result: 'ok' })

  const verifiedAt = new Date(now).toISOString()
  // Conditional update (Security L-1a, CR 4771382772): only this row, still
  // pending, still holding THIS token hash and not expired. A replace or a
  // concurrent verify that got there first leaves 0 matching rows.
  let updated = 0
  try {
    const result = await req.payload.update({
      collection: 'actie-inzendingen',
      where: {
        and: [
          { id: { equals: row.id } },
          { verifiedAt: { exists: false } },
          { verifyTokenHash: { equals: tokenHash } },
          { verifyExpiresAt: { greater_than: new Date(now).toISOString() } },
        ],
      },
      data: { verifiedAt },
      overrideAccess: true,
    })
    updated = result.docs.length
  } catch (err) {
    req.payload.logger.error({
      msg: '[actie-inzending] failed to mark entry verified',
      err: err instanceof Error ? err.message : String(err),
    })
    return json({ ok: true, result: 'invalid' })
  }
  if (updated === 0) {
    // Lost a race: a concurrent verify of the same token (still ok) or a
    // replace (token hash gone: invalid).
    const again = await req.payload.find({
      collection: 'actie-inzendingen',
      where: {
        and: [
          { actie: { equals: CONTEST_WOERDEN_KEY } },
          { verifyTokenHash: { equals: tokenHash } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const current = again.docs.at(0)
    return json({ ok: true, result: current && !isPendingEntry(current) ? 'ok' : 'invalid' })
  }

  waitUntil(notifyVerified(req, row))
  return json({ ok: true, result: 'ok' })
}

type VerifiedRow = {
  id: number | string
  bedrijfsnaam: string
  kvkNummer: string
  emailDomainMismatch?: boolean | null
}

/** Internal notices (never awaited): the usual one, plus a conflict notice for a second claim. */
async function notifyVerified(req: PayloadRequest, row: VerifiedRow): Promise<void> {
  const send = (subject: string, text: string) =>
    req.payload.sendEmail({ to: 'contact@rinsly.com', subject, text }).catch((err: unknown) => {
      req.payload.logger.error({
        msg: '[actie-inzending] notification mail failed',
        err: err instanceof Error ? err.message : String(err),
      })
    })
  await send(
    contestMailSubject(row.bedrijfsnaam),
    contestNotificationText({ bedrijfsnaam: row.bedrijfsnaam }),
  )
  try {
    const claims = await req.payload.find({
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
    req.payload.logger.error({
      msg: '[actie-inzending] conflict check failed',
      err: err instanceof Error ? err.message : String(err),
    })
  }
}
