import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,symlinkSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {buildPublicUiInventory,compileReviewedPublicUiPack} from "../scripts/build-ui-translation-pack.mjs";
import {verifySqPackBytes,readOptionalSqReleasePack,sqBrowserProof,sha256} from "../scripts/verify-reviewed-ui-release-pack.mjs";

const inventory=buildPublicUiInventory({sourceRevision:"a".repeat(40),language:"sq",sources:["Legal sources","AI Advokat · Human Gate · Article 5"]});
const pack=compileReviewedPublicUiPack(inventory,{
  language:"sq",sourceRevision:inventory.sourceRevision,inventorySha256:inventory.inventorySha256,
  review:{status:"approved",reviewedBy:"TEST FIXTURE ONLY",reviewedAt:"2026-12-15"},
  entries:[{source:"Legal sources",text:"Burimet ligjore"},{source:"AI Advokat · Human Gate · Article 5",text:"AI Advokat · Human Gate · Article 5"}]
});
const bytes=Buffer.from(JSON.stringify(pack,null,2)+"\n");
const exact=verifySqPackBytes(bytes);
const state={translationState:"ready",translationScope:"all_collected_ui_units",collectedUnits:3,packMatchedUnits:3,packAppliedUnits:3,pendingUnits:0};
const observedPacks=[{status:200,sha256:exact.sha256}];

test("R6.4 verifies canonical SQ bytes, exact inventory, protected identifiers and review metadata",()=>{
  assert.equal(exact.sha256,sha256(bytes));assert.equal(exact.entries,2);
  for(const bad of [
    {...pack,review:{status:"not_approved"}},
    {...pack,inventorySha256:"0".repeat(64)},
    {...pack,entries:pack.entries.slice(1)},
    {...pack,language:"en"},
    {...pack,entries:pack.entries.map(row=>({...row,text:row.text.replace("Article 5","Article 7")}))}
  ]) assert.throws(()=>verifySqPackBytes(Buffer.from(JSON.stringify(bad))));
});
test("R6.4 absent optional pack is allowed, invalid file and symlink fail closed",()=>{
  const dir=mkdtempSync(join(tmpdir(),"sq-release-"));try{
    const path=join(dir,"sq.json");assert.equal(readOptionalSqReleasePack(path),null);
    writeFileSync(path,bytes);assert.deepEqual(readOptionalSqReleasePack(path),exact);
    const link=join(dir,"link.json");symlinkSync(path,link);assert.throws(()=>readOptionalSqReleasePack(link));
    writeFileSync(path,"{}");assert.throws(()=>readOptionalSqReleasePack(path));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("R6.4 exact static pack may pass without browser provider traffic only for full actual DOM application",()=>{
  const base={expectedPack:exact,observedPacks,state};
  assert.equal(sqBrowserProof(base).pass,true);
  for(const change of [
    {pendingUnits:1},{packMatchedUnits:2,packAppliedUnits:2},{packAppliedUnits:2},
    {collectedUnits:0,packMatchedUnits:0,packAppliedUnits:0},{translationState:"partial"}
  ])assert.equal(sqBrowserProof({...base,state:{...state,...change}}).pass,false);
  assert.equal(sqBrowserProof({...base,observedPacks:[{status:200,sha256:"b".repeat(64)}]}).pass,false);
  assert.equal(sqBrowserProof({...base,observedPacks:[]}).pass,false);
  assert.equal(sqBrowserProof({...base,failedResponses:1}).pass,false);
});
test("R6.4 mixed and provider-only proof cannot hide failures, stale packs or missing DOM application",()=>{
  const mixed={expectedPack:exact,observedPacks,state:{...state,packMatchedUnits:1,packAppliedUnits:1},successfulResponses:1};
  assert.equal(sqBrowserProof(mixed).pass,true);
  assert.equal(sqBrowserProof({...mixed,state:{...mixed.state,packAppliedUnits:0}}).pass,false);
  assert.equal(sqBrowserProof({...mixed,successfulResponses:0}).pass,false);
  const noPack={state:{...state,packMatchedUnits:0,packAppliedUnits:0},successfulResponses:1};
  assert.equal(sqBrowserProof(noPack).pass,true);
  assert.equal(sqBrowserProof({...noPack,successfulResponses:0}).pass,false);
  assert.equal(sqBrowserProof({...noPack,observedPacks}).pass,false);
});
test("R6.4 only the explicit approved SQ path is eligible on both guarded release planes",()=>{
  const pages=readFileSync(".github/workflows/sync-pages-runtime.yml","utf8");
  const worker=readFileSync(".github/workflows/production-runtime-sync.yml","utf8");
  const live=readFileSync("scripts/translator-layered-live-smoke.mjs","utf8");
  const home=readFileSync("index.html","utf8");
  for(const workflow of [pages,worker]){assert.match(workflow,/environment: production/);assert.match(workflow,/node scripts\/verify-reviewed-ui-release-pack\.mjs/);}
  assert.match(pages,/sq_pack=data\/ui-translations\/sq\.json/);
  assert.doesNotMatch(pages,/data\/ui-translations\/\*/);
  assert.match(pages,/git rev-parse "origin\/gh-pages:\$sq_pack"/);
  assert.match(live,/timeout:120000/);assert.match(live,/proof\.pass/);
  assert.match(live,/expectedProvider:\["m2m100"\]/);assert.match(live,/expectedProvider:\["workers_ai_ui_fallback"\]/);
  assert.match(home,/translationPackAppliedUnits/);
});
