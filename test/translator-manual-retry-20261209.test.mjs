import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const home=readFileSync("index.html","utf8");
const start=home.indexOf("  function scheduleGlobalTranslation(){");
const end=home.indexOf("  function applyLanguage(){",start);
assert.ok(start>=0&&end>start);

test("failed translation pass is not restarted by DOM or capability refresh; explicit retry respects cooldown",()=>{
  const calls=[];
  const ctx=vm.createContext({
    Date:{now:()=>1000},
    setTimeout:(fn,delay)=>{calls.push(delay);return calls.length;},
    clearTimeout:()=>{},
    translateGlobalInterface:()=>{throw new Error("Unexpected synchronous provider call");}
  });
  vm.runInContext('let siteLanguage="sq", uiTranslationNeedsManualRetry=true, uiTranslationRunning=false, uiTranslationQueued=false, uiTranslationCooldownUntil=6000;\n'+home.slice(start,end),ctx);
  vm.runInContext("scheduleGlobalTranslation(); scheduleGlobalTranslation();",ctx);
  assert.deepEqual(calls,[]);
  vm.runInContext("uiTranslationNeedsManualRetry=false; scheduleGlobalTranslation();",ctx);
  assert.deepEqual(calls,[5000]);
});

test("provider failure stops new dispatch, preserves partial/unknown labels and exposes explicit retry",()=>{
  assert.match(home,/if\(stopBatchDispatch\) return;/);
  assert.match(home,/if\(r\.status===429\|\|r\.status===503\)\{stopBatchDispatch=true;return;\}/);
  assert.match(home,/uiTranslationNeedsManualRetry=true;\s*uiTranslationQueued=false;/);
  assert.match(home,/retry\.id="uiTranslationRetry"/);
  assert.match(home,/retry\.addEventListener\("click",\(\)=>\{[\s\S]*?uiTranslationNeedsManualRetry=false;[\s\S]*?scheduleGlobalTranslation\(\)/);
  assert.match(home,/if\(translationFailed\|\|missingSources\.length\)/);
  assert.match(home,/dataset\.translationState=uiTranslationInitialCommitDone\?"partial":"unavailable"/);
  assert.match(home,/dataset\.translationPendingUnits=String\(pending\.filter\(source=>!cache\[source\]\)\.length\)/);
});
