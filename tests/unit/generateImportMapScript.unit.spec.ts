import { describe, expect, it } from 'vitest'

import { importMapChildEnv, payloadCliPath } from '../../scripts/generate-importmap-accp.mjs'

describe('generate-importmap-accp script', () => {
  it('forces NODE_ENV=development even when the parent shell has production', () => {
    const env = importMapChildEnv({ NODE_ENV: 'production', PATH: '/bin' } as unknown as NodeJS.ProcessEnv)
    expect(env.NODE_ENV).toBe('development')
    expect(env.RINSLY_IMPORTMAP_TOTP).toBe('admin')
    expect((env as Record<string, string | undefined>).PATH).toBe('/bin')
  })

  it('sets NODE_ENV=development when the parent has none', () => {
    expect(importMapChildEnv({} as unknown as NodeJS.ProcessEnv).NODE_ENV).toBe('development')
  })

  it('runs Payload through node and its bin.js, not the payload.cmd shim', () => {
    expect(payloadCliPath('/repo')).toMatch(/node_modules[\\/]payload[\\/]bin\.js$/)
  })
})
