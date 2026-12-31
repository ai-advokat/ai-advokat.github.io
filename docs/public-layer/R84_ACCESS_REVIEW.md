# R84 — access-authenticated diagnostic review (2026-12-31)

REVIEW ONLY — NO DEPLOY — NO MERGE — NO PRODUCTION APPROVAL.

## Baseline evidence
- R82 isolated D1 53/53 migrations, GitHub run 52939051709.
- R83 closed Worker deployment, GitHub run 52959459990, closed-deploy job 163968559518: account token, D1 identity, Worker inventory, disabled ingress and binding metadata PASS. No actual HTTP/provider tests.
- R84 config retains the exact isolated account, Worker and database. workers_dev and preview_urls remain false. Empty issuer/AUD/host deny all. No provider bindings, public custom routes or schedules.

## Required staging-only activation sequence (not executed)
1. Owner enables Cloudflare Zero Trust Access for the single isolated Worker, All traffic, restricted to the owner's account. No bypass or all-email-domain policy. Do not enable workers.dev or previews yet. Obtain exact assigned workers.dev hostname, Access issuer (team domain) and application audience (AUD) from the dashboard. These are configuration identifiers, not credentials.
2. Review exact R84 configuration with those identifiers filled in. Verify that Access is bound to the exact Worker and no other routes exist, approve the pinned deployment via protected GitHub environment. Use the existing short-lived isolated deployment token if still active; never use production token. Verify metadata again after updating. Only after verifying Access policy and wrapper configuration may the isolated workers.dev route be enabled; previews remain disabled. If verification fails, leave ingress closed.
3. Verify no-auth/wrong-audience/other-identity denial remotely, owner-authenticated status/health, read-only D1 and ZPP HOLD. Never log Access JWT, cookies, provider keys or API token. No executable UI served by R84 because existing browser assets contain production origins.
4. Later provider phase: dedicated synthetic test records, staging-only provider credential/budget, exact allowed provider routes and requests, no production egress, no real case data, protected browser/automation ingress. Audit browser API origins and dependencies before running both bots, R3, FINAL20, FREE, translation, microphone, and reject production URLs in UAT scripts. Physical microphone needs owner interaction.
5. FINAL operational ZIP and production Pages sync remain gated by separate evidence and Human Gate.

Official Access guidance: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ and https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/. Static asset router does not propagate ctx.access, so R84 verifies the signed Access JWT independently (RS256, issuer, audience, exact owner email, app type, valid dates). No token logging or credential forwarding. Only read-only JSON diagnostics. No service-token acceptance in this candidate.

## ZPP evidence
2015 amendment official-host indexed PDF text accessible, 8 pages, act 20151243679: https://ldbis.pravda.gov.mk/PdfFiles/egrtvyvozaj4ypsemo3mrpri.pdf#page=1. Original bytes and hash not retrieved.
2026 official registry: https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234 lists 2027-01-18 for application. Third-party reproduced Gazette issue https://www.scribd.com/document/1091253272/SLU-BEN-VESNIK-NA-RSM-br-151-od-08-07-2026-pdf shows articles 517–519 on printed page 59; article 517 candidate confirms why first-instance termination and subsequent annulment questions matter. Third-party reproduction is not an authenticated Gazette PDF. R79 official court corroboration of 518–519 retained. Do not resolve the 16/18 January distinction automatically; January 16 is only the quarantine trigger. Legal approval and original PDF bytes still required; no corpus or version activation.

## Acceptance
- Local signed-JWT and adversarial tests: run node --test test/r84-access-readonly.test.mjs
- Local build: run wrangler deploy --dry-run --config wrangler.r84-access-review.jsonc with staged curated assets prepared by R83 preflight.
- Cloudflare Access policy, actual R84 deploy, authenticated HTTPS, real providers, UI and physical mic: NOT TESTED.
- Original PDFs 124/2015 and 151/2026, decision on applicable version: HOLD.
- Final operational handover: HOLD; no production authorization.
