import type { PayloadHandler, PayloadRequest, Where } from 'payload'

import { getRuntime } from '../lib/bindings'
import {
  CONTEST_BODY_MAX_BYTES,
  CONTEST_IP_HMAC_SECRET,
  contestIpHmacSecret,
  hashContestIp,
  hashContestKvk,
  hashContestRecipient,
  isUniqueConstraintError,
} from '../lib/contestIp'
import { emailDomainMismatch } from '../lib/contestEmailDomain'
import { purgeExpiredAttempts, purgeExpiredPending } from '../lib/contestPurge'
import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'

import { siteConfig } from '../site.config'
import {
  CONTEST_MAIL_CAP_PER_KVK,
  CONTEST_MAIL_CAP_PER_RECIPIENT,
  CONTEST_RATE_LIMIT,
  CONTEST_RATE_WINDOW_MS,
  CONTEST_WOERDEN_ENTRIES_FLAG,
  CONTEST_WOERDEN_KEY,
  contestFlagOn,
  contestWindowState,
  validateContestEntry,
} from '../lib/contestWoerden'
import { CONTEST_PAGES, contestPath } from '../lib/contestSlugs'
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
 * Awaited before the response (identical on EVERY path, Security M-C):
 *   flag + window + secret + CF IP checks, body cap, validation (Payload email
 *   rule, M1), then `count` of this IP's submits in 24 h (429 over
 *   {@link CONTEST_RATE_LIMIT}) and one `create` of a submit-log row.
 * Everything else — KvK lookup, pending create/replace, token, page copy and
 * the verification mail — runs in `waitUntil`, so the answer's timing says
 * nothing about whether the KvK is new, pending, verified or capped.
 * The answer is always 200 `{ok:true}`.
 *
 * - Closed (404 `closed`) unless RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is on.
 * - Outside CONTEST_WINDOW: 403 `not_open` / `ended`.
 * - Missing CONTEST_IP_HMAC_SECRET: 503 (fail closed). No CF IP: 429.
 * - Body over 16 KiB: 413. Turnstile via site-core `turnstile.protect`; honeypot.
 * - Send caps (Security M-A, CR 4771382784): at most
 *   {@link CONTEST_MAIL_CAP_PER_RECIPIENT} verification mails per recipient and
 *   {@link CONTEST_MAIL_CAP_PER_KVK} per KvK in 24 h, counted from submit-log
 *   rows with `mailed`. Over a cap: same 200, nothing stored, no mail.
 * - One row per claim, keyed (actie, kvkNummer, email) (Yaron 16:02, "M3 flag
 *   email-domain mismatch"). A different address for the same KvK is stored as
 *   its own row; nobody's pending or verified claim is overwritten. The same
 *   address refreshes its own pending row with a conditional update
 *   (`verifiedAt` still empty). `emailDomainMismatch` is computed here.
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
  const kvkHash = await hashContestKvk(entry.kvkNummer, secret)
  const recipientHash = await hashContestRecipient(entry.email, secret)
  let attemptId: number | string | undefined
  try {
    const recent = await req.payload.count({
      collection: 'actie-inzending-pogingen',
      where: {
        and: [
          { ipHash: { equals: ipHash } },
          { createdAt: { greater_than: windowStart() } },
        ],
      },
      overrideAccess: true,
    })
    if (recent.totalDocs >= CONTEST_RATE_LIMIT) {
      return json({ ok: false, error: 'rate_limited' }, 429)
    }
    const attempt = await req.payload.create({
      collection: 'actie-inzending-pogingen',
      data: { actie: CONTEST_WOERDEN_KEY, ipHash, kvkHash, recipientHash, mailed: false },
      overrideAccess: true,
    })
    attemptId = attempt.id
  } catch (err) {
    logStoreError(req, err, 'store')
    return ok()
  }

  waitUntil(processEntry(req, { entry, secret, attemptId, kvkHash, recipientHash }))
  return ok()
}

function windowStart(): string {
  return new Date(Date.now() - CONTEST_RATE_WINDOW_MS).toISOString()
}

type ValidEntry = Extract<ReturnType<typeof validateContestEntry>, { ok: true }>['entry']

/** Deferred work (waitUntil). Never throws; every failure is logged only. */
async function processEntry(
  req: PayloadRequest,
  input: {
    entry: ValidEntry
    secret: string
    attemptId: number | string | undefined
    kvkHash: string
    recipientHash: string
  },
): Promise<void> {
  const { entry, secret, attemptId, kvkHash, recipientHash } = input
  try {
    const mailed = (hash: Where) =>
      req.payload.count({
        collection: 'actie-inzending-pogingen',
        where: {
          and: [
            hash,
            { mailed: { equals: true } },
            { createdAt: { greater_than: windowStart() } },
          ],
        },
        overrideAccess: true,
      })
    const [perKvk, perRecipient] = await Promise.all([
      mailed({ kvkHash: { equals: kvkHash } }),
      mailed({ recipientHash: { equals: recipientHash } }),
    ])
    const capped =
      perKvk.totalDocs >= CONTEST_MAIL_CAP_PER_KVK ||
      perRecipient.totalDocs >= CONTEST_MAIL_CAP_PER_RECIPIENT

    if (!capped) await storeAndMail(req, { entry, secret, attemptId })
  } catch (err) {
    logStoreError(req, err, isUniqueConstraintError(err) ? 'unique' : 'store')
  }
  // Housekeeping, bounded: expired unverified rows and old submit-log rows.
  try {
    const now = new Date()
    await purgeExpiredPending(req.payload, now)
    await purgeExpiredAttempts(req.payload, now)
  } catch (err) {
    req.payload.logger.error({
      msg: '[actie-inzending] housekeeping failed',
      err: err instanceof Error ? err.message : String(err),
    })
  }
}

async function storeAndMail(
  req: PayloadRequest,
  input: { entry: ValidEntry; secret: string; attemptId: number | string | undefined },
): Promise<void> {
  const { entry, secret, attemptId } = input
  // Every claim for a KvK is its own row, keyed by (actie, kvkNummer, email):
  // only the same address can refresh its own pending row (Yaron, M3).
  const existing = await req.payload.find({
    collection: 'actie-inzendingen',
    where: {
      and: [
        { actie: { equals: CONTEST_WOERDEN_KEY } },
        { kvkNummer: { equals: entry.kvkNummer } },
        { email: { equals: entry.email } },
      ],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const own = existing.docs.at(0)
  // The same address already confirmed this claim: nothing to do, no mail.
  if (own && !isPendingEntry(own)) return

  const token = newContestVerifyToken()
  const verifyTokenHash = await hashContestVerifyToken(token, secret)
  const data = {
    actie: CONTEST_WOERDEN_KEY,
    ...entry,
    emailDomainMismatch: emailDomainMismatch(entry.email, entry.website),
    winner: false,
    verifiedAt: null,
    verifyTokenHash,
    verifyExpiresAt: contestVerifyExpiresAt(new Date()).toISOString(),
  }
  if (own) {
    // Conditional refresh of its own pending row: nobody verified in between (L-1b).
    const replaced = await req.payload.update({
      collection: 'actie-inzendingen',
      where: { and: [{ id: { equals: own.id } }, { verifiedAt: { exists: false } }] },
      data,
      overrideAccess: true,
    })
    if (replaced.docs.length === 0) return
  } else {
    await req.payload.create({ collection: 'actie-inzendingen', data, overrideAccess: true })
  }

  if (attemptId !== undefined) {
    await req.payload.update({
      collection: 'actie-inzending-pogingen',
      id: attemptId,
      data: { mailed: true },
      overrideAccess: true,
    })
  }

  let block = null
  try {
    const pages = await req.payload.find({
      collection: 'pages',
      where: { slug: { equals: CONTEST_PAGES.landing.cmsSlug } },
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
    link: absoluteUrl(siteConfig, contestConfirmHref(entry.locale, token)),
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
}

export { hashContestIp, CONTEST_IP_HMAC_SECRET }
