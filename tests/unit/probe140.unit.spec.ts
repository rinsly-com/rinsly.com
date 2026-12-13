/**
 * Adapted from /workspace/security/rinsly-140/probe140.unit.spec.ts
 * for the post-fix behavior at this head (Security 85% review of 4b0de42).
 * Assertions expect the remediations: Payload email rule, identical 200 bodies,
 * HMAC ipHash, CF IP only, fail-closed secret, 16 KiB cap, unique-violation {ok:true}.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'

import { actieInzendingHandler } from '../../src/endpoints/actieInzending'
import { validateContestEntry } from '../../src/lib/contestWoerden'
import { hashContestIp } from '../../src/lib/contestIp'

const runtimeEnv: Record<string, unknown> = {}
const pending: Promise<unknown>[] = []
vi.mock('../../src/lib/bindings', () => ({
  getRuntime: () =>
    Promise.resolve({
      env: runtimeEnv,
      waitUntil: (task: Promise<unknown>) => {
        pending.push(task.catch(() => undefined))
      },
    }),
}))

const NOW = new Date('2027-02-01T10:00:00.000Z')
const SECRET = 'test-hmac-secret-not-for-prod'
const body = {
  kvkNummer: '12345678',
  website: 'https://bakkerij-voorbeeld.nl',
  email: 'info@bakkerij-voorbeeld.nl',
  terms: true,
  publicityAcknowledged: true,
  locale: 'nl',
}

function request(
  json: unknown,
  o: {
    recent?: number
    existing?: number
    headers?: Record<string, string>
    createThrows?: Error
    contentLength?: string
  } = {},
) {
  const create = vi.fn((_input: { collection: string; data: Record<string, unknown> }) =>
    o.createThrows !== undefined ? Promise.reject(o.createThrows) : Promise.resolve({ id: 1 }),
  )
  const count = vi.fn((input: { where: Record<string, unknown> }) =>
    Promise.resolve({ totalDocs: 'ipHash' in input.where ? (o.recent ?? 0) : (o.existing ?? 0) }),
  )
  const sendEmail = vi.fn(() => Promise.resolve(undefined))
  const update = vi.fn(() => Promise.resolve({ docs: [] }))
  const logger = { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  const found =
    (o.existing ?? 0) > 0
      ? { id: 9, kvkNummer: '12345678', verifiedAt: '2027-02-01T10:00:00.000Z' }
      : null
  const find = vi.fn((input: { collection: string }) => {
    if (input.collection === 'pages')
      return Promise.resolve({
        docs: [{ id: 1, slug: 'prijsvraag', _status: 'published', layout: [{ blockType: 'contestEntry' }] }],
        totalDocs: 1,
      })
    return Promise.resolve({ docs: found ? [found] : [], totalDocs: found ? 1 : 0 })
  })
  const headers = new Headers(o.headers ?? { 'cf-connecting-ip': '203.0.113.7' })
  if (o.contentLength) headers.set('content-length', o.contentLength)
  const req = {
    json: () => Promise.resolve(json),
    headers,
    payload: { create, count, sendEmail, update, find, logger },
  } as unknown as PayloadRequest
  return { req, create, count, sendEmail, logger }
}

async function call(req: PayloadRequest) {
  const res = await actieInzendingHandler(req)
  return { status: res.status, json: await res.json() }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = SECRET
})
afterEach(() => {
  vi.useRealTimers()
  delete runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED
  delete runtimeEnv.CONTEST_IP_HMAC_SECRET
})

describe('P1 mass assignment (adapted)', () => {
  it('client-set id/status/timestamps/winner/ipHash/actie/termsVersion are ignored', async () => {
    const { req, create } = request({
      ...body,
      id: 999,
      actie: 'other',
      winner: true,
      ipHash: 'aaaa',
      createdAt: '1999-01-01T00:00:00Z',
      updatedAt: '1999-01-01T00:00:00Z',
      termsAcceptedAt: '1999',
      publicityAcknowledgedAt: '1999',
      publicityTextVersion: 'x',
      termsVersion: 'x',
      locale: 'xx',
      _status: 'published',
    })
    expect((await call(req)).status).toBe(200)
    await Promise.all(pending.splice(0))
    const entry = create.mock.calls.find((c) => c[0].collection === 'actie-inzendingen')
    const data = entry?.[0].data ?? {}
    expect(data).toMatchObject({
      actie: 'ouderwetste-website-woerden',
      winner: false,
      locale: 'nl',
      termsVersion: '2026-12-13',
      termsAccepted: true,
      termsAcceptedAt: NOW.toISOString(),
      publicityAcknowledged: true,
      publicityAcknowledgedAt: NOW.toISOString(),
      publicityTextVersion: 'publicity-2026-12-13',
    })
    // ipHash no longer lives on the entry at all (HMACs sit in the submit log).
    expect(data).not.toHaveProperty('ipHash')
    expect(data).not.toHaveProperty('vestigingsplaats')
    expect(data).not.toHaveProperty('woerdenMatch')
  })
})

describe('P2 validation (adapted, no vestigingsplaats)', () => {
  const v = (patch: Record<string, unknown>) => validateContestEntry({ ...body, ...patch }, NOW)
  it.each([
    ['email', 'a'.repeat(250) + '@x.nl'],
    ['website', 'https://b.nl/' + 'a'.repeat(2048)],
    ['website', 'javascript:alert(1)'],
    ['kvkNummer', '1'.repeat(100)],
    ['terms', 'true'],
    ['publicityAcknowledged', 'on'],
  ] as const)('%s rejected', (k, val) => {
    expect(v({ [k]: val }).ok).toBe(false)
  })
  it('Payload-invalid emails fail validation before a KvK lookup', () => {
    expect(v({ email: 'a@b.c' }).ok).toBe(false)
  })
})

describe('M1 KvK enumeration (adapted)', () => {
  it('0 and 1 existing KvK rows return the same 200 body', async () => {
    const a = await call(request(body, { existing: 0 }).req)
    const b = await call(request(body, { existing: 1 }).req)
    expect(a).toEqual({ status: 200, json: { ok: true } })
    expect(b).toEqual(a)
  })

  it('a unique-violation or any failed create is the same 200 body, with no mail', async () => {
    const unique = request(body, {
      createThrows: new Error('UNIQUE constraint failed: actie_inzendingen.kvk_nummer'),
    })
    const boom = request(body, { createThrows: new Error('D1 exploded') })
    expect(await call(unique.req)).toEqual({ status: 200, json: { ok: true } })
    expect(await call(boom.req)).toEqual({ status: 200, json: { ok: true } })
    expect(unique.sendEmail).not.toHaveBeenCalled()
    expect(boom.sendEmail).not.toHaveBeenCalled()
  })
})

describe('L1–L3 IP, body cap (adapted)', () => {
  it('ipHash is HMAC-SHA-256, not unsalted SHA-256', async () => {
    const expected = await hashContestIp('203.0.113.7', SECRET)
    const { req, create } = request(body)
    expect((await call(req)).status).toBe(200)
    expect(create.mock.calls[0][0].data.ipHash).toBe(expected)
  })

  it('fails closed without CONTEST_IP_HMAC_SECRET', async () => {
    delete runtimeEnv.CONTEST_IP_HMAC_SECRET
    expect(await call(request(body).req)).toEqual({
      status: 503,
      json: { ok: false, error: 'misconfigured' },
    })
  })

  it('ignores X-Forwarded-For and 429s when cf-connecting-ip is missing', async () => {
    const { req, create } = request(body, { headers: { 'x-forwarded-for': '9.9.9.9' } })
    expect(await call(req)).toEqual({ status: 429, json: { ok: false, error: 'rate_limited' } })
    expect(create).not.toHaveBeenCalled()
  })

  it('rejects an oversize Content-Length (413)', async () => {
    expect(await call(request(body, { contentLength: String(16 * 1024 + 1) }).req)).toEqual({
      status: 413,
      json: { ok: false, error: 'too_large' },
    })
  })
})
