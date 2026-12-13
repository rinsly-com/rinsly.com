# accp page snapshot for the 13 Dec 2026 eyebrow migration

`accp-pages-2026-12-13-nl.json` and `accp-pages-2026-12-13-en.json` are
`GET https://accp.rinsly.com/api/pages?depth=0&draft=false&limit=100&locale=nl|en` (public, published
documents, no credentials), read on 13 Dec 2026 around 01:25 Europe/Amsterdam, reduced to `id`, `slug`,
`title`, `layout` and `meta`. Lexical rich-text bodies are replaced by `{ "root": "<rich text omitted>" }`
(the migration never reads them); every id and plain-text field is untouched.
`tests/unit/eyebrowRemoval.unit.spec.ts` runs migration 20261213_020000_remove_eyebrows on it.
