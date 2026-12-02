import type { PayloadHandler, PayloadRequest } from 'payload'

import { getRuntime } from '../lib/bindings'
import {
  CONTEST_BODY_MAX_BYTES,
  CONTEST_IP_HMAC_SECRET,
  contestIpHmacSecret,
  hashContestIp,
  isUniqueConstraintError,
} from '../lib/contestIp'
import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'

import { siteConfig } from '../site.config'
import {
  CONTEST_RATE_LIMIT,
  CONTEST_RATE_WINDOW_MS,
  CONTEST_WOERDEN_ENTRIES_FLAG,
  CONTEST_WOERDEN_KEY,
  contestFlagOn,
  contestWindowState,
  validateContestEntry,
} from '../lib/contestWoerden'
import { contestPath } from '../lib/contestSlugs'
import {
  contestConfirmHref,
  contestVerifyExpiresAt,
  contestEntryBlockFromPage,
  hashContestVerifyToken,
  isPendingEntry,
  newContestVerifyToken,
  renderVerifyEmail,
  verifyEmailCopyFromBlock,
} from '../lib/contestVerify'
import { asJsonObject } from '../lib/json'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

const ok = () => json({ ok: true })

/** cf-connecting-ip only (Security L2). No X-Forwarded-For fallback. */
function clientIp(req: PayloadRequest): string | undefined {
  const ip = req.headers.get('cf-connecting-ip')?.trim()
  return ip || undefined
}

async function readCappedJson(
  req: PayloadRequest,
): Promise<{ ok: true; value: unknown } | { ok: false; status: 413 | 400 }> {
  const length = Number(req.headers.get('content-length') ?? NaN)
  if (Number.isFinite(length) && length > CONTEST_BODY_MAX_BYTES) return { ok: false, status: 413 }
  if (typeof req.text === 'function') {
    try {
      const text = await req.text()
      if (text.length > CONTEST_BODY_MAX_BYTES) return { ok: false, status: 413 }
      return { ok: true, value: text === '' ? {} : (JSON.parse(text) as unknown) }
    } catch {
      return { ok: false, status: 400 }
    }
  }
  if (typeof req.json !== 'function') return { ok: true, value: {} }
  try {
    return { ok: true, value: await req.json() }
  } catch {
    return { ok: false, status: 400 }
  }
}

function logStoreError(req: PayloadRequest, err: unknown, kind: 'unique' | 'store'): void {
  req.payload.logger.error({
    msg:
      kind === 'unique'
        ? '[actie-inzending] duplicate kvk on insert'
        : '[actie-inzending] failed to store entry',
    err: err instanceof Error ? err.message : String(err),
  })
}

/**
 * POST /api/actie-inzending — self-entry for 'Ouderwetste website van Woerden'.
 *
 * - Closed (404 `closed`) unless RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is on
 *   (default off; Yaron's go).
 * - Outside the entry window (CONTEST_WINDOW): 403 `not_open` / `ended`.
 * - Missing CONTEST_IP_HMAC_SECRET: 503 `misconfigured` (fail closed, like #138).
 * - No `cf-connecting-ip`: 429 `rate_limited` (no XFF, no fail-open).
 * - Body over 16 KiB: 413 `too_large`, before parse.
 * - Turnstile via site-core `turnstile.protect`; honeypot `homepage`.
 * - Validation (Payload email rule) before any KvK lookup (Security M1).
 * - Rate limit: {@link CONTEST_RATE_LIMIT} per HMAC-IP (/64 for IPv6) per 24 h.
 * - One row per (actie, kvkNummer): unique index. A verified row owns the KvK.
 *   A pending row can be replaced. A race, a verified KvK, or a failed save
 *   is answered 200 `{ok:true}` so this is not a KvK oracle (M1 / M2).
 * - New or replaced pending rows get a hashed token (7 days, never past close) and a verification
 *   mail (payload.sendEmail / existing EMAIL binding). Mail failure still
 *   returns 200 `{ok:true}`. Internal notice to contact@rinsly.com is sent
 *   only when the entry is verified.
 * - Consent timestamps are the server clock.
 */
export const actieInzendingHandler: PayloadHandler = async (req: PayloadRequest) => {
  const { env, waitUntil } = await getRuntime()
  if (!contestFlagOn(CONTEST_WOERDEN_ENTRIES_FLAG, env)) {
    return json({ ok: false, error: 'closed' }, 404)
  }

  const windowState = contestWindowState(new Date())
  if (windowState === 'notYetOpen') return json({ ok: false, error: 'not_open' }, 403)
  if (windowState === 'closed') return json({ ok: false, error: 'ended' }, 403)

  const secret = contestIpHmacSecret(env)
  if (!secret) return json({ ok: false, error: 'misconfigured' }, 503)

  const ip = clientIp(req)
  if (!ip) return json({ ok: false, error: 'rate_limited' }, 429)

  const raw = await readCappedJson(req)
  if (!raw.ok) {
    return json({ ok: false, error: raw.status === 413 ? 'too_large' : 'invalid_body' }, raw.status)
  }
  const body = asJsonObject(raw.value)
  if (body === null) return json({ ok: false, error: 'invalid_body' }, 400)

  if (typeof body['homepage'] === 'string' && body['homepage'].trim() !== '') {
    return ok()
  }

  const result = validateContestEntry(body, new Date())
  if (!result.ok) return json({ ok: false, error: 'validation', fields: result.fields }, 422)
  const entry = result.entry

  const ipHash = await hashContestIp(ip, secret)
  try {
    const recent = await req.payload.count({
      collection: 'actie-inzendingen',
      where: {
        ipHash: { equals: ipHash },
        createdAt: { greater_than: new Date(Date.now() - CONTEST_RATE_WINDOW_MS).toISOString() },
      },
      overrideAccess: true,
    })
    if (recent.totalDocs >= CONTEST_RATE_LIMIT)
      return json({ ok: false, error: 'rate_limited' }, 429)

    waitUntil(clearExpiredIpHashes(req))

    const existing = await req.payload.find({
      collection: 'actie-inzendingen',
      where: {
        and: [
          { actie: { equals: CONTEST_WOERDEN_KEY } },
          { kvkNummer: { equals: entry.kvkNummer } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const current = existing.docs.at(0)
    // A verified row owns the KvK: identical 200, no change, no mail (M2).
    if (current && !isPendingEntry(current)) return ok()

    const token = newContestVerifyToken()
    const verifyTokenHash = await hashContestVerifyToken(token, secret)
    const verifyExpiresAt = contestVerifyExpiresAt(new Date()).toISOString()
    const data = {
      actie: CONTEST_WOERDEN_KEY,
      ...entry,
      winner: false,
      ipHash,
      verifiedAt: null,
      verifyTokenHash,
      verifyExpiresAt,
    }
    if (current) {
      await req.payload.update({
        collection: 'actie-inzendingen',
        id: current.id,
        data,
        overrideAccess: true,
      })
    } else {
      await req.payload.create({
        collection: 'actie-inzendingen',
        data,
        overrideAccess: true,
      })
    }

    const link = absoluteUrl(siteConfig, contestConfirmHref(entry.locale, token))
    let block = null
    try {
      const pages = await req.payload.find({
        collection: 'pages',
        where: { slug: { equals: 'prijsvraag' } },
        locale: entry.locale,
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      block = contestEntryBlockFromPage(pages.docs.at(0))
    } catch {
      block = null
    }
    const mail = renderVerifyEmail(verifyEmailCopyFromBlock(block), {
      link,
      privacyLink: absoluteUrl(siteConfig, contestPath('privacy', entry.locale)),
    })
    try {
      await req.payload.sendEmail({ to: entry.email, subject: mail.subject, text: mail.text })
    } catch (err) {
      req.payload.logger.error({
        msg: '[actie-inzending] verification mail failed',
        err: err instanceof Error ? err.message : String(err),
      })
    }
  } catch (err) {
    logStoreError(req, err, isUniqueConstraintError(err) ? 'unique' : 'store')
    // Same 200 {ok:true} as a known duplicate: never leak whether the KvK is new
    // (Security M1, Code Review unique-violation race).
    return ok()
  }

  return ok()
}

/** Null ipHash on rows older than the 24 h rate window (Security L1). */
async function clearExpiredIpHashes(req: PayloadRequest): Promise<void> {
  try {
    await req.payload.update({
      collection: 'actie-inzendingen',
      where: {
        and: [
          { ipHash: { exists: true } },
          { createdAt: { less_than: new Date(Date.now() - CONTEST_RATE_WINDOW_MS).toISOString() } },
        ],
      },
      data: { ipHash: null },
      overrideAccess: true,
    })
  } catch (err) {
    req.payload.logger.error({
      msg: '[actie-inzending] failed to expire ip hashes',
      err: err instanceof Error ? err.message : String(err),
    })
  }
}

export { hashContestIp, CONTEST_IP_HMAC_SECRET }
