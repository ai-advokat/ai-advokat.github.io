import test from "node:test";
import assert from "node:assert/strict";
import { MAILBOX_REGISTRY, NOTIFICATION_IDENTITIES, INTERNAL_DESTINATION, buildInternalNotificationDraft } from "../src/agent-email-registry.js";

test("canonical inventory preserves all twenty agreed mailboxes, without claiming provisioning", () => {
  assert.deepEqual(MAILBOX_REGISTRY.map(x => x.id), ["info","zoran","sande","office","academy","support","billing","partners","security","konsolidator","izvrsitel","advokat","notar","sudija","danoci","mediator","dogovori","casepilot","research","monitoring"]);
  assert.equal(MAILBOX_REGISTRY.filter(x => x.kind === "organization").length, 9);
  assert.equal(MAILBOX_REGISTRY.filter(x => x.kind === "agent").length, 11);
  assert.equal(new Set(MAILBOX_REGISTRY.map(x => x.address)).size, 20);
  for (const row of MAILBOX_REGISTRY) {
    assert.equal(row.address, row.id + "@aiadvokat16.mk");
    assert.equal(row.status, "awaiting_provider_provisioning");
    assert.equal(row.receiveVerified, false);
    assert.equal(row.sendVerified, false);
    assert.equal(Object.isFrozen(row), true);
  }
});

test("notification identities are distinct, do not impersonate personal mailboxes, and are not inboxes", () => {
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
