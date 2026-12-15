import type { BlockRenderer } from '@rinsly-com/site-core'

import { contestEntriesOpen } from '@/lib/contestWoerden'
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
  contestEntry: (block, locale) => (
    <ContestEntryForm
      {...as<ContestEntryBlock>(block)}
      locale={locale}
      entriesOpen={contestEntriesOpen()}
    />
  ),
  contestBar: (block, locale) => <ContestBar {...as<ContestBarFields>(block)} locale={locale} />,
}
