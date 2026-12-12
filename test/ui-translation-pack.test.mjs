import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildPublicUiInventory,compileReviewedPublicUiPack} from "../scripts/build-ui-translation-pack.mjs";
import {loadReviewedPublicUiPack,validateReviewedPublicUiPack} from "../assets/ui-translation-pack.mjs";

const inventory=buildPublicUiInventory({
  sourceRevision:"a".repeat(40),language:"sq",
  sources:["Legal sources","AI Advokat · Human Gate · Article 5","Legal sources","__proto__"]
});
const reviewed={
  language:"sq",sourceRevision:inventory.sourceRevision,inventorySha256:inventory.inventorySha256,
  review:{status:"approved",reviewedBy:"TEST FIXTURE ONLY",reviewedAt:"2026-12-12"},
  entries:[
    {source:"Legal sources",text:"Burimet ligjore"},
    {source:"AI Advokat · Human Gate · Article 5",text:"AI Advokat · Human Gate · Article 5"},
    {source:"__proto__",text:"Fixture literal"}
  ]
};
test("public inventory is exact, deduplicated and bound to revision and language",()=>{
  assert.equal(inventory.sources.length,3);
  assert.equal(inventory.inventorySha256,buildPublicUiInventory({
    sourceRevision:inventory.sourceRevision,language:"sq",sources:[...inventory.sources].reverse()
  }).inventorySha256);
  assert.notEqual(inventory.inventorySha256,buildPublicUiInventory({
    sourceRevision:"b".repeat(40),language:"sq",sources:inventory.sources
  }).inventorySha256);
});
test("compiler requires exact reviewed inventory, preserves identifiers and handles literal object keys",()=>{
  const pack=compileReviewedPublicUiPack(inventory,reviewed);
  const rows=validateReviewedPublicUiPack(pack,"sq");
  assert.equal(Object.getPrototypeOf(rows),null);
  assert.equal(rows["Legal sources"],"Burimet ligjore");
  assert.equal(rows["__proto__"],"Fixture literal");
  assert.equal(validateReviewedPublicUiPack(pack,"en"),null);
  assert.throws(()=>compileReviewedPublicUiPack(inventory,{...reviewed,entries:reviewed.entries.slice(0,2)}));
  assert.throws(()=>compileReviewedPublicUiPack(inventory,{...reviewed,review:{status:"pending"}}));
  assert.throws(()=>compileReviewedPublicUiPack(inventory,{...reviewed,sourceRevision:"b".repeat(40)}));
  assert.throws(()=>compileReviewedPublicUiPack(inventory,{...reviewed,entries:reviewed.entries.map(r=>r.source.includes("Article 5")?{...r,text:"AI Advokat · Human Gate · Article 6"}:r)}));
  assert.throws(()=>compileReviewedPublicUiPack({...inventory,sources:[...inventory.sources,"new"]},reviewed));
  assert.throws(()=>compileReviewedPublicUiPack(inventory,{...reviewed,entries:[...reviewed.entries,reviewed.entries[0]]}));
});
test("loader reads only a bounded same-origin static pack and fails closed on invalid input",async()=>{
  const pack=compileReviewedPublicUiPack(inventory,reviewed);
  let calls=0;
  const rows=await loadReviewedPublicUiPack("sq",{fetcher:async(url,options)=>{
    calls++;assert.equal(url,"/data/ui-translations/sq.json");assert.equal(options.credentials,"omit");
    assert.ok(options.signal);
    return new Response(JSON.stringify(pack));
  }});
  assert.equal(calls,1);
  assert.equal(rows["Legal sources"],"Burimet ligjore");
  assert.deepEqual(Object.keys(await loadReviewedPublicUiPack("../private",{fetcher:async()=>{throw Error("must not fetch");}})),[]);
  assert.deepEqual(Object.keys(await loadReviewedPublicUiPack("sq",{fetcher:async()=>new Response("not found",{status:404})})),[]);
  assert.deepEqual(Object.keys(await loadReviewedPublicUiPack("sq",{fetcher:async()=>new Response(JSON.stringify({...pack,review:{status:"pending"}}))})),[]);
});
test("public pack reduces pending units without bypassing completion or persisting reviewed strings",()=>{
  const home=readFileSync("index.html","utf8");
  assert.match(home,/const cache=Object\.assign\(Object\.create\(null\),liveCache,publicPack\)/);
  assert.match(home,/filter\(text=>!cache\[text\]\)/);
  assert.match(home,/saveUiTranslationCache\(liveCache\)/);
  assert.match(home,/if\(translationFailed\|\|missingSources\.length\)/);
  assert.match(home,/translationScope="all_collected_ui_units"/);
  const live=readFileSync("scripts/translator-layered-live-smoke.mjs","utf8");
  assert.match(live,/timeout:120000/);
  assert.match(live,/translationState==="ready"/);
});

test("Albanian ordinary words and No Voice are not misclassified as case identifiers",()=>{
  const inv=buildPublicUiInventory({sourceRevision:"c".repeat(40),language:"sq",sources:[
    "Notarised copy","No Voice","Enter the legal norm","No. C-123/45","48 hours"
  ]});
  const review={language:"sq",sourceRevision:inv.sourceRevision,inventorySha256:inv.inventorySha256,
    review:{status:"approved",reviewedBy:"TEST FIXTURE ONLY",reviewedAt:"2026-12-12"},
    entries:[
      {source:"Notarised copy",text:"Kopje e noterizuar"},
      {source:"No Voice",text:"Pa zë"},
      {source:"Enter the legal norm",text:"Shënoni normën juridike"},
      {source:"No. C-123/45",text:"No. C-123/45"},
      {source:"48 hours",text:"48 orë"}
    ]
  };
  const pack=compileReviewedPublicUiPack(inv,review);
  assert.equal(validateReviewedPublicUiPack(pack,"sq")["Notarised copy"],"Kopje e noterizuar");
  for(const [source,text] of [["No. C-123/45","No. D-123/45"],["48 hours","24 orë"]]){
    assert.throws(()=>compileReviewedPublicUiPack(inv,{...review,entries:review.entries.map(r=>r.source===source?{source,text}:r)}));
  }
  assert.throws(()=>compileReviewedPublicUiPack(inv,{...review,review:{status:"pending"}}));
});
