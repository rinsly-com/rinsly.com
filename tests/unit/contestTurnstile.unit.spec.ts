/**
 * Turnstile on POST /api/actie-inzending (Yaron 13 Dec 01:49, "Add turnstile"): the endpoint is
 * on site-core's `turnstile.protect` list, so the wrapped handler only runs after siteverify
 * passes. A missing or failed token is a 403 and the contest handler never runs. Only the
 * secret, the token and CF-Connecting-IP go to Cloudflare.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { Endpoint, PayloadHandler, PayloadRequest } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { applyTurnstileProtect } from '@rinsly-com/site-core/lib/turnstile'

const SECRET = 'test-secret-not-real'

function req(headers: Record<string, string>): PayloadRequest {
  return {
    headers: new Headers(headers),
    data: undefined,
    payload: { logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } },
  } as unknown as PayloadRequest
}

function wrapped(): { handler: PayloadHandler; inner: ReturnType<typeof vi.fn> } {
  const inner = vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })))
  const endpoints: Endpoint[] = [
    { path: '/actie-inzending', method: 'post', handler: inner as unknown as PayloadHandler },
  ]
  const [ep] = applyTurnstileProtect(endpoints, { protect: ['/actie-inzending'] })
  if (!ep) throw new Error('no endpoint')
  return { handler: ep.handler as PayloadHandler, inner }
}

function siteverify(body: unknown) {
  return vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body), { status: 200 })),
  )
}

describe('contest entry: Turnstile', () => {
  beforeEach(() => {
    vi.stubEnv('TURNSTILE_SECRET', SECRET)
    vi.stubEnv('TURNSTILE_HOSTNAMES', 'rinsly.com,accp.rinsly.com')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('payload.config protects /actie-inzending', () => {
    const src = readFileSync(path.resolve(__dirname, '../../src/payload.config.ts'), 'utf8')
    const list = /turnstile:\s*\{\s*protect:\s*\[([^\]]*)\]/.exec(src)?.[1] ?? ''
    expect(list).toContain("'/actie-inzending'")
  })

  it('missing token: 403, the contest handler never runs, nothing is sent to Cloudflare', async () => {
    const fetchMock = siteverify({ success: true, action: 'actie-inzending', hostname: 'rinsly.com' })
    vi.stubGlobal('fetch', fetchMock)
    const { handler, inner } = wrapped()
    const res = await handler(req({ 'cf-connecting-ip': '198.51.100.7' }))
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'verification_failed' })
    expect(inner).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('failed token: 403 and the contest handler never runs', async () => {
    vi.stubGlobal('fetch', siteverify({ success: false, 'error-codes': ['invalid-input-response'] }))
    const { handler, inner } = wrapped()
    const res = await handler(req({ 'cf-turnstile-response': 'bad', 'cf-connecting-ip': '198.51.100.7' }))
    expect(res.status).toBe(403)
    expect(inner).not.toHaveBeenCalled()
  })

  it('a token for another action or hostname is rejected', async () => {
    for (const body of [
      { success: true, action: 'offerte', hostname: 'rinsly.com' },
      { success: true, action: 'actie-inzending', hostname: 'evil.example' },
    ]) {
      vi.stubGlobal('fetch', siteverify(body))
      const { handler, inner } = wrapped()
      const res = await handler(req({ 'cf-turnstile-response': 'tok', 'cf-connecting-ip': '198.51.100.7' }))
      expect(res.status).toBe(403)
      expect(inner).not.toHaveBeenCalled()
    }
  })

  it('valid token: the handler runs; siteverify gets only secret, token and remote IP', async () => {
    const fetchMock = siteverify({ success: true, action: 'actie-inzending', hostname: 'rinsly.com' })
    vi.stubGlobal('fetch', fetchMock)
    const { handler, inner } = wrapped()
    const res = await handler(req({ 'cf-turnstile-response': 'tok-1', 'cf-connecting-ip': '198.51.100.7' }))
    expect(res.status).toBe(200)
    expect(inner).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    const sent = new URLSearchParams(String(init?.body))
    expect([...sent.keys()].sort()).toEqual(['remoteip', 'response', 'secret'])
    expect(sent.get('response')).toBe('tok-1')
    expect(sent.get('remoteip')).toBe('198.51.100.7')
  })

  it('production without TURNSTILE_SECRET fails closed', async () => {
    vi.stubEnv('TURNSTILE_SECRET', '')
    vi.stubEnv('NODE_ENV', 'production')
    const { handler, inner } = wrapped()
    const res = await handler(req({ 'cf-turnstile-response': 'tok', 'cf-connecting-ip': '198.51.100.7' }))
    expect(res.status).toBe(403)
    expect(inner).not.toHaveBeenCalled()
  })
})
