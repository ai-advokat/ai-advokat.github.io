# R84.2 — dependency security and source-intake follow-up
Date: 2026-12-31. Isolated review branch; NO MERGE, NO PRODUCTION DEPLOY.

## Dependency finding
Scheduled main audit #1037 (run 52964272951) failed with three high transitive dependency findings through Wrangler/Miniflare/ws. GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525. The same pre-patch lock was used in R84.1.
Change only the existing Miniflare ws override (8.23.1 → 8.23.4) and registry-generated lock entry. Preserve Wrangler 4.156.0 and Miniflare 5.20261023.3-beta. Do not use npm audit fix --force (offered breaking Wrangler downgrade).
Upstream references:
- https://github.com/websockets/ws/releases/tag/8.23.4
- https://github.com/websockets/ws/security/advisories/GHSA-8862-65x6-997w
- https://github.com/websockets/ws/security/advisories/GHSA-25qv-j4h4-x525
Fresh npm ci --ignore-scripts and npm audit --audit-level=high --json locally returned zero vulnerabilities at review time. CI must independently run the same audit, full tests, local Worker HTTP and closed build. Previous R84.1 remote HTTPS 19/19 applies only to its exact prior source; do not relabel it as live provider acceptance of R84.2.

## ZPP
Original-byte requests to both official-host locators returned HTTP 503:
- 124/2015: https://ldbis.pravda.gov.mk/PdfFiles/egrtvyvozaj4ypsemo3mrpri.pdf
- 151/2026 candidate: https://ldbis.pravda.gov.mk/PdfFiles/nte1xyftgqsdalu4tqpsxa1j.pdf (reported by LexPro; official registry metadata separately corroborated).
Updated source-review metadata only. No hash, authentic original bytes, corpus import, legal version selection or legal approval claimed.

## No-spend provider UAT gate
Cloudflare documents a 10,000-neuron daily free allotment on Workers Free; Workers Paid may bill usage beyond it, and certain models require paid billing. https://developers.cloudflare.com/workers-ai/platform/pricing/
Before live provider activation, obtain proof the dedicated staging account is Workers Free (not paid), review applicable model availability and remaining allowance. No OpenAI key or paid fallback; no account plan change. Both anonymized chat routes can use the existing governed FREE Workers AI branch in training-open mode, but professional/OpenAI acceptance remains separate. The previous worker is closed after R84.1. It has no AI binding and no executable browser delivery. Synthetic test inputs only, bounded provider calls and output, no production URLs or actual case data, temporary private ingress and Human Gate. Physical mic requires owner device. Full R3/FINAL20, FREE, translation and voice remain NOT TESTED live until actually observed. Production delivery and final operational ZIP HOLD.
