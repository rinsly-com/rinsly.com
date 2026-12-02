import { createContestRoute } from '@/lib/contestRoute'

// /nl/prijsvraag/actievoorwaarden: 'Ouderwetste website van Woerden' (terms, BD-20). Paths live in
// src/lib/contestSlugs.ts. force-dynamic on accp like every [locale] route;
// scripts/build-static.mjs rewrites it for the static export.
export const dynamic = 'force-dynamic'

const route = createContestRoute('terms', 'nl')

export const generateMetadata = route.generateMetadata
export default route.Page
