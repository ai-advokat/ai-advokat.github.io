# Release-plane R2 — exact Pages evidence and translator loader parity

**Candidate only.** No deployment, database mutation, provider configuration change or language-pack publication authorised by this PR.

## Verified evidence (13 December 2026)
- Root reliability #174 (49018976811) failed at the Pages parity step. Artifact 16636271668 SHA-256 d7b56ca0568684b8070a30262fef86ad72bfd490ba34be3d5a632d41cc42d5d3, ZIP CRC clean.
- All 12 captured files match the Git blob identities of expected main 0a955f4f89e39b18509630042a7b76bcfac09250, and all 27 legacy content checks pass. The release marker was omitted from the evidence archive; its historical public HTTP status/value cannot be recovered from this artifact. Therefore a missing, stale or failed marker fetch is a leading explanation, not a proved cause of publication failure.
- On the new main 5ff507988a118605571aea58250a1a8fc5eb3a37, Pages sync #176 succeeded; gh-pages e7c29909a4174dc6a2dfdc3da9f78c5b1c37bc42 contains the exact marker. Branch parity does not itself prove public HTTP parity.
- The reviewed public UI loader assets/ui-translation-pack.mjs exists in main (blob 2ae37561d6dc8f822d054bdb708ecc47826f96b4) and is absent from that gh-pages tree. The curated sync omitted it. No approved sq.json exists on main; the draft translations remain unpublished.
- R3 #49 archive SHA-256 62ad6ecafdcf5f424d67cb0f2e7efe74c92a614229b3302ea4c32c6dd8d4f288, ZIP CRC clean. Cases 11,12,13,15,16,17,18,23,25,26,27 show Workers AI daily allocation exhaustion followed by one OpenAI call with incomplete_reason=max_output_tokens. Cases 19,20,22,24,28 return 503 without an adequate failure trace. Cases 14,21,29 pass. No R3 acceptance criteria, legal content, provider budgets or spend limits changed here.

## Closure
- Synchronise only the public loader (not unpublished translations) and verify branch object equality.
- Verify 15 exact public asset bodies against the checked-out release SHA, preserve all 27 existing marker checks, add R5.1/loader contracts, and demand exact release marker.
- Parallel bounded HTTP probes, no old temporary file reuse, no provider calls in candidate tests. Retain marker, HTTP statuses, SHA-256 comparisons and missing markers in the public smoke artifact. A stale/absent marker, changed byte, missing loader or network failure remains FAIL. Do not interpret a successful candidate fixture as live Pages evidence.
- Separate subsequent approval is required to publish any reviewed language pack. A separate R3 revision must address constrained response budgets and unexplained 503s with cost and safety gates intact.

## Verification and rollback
Run node --test test/pages-release-parity-r2.test.mjs and the existing repository suite. Post-deployment root smoke must pass on the same exact release. Revert this PR if needed. Do not replace a failed live check with a permissive condition.

## R2.1 — compatibility of existing release gates
Initial candidate CI: 2269/2271 tests passed; the full suite and security suite failed the existing CasePilot Excel and Hybrid R2 workflow-level marker contracts. Retain the original explicit live grep checks for those modules in addition to the strict byte verifier. No test changed or disabled. All six new deterministic tests passed on the first candidate. The R2.1 revision must pass CI before release approval.
