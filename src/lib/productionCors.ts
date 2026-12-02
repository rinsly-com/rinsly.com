/**
 * Drops the local-dev origin from the CORS / CSRF allowlists in production.
 *
 * site-core always allows `http://localhost:3000` (admin + frontend share one
 * origin in `pnpm dev`). On the deployed accp Worker that origin has no use, so
 * it is removed there (Security Info-4, round 3). Dev, tests and the local
 * Worker scripts (NODE_ENV not `production`) keep it.
 */
export const LOCAL_DEV_ORIGINS: readonly string[] = ['http://localhost:3000']

function without(list: readonly string[]): string[] {
  return list.filter((origin) => !LOCAL_DEV_ORIGINS.includes(origin))
}

type CorsLike = '*' | readonly string[] | { origins: '*' | readonly string[]; headers?: string[] }

export function stripLocalOrigins<T extends { cors?: unknown; csrf?: unknown }>(
  config: T,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): T {
  if (nodeEnv !== 'production') return config
  const cors = config.cors as CorsLike | undefined
  if (Array.isArray(cors)) {
    config.cors = without(cors as readonly string[])
  } else if (cors && typeof cors === 'object' && 'origins' in cors && Array.isArray(cors.origins)) {
    config.cors = { ...cors, origins: without(cors.origins as readonly string[]) }
  }
  if (Array.isArray(config.csrf)) config.csrf = without(config.csrf as readonly string[])
  return config
}
