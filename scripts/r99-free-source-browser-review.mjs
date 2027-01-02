import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import core from '../src/index.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const env={EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true',RATE_LIMIT_SALT:'a'.repeat(64)};
const calls=[],root=process.cwd(),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname.startsWith('/api/')){
  const chunks=[];for await(const c of req){chunks.push(c);if(chunks.reduce((n,x)=>n+x.length,0)>100000)throw Error('request limit');}
  const response=await core.fetch(new Request('https://aiadvokat16.mk'+req.url,{method:req.method,headers:req.headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}),env,{});
  const text=await response.text();
  if(['/api/chat','/api/bot'].includes(url.pathname)){const b=JSON.parse(text);calls.push({route:url.pathname,status:response.status,providerCalls:b.performance?.providerCalls??null,quotaConsumed:b.privacy?.quotaConsumed??null,candidateCount:b.freeOfficialSourceCandidates?.records?.length??null,costMkd:b.freeOfficialSourceCandidates?.cost_mkd??null});}
  res.writeHead(response.status,{'content-type':'application/json'});res.end(text);return;
 }
 let name=decodeURIComponent(url.pathname);if(name.endsWith('/'))name+='index.html';
 const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
}catch(e){res.writeHead(500);res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking']});
try{
 const checks=[];
 for(const t of [{path:'/',input:'#aiChatInput',send:'#aiChatSend',messages:'#aiChatMessages',route:'/api/chat'},{path:'/bot/',input:'#question',send:'#send',messages:'#messages',route:'/api/bot'}]){
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  await page.goto(base+t.path,{waitUntil:'domcontentloaded'});await page.locator(t.input).waitFor({state:'visible',timeout:20000});
  await page.locator(t.input).fill('слободни извори');await page.locator(t.send).click();
  try{await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('23 регистарски записи, 10 PDF-кандидати'),t.messages,{timeout:15000});}catch(e){console.error(t.route,JSON.stringify(calls),await page.locator(t.messages).textContent());throw e;}
  const indexes=page.locator(t.messages+' a[href*="ldbis.pravda.gov.mk"]');assert.equal(await indexes.count(),3);
  await page.locator(t.input).fill('бесплатни извори нотаријат');await page.locator(t.send).click();
  await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('Нотаријат — PDF кандидат'),t.messages,{timeout:20000});
  const pdfLink=page.locator(t.messages+' a[href*="jfvqqslrimvt1zq3xq1gdkqz"]');assert.equal(await pdfLink.count(),1);
  assert((await pdfLink.getAttribute('href')).startsWith('https://ldbis.pravda.gov.mk/pdf.js/web/viewer.html?file='));
  await page.close();
  checks.push({route:t.route,registry_links:3,notary_candidate_link:true,second_turn_topic:true,no_direct_download:true});
 }
 assert.equal(calls.length,4);assert.ok(calls.every(c=>c.status===200&&c.providerCalls===0&&c.quotaConsumed===false&&c.costMkd===0));
 console.log(JSON.stringify({review_status:'PRIVATE_HOLD',checks,calls,source_candidates:38,original_pdf_count_added:0,paid_cost_mkd:0,real_provider_calls:0,production_changed:false,legal_text_authority:false,current_law_authority:false,external_zoki_consolidator_verified:false},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));}
