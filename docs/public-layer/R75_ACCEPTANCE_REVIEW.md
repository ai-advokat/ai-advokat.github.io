# R75 acceptance review — HOLD
Review branch only; no publication, provider invocation, workflow activation or production change.

This branch adds read-only preview failure classification and a standalone, offline evidence gate on R74.2. It does not change the Worker, its secrets, any deployment workflow, or the legal corpus. The two evidence examples in the gate are synthetic.

Run `node --test test/r74-preview-readonly.test.mjs` and `node --test release/r75-acceptance/gate.test.mjs` from the repository root. Read `release/r75-acceptance/README.md` before interpreting any status.

Before approving an isolated smoke run: prove the preview exact identifier in both health body and response header, verify the actual D1 binding is test-only, preserve the Worker-only paid-provider guard, and use synthetic cases. Do not infer identity from HTTP 200 or static asset parity. A preview failure to return articles is not resolved by reclassifying its reports. See R75_ZPP_PROVENANCE_REVIEW.md for the outstanding source gates.

ZIP handoff, real-provider acceptance and production activation remain separate Human Gates.
