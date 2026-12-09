# ARKANA Hybrid Legal System R02 — review candidate
Date: 2026-12-08 · owner mandate: implement useful competitive lessons on the existing AI Advokat hybrid, without copying a competitor's corpus, UI, code or protected materials.

Public product name: ARKANA Hybrid Legal System (AHLS) — АРКАНА, Хибриден правен систем. Existing internal API paths, action IDs, migration and version identifiers remain unchanged for compatibility. The system provides legal research and work-product support, not intelligence-service, surveillance or law-enforcement investigative functions.

## Scope, user and evidence
Citizens and legal professionals need fast discovery of public materials and tools, selected references, explicit jurisdiction/date and reproducible navigation. The existing Hybrid 10, Command Center, Secure Case Workspace, Academy, legal evidence gates and public APIs are reused; their runtime status is not asserted by a link. Benchmark input: user-supplied Paragraf Lex Play listing (stated update 17 September 2026) and preceding public-product comparison. No proprietary content or credentials imported. Base main 91a5251b62e32d50351773c6960e97c9d4b6bdbb includes verified #740 dependency fix. R01 professional language PR #742 (5/5 workflow success reported before R02 build) remains separate; no live language quality claim.

## 15 capability dispositions
1. Legal Super Search — NEW: explicit public /api/search metadata/summary matches with source/type/status/jurisdiction filters; separate /api/articles search in selected instrument and date, no cross-version merge. Not comprehensive semantic search of every country or document.
2. My Legal Library — NEW: local opt-in selection of fixed tool IDs and public instrument keys; session default; explicit clear; no user notes, query history, case narratives, personal case files or AI answers.
3. Legal Knowledge Graph — REUSE: existing Law/Bylaw and Article/Case-Law modules. Full interactive cross-instrument graph is not added here.
4. Legal Time Machine — REUSE: existing module and article-result handoff.
5. Smart Consolidator — REUSE: existing diff; no automatic legal-status promotion or new consolidation algorithm.
6. Legal Radar — NEW: user-triggered public catalogue refresh and same-session watched metadata comparison. Not evidence of amendment/repeal and no automatic notifications.
7. Offline Legal System — PARTIAL: static reference UI in existing offline fallback, after service worker install, no current-law/AI caching and no local inference. Full signed, rights-cleared corpus and model benchmark remain blocked.
8. Legal Sync — PARTIAL: manual import/export of identifier-only JSON with verified SHA-256; hash is not a signature, source authentication, freshness or sync service. Imported references remain unverified; no external transfer.
9. Legal Document Studio — REUSE: existing professional tools; no new drafting model or private access.
10. Legal Agent Marketplace — PARTIAL: navigable existing agent registry and authority boundaries, not paid marketplace, no third-party execution or new permissions.
11. Legal Office — REUSE: existing Secure Case Workspace, no new case persistence or access rules.
12. Legal Academy — REUSE: existing portal, no new programme, enrollment, accreditation or payment activation.
13. Balkan/EU Legal Bridge — PARTIAL: API supports only MK/EU/ECHR filters. Other jurisdictions must pass the corpus roadmap, rights and source-version gates separately.
14. AI Cost Controller — NEW: local token-cost scenario estimator with user-supplied rates, no tariff assumptions, provider request, billing or quota change. Real cost enforcement is a separate runtime task.
15. Legal Quality Engine — REUSE: existing Gold review gate and Human Gate, source status shown in search. R01 language improvement is separate and not claimed live.

## Acceptance and safety
- Browser: existing 10-module interface untouched; R02 integrated in Hybrid page and linked from Legal AI Suite. Responsive CSS, labelled controls, textContent rendering, no HTML injection. Search only by explicit submit, no background collection; credential-free GET; no caching of legal APIs. Reject unsupported jurisdictions/types and invalid dates; filter even if public API returns broader results.
- Preserve returned article wording, explicit reference date, review status, source locator and hash. Bounded display with truncation label; no legal authority inferred by the client. Error on unresolved version or mismatched instrument, no stale fallback.
- Optional persistence only for tool/public instrument identifiers on the current origin; no notes or raw search results. A selected legal subject can still be sensitive; disclose this before opting in. Clear storage explicitly, report inability to delete. Imports validate schema, bounds, digest; imported key is a reference only, no network until user action.
- Offline: static UI assets only in shell v9, public API always fetch-only; Pages parity list includes the module and offline shell. Do not widen cache policy. Offline navigation still fail-closed; cold-start browser/installed PWA test required.
- No new provider calls, secrets, subscriptions, D1 writes, migrations, external notifications, payment or app-store release. No signing keys or actual legal-source export.
- Tests: 12 dedicated Node tests plus repository suite; passing CI must be established from logs, not from this document. Manual staging browser UAT still required: public query + no matches + unavailable API; correct country/type filters; valid/ambiguous date; raw source hash/status; local save/clear and reload; package tampering; offline reload after install and API unreachable; narrow viewport keyboard/focus; Pages/Worker exact asset parity. Use only synthetic/nonconfidential queries. Test real model separately after R01 approval, with bounded quotas and consent. No academic endorsement or full linguistic/legal certification.

## PP-12
Mandate/user/source/scope/acceptance/architecture/build documented; verification and privacy/accessibility/legal review remain gated on CI and actual preview tests. Release candidate with blockers; no production merge or deployment. Review the PR diff, CI job logs, source rights, mobile parity, and independent professional sign-off before owner Human Gate. Rollback: revert the PR (restores prior shell and UI). Existing legal source corpus and provider configuration unchanged. R03 next: trusted signed manifests + local model benchmark on a rights-cleared synthetic corpus, notifications with explicit mandate, true graph cross-country ingestion, mobile signing and actual store review, real cost controls and independent quality evaluation.
