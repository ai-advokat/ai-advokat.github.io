// Section contact routing, not transport or runtime agent creation.
import { MAILBOX_REGISTRY, resolveMailboxIdentity } from "./agent-email-registry.js";
export const SECTION_EMAIL_REVISION = "2026-12-11.r3";
const rows = [
  [
    "info",
    "index.html",
    "Општи информации",
    "public"
  ],
  [
    "zoran",
    "index.html",
    "Зоран Стојанкиќ",
    "author_profile"
  ],
  [
    "sande",
    "operating-desk.html",
    "Санде Смиљанов",
    "internal"
  ],
  [
    "office",
    "membership.html",
    "Администрација и OFFICE",
    "public"
  ],
  [
    "academy",
    "academy/index.html",
    "Nenad Lex Nova Academy",
    "public"
  ],
  [
    "support",
    "index.html",
    "Техничка поддршка",
    "public"
  ],
  [
    "billing",
    "membership.html",
    "Финансии и членство",
    "public"
  ],
  [
    "partners",
    "partners/index.html",
    "Партнерства",
    "public"
  ],
  [
    "security",
    "privacy-policy.html",
    "Безбедност и приватност",
    "public"
  ],
  [
    "konsolidator",
    "consolidator/index.html",
    "Консолидатор",
    "public"
  ],
  [
    "izvrsitel",
    "proactive-legal-agents.html",
    "Извршување",
    "public"
  ],
  [
    "advokat",
    "proactive-legal-agents.html",
    "Правни анализи",
    "public"
  ],
  [
    "notar",
    "proactive-legal-agents.html",
    "Нотарски постапки",
    "public"
  ],
  [
    "sudija",
    "judicial-practice.html",
    "Судска практика",
    "public"
  ],
  [
    "danoci",
    "proactive-legal-agents.html",
    "Даночно право",
    "public"
  ],
  [
    "mediator",
    "proactive-legal-agents.html",
    "Медијација",
    "public"
  ],
  [
    "dogovori",
    "contract-intelligence.html",
    "Договорно право",
    "public"
  ],
  [
    "casepilot",
    "casepilot/index.html",
    "CasePilot — правни предмети",
    "public"
  ],
  [
    "research",
    "professional-library/index.html",
    "Правно истражување",
    "public"
  ],
  [
    "monitoring",
    "consolidator/index.html",
    "Следење законски промени",
    "public"
  ],
  ["analizator", "index.html", "Правен анализатор", "public"],
  ["prediktor", "index.html", "Правен предиктор", "public"]
];
export const SECTION_EMAIL_MAP = Object.freeze(rows.map(([id,page,title,visibility]) => {
  const mailbox = resolveMailboxIdentity(id);
  if (!mailbox) throw new Error("unknown_section_mailbox:" + id);
  return Object.freeze({id,page,title,visibility,address:mailbox.address,
    directContact:(visibility === "public" || visibility === "author_profile") && mailbox.sendVerified && mailbox.receiveVerified,
    autoDispatch:false});
}));
export function sectionContact(id) {
  return SECTION_EMAIL_MAP.find(row => row.id === id) ?? null;
}
export function sectionContactCoverage() {
  return Object.freeze({total:MAILBOX_REGISTRY.length,mapped:SECTION_EMAIL_MAP.length,publicSections:SECTION_EMAIL_MAP.filter(row=>row.visibility==="public").length,authorProfileOnly:SECTION_EMAIL_MAP.filter(row=>row.visibility==="author_profile").length,internalOnly:SECTION_EMAIL_MAP.filter(row=>row.visibility==="internal").length,manualContactLinks:SECTION_EMAIL_MAP.filter(row=>row.directContact).length,autoDispatch:false});
}
