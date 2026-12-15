import type { BlockRenderer } from '@rinsly-com/site-core'

import type { ContestEntryBlock } from '@/payload-types'

import { ContestBar, type ContestBarFields } from './ContestBar'
import { ContestEntryForm } from './ContestEntryForm'

// The type parameter is how each call site names its block. The assertion is the use.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
const as = <T,>(block: unknown): T => block as T

/**
 * Renderer for the `contestEntry` block, shared by the server map
 * (`@/blockRenderers`) and live preview (`@/components/PreviewShell`), the
 * same pattern as the product-led blocks.
 */
export const contestRenderers: Record<string, BlockRenderer> = {
  // No env here: this map also runs in PreviewShell (client). The entries flag comes from
  // ContestEntriesFlagProvider (template.tsx), a boolean the server resolved.
  contestEntry: (block, locale) => (
    <ContestEntryForm {...as<ContestEntryBlock>(block)} locale={locale} />
  ),
  contestBar: (block, locale) => <ContestBar {...as<ContestBarFields>(block)} locale={locale} />,
}
