import type { PayloadHandler, PayloadRequest } from 'payload'

import { getRuntime } from '../lib/bindings'
import { contestTokenRequestAllowed } from '../lib/contestRateLimit'
import { contestIpHmacSecret } from '../lib/contestIp'
import { CONTEST_WOERDEN_KEY } from '../lib/contestWoerden'
import { contestDisplayValue, hashContestVerifyToken, isPendingEntry } from '../lib/contestVerify'
import { json, readToken } from './actieInzendingVerify'

/**
 * POST /api/actie-inzending/details — what a confirm link is about to confirm
 * (Security M-4). The static confirm page cannot know the entry data, and a
 * third party who knows an owner's KvK and address can refresh the owner's
 * pending claim with other data, so the owner must SEE the KvK number and the
 * website before pressing the button (since 13 Dec no business name or contact
 * name is collected).
 *
 * Token-bound and non-enumerable: the only input is the 256-bit mailed token;
 * a wrong, expired, replaced or unknown token gets the same
 * `{ok:true,result:'invalid'}`. The answer carries exactly two fields
 * (kvk, website), both already in the mail, and nothing else (no e-mail, id, flags). No
 * state changes; a mail scanner calling it learns nothing the mail doesn't say.
 * Confirmed rows answer `invalid` (their token hash is cleared on confirm, L-2).
 */
export const actieInzendingDetailsHandler: PayloadHandler = async (req: PayloadRequest) => {
  const { env } = await getRuntime()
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
  // A confirmed row never answers (Security L-2): the mailed link stops working
  // the moment it was used, so a forwarded or leaked mail reveals nothing later.
  if (!isPendingEntry(row)) return json({ ok: true, result: 'invalid' })
  const expiresAt = row.verifyExpiresAt ? Date.parse(row.verifyExpiresAt) : Number.NaN
  if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) return json({ ok: true, result: 'invalid' })
  return json({
    ok: true,
    result: 'ok',
    // Full values, without bidi/zero-width characters (M-5); the page renders them as text.
    entry: {
      kvk: contestDisplayValue(row.kvkNummer),
      website: contestDisplayValue(row.website),
    },
  })
}
