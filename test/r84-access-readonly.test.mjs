import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createR84Worker,verifyAccessJWT,validConfig} from '../src/r84-access-readonly.mjs';
const config=JSON.parse(await readFile('wrangler.r84-access-review.jsonc','utf8'));
const env={...config.vars,R84_EXPECTED_HOST:'ai-advokat-r82-uat.fixture.workers.dev',R84_ACCESS_ISSUER:'https://fixture.cloudflareaccess.com',R84_ACCESS_AUD:'a'.repeat(64),OPENAI_API_KEY:'dummy',DB:{},ASSETS:{}};
const now=1800000000,kid='b'.repeat(64);
const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',key.publicKey),kid,alg:'RS256',use:'sig'};
const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const claims={iss:env.R84_ACCESS_ISSUER,aud:[env.R84_ACCESS_AUD],type:'app',email:'aiadvokat16@gmail.com',sub:'fixture',exp:now+60,iat:now-1};
async function sign(change={},header={}){const h=enc({alg:'RS256',kid,...header}),p=enc({...claims,...change});return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url');}
let certFetch=0;
const options={now:()=>now,fetcher:async(u,o)=>{certFetch++;assert.equal(u,env.R84_ACCESS_ISSUER+'/cdn-cgi/access/certs');assert.equal(o.redirect,'error');return Response.json({keys:[jwk]});}};
test('closed config cannot authorize, no route or preview or provider',()=>{assert.equal(validConfig(config.vars),false);assert.equal(config.workers_dev,false);assert.equal(config.preview_urls,false);assert.equal(config.name,'ai-advokat-r82-uat');assert.equal(config.account_id,'a4b58d4d31b84d7a58dbc798b04fc52d');assert.equal(config.d1_databases[0].database_id,'f8e43427-cab1-40e5-a20a-79f2fbddd97b');assert.equal(config.assets.run_worker_first,true);for(const k of ['routes','triggers','ai','secrets'])assert.equal(config[k],undefined);});
test('cryptographically valid signed Access token',async()=>assert.equal(await verifyAccessJWT(await sign(),env,options),true));
for(const [name,change] of Object.entries({issuer:{iss:'https://other.cloudflareaccess.com'},audience:{aud:['c'.repeat(64)]},identity:{email:'other@example.com'},expired:{exp:now},future:{iat:now+60},nbf:{nbf:now+1},type:{type:'service'},subject:{sub:''}})){
 test('deny '+name,async()=>assert.equal(await verifyAccessJWT(await sign(change),env,options),false));
}
test('deny tampered payload, unsigned and missing JWT',async()=>{const token=await sign();const parts=token.split('.');parts[1]=enc({...claims,exp:now+999});for(const t of [null,'invalid',parts.join('.'),await sign({},{alg:'none'})])assert.equal(await verifyAccessJWT(t,env,options),false);});
test('deny unknown signing key and unreachable certs',async()=>{const token=await sign();assert.equal(await verifyAccessJWT(token,env,{...options,fetcher:async()=>Response.json({keys:[]})}),false);assert.equal(await verifyAccessJWT(token,env,{...options,fetcher:async()=>{throw Error('offline')}}),false);});
let calls=0,forwarded;
const worker=createR84Worker({fetch(req,e){calls++;forwarded={req,e};return Response.json({ok:true});}},(token,e)=>verifyAccessJWT(token,e,options));
const request=async(path,method='GET',origin='https://'+env.R84_EXPECTED_HOST,token=undefined)=>worker.fetch(new Request(origin+path,{method,headers:{'Cf-Access-Jwt-Assertion':token===undefined?await sign():token,Authorization:'Bearer dummy',Cookie:'dummy=1','CF-Access-Client-Secret':'dummy'}}),env,{});
test('protected status; denies unauthenticated, production host, mutation and active front end',async()=>{assert.equal((await request('/api/r84/status')).status,200);assert.equal((await request('/api/health','GET',undefined,'bad')).status,403);assert.equal((await request('/api/health','GET','https://aiadvokat16.mk')).status,404);assert.equal((await request('/api/bot','POST')).status,405);assert.equal((await request('/bot/')).status,404);assert.equal(calls,0);});
test('protected core health strips every secret',async()=>{const r=await request('/api/health');assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(forwarded.e.OPENAI_API_KEY,undefined);assert.equal(forwarded.e.R75_ZPP_REVIEW,'true');assert.deepEqual([...forwarded.req.headers.keys()],['accept']);});
test('ZPP remains HOLD even with authenticated request and pre-transition reference',async()=>{for(const date of ['2026-12-31','2027-01-16','2027-01-18','2026-02-30']){const r=await request('/api/r84/zpp?date='+date);assert.equal(r.status,409);const p=await r.json();assert.equal(p.classification,'HOLD');assert.equal(p.evidence.selectedVersion,null);assert.equal(p.evidence.articleImportAuthorized,false);assert.equal(p.evidence.legalReviewerApproved,false);assert.ok(p.evidence.sourceIntake.every(s=>s.sha256===null&&!s.originalBytesVerified));}});
