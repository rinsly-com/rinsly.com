# accp pages and globals snapshots

`accp-pages-nl.json` and `accp-pages-en.json` are `GET https://accp.rinsly.com/api/pages?limit=100&depth=0&pagination=false&draft=false&locale=nl|en`
(public, published documents, no credentials), refreshed on 22 Dec 2026 (Europe/Amsterdam). Only the Lexical
rich-text bodies are replaced by `{ "root": "<rich text omitted>" }`; every id and plain-text field is untouched.
`tests/unit/contentAllowlist.unit.spec.ts` uses them to prove every pinned row id belongs to a real marketing page
and that no legal page block id is ever allowlisted. Refresh them together with `src/contentAllowlist.ts` whenever
`node scripts/content-allowlist-ids.mjs --write` is run. The page hidden from the public API (`/cases`) is not in
the snapshot.

`accp-header-nl.json` and `accp-header-en.json` are `GET https://accp.rinsly.com/api/globals/header?depth=0&draft=false&locale=nl|en`
(public), reduced to `id`, `navItems`, `cta`, and `globalType`.

`accp-footer-nl.json` and `accp-footer-en.json` are `GET https://accp.rinsly.com/api/globals/footer?depth=0&draft=false&locale=nl|en`
(public), reduced to `id`, `tagline`, `menuItems`, `infoLinks`, `copyright`, and `globalType`. The identity fields
(`kvk`, `btw`, `email`, `phone`, `address`, `logo`) are omitted on purpose: the allowlist keeps them closed.

On 29 Dec 2026 the page snapshots were updated from the published accp content only for the FAQ rows
added and the Op maat bullet removed by migration 20261229_170000_copy_faq_rows_and_op_maat_bullet.
The rest remains the 22 Dec snapshot; the contact phone rows retained here (and in the allowlist) no longer
exist on accp and were left out of that scoped change.
