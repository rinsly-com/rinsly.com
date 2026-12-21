# Content endpoint (rinsly.com)

`POST https://accp.rinsly.com/api/rinsly/content` lets a signed operator (Marketeer) edit
marketing copy on existing pages and globals without a code PR. It comes from `@rinsly-com/site-core`
(0.41.4 here). This page is the runbook: what is built, how Fleet/Yaron turn it on, how to use it,
how to turn it off, and how to regenerate or extend the allowlist.

Who does what:

| Step                                                                                     | Who                                                                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Code, allowlist, tests, this runbook                                                     | Builder (PR, Yaron merges; content-endpoint PRs never auto-merge)  |
| `rinsly content setup` (Access app, service token, rate-limit rule, key, Worker secrets) | Fleet or Yaron, with a Cloudflare token that is not on the bot box |
| Setting `RINSLY_CONTENT_ENABLED`                                                         | Yaron's OK, then Fleet or Yaron                                    |
| Who holds the private signing key                                                        | Yaron decides (Marketeer or Fleet)                                 |
| Any remote D1 write (migrations, seed)                                                   | Yaron's OK                                                         |

## State of the code

- `contentEndpoint: true` in `src/payload.config.ts`, the `content_audit` / `content_replay`
  migration (`20261126_232114_content_endpoint`) and the `RINSLY_CONTENT_RATE_LIMITER` binding
  (`wrangler.jsonc`, 20 per 60 s, `namespace_id` 2102) are on develop (#106, #108).
- `src/contentAllowlist.ts` is the generated allowlist; see "Allowlist: regenerate or extend".
- **Off by default.** The route answers 404 until `RINSLY_CONTENT_ENABLED` is set on the accp
  Worker. It also stays closed without the Access secrets and without the rate-limit binding.
- **accp only.** Prod (`rinsly.com`) is a static export with no runtime and no D1, so it never
  serves this route. Nothing in this repo sets `RINSLY_CONTENT_ENABLED`, `RINSLY_CONTENT_KILL`
  or `RINSLY_CONTENT_ALLOWLIST`.
- **`RINSLY_CONTENT_ALLOWLIST` stays unset.** When that Worker variable is set it _replaces_ the
  allowlist in code. The code list is reviewed in a PR; an env value is not. Do not set it.

## What the endpoint may write

The allowlist covers **full marketing copy** across all published marketing pages, SEO metadata,
rich-text marketing documents, and the `header` and `footer` globals (both `nl` and `en`),
pinned by exact Payload row id:

- **`collections.pages` (plain text):**
  - `meta.title`, `meta.description` (localized SEO metadata; applies to every page).
  - Every marketing plain-text leaf across all 20 block types on all 13 marketing pages (`/home`,
    `/partnerprogramma`, `/platform`, `/prijzen`, `/website`, `/over`, `/contact`,
    `/website-laten-maken-woerden`, `/prijsvraag`, `/website-voor-cultuur`,
    `/website-voor-praktijken`, `/website-voor-kantoren`, `/voor-ontwerpstudios`), pinned
    by exact block and array row id.
- **`documents.collections.pages` (whole rich-text Lexical documents):**
  - `richText` block `content` and `accordion` block `items.<rowId>.body` on marketing pages only,
    pinned by exact block and row id.
- **`globals.header`:**
  - `cta.label` and every `navItems.<rowId>.label` (both locales).
- **`globals.footer`:**
  - `tagline`, `copyright`, every `menuItems.<rowId>.label`, and every `infoLinks.<rowId>.label`
    (both locales).

**Send row-id paths.** The allowlist check runs on the path as sent; numeric array indexes
(`layout.0.header.title`) and wildcards (`*`) are denied.

### Explicitly refused (default-deny)

- **Legal pages (`LEGAL_SLUGS`):** `privacy`, `voorwaarden`, `domeinnaamregistratie`,
  `prijsvraag-actievoorwaarden`, and `prijsvraag-privacy`. Zero block or rich-text document ids
  from legal pages are ever allowlisted.
- **Non-content, auth, system, and submission collections:** `users`, `media`, `content-audit`,
  `content-replay`, `payload-*`, `offertes`, `check-aanvragen`, `check-runs`,
  `partner-aanvragen`, `actie-inzendingen`, `actie-inzending-pogingen`.
- **Page admin/routing fields:** `slug`, `title`, `meta.noindex`, `meta.image`, `workflowStatus`,
  `_status`.
- **Styling, layout, link targets, icons, and uploads:** `variant`, `layout`, `alignment`, `width`,
  `kind`, `frameKind`, `anchor`, `url`, `page`, `type`, `newTab`, `icon`, `logo`, `featured`,
  `recommended`, `included`, `showForm`, `showPhone`.
- **Company identity fields on `footer`:** `email`, `phone`, `address`, `kvk`, `btw`, `logo`.
- **Lawyer-mandated contest legal/transactional fields on `contestEntry`:** `boxes.*`,
  `privacyLine*`, `organiser`, `verifyEmail.*`, `errors.*`, `labels.*`, `messages.*`.
- **Creating new pages or adding/removing/reordering blocks and array rows** (not supported by
  `site-core`'s content endpoint; requires a CMS edit or migration).

## Enable on accp (in this order)

Preconditions: #106 (site-core 0.26.10), #108 (endpoint config, migration, rate-limit binding)
and the change that adds `src/contentAllowlist.ts` are merged and accp is deployed.

1. **Check the migration is applied** (read only):
   `pnpm exec wrangler d1 migrations list rinsly-accp --remote` shows nothing pending.
   If a migration is ever pending, take a Time Travel bookmark first
   (`pnpm exec wrangler d1 time-travel info rinsly-accp`); restore line:
   `wrangler d1 time-travel restore rinsly-accp --bookmark=<id>`.
2. **Check the allowlist is current** (read only, public GET):
   `node scripts/content-allowlist-ids.mjs --check` says `up to date`.
3. **Plan the setup, then apply** (Fleet or Yaron; needs `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID` with the scopes in the site-core README, "API token permissions"):
   ```
   rinsly content setup rinsly --env accp --fleet ~/Rinsly/Web/Core/fleet.json
   rinsly content setup rinsly --env accp --fleet ~/Rinsly/Web/Core/fleet.json --apply
   ```
   `--apply` creates the Access app for `accp.rinsly.com/api/rinsly/content`, one service
   token (file in `~/.config/rinsly/`, mode 600), the per-zone WAF rate-limit rule, an Ed25519
   key pair (private key stays on that machine) and the Worker secrets
   `RINSLY_ACCESS_TEAM_DOMAIN`, `RINSLY_ACCESS_AUD`, `RINSLY_CONTENT_SITE` (`rinsly`),
   `RINSLY_CONTENT_PUBLIC_KEYS`, `RINSLY_CONTENT_IP_SALT`. It never sets
   `RINSLY_CONTENT_ENABLED`. Do not use `--env prod`: prod has no endpoint.
4. **Hand over the key.** Yaron decides who holds the private key and the service-token file.
   Never put either in git, chat, a ticket or a log.
5. **Set `RINSLY_CONTENT_ENABLED=1` on the `rinsly-accp` Worker, last, on Yaron's OK.** Set it
   the way Fleet sets the other Worker secrets, never in `wrangler.jsonc`, never in git.
6. **Smoke test (reads and dry-runs only):** see "Use". A path outside the list must come back
   denied; a `set` without `--apply` must answer `dry-run`.

## Use

Environment for the CLI (site-core `rinsly` binary), on the operator's machine:
`RINSLY_CONTENT_SITE=rinsly`, `RINSLY_CONTENT_KEY_ID` (`rinsly.<yyyy-mm>`),
`RINSLY_CONTENT_PRIVATE_KEY_FILE`, `RINSLY_ACCESS_AUD`, `RINSLY_ACCESS_CLIENT_ID` and
`RINSLY_ACCESS_CLIENT_SECRET`. The CLI targets accp unless you pass `--prod`. `--locale` is
required (`nl` or `en`).

```
# read (returns the stored value and, for rows, the id path)
rinsly content get rinsly --collection pages --id 7 --path meta.title --locale nl
rinsly content get rinsly --collection pages --id 7 --path layout.<blockId>.header.title --locale nl

# change: dry-run first (default), --expect must be the current value
rinsly content set rinsly --collection pages --id 7 --path meta.title --locale nl \
  --value '"Nieuwe titel"' --expect '"Oude titel"'
# then the same command with --apply
```

Page ids on accp: home 1, privacy 2, voorwaarden 3, partnerprogramma 4, platform 5,
prijzen 6, website 7, over 8, contact 9, cases 10 (noindex, route 404s while
`RINSLY_CASES_PAGE_ENABLED` is off), website-laten-maken-woerden 11 (noindex).

Rules of use:

- **Every `--apply` publishes the page and starts a production rebuild** (`onContentPublished`
  triggers the static deploy). Batch edits; there is no draft state for endpoint writes.
- If an editor has a newer unpublished draft of that page, the write is refused (`conflict`).
- A stale `--expect` skips the write.
- Writes are audited in `content-audit` (30 days). Revert a change with another `set` whose
  `--expect` is the new value.
- The wording rules from Lawyer and Marketeer apply to what you write; the endpoint only moves
  strings.

## Kill switch

Fastest first:

1. Set `RINSLY_CONTENT_KILL=1` on the `rinsly-accp` Worker. The route answers 404 at once.
2. Remove `RINSLY_CONTENT_ENABLED`.
3. Revoke one key: add its id to `RINSLY_CONTENT_REVOKED_KEY_IDS`.
4. Disable the Access application or delete the service token in Cloudflare Access.
5. To remove a path for good: regenerate without it (or edit the spec) and merge the PR.

## Allowlist: regenerate or extend

`src/contentAllowlist.ts` is generated by `scripts/content-allowlist-ids.mjs` from the published
pages and globals APIs of accp (`GET /api/pages?limit=100&depth=0&pagination=false&draft=false&locale=nl|en`,
`GET /api/globals/header`, and `GET /api/globals/footer`, public, no credentials). It only reads;
it never touches a database, a secret, or the endpoint. A local dev server on a locally seeded
database works the same way: `--url http://localhost:3000`.

```
node scripts/content-allowlist-ids.mjs                  # print the module
node scripts/content-allowlist-ids.mjs --check          # exit 1 when the file is stale
node scripts/content-allowlist-ids.mjs --write          # rewrite src/contentAllowlist.ts
node scripts/content-allowlist-ids.mjs --nl nl.json --en en.json   # offline, print/check only
```

Output is deterministic and sorted by page slug, block id, and row id. If an unknown `blockType`
appears on a marketing page, or a row id fails `ID_RE`, the script fails closed instead of guessing.

- **Ids went stale or a new marketing page/block was published** (for example when `/cases` is
  enabled): run `--write`, refresh the `tests/unit/fixtures/accp-*.json` snapshots, run
  `pnpm run test:unit`, and open a PR.
- **Add a new block type:** add its strictly content-only plain-text leaves to
  `MARKETING_BLOCK_TEXT_FIELDS` (and any rich-text leaves to `MARKETING_BLOCK_DOCUMENT_FIELDS`),
  never adding styling/enum/URL/anchor/icon/legal fields.
- Every allowlist change is a content-endpoint change: Cursor Bugbot + QC Lead security review
  (90%+) and **Yaron merges** (merge commit, no auto-merge).
- Never loosen to `layout.*.header.title` or `layout.*.content`: `site-core`'s wildcard matcher
  has no per-slug exclusion, so wildcards would open legal pages.

## Tests

`pnpm run test:unit` runs `tests/unit/contentAllowlist.unit.spec.ts`,
`tests/unit/contentContestPages.unit.spec.ts`, and `tests/unit/nichePages.unit.spec.ts`:

- `parseAllowlist(contentAllowlist)` accepts every entry without drops.
- Every path in `collections.pages`, `globals.header`, `globals.footer`, and
  `documents.collections.pages` is verified as a real writable leaf against rinsly.com's actual
  Payload schemas (`buildPages`, `Header`, `Footer`).
- Rich-text paths are accepted only by `isDocumentAllowlisted` and refused by plain-text
  `isAllowlisted`.
- All 13 marketing pages, both globals, SEO metadata, niche landings, and rich-text bodies are
  covered, while all legal pages (`LEGAL_SLUGS`), non-content/auth/system/submission collections,
  styling/URL/admin fields, and Lawyer-mandated `contestEntry` legal/email fields are explicitly
  refused.
- `src/contentAllowlist.ts` matches regeneration from `tests/unit/fixtures/accp-*.json` verbatim.
