import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PayloadHandler, PayloadRequest } from 'payload'

import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { actieInzendingDetailsHandler } from '../../src/endpoints/actieInzendingDetails'
import { actieInzendingVerifyHandler } from '../../src/endpoints/actieInzendingVerify'
import { hashContestIp, hashContestRecipient } from '../../src/lib/contestIp'
import { hashContestVerifyToken } from '../../src/lib/contestVerify'

const runtimeEnv: Record<string, unknown> = {}
let pending: Promise<unknown>[] = []

vi.mock('../../src/lib/bindings', () => ({
  getRuntime: () =>
    Promise.resolve({
      env: runtimeEnv,
      waitUntil: (task: Promise<unknown>) => {
        pending.push(task)
        void task.catch(() => undefined)
      },
    }),
}))

const SECRET = 'test-hmac-secret-not-for-prod'
const IP = '203.0.113.7'
const TOKEN = 'a'.repeat(64)
const body = {
  kvkNummer: '12345678',
  website: 'https://bakkerij-voorbeeld.nl',
  email: 'info@bakkerij-voorbeeld.nl',
  terms: true,
  publicityAcknowledged: true,
  locale: 'nl',
}
const limited = { status: 429, json: { ok: false, error: 'rate_limited' } }

let events: string[]

function limiter(name: string, max = 100, initial = 0) {
  const counts = new Map<string, number>()
  const limit = vi.fn(({ key }: { key: string }) => {
    events.push(name)
    const next = (counts.get(key) ?? initial) + 1
    counts.set(key, next)
    return Promise.resolve({ success: next <= max })
  })
  return { limit }
}

function setupLimiters(options: { ip?: number; recipient?: number; token?: number } = {}) {
  const ip = limiter('ip', options.ip ?? 5)
  const recipient = limiter('recipient', options.recipient ?? 3)
  const token = limiter('token', options.token ?? 120)
  runtimeEnv.RINSLY_CONTEST_SUBMIT_RATE_LIMITER = ip
  runtimeEnv.RINSLY_CONTEST_RECIPIENT_RATE_LIMITER = recipient
  runtimeEnv.RINSLY_CONTEST_TOKEN_RATE_LIMITER = token
  return { ip, recipient, token }
}

async function fixture(input: unknown = body, options: { ip?: string | null; rank?: number } = {}) {
  const ip = options.ip === undefined ? IP : options.ip
  const tokenHash = await hashContestVerifyToken(TOKEN, SECRET)
  const row = {
    id: 4,
    verifyTokenHash: tokenHash,
    verifiedAt: null,
    verifyExpiresAt: '2027-02-10T10:00:00.000Z',
    kvkNummer: '87654321',
    website: 'https://voorbeeld.nl',
  }
  const create = vi.fn((args: { collection: string }) => {
    events.push('create:' + args.collection)
    return Promise.resolve({ id: 1 })
  })
  const count = vi.fn(() => Promise.resolve({ totalDocs: options.rank ?? 1 }))
  const find = vi.fn((args: { collection: string }) => {
    events.push('find:' + args.collection)
    if (args.collection === 'pages')
      return Promise.resolve({
        docs: [
          {
            id: 1,
            slug: 'prijsvraag',
            _status: 'published',
            layout: [{ blockType: 'contestEntry' }],
          },
        ],
        totalDocs: 1,
      })
    if (args.collection === 'actie-inzendingen')
      return Promise.resolve({ docs: [row], totalDocs: 1 })
    return Promise.resolve({ docs: [], totalDocs: 0 })
  })
  const update = vi.fn(() => {
    events.push('update')
    return Promise.resolve({ docs: [row] })
  })
  const remove = vi.fn(() => {
    events.push('delete')
    return Promise.resolve({ docs: [] })
  })
  const sendEmail = vi.fn(() => Promise.resolve(undefined))
  const error = vi.fn()
  const headers = new Headers({
    'content-type': 'application/json',
    'x-forwarded-for': '198.51.100.99',
  })
  if (ip !== null) headers.set('cf-connecting-ip', ip)
  const req = {
    json: () => Promise.resolve(input),
    headers,
    payload: { create, count, find, update, delete: remove, sendEmail, logger: { error } },
  } as unknown as PayloadRequest
  return { req, create, count, find, update, remove, sendEmail, error }
}

async function call(handler: PayloadHandler, req: PayloadRequest) {
  const response = await handler(req)
  const json: unknown = await response.json()
  return { status: response.status, json }
}

beforeEach(() => {
  events = []
  pending = []
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-02-01T10:00:00.000Z'))
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = SECRET
})

afterEach(async () => {
  await Promise.allSettled(pending)
  for (const key of Object.keys(runtimeEnv)) Reflect.deleteProperty(runtimeEnv, key)
  vi.useRealTimers()
})

describe('contest submission burst limits', () => {
  it('awaits both hashed-key limiters before inserting the attempt', async () => {
    const { ip, recipient } = setupLimiters()
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = () => {
        resolve()
      }
    })
    recipient.limit.mockImplementationOnce(async () => {
      events.push('recipient')
      await gate
      events.push('released')
      return { success: true }
    })
    const f = await fixture()
    const response = call(actieInzendingHandler, f.req)
    await vi.waitFor(() => {
      expect(recipient.limit).toHaveBeenCalledTimes(1)
    })
    expect(f.create).not.toHaveBeenCalled()
    release()
    expect(await response).toEqual({ status: 200, json: { ok: true } })

    const ipHash = await hashContestIp(IP, SECRET)
    const recipientHash = await hashContestRecipient(body.email, SECRET)
    expect(ip.limit).toHaveBeenCalledExactlyOnceWith({ key: ipHash })
    expect(recipient.limit).toHaveBeenCalledExactlyOnceWith({
      key: ipHash + ':' + recipientHash,
    })
    expect(events.indexOf('ip')).toBeLessThan(events.indexOf('create:actie-inzending-pogingen'))
    expect(events.indexOf('released')).toBeGreaterThan(-1)
    expect(events.indexOf('released')).toBeLessThan(
      events.indexOf('create:actie-inzending-pogingen'),
    )
  })

  it.each([
    { name: 'IP', limits: { ip: 0 } },
    { name: 'IP and recipient', limits: { recipient: 0 } },
  ])('rejects a $name burst without writes or mail', async ({ limits }) => {
    setupLimiters(limits)
    const f = await fixture()
    expect(await call(actieInzendingHandler, f.req)).toEqual(limited)
    expect(f.create).not.toHaveBeenCalled()
    expect(f.count).not.toHaveBeenCalled()
    expect(f.update).not.toHaveBeenCalled()
    expect(f.remove).not.toHaveBeenCalled()
    expect(f.sendEmail).not.toHaveBeenCalled()
    expect(pending).toHaveLength(0)
  })

  it('uses normalised recipient aliases and separates different IPs and recipients', async () => {
    const { ip, recipient } = setupLimiters({ ip: 20, recipient: 1 })
    const submit = async (input: unknown, client = IP) =>
      call(actieInzendingHandler, (await fixture(input, { ip: client })).req)

    expect((await submit({ ...body, email: 'alice@gmail.com' })).status).toBe(200)
    expect(await submit({ ...body, email: 'AL.ICE+tag@gmail.com' })).toEqual(limited)
    expect((await submit({ ...body, email: 'bob@gmail.com' })).status).toBe(200)
    expect((await submit({ ...body, email: 'alice@gmail.com' }, '203.0.113.8')).status).toBe(200)
    expect(new Set(ip.limit.mock.calls.map(([c]) => c.key)).size).toBe(2)
    expect(JSON.stringify(recipient.limit.mock.calls)).not.toContain('gmail.com')
    expect(JSON.stringify(ip.limit.mock.calls)).not.toContain(IP)
  })

  it('keeps the 24h D1 cap when the burst limiters allow the request', async () => {
    setupLimiters()
    const f = await fixture(body, { rank: 6 })
    expect(await call(actieInzendingHandler, f.req)).toEqual(limited)
    expect(f.create).toHaveBeenCalledTimes(1)
    expect(f.sendEmail).not.toHaveBeenCalled()
  })

  it('preserves the generic success response for a failed database insert', async () => {
    setupLimiters()
    const f = await fixture()
    f.create.mockRejectedValueOnce(new Error('D1 exploded'))
    expect(await call(actieInzendingHandler, f.req)).toEqual({
      status: 200,
      json: { ok: true },
    })
  })

  it('does not consume limits for honeypot, invalid or closed requests', async () => {
    const { ip, recipient } = setupLimiters()
    expect(
      await call(actieInzendingHandler, (await fixture({ ...body, homepage: 'spam' })).req),
    ).toEqual({ status: 200, json: { ok: true } })
    expect((await call(actieInzendingHandler, (await fixture({})).req)).status).toBe(422)
    delete runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED
    expect((await call(actieInzendingHandler, (await fixture()).req)).status).toBe(404)
    expect(ip.limit).not.toHaveBeenCalled()
    expect(recipient.limit).not.toHaveBeenCalled()
  })

  it('falls back to D1 caps when bindings are missing', async () => {
    const allowed = await fixture()
    expect((await call(actieInzendingHandler, allowed.req)).status).toBe(200)
    expect(allowed.create).toHaveBeenCalled()
    const capped = await fixture(body, { rank: 6 })
    expect(await call(actieInzendingHandler, capped.req)).toEqual(limited)
  })

  it('logs a limiter failure and still applies the D1 cap', async () => {
    const { ip } = setupLimiters()
    ip.limit.mockRejectedValueOnce(new Error('limiter unavailable'))
    const f = await fixture(body, { rank: 6 })
    expect(await call(actieInzendingHandler, f.req)).toEqual(limited)
    expect(f.create).toHaveBeenCalledTimes(1)
    expect(f.error).toHaveBeenCalled()
    const logged = JSON.stringify(f.error.mock.calls)
    expect(logged).not.toContain(IP)
    expect(logged).not.toContain(body.email)
  })
})

describe.each([
  { name: 'details', handler: actieInzendingDetailsHandler, other: actieInzendingVerifyHandler },
  { name: 'bevestigen', handler: actieInzendingVerifyHandler, other: actieInzendingDetailsHandler },
])('contest token endpoint $name', ({ handler, other }) => {
  it('limits by ipHash before token lookup and shares the budget across token endpoints', async () => {
    const { token, ip, recipient } = setupLimiters({ token: 2 })
    const first = await fixture({ token: TOKEN })
    expect((await call(handler, first.req)).status).toBe(200)
    expect(events.indexOf('token')).toBeGreaterThanOrEqual(0)
    expect(events.indexOf('token')).toBeLessThan(events.indexOf('find:actie-inzendingen'))

    const second = await fixture({})
    expect(await call(other, second.req)).toEqual({
      status: 200,
      json: { ok: true, result: 'invalid' },
    })

    const blocked = await fixture({ token: TOKEN })
    expect(await call(handler, blocked.req)).toEqual(limited)
    expect(blocked.find).not.toHaveBeenCalled()
    expect(blocked.update).not.toHaveBeenCalled()
    expect(blocked.create).not.toHaveBeenCalled()

    const different = await fixture({ token: TOKEN }, { ip: '203.0.113.8' })
    expect((await call(handler, different.req)).status).toBe(200)

    const ipHash = await hashContestIp(IP, SECRET)
    expect(token.limit.mock.calls.map(([c]) => c.key)).toEqual([
      ipHash,
      ipHash,
      ipHash,
      await hashContestIp('203.0.113.8', SECRET),
    ])
    expect(ip.limit).not.toHaveBeenCalled()
    expect(recipient.limit).not.toHaveBeenCalled()
    await Promise.allSettled(pending)
  })

  it('shares one IPv6 /64 bucket and never trusts X-Forwarded-For', async () => {
    const { token } = setupLimiters()
    for (const client of ['2001:db8:1:2::1', '2001:db8:1:2::ffff', null]) {
      const f = await fixture({ token: TOKEN }, { ip: client })
      f.req.headers.set('x-forwarded-for', client ?? '198.51.100.1')
      await call(handler, f.req)
    }
    const keys = token.limit.mock.calls.map(([c]) => c.key)
    expect(keys).toEqual([
      await hashContestIp('2001:db8:1:2::1', SECRET),
      await hashContestIp('2001:db8:1:2::1', SECRET),
      await hashContestIp('', SECRET),
    ])
    await Promise.allSettled(pending)
  })

  it('keeps serving the owner when the binding is missing', async () => {
    const f = await fixture({ token: TOKEN }, { ip: null })
    const response = await call(handler, f.req)
    expect(response.status).toBe(200)
    expect(response.json).toMatchObject({ ok: true, result: 'ok' })
    await Promise.allSettled(pending)
  })
})

describe('contest rate limit configuration', () => {
  it('declares distinct namespaces and separate budgets', () => {
    const config = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')
    const entries = [
      ...config.matchAll(
        /"name":\s*"(RINSLY_[A-Z_]+)",\s*"namespace_id":\s*"(\d+)",\s*"simple":\s*\{\s*"limit":\s*(\d+),\s*"period":\s*(\d+)/g,
      ),
    ].map((m) => ({ name: m[1], namespace: m[2], limit: Number(m[3]), period: Number(m[4]) }))
    expect(entries).toEqual(
      expect.arrayContaining([
        { name: 'RINSLY_CONTEST_SUBMIT_RATE_LIMITER', namespace: '2103', limit: 5, period: 60 },
        { name: 'RINSLY_CONTEST_RECIPIENT_RATE_LIMITER', namespace: '2104', limit: 3, period: 60 },
        { name: 'RINSLY_CONTEST_TOKEN_RATE_LIMITER', namespace: '2105', limit: 120, period: 60 },
      ]),
    )
    expect(new Set(entries.map((e) => e.namespace)).size).toBe(entries.length)
  })
})
