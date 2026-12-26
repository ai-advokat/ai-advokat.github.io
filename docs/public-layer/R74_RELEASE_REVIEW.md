# R74 review-only — candidate safety, Pages and ZPP evidence
20 December 2026. Parent R73 ec9957fba5f801b166bc14c0a9b7335985bf854d. No production changes, no source promotion.

## Concrete repairs
- Academy links and lazy embedded bot use same-origin on Worker preview and loopback; public Pages retains existing Worker bot routing with JavaScript. No new provider.
- Root/in-app bot, external bot and selected tools use loopback/same Worker origin rather than inadvertently sending local test data to production. CasePilot export defaults to the same current Worker/loopback origin; its explicit controlled API override remains supported.
- Protected Pages sync now explicitly syntax-checks, copies and verifies the CasePilot export module that its workspace imports, plus the updated Academy and selected entrypoints. Public parity adds Academy page, Academy client, and CasePilot export. No changes to production approval requirement.
- `node scripts/verify-r74-preview-readonly.mjs https://<preview>-ai-advokat-staging.aiadvokat16.workers.dev <exact-40-char-sha>` performs bounded GET-only same-host checks, rejects redirects, does not collect article text, and distinguishes identity, public asset parity, ZPP presence and provider UAT. An HTTP 200 health with missing SHA is NOT identity proof.
- The bot's known versioned route is requested directly to avoid following the redirect. Other redirects are failures.
- This does not enable remote staging credentials, mutate D1, or certify provider capacity. Do not use production membership keys or actual case data in a preview.

## Official ZPP source intake
Official LDBIS records:
- https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=21266 (7/2011 consolidated publication)
- https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=37950 (124/2015 amendment)
- https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234 (later lineage discovery; verify applicability separately).
Original official issues:
- https://slvesnik.com.mk/Issues/FB78A5380E7B004BBFF77315435A17BF.pdf
- https://slvesnik.com.mk/Issues/648214cd0c3541cea73333d3bcb1342d.pdf
Both direct requests 20 Dec returned HTTP 503, 98 bytes non-PDF. No promoted source, no article text fabricated. R73 staging direct GET for articles 184, 274, 322 returned no_articles. Obtain originals, hash, independently review temporal lineage and dates; counsel decision and isolated import are required before a legal corpus PASS.

## Gates
Public Pages marker observed c27f78bc22bc6f2d6a8ea675c901d5555953ac5c while latest verified main was ad71568bf17d2fd1c75cddbfe5e695b60d8f62a4. Protected sync must be approved for exact main; candidate is not main.
R73 preview health HTTP 200, schema 37 ready, but releaseSha/header absent; binding identity/isolation not established. Real AI provider / translation / microphone / R3 / FINAL-20 / membership and case writes NOT TESTED on candidate. Existing protected private UAT workflow is main-only and requires separate staging isolation credentials, synthetic fixtures and approval. Never bypass it with production tokens.
