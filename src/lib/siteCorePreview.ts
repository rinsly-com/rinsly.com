/**
 * Re-export of site-core's preview gate. The helper is not on the package's
 * public export map, but it is the same function createSlugRoute uses
 * (`?preview=1` + an authenticated Payload session; static builds bail out).
 */
export { resolvePreview, type SearchParams } from '../../node_modules/@rinsly-com/site-core/src/lib/preview'
