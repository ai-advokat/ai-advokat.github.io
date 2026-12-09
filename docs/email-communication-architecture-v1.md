# AI ADVOKAT Communication Architecture v1.0 — candidate
Date: 2026-12-09. Human Gate pending. No production deployment requested.

## Evidence and boundary
- User-provided DNS outputs: apex NS on Cloudflare, MX retained at Telekom paladin/paladin2, apex SPF retained, DMARC p=none published.
- User-provided Cloudflare screen: notify.aiadvokat16.mk Email Sending enabled; aiadvokat16@gmail.com verified.
- User-provided Gmail receipt, 19:21 local: "AI ADVOKAT - Email System Test 001" from system@notify.aiadvokat16.mk. REST transport only; Worker binding not yet tested.
- All 20 apex mailboxes are unprovisioned/unverified in this registry. Telekom administrator access must be restored. The provider quoted 50 mailboxes and 20 GB web space. Confirm remaining quota before provisioning.
- Preserve apex MX, SPF and website/Worker routes. No inbound Cloudflare routing on apex, no automatic forwarding of confidential case mail.
- Notification sender identities are not inboxes or licensed professional identities. No automated sender in a human's name. No case documents, identifiers or legal advice in notifications.

## Implementation / acceptance
1. Revoke only the temporary AI-ADVOKAT-EMAIL-TEST token once the user verifies the REST test. Never modify deployment credentials.
2. Telekom: restore administrator access through the account holder; provision the exact 20 entries in src/agent-email-registry.js. Unique credentials, access control, provider-approved secure IMAP/SMTP. Verify DKIM selector and send/receive individually, using non-sensitive test text. Use central Gmail forwarding only for appropriate public mailbox traffic; keep professional/confidential mail segregated.
3. Native Worker transport candidate is implemented in src/internal-notification-transport.js; orchestrator readiness reports binding/ledger availability but dispatch remains locked. Proposed configuration (not applied): `send_email: [{name: 'NOTIFICATION_EMAIL', destination_address: 'aiadvokat16@gmail.com'}]`. Sender identity and fixed reviewed template are enforced in server code. See https://developers.cloudflare.com/email-service/configuration/send-bindings/ (last updated 2026-11-29). Use a separate dedicated NOTIFICATION_DB and create its schema from architecture/internal-notification-approval-schema.sql, never the legal corpus DB. Do not add production bindings, enable dispatch, or provision the database before separate review. No public send endpoint, autonomous transmission or generic recipient/body parameters.
4. Candidate claims an existing, trusted operator-issued approval atomically before sending (15-minute maximum validity, global cap three attempts per UTC day, durable one-time consumption, no retry on uncertain delivery or interrupted completion). The actual approval issuer, operator identity/authentication, least-privilege DB access, revocation/retention policy, and operator-only invocation are not yet implemented. No agent/browser may insert approved rows or call dispatch. Command Center externalTransmission remains forbidden. Provider acceptance is not delivery verification. Never store message text, case data, tokens or recipient overrides in approval records. Do not delete claimed rows while replay remains possible.
5. Verify binding in isolated environment and confirm delivered message, then obtain Human Gate for production deployment. Existing production Worker, cron, DNS, billing and alert subsystem unchanged by this candidate.

## Test
node --test test/agent-email-registry.test.mjs test/internal-notification-transport.test.mjs

Tests use real in-memory SQLite SQL with a D1-shaped wrapper and a fake email binding; production D1 and real email binding delivery remain untested.

Status: registry, draft generator, native transport and read-only orchestrator readiness candidate. No mailbox creation, no real email dispatch, no new runtime route, no provider configuration change. A production release requires a separate trusted approval issuance/invocation path, actual binding/ledger configuration, isolated acceptance testing and Human Gate.
