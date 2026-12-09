import { createContestRoute } from '@/lib/contestRoute'

// /nl/prijsvraag: 'Ouderwetste website van Woerden' (landing, BD-20). Paths live in
// src/lib/contestSlugs.ts. force-dynamic on accp like every [locale] route;
// scripts/build-static.mjs rewrites it for the static export.
export const dynamic = 'force-dynamic'

const route = createContestRoute('landing', 'nl')

export const generateMetadata = route.generateMetadata
export default route.Page
