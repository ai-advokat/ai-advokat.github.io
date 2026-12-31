# R82 — isolated staging review (2026-12-31)

Owner dashboard supplied evidence of the separate AI ADVOKAT 4 — STAGING account and newly created empty database. This is operator-observed evidence, not an API attestation. R82 pins that account and D1 UUID in `wrangler.r82-staging.jsonc` with a new Worker name. The existing production, preview, previous staging, and main-only private UAT workflow are unchanged.

**HOLD**: the new Worker is not deployed; remote migrations have not been applied. No remote credential is assumed valid and no production authorization is granted. The closed config has no routes, custom domains, schedules, provider binding or Turnstile credentials. Preview/read-only and ZPP review guards remain enabled. It is not a configuration for real-provider testing yet.

## Rehearsal

- `node scripts/r82-isolated-staging-preflight.mjs`: validates the entire closed configuration, account/database separation, and all 53 frozen migration byte hashes (using the old manifest solely for file integrity, never its remote target).
- `node --test test/r82-isolated-staging.test.mjs`: includes negative target, security configuration and GET request tests.
- PR workflow `r82-isolated-local.yml` runs real local D1 migrations and starts the local Worker with only loopback, no credentials, no provider, and no remote migration. It exercises the existing read-only HTTP harness including ZPP HOLD and exact asset bytes. This is not a live provider or physical microphone result.

## Next owner gate — read-only remote identity

Create a NEW metadata-read-only Cloudflare token scoped to the **AI ADVOKAT 4 — STAGING** account, with D1 Metadata Read (or D1 Read if unavailable); no production account, no all-accounts scope, no write, no Workers deployment privileges. Prefer a short expiry. Never post a token in chat, source, screenshots, or logs. Do not reuse legacy tokens. With owner authorization in a secure local shell, set the token in the process environment as `R82_D1_METADATA_READ_TOKEN` and run `node scripts/r82-isolated-staging-preflight.mjs --remote-readonly`. The only network request is GET of the pinned D1 metadata endpoint; no response body or token is printed. A match is evidence of database identity, not a proof of token scope or right to write.

For later CI, create a separate protected environment `staging-r82-uat`, restricted to the exact reviewed candidate branch and required reviewer if available, with administrator bypass disabled if supported. Do not widen `staging-uat` or transfer its old credentials. No new credential-bearing workflow is enabled by this PR. Review the token permissions and staging account inventory before creating restricted write credentials for the dedicated account.

## Remaining live steps

Separate explicit owner approval for schema initialization on this EMPTY dedicated D1 only; verify bookmark, schema and synthetic-data-only status. Then prepare and review a candidate-only private ingress/deployment and cleanup design, including staging-only provider credential/budget and exact revision proof. No production routing, DNS, write, merge, or deployment. Real bot, FREE, R3, FINAL 20-case, translation and microphone acceptance remain NOT TESTED. Legal source originals and final Human Gate remain HOLD. Physical microphone requires owner device.
