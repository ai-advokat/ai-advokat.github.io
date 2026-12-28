# R81 — operator-assisted closure, review only (2026-12-28)

## Source intake

- 7/2011: [public archive of Gazette issue](https://healthrights.mk/?page_id=228), item 5 under civil procedure. Retrieved 132-page PDF (3,454,095 bytes); SHA-256 `7ff032e450c7df7a8145af73563addf653e3a44c0d2e6380b38e0335f5a09f37`. Local text inspection found the consolidated law heading. Mirror copy, not independently authenticated; no corpus import.
- 124/2015: [official LDBIS act PDF](https://ldbis.pravda.gov.mk/PdfFiles/egrtvyvozaj4ypsemo3mrpri.pdf#page=1), act 20151243679, 23 July 2015. Search index exposed the text; direct binary retrieval returned 503, including three alternate LDBIS links. The public archive alternative returned HTML, not a PDF. No byte hash asserted.
- 151/2026: [official register](https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234), [official PDF link](https://ldbis.pravda.gov.mk/PdfFiles/nte1xyftgqsdalu4tqpsxa1j.pdf). Third-party issue listing identifies act 2194; original binary and electronic seal not verified. Retain R79 transition HOLD, including article 517 and application date ambiguity. No legal text imported.

Store PDFs privately outside the repository, using ZPP_7-2011.pdf, ZPP_124-2015.pdf, ZPP_151-2026.pdf. With Node 22 and local Poppler pdftotext, run `node scripts/r81-operator-preflight.mjs /path/to/private-pdfs`. It prints only candidate metadata (not PDF text), checks basic PDF framing, hashes original bytes, parses those same bytes, and checks indicative headings. It always exits 1 with HOLD: structural inspection is not originality, seal validation, legal applicability, or release authorization. A legal reviewer must verify the originals and date/transition rules before updating R80 evidence.

## Owner actions (no secrets shared)

1. In GitHub Settings > Environments > staging-uat inspect required reviewers, branch restrictions and secret names: HG2_C_UAT_WORKER_TOKEN_B, HG2_C_UAT_D1_TOKEN_W, UAT_OPENAI_API_KEY. Never share values. Check Cloudflare dashboard that the named staging Worker and database are independent of production and preview, credential scope is staging-only, private ingress baseline is closed, tests use synthetic data and costs are approved. If isolation cannot be established, use a separate dedicated staging account instead.
2. Existing private Zoki workflow is main-only and intentionally remains so. A separate candidate-specific protected runner/environment is required for real tests against R81 rather than main. Review its exact SHA and configuration with the account owner before enabling or authorizing it. Do not widen the existing protected workflow, dispatch main as a substitute, or run deployment from this preflight. Actual staging provider operations and remote account changes are not done by R81.
3. Physical microphone: record a non-sensitive test sentence and verify clear playback on owner's device; after isolated candidate staging is authorized, run real dictation on BOTH bots, confirm text, release mic tracks and submit separate exact-revision receipts. No raw audio in repo.
4. In authorized staging, test both bots, R3, FINAL 20-case, FREE, translation, microphone, private access, cleanup, and verify Pages asset parity. Collect non-secret exact-revision evidence, then evaluate R80 gates. No production activation until separate explicit approval for exact candidate, approved release plan and post-activation verification.

No deploy, workflow dispatch, credential transfer, production change or release authorization is part of this revision.
