import type { PayloadRequest } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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

vi.mock('../../src/lib/partnerToken', () => ({
  verifyPartnerToken: () => Promise.resolve({ ok: true, payload: { d: 'studio.nl', n: 'Studio', c: 'Utrecht', l: 'nl' } }),
}))

const { partnerAanvraagHandler, partnerInteresseHandler } = await import('../../src/endpoints/partnerAanvraag')

type Row = Record<string, unknown> & { id: number }

type Condition = Record<string, { equals?: unknown }>

function matches(row: Row, where: { and?: Condition[] } | undefined): boolean {
  return (where?.and ?? []).every((condition) =>
    Object.entries(condition).every(([field, test]) => row[field] === test.equals),
  )
}

// Payload sorts finds by -createdAt by default, so the newest row comes first.
function memoryStore(seed: Row[] = []) {
  const rows: Row[] = seed.map((row) => ({ ...row }))
  let nextId = Math.max(0, ...rows.map((row) => row.id)) + 1
  return {
    rows,
    find: vi.fn(({ where, limit }: { where?: { and?: Condition[] }; limit?: number }) => {
      const docs = rows
        .filter((row) => matches(row, where))
        .sort((a, b) => b.id - a.id)
        .slice(0, limit ?? 10)
      return Promise.resolve({ docs: docs.map((row) => ({ ...row })) })
    }),
    create: vi.fn(({ data }: { data: Record<string, unknown> }) => {
      const row = { ...data, id: nextId++ }
      rows.push(row)
      return Promise.resolve({ ...row })
    }),
    update: vi.fn(({ id, data }: { id: number; data: Record<string, unknown> }) => {
      const row = rows.find((candidate) => candidate.id === id)
      if (!row) return Promise.reject(new Error('not found'))
      Object.assign(row, data)
      return Promise.resolve({ ...row })
    }),
    sendEmail: vi.fn(() => Promise.resolve(undefined)),
    logger: { error: vi.fn(), info: vi.fn() },
  }
}

function request(store: ReturnType<typeof memoryStore>, body: unknown): PayloadRequest {
  return {
    json: () => Promise.resolve(body),
    headers: new Headers(),
    payload: store,
  } as unknown as PayloadRequest
}

const invitedRow: Row = {
  id: 1,
  domein: 'studio.nl',
  bedrijfsnaam: 'Studio Janssens',
  contactpersoon: 'Jan Janssens',
  email: 'jan@studio.nl',
  telefoon: '0301234567',
  adres: 'Dorpsstraat 1',
  plaats: 'Utrecht',
  kvk: '12345678',
  btwNummer: 'NL001234567B01',
  eersteLijn: true,
  verkoop: true,
  branches: 'kapper',
  talen: 'nl',
  landen: 'nl',
  opmerking: 'Graag volgende week bellen.',
  status: 'new',
}

const invite = {
  token: 'invite',
  email: 'jan@studio.nl',
  bedrijfsnaam: 'Studio Janssens',
  contactpersoon: 'Jan Janssens',
  telefoon: '0301234567',
  adres: 'Dorpsstraat 1',
  kvk: '12345678',
  eersteLijn: true,
  verkoop: true,
  opmerking: 'Graag volgende week bellen.',
}

const interesse = (overrides: Record<string, unknown> = {}) => ({
  email: 'attacker@example.com',
  bedrijfsnaam: 'Niet Studio',
  domein: 'https://Studio.nl/over-ons',
  contactpersoon: 'Mallory',
  telefoon: '0699999999',
  bouwtZelf: true,
  verkooptHosting: false,
  opmerking: 'Bel mij.',
  ...overrides,
})

beforeEach(() => {
  runtimeEnv.PARTNER_TOKEN_SECRET = 'token-secret'
})

describe('POST /api/partner-interesse never overwrites an open partner-aanvragen row (F-C36ZW3)', () => {
  it('invite, then public interesse for the same domain: the invited row is unchanged', async () => {
    const store = memoryStore()
    expect((await partnerAanvraagHandler(request(store, invite))).status).toBe(200)
    const invitedBefore = structuredClone(store.rows)

    const res = await partnerInteresseHandler(request(store, interesse()))
    expect(res.status).toBe(200)
    expect(store.update).not.toHaveBeenCalled()
    expect(store.rows[0]).toEqual(invitedBefore[0])
    expect(store.rows).toHaveLength(2)
    expect(store.rows[1]).toMatchObject({ domein: 'studio.nl', email: 'attacker@example.com', status: 'new' })
  })

  it('public interesse, then invite for the same domain: the invite gets its own row and the public row is untouched', async () => {
    const store = memoryStore()
    expect((await partnerInteresseHandler(request(store, interesse()))).status).toBe(200)
    expect(store.rows).toHaveLength(1)
    const publicBefore = structuredClone(store.rows[0])

    const res = await partnerAanvraagHandler(request(store, invite))
    expect(res.status).toBe(200)
    expect(store.update).not.toHaveBeenCalled()
    expect(store.rows[0]).toEqual(publicBefore)

    const invited = store.rows.filter((row) => row.email === 'jan@studio.nl')
    expect(invited).toHaveLength(1)
    expect(invited[0]).toMatchObject({
      domein: 'studio.nl',
      bedrijfsnaam: 'Studio Janssens',
      contactpersoon: 'Jan Janssens',
      telefoon: '0301234567',
      adres: 'Dorpsstraat 1',
      kvk: '12345678',
      eersteLijn: true,
      verkoop: true,
      opmerking: 'Graag volgende week bellen.',
      status: 'new',
    })
  })

  it('invite, public interesse, invite again: the resubmit updates the invited row, not the newer public row', async () => {
    const store = memoryStore()
    expect((await partnerAanvraagHandler(request(store, invite))).status).toBe(200)
    expect((await partnerInteresseHandler(request(store, interesse()))).status).toBe(200)
    const publicBefore = structuredClone(store.rows[1])

    const res = await partnerAanvraagHandler(
      request(store, { ...invite, contactpersoon: 'Jan-Willem Janssens', telefoon: '0307654321' }),
    )
    expect(res.status).toBe(200)
    expect(store.rows).toHaveLength(2)
    expect(store.rows[0]).toMatchObject({
      id: 1,
      email: 'jan@studio.nl',
      contactpersoon: 'Jan-Willem Janssens',
      telefoon: '0307654321',
    })
    expect(store.rows[1]).toEqual(publicBefore)
  })

  it('an invited note that starts like a self-reported row is stored so it does not look self-reported', async () => {
    const store = memoryStore()
    const spoof = 'Zelf aangemeld via /contact. Graag bellen.'
    expect((await partnerAanvraagHandler(request(store, { ...invite, opmerking: spoof }))).status).toBe(200)
    expect(store.rows[0].opmerking).toBe(` ${spoof}`)

    expect((await partnerInteresseHandler(request(store, interesse()))).status).toBe(200)
    expect((await partnerAanvraagHandler(request(store, { ...invite, opmerking: spoof, telefoon: '0307654321' }))).status).toBe(200)
    expect(store.rows).toHaveLength(2)
    expect(store.rows[0]).toMatchObject({ id: 1, email: 'jan@studio.nl', telefoon: '0307654321' })
  })

  it('an invited resubmit still replaces the earlier invited answer when no public row exists', async () => {
    const store = memoryStore()
    expect((await partnerAanvraagHandler(request(store, invite))).status).toBe(200)
    expect((await partnerAanvraagHandler(request(store, { ...invite, telefoon: '0307654321' }))).status).toBe(200)
    expect(store.rows).toHaveLength(1)
    expect(store.rows[0]).toMatchObject({ id: 1, telefoon: '0307654321' })
  })

  it('repeated public interesse for the same domain never overwrites the earlier open row', async () => {
    const store = memoryStore()
    expect((await partnerInteresseHandler(request(store, interesse({ email: 'eerste@example.com', contactpersoon: 'Eerste' })))).status).toBe(200)
    const firstBefore = structuredClone(store.rows[0])

    expect((await partnerInteresseHandler(request(store, interesse({ email: 'tweede@example.com', contactpersoon: 'Tweede' })))).status).toBe(200)
    expect(store.update).not.toHaveBeenCalled()
    expect(store.rows[0]).toEqual(firstBefore)
    expect(store.rows.map((row) => row.email)).toEqual(['eerste@example.com', 'tweede@example.com'])
  })

  it('public interesse past the per-domain cap of open self-reported rows is dropped without touching earlier rows', async () => {
    const store = memoryStore([invitedRow])
    for (const email of ['eerste@example.com', 'tweede@example.com', 'derde@example.com']) {
      expect((await partnerInteresseHandler(request(store, interesse({ email })))).status).toBe(200)
    }
    expect(store.rows).toHaveLength(4)
    const before = structuredClone(store.rows)

    const res = await partnerInteresseHandler(request(store, interesse({ email: 'vierde@example.com' })))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(store.rows).toEqual(before)
    expect(store.update).not.toHaveBeenCalled()
  })

  it('the cap counts only self-reported rows, so an invited row does not block a public submission', async () => {
    const store = memoryStore([invitedRow])
    expect((await partnerInteresseHandler(request(store, interesse()))).status).toBe(200)
    expect(store.rows).toHaveLength(2)
    expect(store.rows[0]).toEqual(invitedRow)
  })

  it('public interesse leaves an invited row that already sits next to a self-reported row unchanged', async () => {
    const store = memoryStore([invitedRow])
    await partnerInteresseHandler(request(store, interesse({ email: 'eerste@example.com' })))
    await partnerInteresseHandler(request(store, interesse({ email: 'tweede@example.com' })))
    expect(store.rows.find((row) => row.id === 1)).toEqual(invitedRow)
    expect(store.update).not.toHaveBeenCalled()
  })
})
