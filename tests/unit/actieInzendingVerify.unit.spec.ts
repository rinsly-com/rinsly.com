import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'

import { actieInzendingVerifyHandler } from '../../src/endpoints/actieInzendingVerify'
import { hashContestVerifyToken } from '../../src/lib/contestVerify'

const runtimeEnv: Record<string, unknown> = {}
vi.mock('../../src/lib/bindings', () => ({
  getRuntime: () =>
    Promise.resolve({
      env: runtimeEnv,
      waitUntil: (task: Promise<unknown>) => {
        void task.catch(() => undefined)
      },
    }),
}))

const SECRET = 'test-hmac-secret-not-for-prod'
const NOW = new Date('2027-02-02T10:00:00.000Z')

function request(token: string | Record<string, unknown>, doc?: Record<string, unknown> | null) {
  const update = vi.fn((_arg?: { data?: unknown }) => Promise.resolve({ docs: [doc ?? {}] }))
  const sendEmail = vi.fn((_input: { to: string; subject: string; text: string }) => Promise.resolve(undefined))
  const find = vi.fn(async () => {
    if (!doc) return { docs: [], totalDocs: 0 }
    const expected = await hashContestVerifyToken(
      typeof token === 'string' ? token : String(token.token),
      SECRET,
    )
    if (doc.verifyTokenHash !== expected) return { docs: [], totalDocs: 0 }
    return { docs: [doc], totalDocs: 1 }
  })
  const req = {
    json: () => Promise.resolve(typeof token === 'string' ? { token } : token),
    headers: new Headers({ 'content-type': 'application/json' }),
    payload: { find, update, sendEmail, logger: { error: vi.fn() } },
  } as unknown as PayloadRequest
  return { req, update, sendEmail, find }
}

async function call(req: PayloadRequest) {
  const res = await actieInzendingVerifyHandler(req)
  return { status: res.status, json: await res.json() }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  runtimeEnv.CONTEST_IP_HMAC_SECRET = SECRET
})
afterEach(() => {
  vi.useRealTimers()
  delete runtimeEnv.CONTEST_IP_HMAC_SECRET
})

describe('POST /api/actie-inzending/bevestigen', () => {
  it('fails closed (503) without the HMAC secret', async () => {
    delete runtimeEnv.CONTEST_IP_HMAC_SECRET
    expect(await call(request('tok').req)).toEqual({
      status: 503,
      json: { ok: false, error: 'misconfigured' },
    })
  })

  it('returns a generic invalid result when the token is missing, unknown or expired', async () => {
    expect(await call(request('').req)).toEqual({
      status: 200,
      json: { ok: true, result: 'invalid' },
    })
    expect(await call(request('unknown').req)).toEqual({
      status: 200,
      json: { ok: true, result: 'invalid' },
    })
    const token = 'a'.repeat(64)
    const hash = await hashContestVerifyToken(token, SECRET)
    const expired = request(token, {
      id: 1,
      verifyTokenHash: hash,
      verifiedAt: null,
      verifyExpiresAt: '2027-02-01T10:00:00.000Z',
      kvkNummer: '12345678',
    })
    expect(await call(expired.req)).toEqual({ status: 200, json: { ok: true, result: 'invalid' } })
    expect(expired.update).not.toHaveBeenCalled()
  })

  it('verifies a pending row, clears the token (single use), and a second POST gets invalid', async () => {
    const token = 'b'.repeat(64)
    const hash = await hashContestVerifyToken(token, SECRET)
    const pending = {
      id: 4,
      verifyTokenHash: hash,
      verifiedAt: null,
      verifyExpiresAt: '2027-02-10T10:00:00.000Z',
      kvkNummer: '87654321',
    }
    const first = request(token, pending)
    expect(await call(first.req)).toEqual({ status: 200, json: { ok: true, result: 'ok' } })
    expect(first.update).toHaveBeenCalledTimes(1)
    // Security L-2: the token dies with the confirm.
    expect(first.update.mock.calls[0]?.[0]?.data).toEqual({ verifiedAt: NOW.toISOString(), verifyTokenHash: null })
    expect(first.sendEmail).toHaveBeenCalledTimes(1)
    expect(first.sendEmail.mock.calls[0][0].to).toBe('contact@rinsly.com')
    expect(first.sendEmail.mock.calls[0][0].text).not.toContain('Bakkerij'.toLowerCase() + '@')

    const already = request(token, { ...pending, verifiedAt: NOW.toISOString() })
    expect(await call(already.req)).toEqual({ status: 200, json: { ok: true, result: 'invalid' } })
    expect(already.update).not.toHaveBeenCalled()
  })
})
