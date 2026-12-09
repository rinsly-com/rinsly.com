# accp page snapshots for the 9 Dec 2026 content migrations

Each `accp-<slug>-<locale>.json` is one page from
`GET https://accp.rinsly.com/api/pages?depth=0&draft=false&locale=<locale>` (public, published,
no credentials), saved on 9 Dec 2026 around 12:19 Europe/Amsterdam, reduced to `id`, `slug`,
`updatedAt`, `layout` and `meta`. Rich text is kept in full: the migrations edit it.

- `prijsvraag`, `prijsvraag-actievoorwaarden`: tests/unit/contestPrizeCare.unit.spec.ts
  (migration 20261209_130000_contest_prize_care).
- `prijzen`, `platform`, `website`: tests/unit/pricelistV2Content.unit.spec.ts
  (migration 20261209_140000_pricelist_v2_content).
