import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, relative, dirname } from "node:path";
import { sanitizeMatterMemory, matterMemoryAudit } from "../src/matter-memory.js";
import { buildCustomAgent, validateCustomAgent } from "../src/agent-builder.js";
import { sourceObservation, compareObservations } from "../src/horizon-scanning-engine.js";
import { commandCenterSnapshot } from "../src/legal-command-center.js";

const root = resolve(new URL("..", import.meta.url).pathname);
const ignore = readFileSync(resolve(root, ".assetsignore"), "utf8").split(/\r?\n/);
test("Command Center browser dependency closure is explicitly allowlisted", () => {
  const visited = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    visited.add(file);
    const text = readFileSync(resolve(root, file), "utf8");
    if (file.startsWith("src/")) assert.ok(ignore.includes("!" + file), file + " excluded");
    for (const match of text.matchAll(/(?:import|export)\s+[^;]*?\sfrom\s*["'](\.[^"']+)["']/g)) {
      visit(relative(root, resolve(root, dirname(file), match[1])).replaceAll("\\", "/"));
    }
  }
  visit("legal-command-center.html");
  for (const name of ["matter-memory","agent-builder","horizon-scanning-engine","legal-command-center","proactive-legal-agents"]) assert.ok(visited.has("src/" + name + ".js"), name);
  assert.ok(ignore.includes("src/**"));
  assert.ok(!ignore.includes("!src/index.js"));
});
test("Command Center synthetic memory, agent, change and snapshot retain human boundaries", () => {
  const raw = {outputLanguage:"mk",citationStyle:"source-first",preferredStructure:["Issue","Rule","Analysis","Human Gate"]};
  const memory = sanitizeMatterMemory(raw);
  assert.equal(matterMemoryAudit(raw).safe,true);
  assert.equal(memory.outputLanguage,"mk");
  const agent = buildCustomAgent({id:"test_agent",label:"Test",purpose:"Synthetic review",capabilities:["verify_source"],sourceBoundary:["Synthetic"]});
  assert.equal(validateCustomAgent(agent).valid,true);
  assert.equal(agent.externalActions,"forbidden");
  const common = {sourceId:"test",title:"Synthetic",url:"https://example.invalid",jurisdiction:"MK",observedAt:"2026-12-04T00:00:00Z"};
  const change = compareObservations(sourceObservation({...common,fingerprint:"aaaaaaaaaaaaaaaa"}),sourceObservation({...common,fingerprint:"bbbbbbbbbbbbbbbb"}));
  assert.equal(change.status,"candidate_change");
  const snapshot = commandCenterSnapshot({memories:[memory],horizonEvents:[change]});
  assert.equal(snapshot.metrics.horizonCandidateChanges,1);
  assert.equal(snapshot.humanGate.consequentialActionsLocked,true);
  assert.equal(snapshot.runtime.scheduledFetch,"not_activated");
});
