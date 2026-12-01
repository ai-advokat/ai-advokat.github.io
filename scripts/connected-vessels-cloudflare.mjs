// Review-only Cloudflare Durable Object service. Synthetic records ONLY.
// No public route, no Case Workspace DB, no network dispatch, no AI keys.
// This module is not referenced by the production Worker or its configuration.
import {createHash,timingSafeEqual} from 'node:crypto';
import {ConnectedVesselsCore} from './connected-vessels-core.mjs';
import watchConfig from '../data/mk-current-law-watch-config.json' with {type:'json'};

const VERSION='CV3_DURABLE_OBJECT_SIMULATION';
const INTERNAL='https://cv3.internal/v1/command';
const MAX_BODY=512*1024;
const objectName='cv3-synthetic-only-v1';
const commands=Object.freeze({status:'operator',page:'operator',watch:'operator',transport:'operator',consent:'operator',enable:'operator',disable:'operator',tick:'operator',reconcile:'operator',submit:'editor',approve:'editor',revoke:'editor'});
const validSecret=s=>typeof s==='string'&&s.length>=32&&s.length<=256;
const digest=s=>createHash('sha256').update(s).digest();
const equal=(a,b)=>validSecret(a)&&validSecret(b)&&timingSafeEqual(digest(a),digest(b));
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const hold=(status,reason)=>reply(status,{ok:false,version:VERSION,externalDelivery:false,reason});
const enabled=env=>env?.CV3_MODE==='SIMULATION_ONLY'&&validSecret(env.CV3_EDITOR_TOKEN)&&validSecret(env.CV3_OPERATOR_TOKEN)&&!equal(env.CV3_EDITOR_TOKEN,env.CV3_OPERATOR_TOKEN);
function token(request){const h=request.headers.get('Authorization')||'';return h.startsWith('Bearer ')?h.slice(7):'';}
function authorized(request,env){const t=token(request);return equal(t,env.CV3_EDITOR_TOKEN)||equal(t,env.CV3_OPERATOR_TOKEN);}
function validRequest(request){return request.method==='POST'&&request.url===INTERNAL&&request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()==='application/json';}
function exactKeys(x,keys){return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
async function boundedBody(request){
  const length=request.headers.get('Content-Length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))throw Error('body too large');
  const reader=request.body?.getReader();if(!reader)throw Error('missing body');const decoder=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_BODY){await reader.cancel();throw Error('body too large');}s+=decoder.decode(value,{stream:true});}s+=decoder.decode();return JSON.parse(s);}finally{reader.releaseLock();}
}
export function durableSqlStore(storage){
  if(!storage||typeof storage.sql?.exec!=='function'||typeof storage.transactionSync!=='function')throw Error('SQLite Durable Object storage required');
  return {exec:s=>{storage.sql.exec(s).toArray();},all:(s,...p)=>storage.sql.exec(s,...p).toArray(),one:(s,...p)=>{const rows=storage.sql.exec(s,...p).toArray();if(rows.length>1)throw Error('expected single row');return rows[0];},run:(s,...p)=>{storage.sql.exec(s,...p).toArray();},transaction:fn=>storage.transactionSync(fn),close:()=>{}};
}
export class ConnectedVesselsDO {
  constructor(ctx,env){this.ctx=ctx;this.env=env;this.runtime=null;}
  core(){if(!this.runtime)this.runtime=new ConnectedVesselsCore({store:durableSqlStore(this.ctx.storage),watchConfig,actors:{editor:this.env.CV3_EDITOR_TOKEN,operator:this.env.CV3_OPERATOR_TOKEN}});return this.runtime;}
  async arm(core,changed=false){const due=core.nextWake(this.env.CV3_OPERATOR_TOKEN,{changed});if(due===null){await this.ctx.storage.deleteAlarm();return null;}await this.ctx.storage.setAlarm(due);return due;}
  async fetch(request){
    if(!enabled(this.env))return hold(503,'simulation_hold');
    if(!validRequest(request))return hold(404,'not_found');
    if(!authorized(request,this.env))return hold(401,'unauthorized');
    let body;try{body=await boundedBody(request);}catch{return hold(400,'invalid_or_oversized_body');}
    if(!exactKeys(body,['command','args'])||!Object.hasOwn(commands,body.command)||!body.args||typeof body.args!=='object'||Array.isArray(body.args))return hold(400,'invalid_command');
    const role=commands[body.command],t=token(request),secret=role==='editor'?this.env.CV3_EDITOR_TOKEN:this.env.CV3_OPERATOR_TOKEN;
    if(!equal(t,secret))return hold(403,'role_not_authorized');
    // Serialize short storage-only command and alarm rearming, no network IO.
    return this.ctx.blockConcurrencyWhile(async()=>{
      let r;try{const core=this.core(),a=body.args;switch(body.command){
        case 'status': if(!exactKeys(a,[]))throw Error('invalid args');r=core.status(t);break;
        case 'page': if(!exactKeys(a,['kind','limit','offset']))throw Error('invalid args');r=core.readPage(t,a);break;
        case 'watch': if(!exactKeys(a,['packet','snapshot']))throw Error('invalid args');r=core.ingestWatch(t,a.packet,{snapshot:a.snapshot});break;
        case 'transport': if(!exactKeys(a,['channel','state']))throw Error('invalid args');r=core.setTransport(t,a.channel,a.state);break;
        case 'consent': r=core.setConsent(t,a);break;
        case 'submit': r=core.submit(t,a);break;
        case 'approve': if(!exactKeys(a,['id','digest','expiresAt','sourceChecked','privacyChecked','publicReleaseApproved']))throw Error('invalid args');r=core.approve(t,a);break;
        case 'revoke': if(!exactKeys(a,['id']))throw Error('invalid args');r=core.revoke(t,a.id);break;
        case 'enable': case 'disable': if(!exactKeys(a,[]))throw Error('invalid args');r=core.setEnabled(t,body.command==='enable');break;
        case 'tick': if(!exactKeys(a,[]))throw Error('invalid args');r=core.tick(t,{max:3});break;
        case 'reconcile': if(!exactKeys(a,['id','outcome']))throw Error('invalid args');r=core.reconcile(t,a);break;
        default: return hold(400,'invalid_command');
      }}catch{return hold(409,'command_rejected_or_storage_hold');}
      // No mutation retries on unknown response. Caller reads status/page first.
      try{const alarmAt=['status','page'].includes(body.command)?await this.ctx.storage.getAlarm():await this.arm(this.core(),body.command!=='tick');return reply(200,{ok:true,version:VERSION,mode:'SIMULATION_ONLY',externalDelivery:false,alarmAt,result:r??null});}catch{return hold(503,'command_may_be_committed_check_status');}
    });
  }
  async alarm(){
    if(!enabled(this.env)){await this.ctx.storage.deleteAlarm();return;}
    return this.ctx.blockConcurrencyWhile(async()=>{
      const c=this.core(),op=this.env.CV3_OPERATOR_TOKEN;
      if(!c.status(op).enabled){await this.ctx.storage.deleteAlarm();return;}
      // Re-arm a recovery alarm before doing work. The core deduplicates a
      // replay, records an expired lease as UNKNOWN, and never sends externally.
      await this.ctx.storage.setAlarm(Date.now()+60000);
      c.tick(op,{max:3});await this.arm(c,false);
    });
  }
}
// Service-binding entry. No live route in the review config. Internal URL and
// role secrets are defense in depth, not a replacement for authenticated identity.
export default {async fetch(request,env){
  if(!enabled(env))return hold(503,'simulation_hold');
  if(!validRequest(request))return hold(404,'not_found');
  if(!authorized(request,env))return hold(401,'unauthorized');
  if(!env.CV3_QUEUE)return hold(503,'isolated_storage_binding_missing');
  try{return await env.CV3_QUEUE.get(env.CV3_QUEUE.idFromName(objectName)).fetch(request);}catch{return hold(503,'isolated_service_unavailable');}
}};
