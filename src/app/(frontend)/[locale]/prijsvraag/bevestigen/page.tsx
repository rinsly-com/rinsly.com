import { createContestConfirmRoute } from '@/lib/contestConfirmRoute'

export const dynamic = 'force-dynamic'

const route = createContestConfirmRoute('nl')
export const generateMetadata = route.generateMetadata
export default route.Page
