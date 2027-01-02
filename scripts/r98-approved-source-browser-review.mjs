import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import core from '../src/index.js';
import {createD1} from '../test/d1-shim.mjs';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright');
// Synthetic, explicitly non-authoritative test rows. No actual statute or remote D1.
const {d1,raw}=createD1();
const env={DB:d1,EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true',RATE_LIMIT_SALT:'a'.repeat(64)};
const sha=t=>createHash('sha256').update(t).digest('hex');
const first='СИНТЕТИЧКИ ТЕСТ. Прв дел.',second='дел. Втор дел.',complete=first+second.slice(4),sourceUrl='https://slvesnik.com.mk/Issues/'+sha('synthetic').slice(0,32)+'.pdf';
const issueId=Number(raw.prepare("INSERT INTO gazette_issues(publication_name,year,issue_number,issue_date,source_url,source_sha256,source_access_class,human_review_status) VALUES(?,?,?,?,?,?,?,?)").run('СИНТЕТИЧКО ТЕСТ ИЗДАНИЕ',2016,'72','2016-04-12',sourceUrl,sha('synthetic PDF'),'official_public','approved').lastInsertRowid);
function seed(act){
 const actId=Number(raw.prepare("INSERT INTO gazette_acts(issue_id,source_key,act_number,title,canonical_instrument_key,human_review_status) VALUES(?,?,?,?,?,?)").run(issueId,'fixture'+act,act,'СИНТЕТИЧКИ ТЕСТ АКТ','mk:synthetic','reviewed').lastInsertRowid);
 const articleId=Number(raw.prepare("INSERT INTO gazette_act_articles(act_id,article_number,text_sha256,text_storage_policy,human_review_status) VALUES(?,?,?,?,?)").run(actId,'169',sha(complete),'source_text_authorized','reviewed').lastInsertRowid);
 const ins=raw.prepare(`INSERT INTO gazette_article_chunks(article_id,act_id,issue_id,chunk_key,chunk_order,chunk_kind,article_number,text_content,text_sha256,char_count,overlap_before_chars,overlap_after_chars,source_url,source_issue_number,source_issue_date,source_publication_name,canonical_instrument_key,authority_class,human_review_status,runtime_eligible,current_law_eligible,superseded) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
 for(const [i,part] of [first,second].entries())ins.run(articleId,actId,issueId,'fixture'+actId+'-'+i,i+1,'article_text','169',part,sha(part),part.length,i===0?0:4,i===0?4:0,sourceUrl,'72/2016','2016-04-12','СИНТЕТИЧКО ТЕСТ ИЗДАНИЕ','mk:synthetic','official_gazette_source','reviewed',1,0,0);
 return actId;
}
const firstAct=seed('2060'),secondAct=seed('2061');

const calls=[],root=process.cwd(),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname.startsWith('/api/')){
  const chunks=[];for await(const c of req){chunks.push(c);if(chunks.reduce((n,x)=>n+x.length,0)>100000)throw Error('request limit');}
  const response=await core.fetch(new Request('https://aiadvokat16.mk'+req.url,{method:req.method,headers:req.headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}),env,{});
  const text=await response.text();
  if(['/api/chat','/api/bot'].includes(url.pathname)){const b=JSON.parse(text);calls.push({route:url.pathname,status:response.status,providerCalls:b.performance?.providerCalls??null,quotaConsumed:b.privacy?.quotaConsumed??null,state:b.gazetteCompleteSourceArticle?.state??null,sourceHash:b.gazetteCompleteSourceArticle?.article?.text_sha256??null});}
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
  await page.locator(t.input).fill('изворен член 169 72/2016');await page.locator(t.send).click();
  await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('HOLD: нема еднозначно одобрен целосен изворен член'),t.messages,{timeout:20000});
  await page.locator(t.input).fill('изворен член 169 акт 2060 72/2016');await page.locator(t.send).click();
  await page.waitForFunction(({sel,text})=>document.querySelector(sel)?.textContent.includes(text),{sel:t.messages,text:complete},{timeout:20000});
  assert.equal(calls.at(-1).sourceHash,sha(complete));
  raw.prepare('UPDATE gazette_article_chunks SET runtime_eligible=0 WHERE act_id=? AND chunk_order=2').run(firstAct);
  await page.locator(t.input).fill('изворен член 169 акт 2060 72/2016');await page.locator(t.send).click();await page.waitForFunction(sel=>document.querySelector(sel)?.querySelectorAll('a')!==null&&document.querySelector(sel)?.textContent.split('HOLD: нема еднозначно одобрен целосен изворен член').length>=3,t.messages,{timeout:20000});
  assert.equal(calls.at(-1).state,'HOLD');assert.equal(calls.at(-1).sourceHash,null);
  raw.prepare('UPDATE gazette_article_chunks SET runtime_eligible=1 WHERE act_id=? AND chunk_order=2').run(firstAct);
  await page.close();
  checks.push({route:t.route,ambiguous_source_blocked:true,complete_source_exact_sha256:sha(complete),pending_middle_chunk_rejected:true});
 }
 assert.equal(calls.length,6);assert.ok(calls.every(c=>c.status===200&&c.providerCalls===0&&c.quotaConsumed===false));
 console.log(JSON.stringify({review_status:'PRIVATE_HOLD',synthetic_fixture_only:true,actual_legal_text_loaded:false,checks,calls,real_provider_calls:0,production_changed:false,legal_text_authority:false,current_law_authority:false,external_zoki_consolidator_verified:false},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));raw.close();}
