/** Offline private browser acceptance, requires operator-provided files and a local loopback static server. */
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=path.resolve(process.env.R91_ACT_DIR||'private-acts'),base=path.resolve(process.env.R91_PDF_DIR||'private-pdfs');
const origin=process.env.R91_LOCAL_ORIGIN||'http://127.0.0.1:18791';
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1200,height:900}}),page=await context.newPage();
 let outbound=[],post=[],pageErrors=[];
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 page.on('request',r=>{if(!r.url().startsWith(origin+'/'))outbound.push(r.url());if(r.method()!=='GET')post.push(r.method()+' '+r.url())});
 page.on('pageerror',err=>pageErrors.push(err.message));
 const files=fs.readdirSync(dir).filter(x=>x.endsWith('.private.json')),proof=[];
 assert.equal(files.length,3);
 for(const f of files){
  const b=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  const pdf=b.source_id.includes('151-2026')?process.env.R91_PDF_151:process.env.R91_PDF_72;
  assert(pdf);
  await page.goto(origin+'/consolidator/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#r91Verify')&&!document.querySelector('#r91Verify').disabled);
  await page.selectOption('#r91Act',b.act_id);
  await page.locator('#r91Pdf').setInputFiles(path.resolve(base,pdf));await page.locator('#r91Json').setInputFiles(path.join(dir,f));
  await page.click('#r91Verify');await page.waitForFunction(()=>!document.querySelector('#r91Use').disabled,null,{timeout:10000});
  await page.fill('#r91Article',String(b.article_count));let loc=await page.locator('#r91Locator').textContent();assert(loc.includes(String(b.article_count))&&loc.includes('PDF стр.'));
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#r91Trace')]);const trace=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(trace.article,b.article_count);assert.equal(trace.source_sha256,b.source_sha256);
  await page.click('#r91Use');assert.equal(await page.locator('#baseText').inputValue(),b.text);
  await page.click('#run');await page.waitForFunction(n=>document.querySelector('#articles').textContent===String(n),b.article_count,{timeout:15000});
  const result=await page.locator('#classification').textContent();assert(result.includes('HOLD')||result.includes('WORKING_COPY'));
  const [reviewDownload]=await Promise.all([page.waitForEvent('download'),page.click('#exportReview')]);const review=JSON.parse(fs.readFileSync(await reviewDownload.path(),'utf8'));
  assert.equal(review.sourceBridge.base.source_sha256,b.source_sha256);assert.equal(review.sourceBridge.base.article_count,b.article_count);assert.equal(review.sourceBridge.current_law_eligible,false);assert.equal(review.sourceBridge.publishable,false);assert.equal(review.publishable,false);
  proof.push({act:b.act_id,articles:b.article_count,classification:result,validationErrors:review.validation.counts.error??0,validationWarnings:review.validation.counts.warning??0,tracePage:trace.pdf_page,traceColumn:trace.column,sourceEvidence:true});
  await page.locator('#baseText').fill('изменет локален внес');assert.equal(await page.evaluate(()=>window.R91GazetteEvidence.getHandoff(null)),null);
 }
 await page.goto(origin+'/consolidator/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!document.querySelector('#r91Verify').disabled);
 const f=files.find(x=>x.includes('2194')),b=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
 await page.selectOption('#r91Act',b.act_id);await page.locator('#r91Pdf').setInputFiles(path.resolve(base,process.env.R91_PDF_72));await page.locator('#r91Json').setInputFiles(path.join(dir,f));await page.click('#r91Verify');
 await page.waitForFunction(()=>document.querySelector('#r91State').textContent.includes('не се совпаѓа'));
 assert(await page.locator('#r91Use').isDisabled());assert.equal(post.length,0);assert.equal(pageErrors.length,0);
 console.log(JSON.stringify({proof,wrongPdfRejected:true,staleEditRejected:true,postRequests:post.length,blockedExternalRequests:outbound.length,pageErrors},null,2));
}finally {await browser.close()}
