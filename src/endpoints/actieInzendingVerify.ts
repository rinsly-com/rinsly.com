import type { PayloadHandler, PayloadRequest } from 'payload'

import { getRuntime } from '../lib/bindings'
import { contestTokenRequestAllowed } from '../lib/contestRateLimit'
import { CONTEST_BODY_MAX_BYTES, contestIpHmacSecret } from '../lib/contestIp'
import { CONTEST_WOERDEN_KEY } from '../lib/contestWoerden'
import { notifyContestVerified } from '../lib/contestNotify'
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
 * so mail scanners cannot auto-verify. The token is single-use (L-2): the confirm
 * clears its hash, so a second POST or a later /details gets `invalid`.
 */
export const actieInzendingVerifyHandler: PayloadHandler = async (req: PayloadRequest) => {
  const { env, waitUntil } = await getRuntime()
  const secret = contestIpHmacSecret(env)
  if (!secret) return json({ ok: false, error: 'misconfigured' }, 503)

  if (!(await contestTokenRequestAllowed(req, env, secret))) {
    return json({ ok: false, error: 'rate_limited' }, 429)
  }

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
  // A confirmed row has no token any more (L-2); one that still has is treated the same.
  if (!isPendingEntry(row)) return json({ ok: true, result: 'invalid' })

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
      // The token dies with the confirm (Security L-2): the mailed link stops working.
      data: { verifiedAt, verifyTokenHash: null },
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
    // Lost a race: a concurrent verify of the same token or a replace. Either
    // way the token hash is gone by now, so the answer is `invalid` (the
    // winner's own response carries the `ok`).
    return json({ ok: true, result: 'invalid' })
  }

  waitUntil(notifyContestVerified(req.payload, row))
  return json({ ok: true, result: 'ok' })
}
