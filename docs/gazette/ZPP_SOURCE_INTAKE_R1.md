# ZPP evidence intake R1 — 11 December 2026

## Scope and status
**HELD / NOT FOR IMPORT.** This is the review record for the three supplied ZPP PDFs, not an approved consolidation. Existing draft manifest fields, legal status, validity windows, runtime and D1 are unchanged. The local evidence package contains original files, layout text, heading indexes, target excerpts, QA and a reproducible integrity checker. It is not included in the public repository; its hash and source hashes are pinned in `test/fixtures/zpp/ZPP_MANIFEST_V1_1_DRAFT.json` under `_source_intake_r1`.

## Findings
- 7/2011: 109 pages; 477 numeric and nine lettered article headings, three explicit deleted markers 237/243/281, unexplained numeric gap 317. Do not silently declare 317 repealed or promote the provisional count.
- 124/2015: 8 pages; 51 numbered amending provisions, six nested lettered headings detected. No numeric mention of target articles 184/274/322 in extracted amendment text. Apply all amending provisions via a human-reviewed operations table, including articles 50–51 and staged application. No automatic legal-effect certification.
- 151/2026: 123 pages; all 519 numbered headings found once. Related provisions for old 184/274/322 are new 183/284/342 respectively, not the same numbers. Article 517 depends on a first-instance terminating decision before application, and its subsequent annulment; article 518 is repeal; article 519 provides phased application. Preserve old track where transitional rules require it. Do not rely on date alone for a pending case.
- LDBIS metadata for 151/2026 states 18 January 2027; secondary commentary states 16 January. Exact cutover and digital exception scope/date must be reviewed. No changes to migration 0027 or the published timeline are authorised here.
- LDBIS 10692 identifies 79/2005, not the 7/2011 consolidated PDF. Correct the 2011 source locator after an official record is confirmed.
- U.106/2026, 7 October 2026, no proceeding instituted concerning 461(2)-(4); indexed official decision supports continued old-law application before new-law application. Full page retrieval was unavailable; not an exhaustive constitutional review.

## Acceptance and next gate
1. Verify uploaded-source provenance against authoritative official records; resolve the gap and all deleted/lettered numbering.
2. Review all 51 amendment-act provisions and court effects; create the explicit native amendment engine plan.
3. Use existing parser, amendment engine and validator. A complete validated corpus is required; the three selected articles are not a full import.
4. Verify source, version and date on local/staging D1; confirm that 2026-11-11 resolves to the old law, the future law is not selected before application, and ambiguous transition cases fail closed.
5. Separately approve production import and readback. FREE runtime remains unverified until actual live test passes.

Local evidence package integrity test passed; native repository corpus validator, consolidation, D1 import and live UAT not run. No new provider calls, paid services, activation, or deployment. Rollback of this metadata-only revision is a normal revert.
