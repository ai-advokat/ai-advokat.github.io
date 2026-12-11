// Server-only candidate. No route, cron, model tool, or approval issuance.
import { buildInternalNotificationDraft, EMAIL_REGISTRY_VERSION } from "./agent-email-registry.js";
export const INTERNAL_NOTIFICATION_TRANSPORT_VERSION = "1.0.0";
const MAX_DAILY_ATTEMPTS = 3;
const APPROVAL_TTL_MS = 900000;
const validApprovalId = id => typeof id === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);

export function internalNotificationReadiness(env = {}) {
  return Object.freeze({
    version: INTERNAL_NOTIFICATION_TRANSPORT_VERSION,
    binding: typeof env.NOTIFICATION_EMAIL?.send === "function" ? "configured_not_delivery_verified" : "missing",
    approvalLedger: typeof env.NOTIFICATION_DB?.prepare === "function" ? "configured_not_schema_verified" : "missing",
    dispatch: "locked_no_runtime_entrypoint",
    humanGate: "required"
  });
}

// Only a separately authenticated operator may create an approved ledger row.
// The agent and browser have no write or dispatch endpoint.
// Atomic claim is durable across Worker instances; no retry after claim.
export async function dispatchApprovedInternalNotification(env, approvalId) {
  if (env?.INTERNAL_NOTIFICATION_ENABLED !== "true") return {state:"disabled"};
  if (!validApprovalId(approvalId)) return {state:"invalid_approval"};
  if (typeof env.NOTIFICATION_EMAIL?.send !== "function" ||
      typeof env.NOTIFICATION_DB?.prepare !== "function") return {state:"configuration_missing"};
  const db = env.NOTIFICATION_DB;
  const now = Date.now();
  const dayStart = Math.floor(now / 86400000) * 86400000;
  let row;
  try {
    row = await db.prepare(`
      UPDATE internal_notification_approvals SET state='claimed', claimed_ms=?
       WHERE approval_id=? AND state='approved' AND template_version=?
         AND approved_ms<=? AND expires_ms>? AND approved_ms>=?
         AND length(approved_by) BETWEEN 1 AND 80
         AND (SELECT COUNT(*) FROM internal_notification_approvals WHERE claimed_ms>=?) < ?
      RETURNING sender_id
    `).bind(now, approvalId, EMAIL_REGISTRY_VERSION, now, now, now-APPROVAL_TTL_MS, dayStart, MAX_DAILY_ATTEMPTS).first();
  } catch { return {state:"ledger_unavailable_no_send"}; }
  if (!row) return {state:"not_claimed"};
  const finish = async state => {
    try {
      const result = await db.prepare(
        "UPDATE internal_notification_approvals SET state=?, completed_ms=? WHERE approval_id=? AND state='claimed'"
      ).bind(state,Date.now(),approvalId).run();
      return result?.meta?.changes === 1;
    } catch { return false; }
  };
  let draft;
  try { draft = buildInternalNotificationDraft(row.sender_id); }
  catch { await finish("uncertain"); return {state:"invalid_identity_no_send"}; }
  try {
    // Only the fixed, reviewed payload leaves the server; not the entire draft.
    const result = await env.NOTIFICATION_EMAIL.send({
      from:draft.from, to:draft.to, subject:draft.subject, text:draft.text
    });
    if (typeof result?.messageId !== "string" || !result.messageId.trim()) {
      await finish("uncertain");
      return {state:"delivery_uncertain_no_retry"};
    }
    if (!await finish("accepted")) return {state:"accepted_ledger_uncertain_no_retry"};
    return {state:"provider_accepted_not_delivery_verified"};
  } catch {
    await finish("uncertain");
    return {state:"delivery_uncertain_no_retry"};
  }
}
