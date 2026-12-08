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

export function totpOptionForEnv(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): false | { require: 'admin' } {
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
