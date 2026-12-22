import 'server-only'

import { readServerEnv } from './env'
import { isKvkFlagOn } from './kvkFlagValue'

/**
 * Client modules must take this boolean already resolved on the server (a prop
 * or the preview provider). The Payload endpoint uses `isKvkFlagOn` directly,
 * because the Payload CLI loads it outside the react-server condition.
 */
export function isKvkCollectionEnabled(): boolean {
  return isKvkFlagOn(readServerEnv().RINSLY_KVK_COLLECTION_ENABLED ?? '')
}
