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
  bedrijfsnaam: 'Bakkerij Voorbeeld',
  kvkNummer: '12345678',
  website: 'https://bakkerij-voorbeeld.nl',
  contactNaam: 'Test Persoon',
  email: 'info@bakkerij-voorbeeld.nl',
  motivatie: '',
  bevoegd: true,
  voorwaarden: true,
  privacy: true,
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
    if (input.collection === 'pages') return Promise.resolve({ docs: [], totalDocs: 0 })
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

  it('stores a valid self-entry with server consent timestamps and an IP hash, not the IP', async () => {
    const { req, create, sendEmail } = request({ ...body, voorwaardenAt: '1999-01-01T00:00:00Z' })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).toHaveBeenCalledTimes(1)
    const { collection, data } = create.mock.calls[0][0]
    expect(collection).toBe('actie-inzendingen')
    expect(data).toMatchObject({
      actie: 'ouderwetste-website-woerden',
      kvkNummer: '12345678',
      winner: false,
      bevoegdAt: NOW.toISOString(),
      voorwaardenAt: NOW.toISOString(),
      privacyAt: NOW.toISOString(),
    })
    expect(data.ipHash).toMatch(/^[0-9a-f]{32}$/)
    expect(data.verifiedAt).toBeNull()
    expect(data.verifyTokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(data.verifyExpiresAt).toBe(new Date(NOW.getTime() + 7 * 24 * 3600_000).toISOString())
    expect(JSON.stringify(data)).not.toContain('203.0.113.7')
    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(sendEmail.mock.calls[0][0].to).toBe('info@bakkerij-voorbeeld.nl')
    expect(sendEmail.mock.calls[0][0].text).toContain('/nl/prijsvraag/bevestigen?token=')
    expect(sendEmail.mock.calls[0][0].text).not.toMatch(/newsletter|partnerprogramma|marketing/i)
  })

  it('fills {link} and {privacy-link} in the confirm mail for NL and EN', async () => {
    const cases = [
      {
        locale: 'nl' as const,
        confirm: '/nl/prijsvraag/bevestigen',
        privacy: 'https://rinsly.com/nl/prijsvraag/privacy',
      },
      {
        locale: 'en' as const,
        confirm: '/en/contest/confirm',
        privacy: 'https://rinsly.com/en/contest/privacy',
      },
    ]
    for (const row of cases) {
      const { req, sendEmail, find } = request({ ...body, locale: row.locale })
      find.mockImplementation((input: { collection: string }) => {
        if (input.collection === 'pages') {
          return Promise.resolve({
            docs: [
              {
                layout: [
                  {
                    blockType: 'contestEntry',
                    verifyEmail: {
                      subject: 'Confirm',
                      body: 'Go {link}\nPrivacy {privacy-link}',
                    },
                  },
                ],
              },
            ],
            totalDocs: 1,
          })
        }
        return Promise.resolve({ docs: [], totalDocs: 0 })
      })
      expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
      const text = sendEmail.mock.calls[0][0].text
      expect(text).toContain(row.confirm)
      expect(text).toContain(row.privacy)
      expect(text).not.toContain('{link}')
      expect(text).not.toContain('{privacy-link}')
    }
  })

  it('returns 422 with field names only for an invalid entry', async () => {
    const { req, create } = request({ ...body, privacy: false, email: 'x' })
    expect(await call(req)).toEqual({
      status: 422,
      json: { ok: false, error: 'validation', fields: ['email', 'privacy'] },
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('honeypot: a filled homepage field pretends success and stores nothing', async () => {
    const { req, create } = request({ ...body, homepage: 'http://spam.example' })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).not.toHaveBeenCalled()
  })

  it('rate-limits per IP hash (429)', async () => {
    const { req, create } = request(body, { recent: 3 })
    expect(await call(req)).toEqual({ status: 429, json: { ok: false, error: 'rate_limited' } })
    expect(create).not.toHaveBeenCalled()
  })

  it('a pending KvK is replaced and gets a new confirm mail, still 200 ok', async () => {
    const { req, create, update, sendEmail } = request(body, {
      existingDoc: { id: 9, verifiedAt: null, kvkNummer: '12345678' },
    })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).not.toHaveBeenCalled()
    expect(update.mock.calls.some((call) => call[0]?.id === 9)).toBe(true)
    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(sendEmail.mock.calls[0][0].to).toBe('info@bakkerij-voorbeeld.nl')
  })

  it('a verified KvK is left alone (200 ok, no mail, no write)', async () => {
    const { req, create, update, sendEmail } = request(body, {
      existingDoc: { id: 9, verifiedAt: '2027-02-01T10:00:00.000Z', kvkNummer: '12345678' },
    })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).not.toHaveBeenCalled()
    expect(update.mock.calls.some((call) => call[0]?.id === 9)).toBe(false)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('a failed verification mail still returns the same 200 ok body', async () => {
    const { req, create, sendEmail } = request(body, { sendEmailThrows: new Error('SMTP down') })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).toHaveBeenCalledTimes(1)
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })

  it('new, pending, verified, and a mail failure all return the identical body', async () => {
    const results = [
      await call(request(body).req),
      await call(request(body, { existingDoc: { id: 9, verifiedAt: null } }).req),
      await call(
        request(body, { existingDoc: { id: 9, verifiedAt: '2027-02-01T10:00:00.000Z' } }).req,
      ),
      await call(request(body, { sendEmailThrows: new Error('SMTP down') }).req),
    ]
    for (const res of results) expect(res).toEqual({ status: 200, json: { ok: true } })
  })

  it.each([
    ['2027-01-12T07:59:59.999Z', 403, 'not_open'],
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

  it('a new KvK and a repeat KvK return the identical status and body', async () => {
    const fresh = request(body, { existing: 0 })
    const taken = request(body, { existing: 1 })
    expect(await call(fresh.req)).toEqual(await call(taken.req))
    expect((await call(taken.req)).json).toEqual({ ok: true })
    expect(taken.create).not.toHaveBeenCalled()
  })

  it('an email Payload would reject is 422 before the KvK lookup', async () => {
    const fresh = request({ ...body, email: 'a@b.c' }, { existing: 0 })
    const taken = request({ ...body, email: 'a@b.c' }, { existing: 1 })
    const a = await call(fresh.req)
    const b = await call(taken.req)
    expect(a).toEqual(b)
    expect(a).toEqual({ status: 422, json: { ok: false, error: 'validation', fields: ['email'] } })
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

  it('rate-limits a logged-in user the same as an anonymous one', async () => {
    const { req, create } = request(body, { recent: 3 })
    req.user = { id: 1, role: 'admin' } as never
    expect(await call(req)).toEqual({ status: 429, json: { ok: false, error: 'rate_limited' } })
    expect(create).not.toHaveBeenCalled()
  })
})
