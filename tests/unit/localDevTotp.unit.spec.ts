import { describe, expect, it } from 'vitest'

import { skipTotpInLocalDev, totpOptionForEnv } from '@/lib/localDevTotp'

function configWithTotpHook() {
  const requireTotpOnLogin = () => undefined
  const keep = () => undefined
  return {
    collections: [
      {
        slug: 'users',
        hooks: { beforeLogin: [requireTotpOnLogin, keep] },
      },
    ],
  }
}

describe('local dev TOTP', () => {
  it('keeps the admin requirement in production', () => {
    expect(totpOptionForEnv('production')).toEqual({ require: 'admin' })
    const config = configWithTotpHook()
    skipTotpInLocalDev(config, 'production')
    expect(config.collections[0]?.hooks.beforeLogin?.map((hook) => hook.name)).toEqual([
      'requireTotpOnLogin',
      'keep',
    ])
  })

  it('drops the login check and the enrolment push in development', () => {
    expect(totpOptionForEnv('development')).toBe(false)
    const config = configWithTotpHook()
    skipTotpInLocalDev(config, 'development')
    expect(config.collections[0]?.hooks.beforeLogin?.map((hook) => hook.name)).toEqual(['keep'])
  })
})
