/** Non-secret wrangler / process env flag. Default off. */
export const KVK_COLLECTION_FLAG = 'RINSLY_KVK_COLLECTION_ENABLED'

/** On only for `1`, `true`, or `yes` (any case, surrounding space ignored). */
export function isKvkFlagOn(raw: string): boolean {
  const value = raw.trim().toLowerCase()
  return value === '1' || value === 'true' || value === 'yes'
}
