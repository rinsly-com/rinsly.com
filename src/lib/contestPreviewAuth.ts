import { headers as nextHeaders } from 'next/headers'
import { getPayload } from 'payload'
import { isAdmin } from '@rinsly-com/site-core/access'
import type { PayloadConfigArg } from '@rinsly-com/site-core/lib/pages'

import { resolvePreview, type SearchParams } from './siteCorePreview'

type RoleUser = Parameters<typeof isAdmin>[0]

/**
 * Admin-only preview for contest routes. site-core's `resolvePreview` is
 * "any authenticated Payload user" (`?preview=1` plus a valid session /
 * JWT). Contest drafts on the public path require the admin role, the same
 * `isAdmin` check the rest of this repo uses (`@rinsly-com/site-core/access`).
 * An editor (or any other signed-in non-admin) is treated as a public
 * visitor: published-only, so a draft-only page 404s.
 */
export function isContestPreviewAdmin(user: unknown): boolean {
  return isAdmin(user as RoleUser)
}

export async function loadPreviewUser(config: PayloadConfigArg): Promise<unknown> {
  try {
    const incoming = await nextHeaders()
    const host = incoming.get('host') ?? ''
    const proto =
      incoming.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
    const serverURL = `${proto}://${host}`
    const headers = new Headers(incoming)
    headers.set('origin', serverURL)
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers })
    return user ?? null
  } catch {
    return null
  }
}

export async function resolveContestPreview({
  config,
  searchParams,
  getUser = loadPreviewUser,
}: {
  config: PayloadConfigArg
  searchParams?: SearchParams
  getUser?: (config: PayloadConfigArg) => Promise<unknown>
}) {
  // `resolvePreview` bails on `isStaticBuild()` before reading searchParams.
  const state = await resolvePreview({ config, searchParams })
  if (!state.isPreview) return state
  const user = await getUser(config)
  if (!isContestPreviewAdmin(user)) {
    return { isPreview: false, serverURL: state.serverURL }
  }
  return state
}
