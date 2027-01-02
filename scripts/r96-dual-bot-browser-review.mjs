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
  if(['/api/chat','/api/bot'].includes(url.pathname)){const b=JSON.parse(text);calls.push({route:url.pathname,status:response.status,providerCalls:b.performance?.providerCalls??null,quotaConsumed:b.privacy?.quotaConsumed??null,locator:b.gazetteArticleLocator?.status??null,sourceCandidate:b.gazetteSourceCandidate?.issue??null});}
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
  await page.locator(t.input).fill('локација член 169');await page.locator(t.send).click();
  await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('Повеќе акти го имаат овој број на член'),t.messages,{timeout:20000});
  const links=page.locator(t.messages+' a[href*="consolidator/?act="]');assert.equal(await links.count(),3);
  const hrefs=await links.evaluateAll(a=>a.map(x=>x.href));assert.ok(hrefs.some(x=>x.includes('act-2060')&&x.includes('article=169')));
  const href=hrefs.find(x=>x.includes('act-2060'));
  // Follow-up exact command works within existing conversation.
  await page.locator(t.input).fill('локација акт 2060 член 169');await page.locator(t.send).click();
  await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('PDF стр. 37, колона 2')&&document.querySelectorAll(sel+' a[href*="consolidator/?act="]').length>=4,t.messages,{timeout:20000});
  // User-facing evidence card opens the actual local Consolidator selection.
  const u=new URL(href);await page.goto(base+u.pathname+u.search+u.hash,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#r91Locator').textContent.includes('акт 2060'));
  assert.equal(await page.locator('#r91Article').inputValue(),'169');assert.ok((await page.locator('#r91Act').inputValue()).endsWith('act-2060'));
  assert(await page.locator('#r91Trace').isDisabled()); // No source verification from URL parameters
  await page.close();
  // Fourth received cover-matched candidate is distinct from preview-only 266.
  const p=await browser.newPage({viewport:{width:1200,height:900}});await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());await p.goto(base+t.path,{waitUntil:'domcontentloaded'});await p.locator(t.input).waitFor({state:'visible'});
  await p.locator(t.input).fill('Службен весник бр. 270/2025');await p.locator(t.send).click();await p.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('64/64'),t.messages,{timeout:20000});await p.close();
  checks.push({route:t.route,qualified_links:3,second_turn_exact:true,deep_link_correct:true,unverified_export_disabled:true,provided_2025_pdf_candidate:true});
 }
 assert.equal(calls.length,6);assert.ok(calls.every(c=>c.status===200&&c.providerCalls===0&&c.quotaConsumed===false));
 console.log(JSON.stringify({review_status:'PRIVATE_HOLD',checks,calls,real_provider_calls:0,production_changed:false,legal_text_authority:false,current_law_authority:false,external_zoki_consolidator_verified:false},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));}
