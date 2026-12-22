import config from '@payload-config'

import { createHomeRoute } from '@rinsly-com/site-core/app'
import { siteConfig } from '@/site.config'
import { homeExtraRenderers } from '@/blockRenderers'
import { EDITOR_SITE_ID, EDITOR_TENANT } from '@/lib/editorScope'
import { withXDefault } from '@/lib/siteJsonLd'

// force-dynamic on the accp worker (render live). The static prod build
// (scripts/build-static.mjs) strips this line so `/[locale]` prerenders from
// the layout's locale params.
export const dynamic = 'force-dynamic'

const home = createHomeRoute({
  siteConfig,
  config,
  extraRenderers: homeExtraRenderers,
  // A loader, not an import. The shell is a client module reaching this site's
  // block renderers and, through them, the whole icon barrel; importing it here
  // would ship all of that to every public visitor.
  loadPreviewShell: () => import('@/components/PreviewShell'),
  siteId: EDITOR_SITE_ID,
  tenant: EDITOR_TENANT,
})

// hreflang x-default → the Dutch home (plan 003 T-02).
export const generateMetadata = async (props: Parameters<typeof home.generateMetadata>[0]) =>
  withXDefault(await home.generateMetadata(props))
export default home.Page
