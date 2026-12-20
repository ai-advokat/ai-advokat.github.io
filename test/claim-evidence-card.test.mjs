import test from "node:test";
import assert from "node:assert/strict";
import {createClaimEvidenceDraft,reviewClaimEvidence,fictionalExample,safeEvidenceUrl} from "../assets/claim-evidence-card.mjs";
test("fictional deadline comparison is a draft with independent excerpt",()=>{
 const c=createClaimEvidenceDraft(fictionalExample);
 assert.equal(c.status,"DRAFT");assert.equal(c.relation,"contradicts");assert.match(c.quote,/12 мај/);assert.match(c.evidence.excerpt,/15 мај/);
 assert.ok(Object.isFrozen(c.evidence));
});
test("supports and contradicts require independent source, location and excerpt",()=>{
 for(const relation of ["supports","contradicts"])
  for(const key of ["source","locator","excerpt"]) assert.throws(()=>createClaimEvidenceDraft({...fictionalExample,relation,[key]:""}));
 assert.throws(()=>createClaimEvidenceDraft({...fictionalExample,source:fictionalExample.media}));
});
test("unknown is an honest outcome without evidence",()=>{
 const {quote,timestamp,media}=fictionalExample;
 assert.equal(createClaimEvidenceDraft({quote,timestamp,media,relation:"insufficient"}).evidence,null);
});
test("human review is explicit and never authorizes publication",()=>{
 const c=createClaimEvidenceDraft(fictionalExample);
 assert.throws(()=>reviewClaimEvidence(c,false));
 assert.throws(()=>reviewClaimEvidence({...c,evidence:null},true));
 const reviewed=reviewClaimEvidence(c,true);
 assert.equal(reviewed.status,"HUMAN_REVIEW_RECORDED_LOCALLY");assert.equal(reviewed.publicationApproved,false);
});
test("only strict clean public-style HTTPS addresses can accompany a report",()=>{
 assert.equal(safeEvidenceUrl("https://example.org/official#p4"),"https://example.org/official#p4");
 for(const url of ["http://example.org/","https://localhost/","https://example.org/?ref=sample","https://name@example.org/"]) assert.throws(()=>safeEvidenceUrl(url));
});
test("timestamp normalized and unsupported dispositions blocked",()=>{
 assert.equal(createClaimEvidenceDraft({...fictionalExample,timestamp:"00:14"}).timestamp,"00:00:14");
 assert.throws(()=>createClaimEvidenceDraft({...fictionalExample,timestamp:"00:60"}));
 assert.throws(()=>createClaimEvidenceDraft({...fictionalExample,relation:"liar"}));
});

test("the page-only distribution keeps the exact local card bundle and graph allowlist",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const engine=read("assets/claim-evidence-card.mjs").replaceAll("export ","");
 const ui=read("assets/claim-evidence-card-ui.mjs").split("\n").slice(1).join("\n");
 assert.ok(read("fact-evidence-graph.html").includes('<script type="module" id="claim-card-bundle">\n'+engine+'\n'+ui+'</script>'));
 assert.match(read(".assetsignore"),/^!src\/legal-fact-graph\.js$/m);
});
