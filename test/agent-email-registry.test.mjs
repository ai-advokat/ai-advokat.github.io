import test from "node:test";
import assert from "node:assert/strict";
import { MAILBOX_REGISTRY, MAILBOX_PROVIDER_SNAPSHOT, NOTIFICATION_IDENTITIES, INTERNAL_DESTINATION, buildInternalNotificationDraft, mailboxCommunicationReadiness, resolveMailboxIdentity } from "../src/agent-email-registry.js";

test("canonical inventory preserves twenty-two agreed mailboxes and dated operator evidence", () => {
  assert.deepEqual(MAILBOX_REGISTRY.map(x => x.id), ["info","zoran","sande","office","academy","support","billing","partners","security","konsolidator","izvrsitel","advokat","notar","sudija","danoci","mediator","dogovori","casepilot","research","monitoring","analizator","prediktor"]);
  assert.equal(MAILBOX_REGISTRY.filter(x => x.kind === "organization").length, 9);
  assert.equal(MAILBOX_REGISTRY.filter(x => x.kind === "agent").length, 13);
  assert.equal(new Set(MAILBOX_REGISTRY.map(x => x.address)).size, 22);
  for (const row of MAILBOX_REGISTRY) {
    assert.equal(row.address, row.id + "@aiadvokat16.mk");
    assert.equal(row.status, "provisioned_operator_evidence");
    assert.equal(row.provisioningEvidence, "operator_list_user_2026_12_11");
    const tested = ["info","konsolidator"].includes(row.id);
    assert.equal(row.receiveVerified, tested);
    assert.equal(row.sendVerified, tested);
    assert.equal(row.automatedTransportVerified, false);
    assert.equal(Boolean(row.manualTest), tested);
    if (tested) assert.equal(Object.isFrozen(row.manualTest), true);
    assert.equal(Object.isFrozen(row), true);
  }
});

test("notification identities are distinct, do not impersonate personal mailboxes, and are not inboxes", () => {
  assert.deepEqual(NOTIFICATION_IDENTITIES.map(x => x.id), ["system","analizator","prediktor","academy","konsolidator","izvrsitel","advokat","notar","sudija","danoci","mediator","dogovori","casepilot","research","monitoring"]);
  assert.equal(new Set(NOTIFICATION_IDENTITIES.map(x => x.id)).size, NOTIFICATION_IDENTITIES.length);
  for (const row of NOTIFICATION_IDENTITIES) {
    assert.equal(row.address, row.id + "@notify.aiadvokat16.mk");
    assert.equal(row.mailbox, false);
  }
  for (const invalid of ["zoran", "sande", "info", "__proto__", "unknown", "system@notify.aiadvokat16.mk", null, {}]) {
    assert.throws(() => buildInternalNotificationDraft(invalid), /notification_identity_not_allowed/);
  }
});

test("all drafts have fixed internal recipient, fixed safe content and no dispatch authority", () => {
  for (const row of NOTIFICATION_IDENTITIES) {
    const draft = buildInternalNotificationDraft(row.id);
    assert.equal(draft.from, row.address);
    assert.equal(draft.to, INTERNAL_DESTINATION);
    assert.equal(draft.dispatchAllowed, false);
    assert.equal(draft.state, "draft_requires_human_gate");
    assert.equal(Object.isFrozen(draft), true);
  }
  const draft = buildInternalNotificationDraft("system", {to:"external@example.com",text:"private",approved:true});
  assert.equal(draft.to, INTERNAL_DESTINATION);
  assert.equal(draft.dispatchAllowed, false);
  assert.ok(!draft.text.includes("private"));
});

test("dated provisioning is not live connectivity or permission to send", () => {
  const status = mailboxCommunicationReadiness();
  assert.deepEqual([status.total,status.provisioned,status.agentMailboxes,status.manualRoundTrips,status.automatedTransportVerified],[22,22,13,2,0]);
  assert.equal(status.liveProviderQuery,false);
  assert.equal(status.automatedDispatch,"locked_no_mailbox_transport");
  assert.equal(status.humanGate,"required");
  assert.equal(MAILBOX_PROVIDER_SNAPSHOT.totalAccounts,23);
  assert.equal(MAILBOX_PROVIDER_SNAPSHOT.remainingAccounts,27);
  assert.equal(MAILBOX_PROVIDER_SNAPSHOT.totalAccounts, status.provisioned + MAILBOX_PROVIDER_SNAPSHOT.adminAccounts);
  assert.equal(resolveMailboxIdentity("konsolidator"), MAILBOX_REGISTRY.find(x=>x.id==="konsolidator"));
  for (const id of ["admin","system","chief_legal_orchestrator","__proto__","Konsolidator","konsolidator@aiadvokat16.mk",null,{}]) {
    assert.equal(resolveMailboxIdentity(id),null);
  }
  assert.equal(Object.isFrozen(status),true);
});
