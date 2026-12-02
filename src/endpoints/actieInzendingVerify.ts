import type { PayloadHandler, PayloadRequest } from 'payload'

import { getRuntime } from '../lib/bindings'
import { CONTEST_BODY_MAX_BYTES, contestIpHmacSecret } from '../lib/contestIp'
import {
  CONTEST_WOERDEN_KEY,
  contestMailSubject,
  contestNotificationText,
} from '../lib/contestWoerden'
import { hashContestVerifyToken, isPendingEntry } from '../lib/contestVerify'
import { asJsonObject } from '../lib/json'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

async function readToken(req: PayloadRequest): Promise<string | null> {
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
  try {
    await req.payload.update({
      collection: 'actie-inzendingen',
      id: row.id,
      data: { verifiedAt },
      overrideAccess: true,
    })
  } catch (err) {
    req.payload.logger.error({
      msg: '[actie-inzending] failed to mark entry verified',
      err: err instanceof Error ? err.message : String(err),
    })
    return json({ ok: true, result: 'invalid' })
  }

  waitUntil(
    req.payload
      .sendEmail({
        to: 'contact@rinsly.com',
        subject: contestMailSubject(row.bedrijfsnaam),
        text: contestNotificationText({ bedrijfsnaam: row.bedrijfsnaam }),
      })
      .catch((err: unknown) => {
        req.payload.logger.error({
          msg: '[actie-inzending] notification mail failed',
          err: err instanceof Error ? err.message : String(err),
        })
      }),
  )
  return json({ ok: true, result: 'ok' })
}
