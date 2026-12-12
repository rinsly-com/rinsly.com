type LoginHook = { name?: string }

type UsersCollection = {
  slug?: string
  hooks?: {
    beforeLogin?: LoginHook[]
  }
}

/** Accp and any production process keep TOTP. `next dev` does not. */
export function localDevSkipsTotp(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv !== 'production'
}

/**
 * Set only by `pnpm generate:importmap` (scripts/generate-importmap-accp.mjs).
 * Outside production TOTP is off, so generating the importMap without this
 * flag writes one without the TOTP admin components and the accp login
 * renders blank. Dev servers no longer regenerate the file on their own
 * (`admin.importMap.autoGenerate: false`, see lib/importMapAutoGenerate.ts). The flag can only turn the TOTP admin UI on, never off, and
 * must never be set on a deployed Worker.
 */
export const IMPORTMAP_TOTP_ENV = 'RINSLY_IMPORTMAP_TOTP'

export function totpOptionForEnv(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  importMapTotp: string | undefined = process.env[IMPORTMAP_TOTP_ENV],
): false | { require: 'admin' } {
  if (importMapTotp === 'admin') return { require: 'admin' }
  return localDevSkipsTotp(nodeEnv) ? false : { require: 'admin' }
}

/**
 * Drop the login code check on this machine. The admin setup redirect is
 * already off when `totp` is false. Production is left unchanged.
 */
export function skipTotpInLocalDev<T>(
  config: T,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): T {
  if (!localDevSkipsTotp(nodeEnv)) return config
  const users = (config as { collections?: UsersCollection[] }).collections?.find(
    (collection) => collection.slug === 'users',
  )
  const beforeLogin = users?.hooks?.beforeLogin
  if (!users?.hooks || !beforeLogin) return config
  users.hooks.beforeLogin = beforeLogin.filter((hook) => hook.name !== 'requireTotpOnLogin')
  return config
}
