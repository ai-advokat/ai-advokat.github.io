// Communication registry v1 — inventory, not provisioning or sending authority.
export const EMAIL_REGISTRY_VERSION = "1.0.0";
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
  ]
];
export const MAILBOX_REGISTRY = Object.freeze(rows.map(([id, kind, label]) => Object.freeze({
  id, kind, label, address: id + "@" + MAILBOX_DOMAIN,
  status: "awaiting_provider_provisioning",
  receiveVerified: false, sendVerified: false
})));
export const NOTIFICATION_IDENTITIES = Object.freeze([
  "system", "analizator", "prediktor", "academy",
  ...MAILBOX_REGISTRY.filter(r => r.kind === "agent").map(r => r.id)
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
