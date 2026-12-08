import config from '@payload-config'

import { createEditorDraftHandlers } from '@rinsly-com/site-core/editor/save'
import { siteConfig } from '@/site.config'
import { EDITOR_SITE_ID, EDITOR_TENANT, editorDevOrigins, editorExtraBlocks } from '@/lib/editorScope'

const origins = editorDevOrigins()

export const { GET, POST } = createEditorDraftHandlers({
  siteId: EDITOR_SITE_ID,
  tenant: EDITOR_TENANT,
  siteConfig,
  config,
  extraBlocks: editorExtraBlocks,
  ...(origins ? { origins } : {}),
})
