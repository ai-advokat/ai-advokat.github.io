/** Local browser acceptance with user-supplied PDFs; evidence only, never public text. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),C=require('../assets/legal-formatter-v10.4/lfcore.js');
const dir=path.resolve(process.env.R91_ACT_DIR||'private-acts'),base=path.resolve(process.env.R91_PDF_DIR||'private-pdfs'),origin=process.env.R91_LOCAL_ORIGIN||'http://127.0.0.1:18791';
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const hash=x=>createHash('sha256').update(x).digest('hex');
try{
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1200,height:900}}),page=await context.newPage(),proof=[];let posts=0,external=0;const errors=[];
 await page.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')){external++;return r.abort()}if(r.request().method()!=='GET'){posts++;return r.abort()}return r.continue()});
 page.on('pageerror',e=>errors.push(e.message));
 for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.private.json')).sort()){
  const b=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),pdf=b.act_id.includes('2194')?process.env.R91_PDF_151:process.env.R91_PDF_72;
  const url=origin+'/consolidator/?act='+encodeURIComponent(b.act_id)+'&article=169#r91SourceBridge';
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!document.querySelector('#r91Verify').disabled);
  assert.equal(await page.locator('#r91Act').inputValue(),b.act_id);assert(await page.locator('#r97Build').isDisabled());
  await page.locator('#r91Pdf').setInputFiles(path.resolve(base,pdf));await page.locator('#r91Json').setInputFiles(path.join(dir,f));
  await page.click('#r91Verify');await page.waitForFunction(()=>!document.querySelector('#r91Use').disabled);
  assert(await page.locator('#r97Build').isDisabled());await page.click('#r91Use');await page.waitForFunction(()=>!document.querySelector('#r97Build').disabled);
  await page.click('#r97Build');await page.waitForFunction(n=>document.querySelector('#r97Status').textContent.includes(n+'/'+n+' членови')&&!document.querySelector('#r97Read').disabled,b.article_count,{timeout:15000});
  assert.equal(await page.locator('#r97Article').inputValue(),'169');await page.click('#r97Read');await page.waitForFunction(()=>!document.querySelector('#r97Export').disabled);
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#r97Export')]);const r=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(r.article,169);assert.equal(r.source_sha256,b.source_sha256);assert.equal(r.selection,'COMPLETE_ARTICLE_BODY');assert.equal(r.current_law_authority,false);assert.equal(hash(r.native_text),r.sha256);assert.equal(r.native_text,r.chunks.map(c=>c.text).join(''));
  for(const c of r.chunks)assert.equal(c.text,b.text.slice(c.source_offset_start,c.source_offset_end));
  await page.fill('#r97Paragraph','2');await page.click('#r97Read');await page.waitForFunction(()=>!document.querySelector('#r97Export').disabled);
  const [pdownload]=await Promise.all([page.waitForEvent('download'),page.click('#r97Export')]);const p=JSON.parse(fs.readFileSync(await pdownload.path(),'utf8'));assert.equal(p.selection,'COMPLETE_PARAGRAPH_BY_PRINTED_NUMBER');assert.equal(p.paragraph_number,'2');
  const parsed=C.parseBaseLaw(b.text,{letteredSectionTail:true});
  const pointArticle=parsed.articles.find(a=>a.paragraphs.some(p=>(p.points||[]).length));
  const pi=pointArticle.paragraphs.findIndex(p=>(p.points||[]).length),marker=pointArticle.paragraphs[pi].points[0].marker;
  await page.fill('#r97Article',pointArticle.number);await page.fill('#r97Paragraph',String(pi+1));await page.selectOption('#r97ParagraphMode','index');await page.fill('#r97Point',marker);await page.click('#r97Read');
  await page.waitForFunction(()=>!document.querySelector('#r97Export').disabled);
  const [ptdownload]=await Promise.all([page.waitForEvent('download'),page.click('#r97Export')]);const pt=JSON.parse(fs.readFileSync(await ptdownload.path(),'utf8'));assert.equal(pt.selection,'COMPLETE_POINT');assert.equal(pt.article,Number(pointArticle.number));assert.ok(pt.chunks.every(c=>c.kind==='point'&&c.item_marker===marker));assert.equal(hash(pt.native_text),pt.sha256);
  await page.fill('#r97Query','член');await page.click('#r97Search');assert(await page.locator('#r97SearchResults button').count()>0);
  await page.click('#r97LawAnalysis');assert((await page.locator('#r97Analysis').textContent()).includes(b.article_count+' проверливи членови'));
  const [whole]=await Promise.all([page.waitForEvent('download'),page.click('#r97Full')]);assert.equal(fs.readFileSync(await whole.path(),'utf8'),b.text);
  await page.fill('#amdText','локално непроверена измена');assert(await page.locator('#r97Read').isDisabled());assert(await page.locator('#r97Full').isDisabled());
  proof.push({act_id:b.act_id,article_count:b.article_count,source_article_169_exact:true,paragraph_2_exact:true,point_exact:true,keyword_search:true,law_analysis:true,full_act_export_exact_sha256:b.text_sha256,unverified_amendment_invalidates:true});
 }
 assert.equal(proof.length,3);assert.equal(posts,0);assert.equal(external,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({review_status:'PRIVATE_HOLD',proof,post_requests:posts,external_requests:external,page_errors:errors,legal_authority_approved:false,source_text_republished:false,publishable:false},null,2));
}finally{await browser.close()}
