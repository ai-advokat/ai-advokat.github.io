import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate } from './gate.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./synthetic-${name}.json`,import.meta.url),'utf8'));
const mutate = (name, f, why) => test(name, () => {
  const e = fixture('ready');
  f(e);
  const r = evaluate(e);
  assert.equal(r.status,'HOLD');
  assert.equal(r.authorized,false);
  assert.ok(r.issues.some((s) => s.includes(why)), r.issues.join('; '));
});
test('complete synthetic evidence is never authorised', () => {
  const r = evaluate(fixture('ready'));
  assert.equal(r.status,'SYNTHETIC_PASS_ONLY');
  assert.equal(r.authorized,false);
});
test('hold fixture contains three independent blockers', () => {
  const r = evaluate(fixture('hold'));
  assert.equal(r.status,'HOLD');
  for (const k of ['preview','microphone','approval']) assert.ok(r.issues.some((v)=>v.includes(k)));
});
test('manual syntax completeness is not authorisation', () => {
  const e = JSON.parse(JSON.stringify(fixture('ready')).replaceAll('Synthetic reviewer','Example person').replaceAll('synthetic:', 'evidence:'));
  e.kind = 'manual';
  const r = evaluate(e);
  assert.equal(r.status,'EVIDENCE_COMPLETE');
  assert.equal(r.authorized,false);
});
mutate('a synthetic fixture cannot be relabelled as manual', (e)=>{e.kind='manual'}, 'synthetic fixtures');
mutate('blank evidence is held', (e)=>{for(const x of Object.keys(e))delete e[x]}, 'metadata');
mutate('partial commit is held', (e)=>{e.revision=e.revision.slice(0,7)}, 'full lowercase');
mutate('preview body must match', (e)=>{e.preview.bodySha='a'.repeat(40)}, 'preview');
mutate('preview header must match', (e)=>{e.preview.headerSha='b'.repeat(40)}, 'preview');
mutate('D1 requires separate evidence', (e)=>{e.d1Isolation.ref=e.preview.ref}, 'd1Isolation');
mutate('D1 cannot share production', (e)=>{e.d1Isolation.productionBindingExcluded=false}, 'd1Isolation');
mutate('Pages wrong commit', (e)=>{e.pages.deploymentSha='f'.repeat(40)}, 'pages');
mutate('Pages stale asset', (e)=>{e.pages.assets[0].observedSha256='ff'.repeat(32)}, 'asset inventory');
mutate('ZPP missing source bytes', (e)=>{delete e.zpp.articles[184].originalBytesSha256}, 'zpp.184');
mutate('ZPP evidence bound to wrong revision', (e)=>{e.zpp.articles[274].revision='f'.repeat(40)}, 'zpp.274');
mutate('ZPP impossible historical date', (e)=>{e.zpp.articles[322].datedTests[0].asOf='2026-02-30'}, 'zpp.322');
mutate('FINAL20 must pass all real cases', (e)=>{e.provider.tests.FINAL20.passedCases=19}, 'FINAL20');
for(const name of ['R3','botA','botB','translation','microphone']) {
  mutate(`mock ${name} blocks`, (e)=>{e.provider.tests[name].mock=true}, name);
}
mutate('ZIP needs a smoke run from clean extraction', (e)=>{e.zip.smokeFromExtract=false}, 'zip');
mutate('approval predating smoke does not apply', (e)=>{e.approval.checkedAt='2026-12-20T08:59:59Z'}, 'approval');
mutate('approved old ZIP digest does not apply', (e)=>{e.approval.zipSha256='f'.repeat(64)}, 'approval');
