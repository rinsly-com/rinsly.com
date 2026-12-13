import type { Block } from 'payload'

import { contestBarBlock } from '@/blocks/ContestBar'
import { contestEntryBlock } from '@/blocks/ContestEntry'
import { diagramBlock } from '@/blocks/Diagram'
import { productBlocks } from '@/blocks/product'
import { revenueCalculatorBlock } from '@/blocks/RevenueCalculator'

/**
 * Factory site and tenant for the v2 editor. Propose accepts `rinsly.com`
 * only (`EDITOR_PROPOSE_SITE_ALLOWLIST`). Save, media, and the page routes
 * must pass the same pair, or a user with `editorSites` / `tenant` set is
 * denied.
 */
export const EDITOR_SITE_ID = 'rinsly.com'
export const EDITOR_TENANT = 'rinsly'

export const editorExtraBlocks: Block[] = [
  revenueCalculatorBlock,
  diagramBlock,
  ...productBlocks,
  contestEntryBlock,
  contestBarBlock,
]

/**
 * Local `next dev` origins. Passing `origins` replaces the derived
 * `https://accp.rinsly.com` list, so leave `EDITOR_DEV_ORIGINS` unset on accp.
 */
export function editorDevOrigins(): string[] | undefined {
  const raw = process.env.EDITOR_DEV_ORIGINS
  if (!raw) return undefined
  const origins = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return origins.length > 0 ? origins : undefined
}
