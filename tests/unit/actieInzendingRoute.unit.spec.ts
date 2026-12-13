import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'

import { actieInzendingHandler } from '../../src/endpoints/actieInzending'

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

const NOW = new Date('2027-02-01T10:00:00.000Z') // inside the entry window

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
  {
    recent = 0,
    existing = 0,
    ip = '203.0.113.7',
    headers = {},
    createThrows,
    contentLength,
    existingDoc,
    sendEmailThrows,
  }: {
    recent?: number
    existing?: number
    ip?: string | null
    headers?: Record<string, string>
    createThrows?: Error
    contentLength?: string
    existingDoc?: Record<string, unknown> | null
    sendEmailThrows?: Error
  } = {},
) {
  const create = vi.fn((_input: { collection: string; data: Record<string, unknown> }) =>
    createThrows !== undefined ? Promise.reject(createThrows) : Promise.resolve({ id: 1 }),
  )
  const count = vi.fn((input: { where: Record<string, unknown> }) =>
    Promise.resolve({ totalDocs: 'ipHash' in input.where ? recent : existing }),
  )
  const sendEmail = vi.fn((_input: { to: string; subject: string; text: string }) =>
    sendEmailThrows ? Promise.reject(sendEmailThrows) : Promise.resolve(undefined),
  )
  const update = vi.fn((_input?: { id?: number }) => Promise.resolve({ docs: [] }))
  const found =
    existingDoc ??
    (existing > 0
      ? { id: 9, actie: 'ouderwetste-website-woerden', kvkNummer: '12345678', verifiedAt: null }
      : null)
  const find = vi.fn((input: { collection: string }) => {
    if (input.collection === 'pages')
      return Promise.resolve({
        docs: [{ id: 1, slug: 'prijsvraag', _status: 'published', layout: [{ blockType: 'contestEntry' }] }],
        totalDocs: 1,
      })
    return Promise.resolve({ docs: found ? [found] : [], totalDocs: found ? 1 : 0 })
  })
  const hdrs: Record<string, string> = { ...headers }
  if (ip) hdrs['cf-connecting-ip'] = ip
  if (contentLength) hdrs['content-length'] = contentLength
  const req = {
    json: () => Promise.resolve(json),
    headers: new Headers(hdrs),
    payload: { create, count, sendEmail, update, find, logger: { error: vi.fn() } },
  } as unknown as PayloadRequest
  return { req, create, count, sendEmail, update, find }
}

async function call(req: PayloadRequest) {
  const res = await actieInzendingHandler(req)
  const json: Record<string, unknown> = await res.json()
  return { status: res.status, json }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = '1'
  runtimeEnv.CONTEST_IP_HMAC_SECRET = 'test-hmac-secret-not-for-prod'
})

afterEach(() => {
  vi.useRealTimers()
  delete runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED
  delete runtimeEnv.CONTEST_IP_HMAC_SECRET
})

describe('POST /api/actie-inzending', () => {
  it('is closed (404) while the entries flag is off, and stores nothing', async () => {
    delete runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED
    vi.stubEnv('RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED', '')
    const { req, create } = request(body)
    expect(await call(req)).toEqual({ status: 404, json: { ok: false, error: 'closed' } })
    expect(create).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })

  it('returns 422 with field names and error keys only (no values) for an invalid entry', async () => {
    const { req, create } = request({ ...body, publicityAcknowledged: false, email: 'x' })
    expect(await call(req)).toEqual({
      status: 422,
      json: {
        ok: false,
        error: 'validation',
        fields: ['email', 'publicityAcknowledged'],
        errors: { email: 'emailInvalid', publicityAcknowledged: 'publicityRequired' },
      },
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('honeypot: a filled homepage field pretends success and stores nothing', async () => {
    const { req, create } = request({ ...body, homepage: 'http://spam.example' })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).not.toHaveBeenCalled()
  })

  it.each([
    // Signups open right away (Yaron 13 Dec 01:49): no 'not_open' before 12 Jan.
    ['2026-12-13T10:00:00.000Z', 200, null],
    ['2027-01-12T07:59:59.999Z', 200, null],
    ['2027-01-12T08:00:00.000Z', 200, null],
    ['2027-04-12T14:59:59.999Z', 200, null],
    ['2027-04-12T15:00:00.000Z', 403, 'ended'],
  ])('window edge %s → %i', async (iso, status, error) => {
    vi.setSystemTime(new Date(iso))
    const { req, create } = request(body)
    const res = await call(req)
    expect(res.status).toBe(status)
    if (error) {
      expect(res.json).toEqual({ ok: false, error })
      expect(create).not.toHaveBeenCalled()
    } else {
      expect(create).toHaveBeenCalledTimes(1)
    }
  })

  it('extra body fields never reach the created row (only whitelisted, server-set values are stored)', async () => {
    const { req, create } = request({
      ...body,
      to: 'attacker@example.com',
      status: 'winner',
      winner: true,
      verifiedAt: '2026-01-01T00:00:00.000Z',
      verifyTokenHash: 'attacker-chosen',
      bedrijfsnaam: 'Injected BV',
      contactNaam: 'Injected',
      privacy: true,
      getoond: true,
      termsAcceptedAt: '2000-01-01T00:00:00.000Z',
      publicityTextVersion: 'attacker',
      id: 999,
    })
    expect((await call(req)).status).toBe(200)
    await vi.waitFor(() => {
      expect(create.mock.calls.some(([c]) => c.collection === 'actie-inzendingen')).toBe(true)
    })
    // No create anywhere (entry row or mail reservation) carries an injected key.
    for (const [c] of create.mock.calls)
      for (const key of ['to', 'status', 'bedrijfsnaam', 'contactNaam', 'privacy', 'getoond', 'id'])
        expect(c.data).not.toHaveProperty(key)
    const data = create.mock.calls.find(([c]) => c.collection === 'actie-inzendingen')?.[0].data ?? {}
    expect(data.winner ?? false).toBe(false)
    expect(data.verifiedAt ?? null).toBeNull()
    expect(data.verifyTokenHash).not.toBe('attacker-chosen')
    expect(data.termsAcceptedAt).not.toBe('2000-01-01T00:00:00.000Z')
    expect(data.publicityTextVersion).not.toBe('attacker')
    expect(data).toMatchObject({
      kvkNummer: body.kvkNummer,
      email: body.email,
      termsAccepted: true,
      publicityAcknowledged: true,
    })
  })

  it('a hidden "to" field cannot change the mail recipient: the verify mail goes to the entered email only', async () => {
    const { req, sendEmail } = request({ ...body, to: 'attacker@example.com', cc: 'x@example.com', bcc: 'y@example.com' })
    expect((await call(req)).status).toBe(200)
    await vi.waitFor(() => {
      expect(sendEmail).toHaveBeenCalledTimes(1)
    })
    const mail = sendEmail.mock.calls[0]?.[0] as Record<string, unknown>
    expect(mail.to).toBe(body.email)
    expect(JSON.stringify(mail)).not.toContain('attacker@example.com')
    expect(mail).not.toHaveProperty('cc')
    expect(mail).not.toHaveProperty('bcc')
  })

  it('rejects a non-object body', async () => {
    const { req } = request(['x'])
    expect((await call(req)).status).toBe(400)
  })

  it('a unique-violation on create is answered like a duplicate (200 ok, not stored twice, no mail)', async () => {
    const err = new Error(
      'UNIQUE constraint failed: actie_inzendingen.actie, actie_inzendingen.kvk_nummer',
    )
    const { req, create, sendEmail } = request(body, { createThrows: err })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).toHaveBeenCalledTimes(1)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('a failed create returns the same 200 body as a success so a KvK is not an oracle', async () => {
    const ok = request(body)
    const boom = request(body, { createThrows: new Error('D1 exploded') })
    const a = await call(ok.req)
    const b = await call(boom.req)
    expect(a).toEqual({ status: 200, json: { ok: true } })
    expect(b).toEqual(a)
    expect(boom.sendEmail).not.toHaveBeenCalled()
  })

  it('an email Payload would reject is 422 before the KvK lookup', async () => {
    const fresh = request({ ...body, email: 'a@b.c' }, { existing: 0 })
    const taken = request({ ...body, email: 'a@b.c' }, { existing: 1 })
    const a = await call(fresh.req)
    const b = await call(taken.req)
    expect(a).toEqual(b)
    expect(a).toEqual({
      status: 422,
      json: { ok: false, error: 'validation', fields: ['email'], errors: { email: 'emailInvalid' } },
    })
    expect(fresh.create).not.toHaveBeenCalled()
    expect(taken.create).not.toHaveBeenCalled()
    expect(fresh.count).not.toHaveBeenCalled()
  })

  it('fails closed (503) when the IP HMAC secret is missing', async () => {
    delete runtimeEnv.CONTEST_IP_HMAC_SECRET
    const { req, create } = request(body)
    expect(await call(req)).toEqual({ status: 503, json: { ok: false, error: 'misconfigured' } })
    expect(create).not.toHaveBeenCalled()
  })

  it('ignores X-Forwarded-For and rate-limits when cf-connecting-ip is absent', async () => {
    const { req, create } = request(body, { ip: null, headers: { 'x-forwarded-for': '9.9.9.9' } })
    expect(await call(req)).toEqual({ status: 429, json: { ok: false, error: 'rate_limited' } })
    expect(create).not.toHaveBeenCalled()
  })

  it('rejects an oversize body before parse (413)', async () => {
    const { req, create } = request(body, { contentLength: String(16 * 1024 + 1) })
    expect(await call(req)).toEqual({ status: 413, json: { ok: false, error: 'too_large' } })
    expect(create).not.toHaveBeenCalled()
  })

})
