import type { PayloadRequest } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/bindings', () => ({
  getRuntime: () => Promise.resolve({ env: {}, waitUntil: () => {} }),
}))
vi.mock('@/lib/env', () => ({ readServerEnv: () => ({}), readWorkerSecrets: () => ({}) }))
vi.mock('@/lib/siteCheck', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/siteCheck')>()),
  runSiteCheck: async () => {},
}))

import { checkRunStartHandler } from '@/endpoints/checkRun'

const create = vi.fn<(args: { data: { domain: string } }) => Promise<object>>(() => Promise.resolve({}))

function request(url: string): PayloadRequest {
  return {
    json: () => Promise.resolve({ url }),
    headers: new Headers(),
    user: { id: 1 },
    payload: {
      create,
      count: () => Promise.resolve({ totalDocs: 0 }),
      update: () => Promise.resolve({}),
      logger: { error: () => {}, info: () => {} },
    },
  } as unknown as PayloadRequest
}

async function storedDomain(url: string): Promise<unknown> {
  const res = await checkRunStartHandler(request(url))
  expect(res.status).toBe(200)
  const calls = create.mock.calls
  return calls.at(-1)?.[0].data.domain
}

describe('checkRunStartHandler', () => {
  beforeEach(() => create.mockClear())

  it('stores the same domain as the scorecard and preview', async () => {
    expect(await storedDomain('www.example.nl')).toBe('example.nl')
    expect(await storedDomain('www.co.uk')).toBe('www.co.uk')
    expect(await storedDomain('www.com')).toBe('www.com')
  })
})
