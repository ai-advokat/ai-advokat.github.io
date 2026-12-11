import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SECTION_EMAIL_MAP } from "../src/section-email-contacts.js";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const coverage=JSON.parse(read("data/area-contact-coverage.json"));
const pathUrl=path=>path==="index.html"?"/":path.endsWith("/index.html")?"/"+path.slice(0,-"index.html".length):"/"+path;
const rows=new Map(SECTION_EMAIL_MAP.map(row=>[row.id,row]));

function checkArea(html,key,ids,mode){
  const marker='data-contact-area="'+key+'"';
  assert.equal(html.split(marker).length,2,key+" exactly one placement");
  const start=html.indexOf(marker);
  const close=mode==="contract"?"</a>":"</aside>";
  const end=html.indexOf(close,start);
  assert.ok(end>start,key+" complete contact block");
  const block=html.slice(start,end);
  assert.deepEqual([...block.matchAll(/data-contact-id="([^"]+)"/g)].map(m=>m[1]),ids,key+" exact role assignment");
  for(const id of ids){
    const row=rows.get(id);
    assert.ok(row&&row.visibility==="public",key+" "+id+" public role only");
    assert.ok(block.includes(row.address),key+" "+id+" visible address");
    const target=pathUrl(row.page)+"#email-contact-"+id;
    assert.ok(block.includes('href="'+target+'"'),key+" "+id+" canonical destination");
    assert.ok(read(row.page).includes('id="email-contact-'+id+'"'),key+" "+id+" destination exists");
  }
  assert.doesNotMatch(block, /mailto:|@notify\.aiadvokat16\.mk|(?:admin|sande|zoran)@aiadvokat16\.mk|<form\b|<script\b|onclick=|\?body=|\?subject=/i,key);
  if(mode!=="contract") assert.match(block,/Не испраќајте доверливи податоци|Do not send confidential case data/,key+" confidentiality boundary");
}
test("area directory maps all 53 associated pages and 22 homepage placements",()=>{
  assert.equal(Object.keys(coverage.pages).length,53);
  assert.equal(Object.keys(coverage.home).length,22);
  assert.deepEqual(Object.keys(coverage.excluded).sort(),["ai-contract-dpro14r.html","mvp-v2/index.html"]);
  assert.ok(coverage.excludedPrefix["guides/fulltext/"]);
  for(const [path,spec] of Object.entries(coverage.pages)){
    assert.ok(!path.startsWith("guides/fulltext/"),path);
    assert.ok(!coverage.excluded[path],path);
    const html=read(path);
    assert.ok(Array.isArray(spec.ids)&&spec.ids.length>0,path);
    if(spec.mode==="existing"){
      const footer=html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
      assert.ok(footer,path+" footer");
      for(const id of spec.ids){
        const row=rows.get(id);
        assert.ok(row&&row.visibility==="public",path+" role");
        assert.ok(footer.includes(row.address),path+" "+id);
        assert.ok(footer.includes('href="#email-contact-'+id+'"'),path+" "+id+" contact link");
        assert.ok(html.includes('id="email-contact-'+id+'"'),path+" "+id+" contact anchor");
      }
    }else{
      checkArea(html,"page:"+path,spec.ids,spec.mode);
    }
  }
  const home=read("index.html");
  for(const [key,ids] of Object.entries(coverage.home))checkArea(home,"home:"+key,ids);
});
test("area links do not create a transport path or publish private contact identities",()=>{
  for(const path of ["index.html",...Object.keys(coverage.pages)]){
    const html=read(path);
    assert.ok(!html.includes('href="mailto:admin@aiadvokat16.mk"'),path);
    assert.ok(!html.includes('href="mailto:sande@aiadvokat16.mk"'),path);
    assert.ok(!html.includes('href="mailto:zoran@aiadvokat16.mk"'),path);
  }
  const home=read("index.html");
  assert.equal(home.split("zoran@aiadvokat16.mk").length,2);
  const author=home.match(/<section id="author"[\s\S]*?<\/section>/)?.[0];
  assert.ok(author?.includes("zoran@aiadvokat16.mk"));
});
