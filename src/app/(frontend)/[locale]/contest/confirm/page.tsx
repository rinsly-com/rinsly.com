import { createContestConfirmRoute } from '@/lib/contestConfirmRoute'

export const dynamic = 'force-dynamic'

const route = createContestConfirmRoute('en')
export const generateMetadata = route.generateMetadata
export default route.Page
