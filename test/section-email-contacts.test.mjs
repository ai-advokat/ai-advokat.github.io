import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAILBOX_REGISTRY } from "../src/agent-email-registry.js";
import { SECTION_EMAIL_MAP, sectionContact, sectionContactCoverage } from "../src/section-email-contacts.js";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pathUrl = path => path === "index.html" ? "/" : path.endsWith("/index.html") ? "/" + path.slice(0,-"index.html".length) : "/" + path;

test("all canonical mailboxes have exactly one section assignment; personal addresses stay internal", () => {
  assert.deepEqual(SECTION_EMAIL_MAP.map(row => row.id), MAILBOX_REGISTRY.map(row => row.id));
  assert.deepEqual(sectionContactCoverage(), {total:20,mapped:20,publicSections:18,internalOnly:2,manualContactLinks:2,autoDispatch:false});
  assert.equal(sectionContact("admin"),null);
  assert.equal(sectionContact("system"),null);
  assert.deepEqual(SECTION_EMAIL_MAP.filter(row => row.visibility === "internal").map(row=>row.id),["zoran","sande"]);
  for(const row of SECTION_EMAIL_MAP) {
    assert.equal(row.address,row.id+"@aiadvokat16.mk");
    assert.equal(row.autoDispatch,false);
    assert.ok(Object.isFrozen(row));
    assert.ok(read(row.page).length>0);
  }
});

test("public contacts are visible in their actual sections and link only after two-way manual evidence", () => {
  const home=read("index.html");
  for(const row of SECTION_EMAIL_MAP.filter(row=>row.visibility==="public")){
    const html=read(row.page);
    const marker='id="email-contact-'+row.id+'"';
    assert.equal(html.split(marker).length,2,row.id);
    const start=html.indexOf(marker);
    const end=html.indexOf("</section>",start);
    assert.ok(end>start,row.id);
    const block=html.slice(start,end);
    assert.ok(block.includes('data-mailbox="'+row.id+'"'),row.id);
    assert.ok(block.includes(row.address),row.id);
    assert.ok(block.includes('aria-labelledby="email-contact-'+row.id+'-title"'),row.id);
    assert.ok(block.includes("CasePilot Secure Workspace"),row.id);
    assert.ok(block.includes("Не испраќајте доверливи предмети"),row.id);
    assert.ok(block.includes('data-delivery-state="'+(row.directContact?"manual-round-trip":"delivery-pending")+'"'),row.id);
    assert.equal(block.includes('href="mailto:'+row.address+'"'),row.directContact,row.id);
    assert.ok(home.includes('href="'+pathUrl(row.page)+'#email-contact-'+row.id+'"'),row.id);
  }
});

test("no personal or admin mail links, notification aliases, automatic sending, or case data in contact sections", () => {
  const pages=[...new Set(SECTION_EMAIL_MAP.map(row=>row.page))];
  for (const path of pages) {
    const html=read(path);
    for(const id of ["admin","sande","zoran"]) assert.ok(!html.includes('href="mailto:'+id+'@aiadvokat16.mk'),path+" "+id);
    const sections=html.match(/<section class="aiadvokat-section-contact"[\s\S]*?<\/section>/g)||[];
    for(const block of sections){
      assert.doesNotMatch(block, /@notify\.aiadvokat16\.mk|<form\b|<script\b|onclick=|\?body=|\?subject=/i);
      assert.match(block,/Нема автоматско читање, испраќање/);
    }
  }
});
