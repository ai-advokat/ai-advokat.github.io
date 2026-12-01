import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import worker from '../src/index.js';
import {createD1} from './d1-shim.mjs';
import {assessSourceFreeConceptPrecision} from '../src/response-quality.js';

const q='Што е договор за заем?';
const badArticle='Договорот за заем е правен договор. Според член 202 е потребна писмена форма.';
const badDeadline='Договорот за заем е договор. Рокот е 15 дена.';
const safe='Договорот за заем е договор со кој едната страна му предава пари или други заменливи предмети на другата страна, со обврска тие да бидат вратени. Точните услови се проверуваат во важечкиот закон.';
const fakeKey='r35-synthetic-member-only';
const providerEnv={OPENAI_ORCHESTRATOR_ENABLED:'true',OPENAI_API_KEY:'synthetic-placeholder-not-real-123456',OPENAI_MODEL:'test-model',OPENAI_PROVIDER_ACTIVATION_STATE:'governed_openai_primary_workers_ai_fallback'};
function makeEnv(kind,answer){
 const {d1,raw}=createD1();let workersCalls=0;
 const env={DB:d1,RATE_LIMIT_SALT:'test-salt-'+'x'.repeat(40),FREE_CHAT_PROVIDER:'workers_ai',LIOE_RUNTIME_GOVERNANCE_ENABLED:'true',LIOE_RUNTIME_TELEMETRY_ENABLED:'true',EXTERNAL_BOT_TRAINING_OPEN:'true',AI:{run:async()=>{
   workersCalls++;
   if(kind==='handoff') throw new Error('3036 You have used up your daily free allocation of 10,000 neurons');
   if(kind==='paid') throw new Error('unexpected Workers AI call');
   return {response:answer};
 }}};
 if(kind!=='free')Object.assign(env,providerEnv);
 if(kind==='paid'){
   const id=randomUUID();raw.prepare("INSERT INTO membership_accounts(id,display_name,email,status) VALUES (?,?,?,'active')").run(id,'Synthetic test','fixture@example.invalid');
   raw.prepare("INSERT INTO membership_entitlements(id,account_id,plan_code,status,billing_cycle,monthly_quota) VALUES (?,?,?,'active','monthly',?)").run(randomUUID(),id,'pro',20);
   raw.prepare("INSERT INTO membership_access_keys(id,account_id,key_hash,key_prefix,status) VALUES (?,?,?,?,'active')").run(randomUUID(),id,createHash('sha256').update(fakeKey).digest('hex'),fakeKey.slice(0,8));
 }
 return {env,raw,workersCalls:()=>workersCalls};
}
async function scenario(kind,route,answer,expectedError){
 const {env,raw,workersCalls}=makeEnv(kind,answer);const original=globalThis.fetch;let paidCalls=0;
 globalThis.fetch=async(url,init)=>{
   assert.equal(String(url),'https://api.openai.com/v1/responses','unexpected network target');
   paidCalls++;const body=JSON.parse(init.body);assert.equal(body.store,false);
   return new Response(JSON.stringify({status:'completed',output_text:answer,output:[],usage:{input_tokens:10,output_tokens:12,total_tokens:22}}),{status:200,headers:{'content-type':'application/json'}});
 };
 try{
  const r=await worker.fetch(new Request('https://local.invalid'+route,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'203.0.113.7',...(kind==='paid'?{authorization:'Bearer '+fakeKey}:{})},body:JSON.stringify({q})}),env,{waitUntil(){}});
  const d=await r.json();
  if(expectedError){assert.equal(r.status,503,JSON.stringify(d));assert.equal(d.error,expectedError,JSON.stringify(d));assert.equal(d.answer,undefined);assert.equal(d.qualityReview.state,'BLOCKED_UNSUPPORTED_PRECISION');assert.equal(d.failureTrace.stage,'source_free_concept_precision');assert.equal(d.failureTrace.retryable,false);assert.ok(r.headers.get('X-AI-Advokat-Request-Id'));assert.equal(raw.prepare('SELECT coalesce(sum(assistant_requests),0) AS n FROM membership_usage_monthly').get().n,0);}
  else{assert.equal(r.status,200,JSON.stringify(d));assert.equal(d.ok,true);assert.match(d.answer,/Договорот за заем/);assert.equal(d.qualityReview.state,'INFORMATIONAL_UNVERIFIED');assert.equal(d.qualityReview.currentLawVerified,false);assert.equal(d.qualityReview.semanticLegalVerification,'NOT_PERFORMED');assert.equal(d.qualityReview.humanReviewRequired,true);}
  if(kind==='free'){assert.equal(paidCalls,0);assert.ok(workersCalls()>=1);}
  else {assert.equal(paidCalls,1);assert.equal(workersCalls(),kind==='handoff'?1:0);}
 }finally{globalThis.fetch=original;raw.close();}
}

test('R35 precision screen rejects numbered claims, not ordinary quantities; labels limits truthfully',()=>{
 for(const answer of [badArticle,'Според чл.202 има право.','Според членот 202 има право.'])assert.equal(assessSourceFreeConceptPrecision(answer,{userText:q}).error,'source_free_concept_article_unverified');
 for(const answer of [badDeadline,'Се поднесува во рок од 15 работни дена.','Жалбата се поднесува во 8 дена.','Најдоцна во 24 часа.'])assert.equal(assessSourceFreeConceptPrecision(answer,{userText:q}).error,'source_free_concept_deadline_unverified',answer);
 const a=assessSourceFreeConceptPrecision('Пример: заемот е 15.000 денари.',{userText:q});assert.equal(a.error,null);assert.equal(a.semanticLegalVerification,'NOT_PERFORMED');
 assert.equal(assessSourceFreeConceptPrecision('Член 202.',{userText:'Објасни член 202 од Законот.'}),null);
 assert.equal(assessSourceFreeConceptPrecision('Член 5.',{userText:'Што е клуб на читатели?'}),null);
});
for(const kind of ['free','handoff','paid'])for(const route of ['/api/chat','/api/bot'])for(const [label,answer,error] of [['article',badArticle,'source_free_concept_article_unverified'],['deadline',badDeadline,'source_free_concept_deadline_unverified'],['ordinary',safe,null]])test(`R35 ${kind} ${route} ${label}`,async()=>scenario(kind,route,answer,error));
test('R35 both user interfaces display the unverified status without modifying the answer',()=>{
 const main=readFileSync('assets/ai-advokat-chat.js','utf8');const external=readFileSync('assets/standalone-bot.js','utf8');const evidence=readFileSync('assets/standalone-bot-vnext.js','utf8');
 for(const x of [main,external])assert.match(x,/INFORMATIONAL_UNVERIFIED[^\n]+Општо објаснување — правната точност не е потврдена/);
 assert.match(main,/text:d.answer/);assert.match(external,/data.answer \|\| 'Нема одговор.'/);assert.match(evidence,/thread\.qualityReview=null/);assert.match(evidence,/семантичка правна проверка не е извршена/);
});
