# Contest rate limits

The `rinsly-accp` Worker declares these Workers Rate Limiting bindings in `wrangler.jsonc`. Both the acceptance site and the production public site call this Worker's contest API. The static production Worker (`wrangler.static.jsonc`) has no runtime and needs no bindings.

| Binding | namespace_id | Key | Limit per 60 seconds |
| --- | --- | --- | --- |
| `RINSLY_CONTENT_RATE_LIMITER` (existing) | 2102 | Content endpoint | 20 |
| `RINSLY_CONTEST_SUBMIT_RATE_LIMITER` | 2103 | `ipHash` | 5 submissions |
| `RINSLY_CONTEST_RECIPIENT_RATE_LIMITER` | 2104 | `ipHash:recipientHash` | 3 submissions |
| `RINSLY_CONTEST_TOKEN_RATE_LIMITER` | 2105 | `ipHash` | 120 requests, shared by `/details` and `/bevestigen` |

burojazz uses 2101 and Outreach uses 1. Do not reuse these namespace ids: Cloudflare shares counters between bindings with the same id in one account.

The submission checks run on valid entries before the first D1 write. Invalid entries and honeypot submissions do not consume these limits. The token checks run before reading the token, so malformed and unknown tokens also count. Only `cf-connecting-ip` supplies the IP; IPv6 addresses share a /64 bucket. Token requests without that header share a separate fallback bucket.

A rejected request returns `429 {"ok":false,"error":"rate_limited"}`. It does not store an entry or consume a confirmation token. Allowed submissions still enforce the existing 24-hour D1 insert-first caps: 5 submissions per IP, 3 mails per IP and recipient, and 10 mails per recipient. Cloudflare's binding is approximate and per location, so it does not replace those caps.

If a binding is missing, the handler continues with the previous protections. If a binding throws or returns an invalid result, the handler logs the binding name and does the same. This keeps local development and unit tests working and lets confirmation continue during a limiter outage.

## Fleet rollout (people)

1. Before merging, confirm that namespace ids 2103, 2104 and 2105 are still unused in the Cloudflare account.
2. No separate Cloudflare resource or secret is needed. After a person merges the PR, the normal CI deployment of `rinsly-accp` creates the bindings from `wrangler.jsonc`.
3. Fleet checks Cloudflare dashboard → Workers → `rinsly-accp` → Settings → Bindings and confirms all three contest bindings exist.
4. Fleet smoke-tests a normal contest entry, opening its mail link, and confirming it, using an approved test procedure. If any binding is missing, fix the configuration through a reviewed change and the normal deployment; until then the D1 caps remain active.
5. To roll back, revert the PR through the normal review and deployment process.
