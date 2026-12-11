// Communication registry v1 — inventory, not provisioning or sending authority.
// Notification template version is unchanged; inventory evidence has its own revision.
export const EMAIL_REGISTRY_VERSION = "1.0.0";
export const MAILBOX_INVENTORY_REVISION = "2026-12-11.r2";
export const MAILBOX_DOMAIN = "aiadvokat16.mk";
export const NOTIFICATION_DOMAIN = "notify.aiadvokat16.mk";
export const INTERNAL_DESTINATION = "aiadvokat16@gmail.com";
const rows = [
  [
    "info",
    "organization",
    "Општи информации"
  ],
  [
    "zoran",
    "organization",
    "Зоки"
  ],
  [
    "sande",
    "organization",
    "Санде"
  ],
  [
    "office",
    "organization",
    "Администрација"
  ],
  [
    "academy",
    "organization",
    "Академија"
  ],
  [
    "support",
    "organization",
    "Техничка поддршка"
  ],
  [
    "billing",
    "organization",
    "Финансии"
  ],
  [
    "partners",
    "organization",
    "Партнерства"
  ],
  [
    "security",
    "organization",
    "Безбедност"
  ],
  [
    "konsolidator",
    "agent",
    "Консолидатор"
  ],
  [
    "izvrsitel",
    "agent",
    "Извршување"
  ],
  [
    "advokat",
    "agent",
    "Правни анализи"
  ],
  [
    "notar",
    "agent",
    "Нотарски постапки"
  ],
  [
    "sudija",
    "agent",
    "Судска практика"
  ],
  [
    "danoci",
    "agent",
    "Даночно право"
  ],
  [
    "mediator",
    "agent",
    "Медијација"
  ],
  [
    "dogovori",
    "agent",
    "Договорно право"
  ],
  [
    "casepilot",
    "agent",
    "Правни предмети"
  ],
  [
    "research",
    "agent",
    "Истражување"
  ],
  [
    "monitoring",
    "agent",
    "Законски промени"
  ],
  ["analizator", "agent", "Правен анализатор"],
  ["prediktor", "agent", "Правен предиктор"]
];
// Operator-supplied Telekom List User, 2026-12-11: all three pages (1-23)
// list 22 non-admin accounts plus admin, including analizator and prediktor.
// This is a dated evidence snapshot, not a live provider query.
const latestListed = new Set([
  "academy","advokat","billing","casepilot","danoci","dogovori","info",
  "izvrsitel","konsolidator","mediator","monitoring","notar","office",
  "partners","research","sande","security","sudija","support","zoran","analizator","prediktor"
]);
const manualTests = Object.freeze({
  info: Object.freeze({date:"2026-12-10", route:"external_gmail_round_trip"}),
  konsolidator: Object.freeze({date:"2026-12-11", route:"internal_info_round_trip"})
});
export const MAILBOX_REGISTRY = Object.freeze(rows.map(([id, kind, label]) => {
  const provisioningEvidence = latestListed.has(id) ? "operator_list_user_2026_12_11" : null;
  const manualTest = Object.hasOwn(manualTests,id) ? manualTests[id] : null;
  return Object.freeze({
    id, kind, label, address: id + "@" + MAILBOX_DOMAIN,
    status: provisioningEvidence ? "provisioned_operator_evidence" : "awaiting_provider_provisioning",
    provisioningEvidence, manualTest,
    receiveVerified: manualTest !== null, sendVerified: manualTest !== null,
    automatedTransportVerified: false
  });
}));
export const MAILBOX_PROVIDER_SNAPSHOT = Object.freeze({
  date:"2026-12-11", source:"operator_telekom_admin_list",
  totalAccounts:23, adminAccounts:1, maxAccounts:50, remainingAccounts:27,
  liveQuery:false
});

// Exact canonical identities only. No mapping from jurisdiction roles or
// free-text addresses; no credential, transport, or dispatch permission.
export function resolveMailboxIdentity(id) {
  return typeof id === "string" ? MAILBOX_REGISTRY.find(row => row.id === id) ?? null : null;
}
export function mailboxCommunicationReadiness() {
  return Object.freeze({
    revision:MAILBOX_INVENTORY_REVISION,
    evidenceDate:MAILBOX_PROVIDER_SNAPSHOT.date,
    evidenceSource:MAILBOX_PROVIDER_SNAPSHOT.source,
    liveProviderQuery:false,
    total:MAILBOX_REGISTRY.length,
    provisioned:MAILBOX_REGISTRY.filter(row => row.status === "provisioned_operator_evidence").length,
    agentMailboxes:MAILBOX_REGISTRY.filter(row => row.kind === "agent" && row.status === "provisioned_operator_evidence").length,
    manualRoundTrips:MAILBOX_REGISTRY.filter(row => row.receiveVerified && row.sendVerified).length,
    automatedTransportVerified:0,
    automatedDispatch:"locked_no_mailbox_transport",
    humanGate:"required"
  });
}
export const NOTIFICATION_IDENTITIES = Object.freeze([
  "system", "analizator", "prediktor", "academy",
  // Separate fixed notification allowlist; creating a mailbox does not grant sending identity.
  "konsolidator", "izvrsitel", "advokat", "notar", "sudija", "danoci",
  "mediator", "dogovori", "casepilot", "research", "monitoring"
].map(id => Object.freeze({
  id, address: id + "@" + NOTIFICATION_DOMAIN,
  purpose: "internal_system_notification",
  mailbox: false,
  // Historical user-reported REST delivery is not a Worker binding test.
  evidence: id === "system" ? "user_reported_rest_delivery_2026_12_09" : "not_tested"
})));
// Deliberately no transport calls, credentials, recipient/body input, or approval bypass.
// A later server-side dispatch feature needs its own trusted approval and replay controls.
export function buildInternalNotificationDraft(id) {
  const identity = NOTIFICATION_IDENTITIES.find(r => r.id === id);
  if (!identity) throw new TypeError("notification_identity_not_allowed");
  return Object.freeze({
    from: identity.address, to: INTERNAL_DESTINATION,
    subject: "AI ADVOKAT | Internal notification review",
    text: "An AI ADVOKAT system notification awaits human review. Open the trusted portal. No legal advice or case data is included.",
    state: "draft_requires_human_gate", dispatchAllowed: false
  });
}
