import type { BlockRenderer } from '@rinsly-com/site-core'

import type { Page } from '@/payload-types'

import { ServiceRows } from './ServiceRows'

type ServicesBlock = Extract<NonNullable<Page['layout']>[number], { blockType: 'services' }>

export const serviceRenderers: Record<string, BlockRenderer> = {
  services: (block, _locale, edit) => <ServiceRows block={block as ServicesBlock} edit={edit} />,
}
