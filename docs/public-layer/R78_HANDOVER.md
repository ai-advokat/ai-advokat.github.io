# R78 — local release-gate reconciliation (REVIEW ONLY)

R78 prepares a deterministic review candidate, never an automated legal approval.
No production update, no main/gh-pages write, no remote D1 write, no provider call.
The protected private staging UAT remains main-only and cannot validate a review
candidate. Obtain separately approved isolated candidate-specific private UAT
infrastructure; do not weaken the main-only guard or use production tokens.
Pages' public source_main_sha marker must match the actually deployed main SHA;
a local review copy does not change that marker. A Git SHA is not a legal source.

From a clean extracted archive, Node.js 22+:
```sh
node --test test/r78-release-intake.test.mjs test/r75-preview-build-stamp.test.mjs
node scripts/r78-stage-pages-review.mjs FULL_CANDIDATE_SHA /tmp/aiadv-r78-review
node scripts/r78-check-zpp-intake.mjs 7-2011.pdf 124-2015.pdf 151-2026.pdf
node scripts/r78-review-readiness.mjs private-evidence.json
```
The Pages dry-run stages all 77 curated files into a new, outside-source directory
and compares exact bytes; manifest is REVIEW_ONLY.json, **never** a production
release marker. Do not publish it. The intake tool compares the three original
PDFs against recorded R75 digests; even a match is byte identity only. No import.
The R78 evidence preflight extends R75: includes the full Pages branch and public
probe inventories, three original editions, FREE real-provider test, and private
test-only credential scope/access/cleanup evidence. It never grants authority.
The candidate SHA given to local script is a label, not a self-attestation; verify
it using GitHub exact source and the archive digest separately.
No patient or client records, credentials, PDF contents, or private evidence
belong in Git. Do not use synthetic fixtures as real acceptance evidence.

For Zoki: local R77 functionality is retained. Production sign-off requires a
lawyer-reviewed edition/transition determination, exact original bytes, dated
corpus checks; complete production release parity after separate Human Gate;
isolated exact-revision FINAL20/R3/FREE/both bots/translation/microphone provider
UAT and cleanup; ZIP digest and explicit human approval for that exact release.
