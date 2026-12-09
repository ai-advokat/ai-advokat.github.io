import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import fs from "node:fs";
import {VERSION,FEATURES,catalogSearch,publicSearchPath,publicResults,safePublicHref,cleanReferences,toggleReference,instrumentCatalog,compareWatched,makePackage,readPackage,estimateCost} from "../assets/arkana-hybrid-r02.mjs";
test("15 capabilities retain truthful distinct status and existing routes",()=>{
 assert.equal(FEATURES.length,15);assert.equal(new Set(FEATURES.map(x=>x.id)).size,15);
 assert.equal(FEATURES.find(x=>x.id==="offline").state,"partial");
 for(const f of FEATURES){if(f.href.startsWith("/")){const p=f.href.split("?")[0].replace(/^\//,"");assert.ok(fs.existsSync(p.endsWith("/")?p+"index.html":p),f.href)}}
 assert.equal(catalogSearch("временска")[0].id,"time");
});
test("public search encodes input and enforces API types and jurisdictions",()=>{
 const p=new URL(publicSearchPath({q:"закон & член",type:"law",jurisdiction:"MK",status:"official"}),"https://example.org");
 assert.equal(p.pathname,"/api/search");assert.equal(p.searchParams.get("q"),"закон & член");assert.equal(p.searchParams.get("limit"),"20");
 assert.throws(()=>publicSearchPath({q:"a"}));assert.throws(()=>publicSearchPath({q:"закон",jurisdiction:"RS"}));assert.throws(()=>publicSearchPath({q:"закон",type:"private"}));
});
test("filter response by selected jurisdiction/type/status even if server returns broader results",()=>{
 const r=publicResults({ok:true,results:[{title:"A",entityType:"law",jurisdiction:"MK",status:"pending"},{title:"B",entityType:"law",jurisdiction:"EU",status:"pending"},{title:"C",entityType:"guide",jurisdiction:"MK",status:"pending"}]},{jurisdiction:"MK",type:"law",status:"pending"});
 assert.deepEqual(r.map(x=>x.title),["A"]);assert.equal(r[0].status,"pending");
 assert.throws(()=>publicResults({ok:false}));
});
test("untrusted links cannot execute code or access API paths",()=>{
 for(const url of ["javascript:alert(1)","//evil.test","https://user:pw@example.org/","/api/chat","/\\evil.org","data:text/html,x"])assert.equal(safePublicHref(url,"https://example.org"),null);
 assert.equal(safePublicHref("/academy/","https://example.org"),"https://example.org/academy/");
 assert.equal(safePublicHref("https://hudoc.echr.coe.int/","https://example.org"),"https://hudoc.echr.coe.int/");
});
test("reference library stores bounded identifiers only and supports toggling",()=>{
 assert.deepEqual(cleanReferences(["time","time","instrument/mk:zkp","secret words",{},null,"instrument/https://evil.test","<script>"]),["instrument/mk:zkp","time"]);
 assert.deepEqual(toggleReference(["time"],"time"),[]);
 assert.deepEqual(toggleReference([],"graph"),["graph"]);
});
test("catalog preserves review status and rejects malformed entries",()=>{
 const r=instrumentCatalog({ok:true,instruments:[{canonicalKey:"mk:zkp",title:"ЗКП",humanReviewStatus:"pending",articleCount:570,consolidationCount:2},{canonicalKey:"bad key",title:"bad"}]});
 assert.deepEqual(r,[{key:"mk:zkp",title:"ЗКП",shortTitle:"",status:"pending",articles:570,versions:2}]);
 assert.throws(()=>instrumentCatalog({ok:false}));
});
test("metadata comparison never equates an absent record to repeal",()=>{
 const b=[{key:"mk:zkp",title:"A",status:"pending",articles:2,versions:1},{key:"mk:zi",title:"B",articles:1}];
 const a=[{...b[0],articles:3},{key:"mk:zro",title:"C"}];
 assert.deepEqual(compareWatched(b,a,["instrument/mk:zkp","instrument/mk:zi","instrument/mk:zro","time"]).map(x=>x.state),["not_returned","metadata_changed","appeared"]);
});
test("SHA256 reference package accepts valid payload and rejects alteration and extra fields",async()=>{
 const p=await makePackage(["time","instrument/mk:zkp"],webcrypto);
 assert.equal(p.schema,VERSION);assert.match(p.sha256,/^[0-9a-f]{64}$/);
 assert.deepEqual(await readPackage(JSON.stringify(p),webcrypto),p.refs);
 await assert.rejects(readPackage(JSON.stringify({...p,refs:["diff"]}),webcrypto));
 await assert.rejects(readPackage(JSON.stringify({...p,legalAuthority:true}),webcrypto));
 await assert.rejects(readPackage(JSON.stringify({...p,refs:["<script>"]}),webcrypto));
});
test("token costs use user rates only; invalid numbers and omitted inputs fail",()=>{
 assert.equal(estimateCost({requests:1000,inputTokens:2000,outputTokens:500,inputRate:2,outputRate:8}).usd,8);
 assert.throws(()=>estimateCost({requests:1,inputTokens:1,outputTokens:1,inputRate:"",outputRate:1}));
 assert.throws(()=>estimateCost({requests:1.5,inputTokens:1,outputTokens:1,inputRate:1,outputRate:1}));
});
test("workbench and offline shell wire the actual module, and API stays uncached",()=>{
 for(const path of ["hybrid-legal-intelligence.html","offline.html"]){const page=fs.readFileSync(path,"utf8");assert.match(page,/data-arkana-r02/);assert.match(page,/\/assets\/arkana-hybrid-r02\.mjs/)}
 const sw=fs.readFileSync("service-worker.js","utf8");
 assert.match(sw,/\/assets\/arkana-hybrid-r02\.mjs/);
 assert.match(sw,/url\.pathname\.startsWith\("\/api\/"\)[\s\S]*?event\.respondWith\(fetch\(request\)\)/);
 const offline=fs.readFileSync("offline.html","utf8");assert.match(offline,/data-r02-offline="true"/);
 const workflow=fs.readFileSync(".github/workflows/sync-pages-runtime.yml","utf8");assert.match(workflow,/assets\/arkana-hybrid-r02\.mjs/);
});

import {articleSearchPath,articleMatches} from "../assets/arkana-hybrid-r02.mjs";
test("article search requires explicit instrument and real reference date",()=>{
 const url=new URL(articleSearchPath({instrument:"mk:zkp",query:"доказ",date:"2026-12-08"}),"https://example.org");
 assert.equal(url.pathname,"/api/articles");assert.equal(url.searchParams.get("instrument"),"mk:zkp");assert.equal(url.searchParams.get("date"),"2026-12-08");
 assert.throws(()=>articleSearchPath({instrument:"mk:zkp",query:"доказ",date:"2026-02-30"}));assert.throws(()=>articleSearchPath({instrument:"",query:"доказ",date:"2026-12-08"}));
});
test("article retrieval retains verbatim text and provenance without promoting review status",()=>{
 const original="Изворен текст – член 1.\n  Непроменет цитат.";
 const body={ok:true,mode:"public_article_corpus",instrument:{canonicalKey:"mk:zkp"},articles:[{articleNumber:"1",text:original,publicStatus:"pending",humanReviewStatus:"pending",sourceSha256:"a".repeat(64)}]};
 const rows=articleMatches(body,"mk:zkp");assert.equal(rows[0].text,original);assert.equal(rows[0].publicStatus,"pending");assert.equal(rows[0].sourceSha256,"a".repeat(64));
 assert.throws(()=>articleMatches(body,"mk:zi"));assert.throws(()=>articleMatches({ok:false},"mk:zkp"));
});

test("AHLS public branding and legal-purpose boundary are explicit; legacy route remains stable",()=>{
 const page=fs.readFileSync("hybrid-legal-intelligence.html","utf8");
 const workspace=fs.readFileSync("assets/arkana-hybrid-r02.mjs","utf8");
 assert.match(page,/Hybrid Legal System R2/);
 assert.doesNotMatch(page,/Hybrid Legal Intelligence/);
 assert.match(workspace,/ARKANA · Hybrid Legal System R02/);
 assert.match(workspace,/без разузнавачка, надзорна или полициско-истражна функција/);
 assert.match(workspace,/\/api\/search/);
});
