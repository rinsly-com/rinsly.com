import type { PayloadHandler, PayloadRequest } from 'payload'
import { z } from 'zod'

import { b2bFromSubmission } from '../lib/b2bConfirmation'
import { appendCallbackNote, CALLBACK_WINDOWS, formatCallbackNote } from '../lib/callbackRequest'
import { isKvkFlagOn } from '../lib/kvkFlagValue'
import { getRuntime } from '../lib/bindings'
import { readServerEnv } from '../lib/env'
import { emailConsentFromSubmission } from '../lib/emailConsent'
import { asJsonObject, asText, readRequestJson } from '../lib/json'
import { offerteFieldsTooLong, offerteMailSubject, offerteNotificationText } from '../lib/submissionLimits'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Pricelist v2 (9 Dec 2026): `onepager` added.
const SUBSCRIPTIONS = ['onepager', 'care', 'partner', 'opmaat', 'onbekend'] as const
/**
 * Hotfix (Yaron, 9 Dec 2026 13:52): the prod static /nl/contact built at 1ef0ae7 (3 Dec)
 * still offers Managed and posts `beheerd`, which pricelist v2 stopped accepting (#157), so
 * those quote requests got 422. Accept it again as a legacy value and store it as `beheerd`
 * (Code Review suggestion 4856984863): the Offertes admin already has the option
 * "Managed (vervallen)", and the column is plain text, so no migration is needed. The admin
 * row and the contact@ mail then show the stored value `beheerd`. The other values the 1ef0ae7
 * form sends (`care`, `partner`, `opmaat`, `onbekend`) are still accepted unchanged. The new
 * form does not offer Managed.
 * TODO: remove this shim once prod static is rebuilt with the v2 form.
 */
const LEGACY_SUBSCRIPTIONS = ['beheerd'] as const
const ADDITIONS = ['localization', 'email', 'design', 'seo', 'content', 'other'] as const

const text = z.unknown().optional().transform((value) => asText(value))
const addition = z.enum(ADDITIONS)
const subscription = z.enum([...SUBSCRIPTIONS, ...LEGACY_SUBSCRIPTIONS])
const callbackWindow = z.enum(CALLBACK_WINDOWS)

const offerteSchema = z.object({
  website: z.unknown().optional(),
  bedrijf: text,
  naam: text,
  email: text,
  subscription: text,
  additionsOther: text,
  bericht: text,
  callbackRequested: z.unknown().optional().transform((value) => value === true),
  callbackPhone: text,
  callbackWindow: z.unknown().optional().transform((value) => {
    const parsed = callbackWindow.safeParse(value)
    return parsed.success ? parsed.data : 'any'
  }),
  additions: z.unknown().optional().transform((value) => {
    if (!Array.isArray(value)) return []
    return value.flatMap((item) => {
      const parsed = addition.safeParse(String(item))
      return parsed.success ? [parsed.data] : []
    })
  }),
})

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function kvkCollectionFlagFrom(env: unknown): string | undefined {
  if (typeof env !== 'object' || env === null) return undefined
  const raw = (env as Record<string, unknown>).RINSLY_KVK_COLLECTION_ENABLED
  return typeof raw === 'string' ? raw : undefined
}

/**
 * Public quote-request submission from the contact wizard. Stores a row in
 * `offertes` (overrideAccess, since the collection's create is closed). Includes
 * a honeypot field (`website`) — when filled we pretend success without storing.
 */
export const offerteHandler: PayloadHandler = async (req: PayloadRequest) => {
  const raw = await readRequestJson(req)
  if (!raw.ok) return json({ ok: false, error: 'invalid_body' }, 400)
  const rawObject = asJsonObject(raw.value)
  if (rawObject === null) return json({ ok: false, error: 'invalid_body' }, 400)
  const parsed = offerteSchema.safeParse(rawObject)
  if (!parsed.success) return json({ ok: false, error: 'invalid_body' }, 400)
  const body = parsed.data

  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return json({ ok: true })
  }

  const { bedrijf, naam, email, additionsOther, bericht, additions, callbackRequested, callbackPhone, callbackWindow: preferredWindow } = body
  if (offerteFieldsTooLong({ bedrijf, naam, email, bericht, additionsOther, callbackPhone })) {
    return json({ ok: false, error: 'validation' }, 422)
  }
  const legacy = (LEGACY_SUBSCRIPTIONS as readonly unknown[]).includes(body.subscription)
  const chosen = subscription.safeParse(body.subscription)
  const runtime = await getRuntime()
  const collectKvk = isKvkFlagOn(
    kvkCollectionFlagFrom(runtime.env) ?? readServerEnv().RINSLY_KVK_COLLECTION_ENABLED ?? '',
  )
  const b2b = b2bFromSubmission(rawObject, new Date(), { collectKvk })
  if (!bedrijf || !naam || !EMAIL_RE.test(email) || !chosen.success) {
    return json({ ok: false, error: 'validation' }, 422)
  }
  if (b2b === null) {
    return json({ ok: false, error: 'b2b' }, 422)
  }

  if (legacy) {
    // After every validation (Security I1 on #160), so a request that ends in 422 is not
    // logged as accepted. Only the plan value and the Cloudflare ray id, never personal data.
    const ray = req.headers.get('cf-ray')
    console.warn(
      `[offerte] legacy subscription "${body.subscription}" accepted and stored as sent${ray ? ` (cf-ray ${ray})` : ''}`,
    )
  }

  // Server clock and the locale constant. Client consentAt / consentText are ignored.
  const consent = emailConsentFromSubmission(rawObject)
  const callbackNote = formatCallbackNote({
    requested: callbackRequested,
    phone: callbackPhone,
    window: preferredWindow,
  })
  const storedBericht = appendCallbackNote(bericht, callbackNote)
  try {
    await req.payload.create({
      collection: 'offertes',
      data: {
        bedrijf,
        naam,
        email,
        subscription: chosen.data,
        additions,
        ...(additions.includes('other') && additionsOther ? { additionsOther } : {}),
        ...(storedBericht ? { bericht: storedBericht } : {}),
        ...consent,
        ...b2b,
      },
      overrideAccess: true,
    })
  } catch (err) {
    req.payload.logger.error({
      msg: '[offerte] failed to store submission',
      err: err instanceof Error ? err.message : String(err),
    })
    return json({ ok: false, error: 'server' }, 500)
  }

  // Notify sales in the background; a mail failure never breaks the submission.
  const { waitUntil } = runtime
  waitUntil(
    req.payload
      .sendEmail({
        to: 'contact@rinsly.com',
        subject: offerteMailSubject(bedrijf),
        text: offerteNotificationText({
          bedrijf,
          naam,
          email,
          subscription: chosen.data,
          bericht: storedBericht,
          consent,
          ...(b2b.kvkNummer !== undefined ? { kvkNummer: b2b.kvkNummer } : {}),
        }),
      })
      .catch((err: unknown) => {
        req.payload.logger.error({
          msg: '[offerte] notification mail failed',
          err: err instanceof Error ? err.message : String(err),
        })
      }),
  )

  return json({ ok: true })
}
