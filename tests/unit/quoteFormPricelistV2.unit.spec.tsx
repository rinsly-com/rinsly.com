/**
 * B7 pricelist v2 (Yaron, 9 Dec 2026): the quote form offers One-pager, Care
 * (recommended), Growth, Op maat (no price) and "Weet ik nog niet"; Managed
 * is gone from the form and from /api/offerte. Stored values stay plain text.
 */
import { readFileSync } from 'node:fs'
import type { PayloadRequest } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Offertes } from '../../src/collections/Offertes'
import { offerteHandler } from '../../src/endpoints/offerte'

vi.mock('../../src/lib/bindings', () => ({
  getRuntime: () =>
    Promise.resolve({
      env: {},
      waitUntil: (task: Promise<unknown>) => void task.catch(() => undefined),
    }),
}))

type CreateArg = { collection: string; data: Record<string, unknown> }
function request(body: unknown) {
  const create = vi.fn((_input: CreateArg) => Promise.resolve({ id: 1 }))
  const sendEmail = vi.fn((_mail: { text: string }) => Promise.resolve(undefined))
  const req = {
    json: () => Promise.resolve(body),
    headers: new Headers({ 'cf-ray': '8f1c2d3e4a5b6c7d-AMS' }),
    payload: {
      create,
      sendEmail,
      logger: { error: vi.fn() },
    },
  } as unknown as PayloadRequest
  return { req, create, sendEmail }
}
const quote = { bedrijf: 'Studio', naam: 'Ada', email: 'ada@example.nl', b2bConfirmed: true }

beforeEach(() => {
  vi.stubEnv('RINSLY_KVK_COLLECTION_ENABLED', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('/api/offerte subscription values', () => {
  it('accepts One-pager, Care, Growth, Op maat and not sure, and stores the value as sent', async () => {
    for (const subscription of ['onepager', 'care', 'partner', 'opmaat', 'onbekend']) {
      const { req, create } = request({ ...quote, subscription })
      const res = await offerteHandler(req)
      expect(res.status, subscription).toBe(200)
      expect(create.mock.calls[0][0].data.subscription).toBe(subscription)
    }
  })

  it('hotfix: accepts legacy Managed (beheerd) from the 3 Dec prod form, stores beheerd, mails beheerd, logs the acceptance', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const { req, create, sendEmail } = request({ ...quote, subscription: 'beheerd' })
      const res = await offerteHandler(req)
      expect(res.status).toBe(200)
      expect(create).toHaveBeenCalledTimes(1)
      expect(create.mock.calls[0][0].data.subscription).toBe('beheerd')
      await vi.waitFor(() => {
        expect(sendEmail).toHaveBeenCalledTimes(1)
      })
      expect(sendEmail.mock.calls[0][0].text).toContain('Abonnement: beheerd')
      expect(warn).toHaveBeenCalledTimes(1)
      const line = String(warn.mock.calls[0][0])
      expect(line).toBe(
        '[offerte] legacy subscription "beheerd" accepted and stored as sent (cf-ray 8f1c2d3e4a5b6c7d-AMS)',
      )
      for (const personal of [quote.bedrijf, quote.naam, quote.email]) {
        expect(line).not.toContain(personal)
      }
    } finally {
      warn.mockRestore()
    }
  })

  it('Security I1: a legacy beheerd request that fails validation (422) logs no warn', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      for (const bad of [
        { ...quote, subscription: 'beheerd', email: 'not-an-email' },
        { ...quote, subscription: 'beheerd', bedrijf: '' },
        { ...quote, subscription: 'beheerd', b2bConfirmed: false },
      ]) {
        const { req, create } = request(bad)
        const res = await offerteHandler(req)
        expect(res.status).toBe(422)
        expect(create).not.toHaveBeenCalled()
      }
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  it('hotfix: every plan value of the prod static form at 1ef0ae7 is accepted', async () => {
    // src/components/OfferteForm.tsx at 1ef0ae7: care, beheerd, partner, opmaat, onbekend.
    for (const subscription of ['care', 'beheerd', 'partner', 'opmaat', 'onbekend']) {
      const { req, create } = request({ ...quote, subscription })
      const res = await offerteHandler(req)
      expect(res.status, subscription).toBe(200)
      expect(create).toHaveBeenCalledTimes(1)
    }
  })

  it('still refuses unknown values', async () => {
    for (const subscription of [
      'managed',
      'one-pager',
      'groei',
      'growth',
      'toString',
      '__proto__',
      '',
    ]) {
      const { req, create } = request({ ...quote, subscription })
      const res = await offerteHandler(req)
      expect(res.status, subscription).toBe(422)
      expect(create).not.toHaveBeenCalled()
    }
  })
})

describe('Offertes collection', () => {
  it('knows onepager and keeps beheerd only as a labelled legacy value', () => {
    const field = Offertes.fields.find(
      (f) => 'name' in f && f.name === 'subscription',
    ) as unknown as {
      type: string
      options: { value: string; label: { nl: string; en: string } }[]
    }
    expect(field.type).toBe('select')
    expect(field.options.map((o) => o.value)).toEqual([
      'onepager',
      'care',
      'beheerd',
      'partner',
      'opmaat',
      'onbekend',
    ])
    expect(field.options.find((o) => o.value === 'beheerd')?.label.nl).toBe('Managed (vervallen)')
  })

  it('needs no SQL migration: subscription is a plain text column with no CHECK constraint', () => {
    const snap = JSON.parse(
      readFileSync('src/migrations/20261207_190000_editor_drafts.json', 'utf8'),
    ) as {
      tables: {
        offertes: {
          columns: Record<string, { type: string }>
          checkConstraints?: Record<string, unknown>
        }
      }
    }
    expect(snap.tables.offertes.columns.subscription.type).toBe('text')
    expect(Object.keys(snap.tables.offertes.checkConstraints ?? {})).toEqual([])
  })
})

describe('OfferteForm plan list', () => {
  const src = readFileSync('src/components/OfferteForm.tsx', 'utf8')
  const list = src.slice(
    src.indexOf('const SUBSCRIPTIONS = ['),
    src.indexOf('] as const', src.indexOf('const SUBSCRIPTIONS = [')),
  )
  it('lists the v2 plans with Dutch and English prices, Care recommended, Op maat without price, no Managed', () => {
    expect(list).toContain(
      "value: 'onepager', nl: 'One-pager', en: 'One-pager', price: '€19,95 / mnd', priceEn: '€19.95 / mo', recommended: false",
    )
    expect(list).toContain(
      "value: 'care', nl: 'Care', en: 'Care', price: '€39,95 / mnd', priceEn: '€39.95 / mo', recommended: true",
    )
    expect(list).toContain(
      "value: 'partner', nl: 'Growth', en: 'Growth', price: '€99,95 / mnd', priceEn: '€99.95 / mo', recommended: false",
    )
    expect(list).toContain(
      "value: 'opmaat', nl: 'Op maat', en: 'Custom', price: '', priceEn: '', recommended: false",
    )
    const rows = list
      .split('\n')
      .filter((line) => line.includes('value:'))
      .join('\n')
    expect(rows.split('\n')).toHaveLength(5)
    expect(rows).not.toMatch(/beheerd|Managed|€49|€99 |€249|€499/)
    expect(list.match(/recommended: true/g)).toHaveLength(1)
  })
})
