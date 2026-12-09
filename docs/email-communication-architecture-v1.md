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
3. For later native Worker integration, restrict a candidate send_email binding to destination_address aiadvokat16@gmail.com, enforce sender allowlist and fixed content in server code. See https://developers.cloudflare.com/email-service/configuration/send-bindings/ . Do not add it to production configuration before separate review. Avoid public send endpoint, autonomous transmission or generic recipient/body parameters.
4. Require trusted human approval, durable one-time consumption/idempotency, atomic rate-limit, sanitized audit and no automatic retries on uncertain delivery before any dispatch code can be activated. Command Center externalTransmission remains forbidden.
5. Verify binding in isolated environment and confirm delivered message, then obtain Human Gate for production deployment. Existing production Worker, cron, DNS, billing and alert subsystem unchanged by this candidate.

## Test
node --test test/agent-email-registry.test.mjs

Status: registry/draft generator candidate only. No mailbox creation, no email dispatch, no new runtime route, no provider configuration change.
