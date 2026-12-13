# Voice resilience R5 — root cause and release contract

**Status:** candidate; no production or paid-plan activation.

Evidence: production #43 (8fd2a21), #45 (0a955f4). The frontend, provider and live probe blob SHAs are identical across those releases. #45 returned HTTP 503 voice_transcription_capacity_exhausted on the Whisper probe; root bundle wiring and CORS passed. Cloudflare Workers AI has a shared free 10,000-neuron daily allocation resetting 00:00 UTC: https://developers.cloudflare.com/workers-ai/platform/pricing/. This is a provider-capacity failure, not evidence of a broken physical microphone. A different Workers AI model does not give an independent quota.

## Actual code issues
- External standalone bot defaulted to /api/voice/transcribe on static Pages rather than the Worker origin.
- Native recognition failure permanently set a runtime-wide fallback flag; failed cloud transcription did not recover the browser route.
- Overlapping permission/processing and programmatic stop could allow stale callbacks/uploads into a new conversation.
- PR workflow made an unnecessary real provider probe against production and swallowed its exit status. Candidate verification now runs deterministic tests, and the post-deploy probe remains strict.
- The live probe tested an English synthetic file, not a real user's Macedonian microphone. It now also checks external wiring and expected fixture words. This still does not verify real Macedonian recognition.

## R5 boundaries
Use already available on-device speech recognition when the browser and requested language support it (https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/available_static). No automatic model/language-pack download, new audio provider, cross-provider audio replay, or paid quota upgrade. Native browser recognition can be remote; the UI warns against dictating confidential case facts. Recording fallback remains explicit on a new click, capped at 45 s / 2 MiB, and user cancellation discards it. Known cloud quota errors produce Retry-After to next UTC reset and session-local cooldown. This is not an account-wide resource reservation or a guarantee of offline MK speech recognition. Existing intentional half-duplex conversational autosend is preserved; technical cancellation prevents stale turn insertion.

## Acceptance and rollback
Candidate: old tests + R5 single-flight, late stream cancellation, aborted upload, stale recognition, native recovery after quota exhaustion, no-browser cooldown, local recognition capability, exact external endpoint and no-storage contract. Production: root and external JS routing, CORS, real synthetic Whisper transcript with required words. Test a real consented non-confidential Macedonian phrase on supported desktop/mobile browsers, including permission denial, native service failure, quota rejection, retry/reset and changing conversation during capture. A quota rejection remains FAIL for live transcription, not green. No final release until independent availability and language acceptance are demonstrated. Revert the R5 PR to restore the previous voice contract if necessary. No D1 schema/data changes.

## R5.1 integration closure
The original R5 runtime cancellation tests passed, but the root chat did not call cancellation on new chat, history/search thread selection or membership changes. Centralised synchronous cancellation at these actual entrypoints, external reset (including membership login/logout) and pagehide. Added Chromium regression on both actual chat frontends with synthetic media and mocked transcription: cancel before upload, discard a delayed upload after reset, then successfully dictate a fresh question. Existing intentional autosend is unchanged. No real microphone, provider call, or production readiness claim in this candidate browser test.
