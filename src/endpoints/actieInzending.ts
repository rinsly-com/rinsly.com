import type { PayloadHandler, PayloadRequest, Where } from 'payload'

import { getRuntime } from '../lib/bindings'
import {
  CONTEST_BODY_MAX_BYTES,
  CONTEST_IP_HMAC_SECRET,
  contestIpHmacSecret,
  hashContestIp,
  hashContestRecipient,
  isUniqueConstraintError,
} from '../lib/contestIp'
import { emailDomainMismatch } from '../lib/contestEmailDomain'
import { purgeExpiredAttempts, purgeExpiredPending } from '../lib/contestPurge'
import { absoluteUrl } from '@rinsly-com/site-core/lib/siteUrl'

import { siteConfig } from '../site.config'
import {
  CONTEST_MAIL_CAP_PER_IP_RECIPIENT,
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
 *   rule, M1), then one `create` of a submit-log row and one `count` of this
 *   IP's submits in 24 h up to that row (429 over {@link CONTEST_RATE_LIMIT}).
 * Everything else — KvK lookup, pending create/replace, token, page copy and
 * the verification mail — runs in `waitUntil`, so the answer's timing says
 * nothing about whether the KvK is new, pending, verified or capped.
 * The answer is always 200 `{ok:true}`.
 *
 * - Closed (404 `closed`) unless RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is on.
 * - Outside CONTEST_WINDOW: 403 `not_open` / `ended`.
 * - Missing CONTEST_IP_HMAC_SECRET: 503 (fail closed). No CF IP: 429.
 * - Body over 16 KiB: 413. Turnstile via site-core `turnstile.protect`; honeypot.
 * - Caps are reserve-first (Security M-1): the submit-log row is inserted, then
 *   counted including itself by id order, so parallel submits cannot all pass.
 *   {@link CONTEST_RATE_LIMIT} submits per IP per 24 h (429); mails: at most
 *   {@link CONTEST_MAIL_CAP_PER_IP_RECIPIENT} per (IP, address) and
 *   {@link CONTEST_MAIL_CAP_PER_RECIPIENT} per address overall. Over a mail cap
 *   the claim is STILL stored (M-2: nobody can lock the owner out by mailing
 *   their address), only the mail is skipped, and the row gets `mailCapped`.
 *   The answer is the same 200 {ok:true}. A slot counts only after a send (L-2).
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
  const recipientHash = await hashContestRecipient(entry.email, secret)
  let attemptId: number | string | undefined
  try {
    // Reserve first, then count including our own row (Security M-1): the row
    // with the k-th id sees at least the k-1 rows before it, so under parallel
    // submits at most CONTEST_RATE_LIMIT of them get past this point.
    const attempt = await req.payload.create({
      collection: 'actie-inzending-pogingen',
      data: { actie: CONTEST_WOERDEN_KEY, ipHash, recipientHash, mailReserved: true, mailSent: false },
      overrideAccess: true,
    })
    attemptId = attempt.id
    const rank = await req.payload.count({
      collection: 'actie-inzending-pogingen',
      where: {
        and: [
          { ipHash: { equals: ipHash } },
          { createdAt: { greater_than: windowStart() } },
          { id: { less_than_equal: attempt.id } },
        ],
      },
      overrideAccess: true,
    })
    if (rank.totalDocs > CONTEST_RATE_LIMIT) {
      await releaseAttempt(req, attempt.id, 'delete')
      return json({ ok: false, error: 'rate_limited' }, 429)
    }
  } catch (err) {
    logStoreError(req, err, 'store')
    return ok()
  }

  waitUntil(processEntry(req, { entry, secret, attemptId, ipHash, recipientHash }))
  return ok()
}

function windowStart(): string {
  return new Date(Date.now() - CONTEST_RATE_WINDOW_MS).toISOString()
}

/** Give a mail slot back (capped, nothing to send, or the send failed) or drop the row (429). Never throws. */
async function releaseAttempt(
  req: PayloadRequest,
  id: number | string | undefined,
  how: 'release' | 'delete' = 'release',
): Promise<void> {
  if (id === undefined) return
  try {
    if (how === 'delete') {
      await req.payload.delete({ collection: 'actie-inzending-pogingen', id, overrideAccess: true })
    } else {
      await req.payload.update({
        collection: 'actie-inzending-pogingen',
        id,
        data: { mailReserved: false },
        overrideAccess: true,
      })
    }
  } catch (err) {
    req.payload.logger.error({
      msg: '[actie-inzending] could not release a submit-log row',
      err: err instanceof Error ? err.message : String(err),
    })
  }
}

type ValidEntry = Extract<ReturnType<typeof validateContestEntry>, { ok: true }>['entry']

/**
 * Deferred work (waitUntil). Never throws; every failure is logged only.
 *
 * Mail slots (Security M-1, M-2, L-2): the submit-log row was inserted with
 * `mailReserved: true` before anything was counted. The slot is ranked by id
 * among the reserved rows of the same (IP, recipient) and of the same
 * recipient, so parallel submits cannot all pass. A capped claim is STILL
 * STORED (the real owner is never locked out); only the mail is skipped and
 * the row gets `mailCapped` for the jury. The slot stays used only if the mail
 * was actually sent: a failed send gives it back.
 */
async function processEntry(
  req: PayloadRequest,
  input: {
    entry: ValidEntry
    secret: string
    attemptId: number | string | undefined
    ipHash: string
    recipientHash: string
  },
): Promise<void> {
  const { entry, secret, attemptId, ipHash, recipientHash } = input
  try {
    let capped = false
    if (attemptId !== undefined) {
      const rank = (who: Where) =>
        req.payload.count({
          collection: 'actie-inzending-pogingen',
          where: {
            and: [
              who,
              { mailReserved: { equals: true } },
              { createdAt: { greater_than: windowStart() } },
              { id: { less_than_equal: attemptId } },
            ],
          },
          overrideAccess: true,
        })
      const [perIpRecipient, perRecipient] = await Promise.all([
        rank({ and: [{ ipHash: { equals: ipHash } }, { recipientHash: { equals: recipientHash } }] }),
        rank({ recipientHash: { equals: recipientHash } }),
      ])
      capped =
        perIpRecipient.totalDocs > CONTEST_MAIL_CAP_PER_IP_RECIPIENT ||
        perRecipient.totalDocs > CONTEST_MAIL_CAP_PER_RECIPIENT
    }
    const sent = await storeAndMail(req, { entry, secret, attemptId, capped })
    if (!sent) await releaseAttempt(req, attemptId)
  } catch (err) {
    await releaseAttempt(req, attemptId)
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

/** Store the claim (always) and send the mail unless capped. Resolves true only when a mail was sent. */
async function storeAndMail(
  req: PayloadRequest,
  input: {
    entry: ValidEntry
    secret: string
    attemptId: number | string | undefined
    capped: boolean
  },
): Promise<boolean> {
  const { entry, secret, attemptId, capped } = input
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
  if (own && !isPendingEntry(own)) return false

  const base = {
    actie: CONTEST_WOERDEN_KEY,
    ...entry,
    emailDomainMismatch: emailDomainMismatch(entry.email, entry.website),
    winner: false,
    verifiedAt: null,
    verifyExpiresAt: contestVerifyExpiresAt(new Date()).toISOString(),
  }
  const pendingOnly = (id: number | string): Where => ({
    and: [{ id: { equals: id } }, { verifiedAt: { exists: false } }],
  })

  if (capped) {
    // Over a mail cap: the claim is stored (or flagged) but no mail goes out, so
    // no new token is minted and an earlier pending link keeps working.
    if (own) {
      await req.payload.update({
        collection: 'actie-inzendingen',
        where: pendingOnly(own.id),
        data: { mailCapped: true },
        overrideAccess: true,
      })
    } else {
      await req.payload.create({
        collection: 'actie-inzendingen',
        data: { ...base, verifyTokenHash: null, mailCapped: true },
        overrideAccess: true,
      })
    }
    return false
  }

  const token = newContestVerifyToken()
  const data = { ...base, verifyTokenHash: await hashContestVerifyToken(token, secret), mailCapped: false }
  let rowId: number | string
  if (own) {
    // Conditional refresh of its own pending row: nobody verified in between (L-1b).
    const replaced = await req.payload.update({
      collection: 'actie-inzendingen',
      where: pendingOnly(own.id),
      data,
      overrideAccess: true,
    })
    if (replaced.docs.length === 0) return false
    rowId = own.id
  } else {
    rowId = (await req.payload.create({ collection: 'actie-inzendingen', data, overrideAccess: true })).id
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
    // The slot goes back (L-2) and the jury sees that no mail went out.
    try {
      await req.payload.update({
        collection: 'actie-inzendingen',
        where: pendingOnly(rowId),
        data: { mailCapped: true },
        overrideAccess: true,
      })
    } catch {
      /* logged by the caller's housekeeping path; nothing more to do */
    }
    return false
  }
  // Counted toward the caps only after a successful send (L-2).
  if (attemptId !== undefined) {
    await req.payload.update({
      collection: 'actie-inzending-pogingen',
      id: attemptId,
      data: { mailSent: true },
      overrideAccess: true,
    })
  }
  return true
}

export { hashContestIp, CONTEST_IP_HMAC_SECRET }
