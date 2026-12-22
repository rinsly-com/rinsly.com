import type { BlockRenderer } from '@rinsly-com/site-core'

import type { Page } from '@/payload-types'
import { Contact } from '@/components/custom/Contact'
import { Diagram } from '@/components/custom/Diagram'
import { RevenueCalculator } from '@/components/custom/RevenueCalculator'
import { productRenderers } from '@/components/custom/product/renderers'
import { storyRenderers } from '@/components/custom/StoryHero'
import { closeRenderers } from '@/components/custom/pageClose'
import { serviceRenderers } from '@/components/custom/serviceRenderers'
import { ContestOrRichText } from '@/components/contest/ContestProse'
import { contestRenderers } from '@/components/contest/renderers'
import { isKvkCollectionEnabled } from '@/lib/kvkCollectionFlag'

type BlockOf<T extends string> = Extract<NonNullable<Page['layout']>[number], { blockType: T }>

/**
 * The engine hands renderers a loose `AnyBlock`, so narrowing to a generated
 * block type needs a double assertion whenever that type has a required field
 * (`diagram.kind`). The dispatch key already guarantees the shape.
 */
// The type parameter is how each call site names its block. The assertion is the use.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
const as = <T,>(block: unknown): T => block as T

/**
 * Rinsly's custom block renderers, passed to the engine's route factories.
 *
 * `contact` OVERRIDES the engine's core renderer (app renderers take precedence
 * for the same blockType) to mount the OfferteForm wizard; the others are
 * blocks the engine does not have, registered via `extraBlocks` in
 * payload.config.ts (the product-led ones: src/blocks/product).
 */
export const extraRenderers: Record<string, BlockRenderer> = {
  contact: (block, locale) => (
    <Contact {...as<BlockOf<'contact'>>(block)} locale={locale} kvkCollectionEnabled={isKvkCollectionEnabled()} />
  ),
  revenueCalculator: (block, locale) => (
    <RevenueCalculator {...as<BlockOf<'revenueCalculator'>>(block)} locale={locale} />
  ),
  diagram: (block, locale) => <Diagram {...as<BlockOf<'diagram'>>(block)} locale={locale} />,
  // The product-led blocks; the same list feeds live preview (PreviewShell).
  ...productRenderers,
  ...storyRenderers,
  ...closeRenderers,
  ...serviceRenderers,
  // The prijsvraag entry form (BD-20); same list in both maps.
  ...contestRenderers,
  // Landing only: the contest page marks itself. Every other rich text
  // block still uses the engine renderer.
  richText: (block, locale, edit) => (
    <ContestOrRichText {...as<BlockOf<'richText'>>(block)} locale={locale} edit={edit} />
  ),
}

/**
 * Home suppresses the contestBar block so the homepage never renders a banner
 * linking to /nl/prijsvraag while the contest is inactive on prod.
 */
export const homeExtraRenderers: Record<string, BlockRenderer> = {
  ...extraRenderers,
  contestBar: () => null,
}
