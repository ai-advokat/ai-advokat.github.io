import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAILBOX_REGISTRY } from "../src/agent-email-registry.js";
import { SECTION_EMAIL_MAP, sectionContact, sectionContactCoverage } from "../src/section-email-contacts.js";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pathUrl = path => path === "index.html" ? "/" : path.endsWith("/index.html") ? "/" + path.slice(0,-"index.html".length) : "/" + path;

test("all canonical mailboxes have exactly one assignment; author contact is separate from role contacts", () => {
  assert.deepEqual(SECTION_EMAIL_MAP.map(row => row.id), MAILBOX_REGISTRY.map(row => row.id));
  assert.deepEqual(sectionContactCoverage(), {total:22,mapped:22,publicSections:20,authorProfileOnly:1,internalOnly:1,manualContactLinks:2,autoDispatch:false});
  assert.equal(sectionContact("admin"),null);
  assert.equal(sectionContact("system"),null);
  assert.deepEqual(SECTION_EMAIL_MAP.filter(row => row.visibility === "internal").map(row=>row.id),["sande"]);
  assert.deepEqual(SECTION_EMAIL_MAP.filter(row => row.visibility === "author_profile").map(row=>row.id),["zoran"]);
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

test("homepage footer exposes every public mailbox once, preserves delivery gates and links to real sections", () => {
  const home = read("index.html");
  const footer = home.match(/<section id="footer-email-directory"[\s\S]*?<\/section>/)?.[0];
  assert.ok(footer);
  const publicRows=SECTION_EMAIL_MAP.filter(row=>row.visibility==="public");
  assert.equal((footer.match(/data-footer-mailbox="/g)||[]).length,publicRows.length);
  for(const row of publicRows){
    const li=footer.match(new RegExp('<li data-footer-mailbox="'+row.id+'"[^>]*>[\\s\\S]*?<\\/li>'))?.[0];
    assert.ok(li,row.id);
    const target=row.directContact?"mailto:"+row.address:pathUrl(row.page)+"#email-contact-"+row.id;
    assert.ok(li.includes('href="'+target+'"'),row.id);
    assert.ok(li.includes(row.address),row.id);
  }
  assert.doesNotMatch(footer, /(?:admin|sande|zoran)@aiadvokat16\.mk|@notify\.aiadvokat16\.mk|<form\b|<script\b/);
});
test("Academy, membership and all three workbench contacts are visible beside their controls and in footers", () => {
  const academy=read("academy/index.html");
  const membership=read("membership.html");
  const home=read("index.html");
  for (const [html, id] of [[academy,"academy"],[membership,"billing"],[membership,"office"]]){
    const footer=html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer?.includes(id+"@aiadvokat16.mk"),id);
    assert.ok(footer.includes('href="#email-contact-'+id+'"'),id);
    assert.ok(!footer.includes('href="mailto:'+id+'@aiadvokat16.mk"'),id);
  }
  const workbench=home.match(/<div class="workbench-email-contacts"[\s\S]*?<\/div>/)?.[0];
  assert.ok(workbench);
  for (const id of ["konsolidator","analizator","prediktor"]) assert.ok(workbench.includes(id+"@aiadvokat16.mk"),id);
});

test("Zoran's professional address is visible only in the author contact block; pending delivery is explicit", () => {
  const home=read("index.html");
  const author=home.match(/<section id="author"[\s\S]*?<\/section>/)?.[0];
  const row=sectionContact("zoran");
  assert.equal(row.page,"index.html");
  assert.equal(row.visibility,"author_profile");
  assert.equal(row.directContact,false);
  assert.equal(row.autoDispatch,false);
  assert.ok(author);
  assert.match(author,/<span id="email-contact-zoran" data-mailbox="zoran" data-delivery-state="delivery-pending"[^>]*>[\s\S]*?zoran@aiadvokat16\.mk/);
  assert.ok(author.includes("испораката е во проверка"));
  assert.ok(author.includes('href="mailto:aiadvokat16@gmail.com"'));
  assert.ok(author.includes('href="mailto:aiadvokat@outlook.com"'));
  assert.equal(home.split("zoran@aiadvokat16.mk").length,2);
  assert.ok(!home.includes('href="mailto:zoran@aiadvokat16.mk"'));
  assert.ok(!home.includes("sande@aiadvokat16.mk"));
  assert.ok(!home.includes("admin@aiadvokat16.mk"));
});
