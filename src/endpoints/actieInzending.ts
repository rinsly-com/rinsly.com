import type { PayloadHandler, PayloadRequest } from 'payload'

import { getRuntime } from '../lib/bindings'
import {
  CONTEST_RATE_LIMIT,
  CONTEST_RATE_WINDOW_MS,
  CONTEST_WOERDEN_ENTRIES_FLAG,
  CONTEST_WOERDEN_KEY,
  contestFlagOn,
  contestMailSubject,
  contestNotificationText,
  contestWindowState,
  validateContestEntry,
} from '../lib/contestWoerden'
import { asJsonObject, readRequestJson } from '../lib/json'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

function clientIp(req: PayloadRequest): string | undefined {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]
  const ip = req.headers.get('cf-connecting-ip') || forwarded
  return ip?.trim() || undefined
}

/** Truncated SHA-256 with a per-feature prefix, same shape as /api/check-run. */
export async function hashContestIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`rinsly-actie:${ip}`),
  )
  return [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * POST /api/actie-inzending — self-entry for 'Ouderwetste website van Woerden'.
 *
 * - Closed (404 `closed`) unless RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is on
 *   (default off; Yaron's go).
 * - Outside the entry window (CONTEST_WINDOW, 12 Jan 2027 09:00 CET up to
 *   12 Apr 2027 17:00 CEST): 403 `not_open` before, 403 `ended` from the
 *   close instant on. Server clock only.
 * - Turnstile via the site-core `turnstile.protect` list; honeypot `homepage`
 *   (filled → fake success, nothing stored).
 * - Server-side validation (lib/contestWoerden), 422 with the failing field
 *   names only (never their values).
 * - Rate limit: {@link CONTEST_RATE_LIMIT} entries per IP hash per 24 h (429).
 * - One entry per business (plan §2): a repeat KvK number is answered like a
 *   success and not stored, so the endpoint does not reveal who entered.
 * - Consent timestamps are the server clock. Nothing is mailed to the entrant
 *   or anyone else outside Rinsly.
 */
export const actieInzendingHandler: PayloadHandler = async (req: PayloadRequest) => {
  const { env, waitUntil } = await getRuntime()
  if (!contestFlagOn(CONTEST_WOERDEN_ENTRIES_FLAG, env)) {
    return json({ ok: false, error: 'closed' }, 404)
  }

  // Entry window, server clock (lib/contestSlugs CONTEST_WINDOW).
  const windowState = contestWindowState(new Date())
  if (windowState === 'notYetOpen') return json({ ok: false, error: 'not_open' }, 403)
  if (windowState === 'closed') return json({ ok: false, error: 'ended' }, 403)

  const raw = await readRequestJson(req)
  if (!raw.ok) return json({ ok: false, error: 'invalid_body' }, 400)
  const body = asJsonObject(raw.value)
  if (body === null) return json({ ok: false, error: 'invalid_body' }, 400)

  if (typeof body['homepage'] === 'string' && body['homepage'].trim() !== '') {
    return json({ ok: true })
  }

  const result = validateContestEntry(body, new Date())
  if (!result.ok) return json({ ok: false, error: 'validation', fields: result.fields }, 422)
  const entry = result.entry

  const ip = clientIp(req)
  const ipHash = ip ? await hashContestIp(ip) : undefined
  try {
    if (ipHash && !req.user) {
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
    }

    const existing = await req.payload.count({
      collection: 'actie-inzendingen',
      where: { actie: { equals: CONTEST_WOERDEN_KEY }, kvkNummer: { equals: entry.kvkNummer } },
      overrideAccess: true,
    })
    if (existing.totalDocs > 0) return json({ ok: true })

    await req.payload.create({
      collection: 'actie-inzendingen',
      data: { actie: CONTEST_WOERDEN_KEY, ...entry, winner: false, ...(ipHash ? { ipHash } : {}) },
      overrideAccess: true,
    })
  } catch (err) {
    req.payload.logger.error({
      msg: '[actie-inzending] failed to store entry',
      err: err instanceof Error ? err.message : String(err),
    })
    return json({ ok: false, error: 'server' }, 500)
  }

  waitUntil(
    req.payload
      .sendEmail({
        to: 'contact@rinsly.com',
        subject: contestMailSubject(entry.bedrijfsnaam),
        text: contestNotificationText(entry),
      })
      .catch((err: unknown) => {
        req.payload.logger.error({
          msg: '[actie-inzending] notification mail failed',
          err: err instanceof Error ? err.message : String(err),
        })
      }),
  )

  return json({ ok: true })
}
