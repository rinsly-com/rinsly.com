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
  vestigingsplaats: 'Woerden',
  website: 'https://bakkerij-voorbeeld.nl',
  contactNaam: 'Test Persoon',
  email: 'info@bakkerij-voorbeeld.nl',
  motivatie: '',
  bevoegd: true,
  voorwaarden: true,
  privacy: true,
  locale: 'nl',
}

function request(json: unknown, { recent = 0, existing = 0, ip = '203.0.113.7' } = {}) {
  const create = vi.fn((_input: { collection: string; data: Record<string, unknown> }) =>
    Promise.resolve({ id: 1 }),
  )
  const count = vi.fn((input: { where: Record<string, unknown> }) =>
    Promise.resolve({ totalDocs: 'ipHash' in input.where ? recent : existing }),
  )
  const sendEmail = vi.fn((_input: { to: string; subject: string; text: string }) =>
    Promise.resolve(undefined),
  )
  const req = {
    json: () => Promise.resolve(json),
    headers: new Headers(ip ? { 'cf-connecting-ip': ip } : {}),
    payload: { create, count, sendEmail, logger: { error: vi.fn() } },
  } as unknown as PayloadRequest
  return { req, create, count, sendEmail }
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
})

afterEach(() => {
  vi.useRealTimers()
  delete runtimeEnv.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED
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
      woerdenMatch: true,
      winner: false,
      bevoegdAt: NOW.toISOString(),
      voorwaardenAt: NOW.toISOString(),
      privacyAt: NOW.toISOString(),
    })
    expect(data.ipHash).toMatch(/^[0-9a-f]{24}$/)
    expect(JSON.stringify(data)).not.toContain('203.0.113.7')
    // Internal notice only: never to the entrant's address.
    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(sendEmail.mock.calls[0][0].to).toBe('contact@rinsly.com')
    expect(sendEmail.mock.calls[0][0].text).not.toContain('info@bakkerij-voorbeeld.nl')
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

  it('one entry per business: a repeat KvK looks like success and is not stored', async () => {
    const { req, create, sendEmail } = request(body, { existing: 1 })
    expect(await call(req)).toEqual({ status: 200, json: { ok: true } })
    expect(create).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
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
})
