# R80 — Offline handover preflight (review only)

Run `node scripts/r80-handover-preflight.mjs` from a clean candidate checkout. An optional local JSON evidence path is accepted; do not commit private receipts, credentials, recordings or case material. Structural completeness is not authentication, legal approval or release authorization.

R80 retains the original R79 ZPP HOLD and separately requires verified original 151/2026 articles 517–519 linked to the original byte digest and legal reviewer. It adds a declared topology audit: prod, preview and private staging D1 must be distinct, private staging closed, and the current protected manual UAT workflow preserved. Static configuration cannot prove account isolation, environment protection, credentials or remote availability. The existing live workflow is main-only; its guard is not changed. Do not dispatch it as a substitute for testing this review branch.

Physical microphone receipts must be exact-revision, separate for both bots and confirm actual device capture, playback, real transcription, track release and user attestation. A virtual-device or mocked provider run is not physical acceptance. Do not put raw audio in the repo.

All readiness evidence is HOLD until validated independently; no deployment or remote calls are performed by this preflight. Full real-provider tests require authorized isolated exact-candidate staging and verified cleanup. Production approval remains separate from this preflight.
