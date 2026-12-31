import type { PayloadRequest } from 'payload'
import { z } from 'zod'

import { hashContestIp } from './contestIp'

type BindingName =
  | 'RINSLY_CONTEST_SUBMIT_RATE_LIMITER'
  | 'RINSLY_CONTEST_RECIPIENT_RATE_LIMITER'
  | 'RINSLY_CONTEST_TOKEN_RATE_LIMITER'

const resultSchema = z.object({ success: z.boolean() })

function readBinding(env: unknown, name: BindingName): unknown {
  if (typeof env !== 'object' || env === null) return undefined
  const binding: unknown = Reflect.get(env, name)
  return binding
}

async function withinLimit(
  req: PayloadRequest,
  env: unknown,
  name: BindingName,
  key: string,
): Promise<boolean> {
  const binding = readBinding(env, name)
  if (binding === undefined) return true
  try {
    const limit: unknown =
      typeof binding === 'object' && binding !== null ? Reflect.get(binding, 'limit') : undefined
    if (typeof limit !== 'function') throw new Error('Invalid rate limit binding')
    const result: unknown = await Reflect.apply(limit, binding, [{ key }])
    return resultSchema.parse(result).success
  } catch {
    // Only an extra burst guard: submissions still have the D1 caps, and token
    // endpoints still require the 256-bit mailed token.
    req.payload.logger.error({
      msg: '[actie-inzending] rate limit binding failed',
      binding: name,
    })
    return true
  }
}

export async function contestSubmissionAllowed(options: {
  req: PayloadRequest
  env: unknown
  ipHash: string
  recipientHash: string
}): Promise<boolean> {
  const { req, env, ipHash, recipientHash } = options
  if (!(await withinLimit(req, env, 'RINSLY_CONTEST_SUBMIT_RATE_LIMITER', ipHash))) return false
  return withinLimit(
    req,
    env,
    'RINSLY_CONTEST_RECIPIENT_RATE_LIMITER',
    ipHash + ':' + recipientHash,
  )
}

export async function contestTokenRequestAllowed(
  req: PayloadRequest,
  env: unknown,
  secret: string,
): Promise<boolean> {
  const name = 'RINSLY_CONTEST_TOKEN_RATE_LIMITER'
  if (readBinding(env, name) === undefined) return true
  const ip = req.headers.get('cf-connecting-ip')?.trim() ?? ''
  const ipHash = await hashContestIp(ip, secret)
  return withinLimit(req, env, name, ipHash)
}
