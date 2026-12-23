import type { MetadataRoute } from 'next'

import { readServerEnv } from '@/lib/env'
import { buildRobotsConfig } from '@/lib/robotsPolicy'
import { siteConfig } from '@/site.config'

export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  return buildRobotsConfig({
    isStaticExport: readServerEnv().BUILD_STATIC === 'true',
    siteConfig,
  })
}
