import config from '@payload-config'

import { createEditorMediaHandlers } from '@rinsly-com/site-core/editor/media'
import { siteConfig } from '@/site.config'
import { EDITOR_SITE_ID, EDITOR_TENANT, editorDevOrigins } from '@/lib/editorScope'

const origins = editorDevOrigins()

export const { POST } = createEditorMediaHandlers({
  siteId: EDITOR_SITE_ID,
  tenant: EDITOR_TENANT,
  siteConfig,
  config,
  ...(origins ? { origins } : {}),
})
