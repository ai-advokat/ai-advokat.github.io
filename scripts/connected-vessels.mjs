// Offline planning core. No network, storage, AI calls, credentials or sending.
// The authenticated approval service, durable ledger and transports are external
// prerequisites, not capabilities supplied by this module.
import {createHash} from 'node:crypto';
export const VERSION='AI_ADVOKAT_CONNECTED_VESSELS_PILOT_V1';
export const CHANNELS=Object.freeze({web:'public',facebook:'public',instagram:'public',youtube:'public',in_app:'opt_in',messenger:'opt_in',whatsapp:'opt_in',viber:'opt_in',telegram:'opt_in',email:'opt_in'});
export const TOPICS=Object.freeze(['civil','criminal','administrative','employment','business','consumer','education','service']);
export const AUDIENCES=Object.freeze(['citizens','lawyers','businesses','students','institutions']);
const OFFICIAL_HOSTS=new Set(['sobranie.mk','www.sobranie.mk','slvesnik.com.mk','www.slvesnik.com.mk','ldbis.pravda.gov.mk','ustavensud.mk','www.ustavensud.mk','sud.mk','www.sud.mk','eur-lex.europa.eu','curia.europa.eu','hudoc.echr.coe.int','www.echr.coe.int']);
const PORTAL_HOSTS=new Set(['ai-advokat.github.io','ai-advokat-github-io.aiadvokat16.workers.dev']);
const MAX_ITEMS=500;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const time=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x))?Date.parse(x):NaN;
const iso=x=>new Date(x).toISOString();
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,96}$/.test(x);
const fail=reason=>({state:'HOLD',reason,deliveries:[]});
const bounded=(x,max=MAX_ITEMS)=>Array.isArray(x)&&x.length<=max;
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&x===x.trim()&&!/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(x);
const enumList=(x,allowed)=>bounded(x,20)&&x.length>0&&x.every(y=>typeof y==='string'&&allowed.includes(y))&&new Set(x).size===x.length;
function publicUrl(x,hosts){
  if(typeof x!=='string'||x.length>1200)return false;
  try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&hosts.has(u.hostname)&&!u.hash;}catch{return false;}
}
function reviewUrl(x){try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}}
function exactKeys(x,keys){return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
function fresh(timestamp,now,maxMs){const t=time(timestamp);return Number.isFinite(t)&&t<=now&&now-t<=maxMs;}
// Actual adapter: the existing watcher emits this packet shape. It cannot
// promote a law, fabricate an approval, or create an outbound message.
export function queueWatchPacket(packet,nowIso){
  const now=time(nowIso);
  if(!Number.isFinite(now)||!packet||packet.packet_version!=='AI_ADVOCAT_CURRENT_LAW_CHANGE_PACKET_R1'||packet.source_first!==true||packet.automatic_database_write!==false||packet.automatic_current_law_promotion!==false||!fresh(packet.created_at,now,90*60e3)||!bounded(packet.candidates)||!bounded(packet.changed_pages))return {state:'HOLD',reason:'invalid_or_stale_watch_packet',review:[]};
  if(!['CHANGE_DETECTED','BASELINE_CREATED','SOURCE_CHURN_NO_LEGAL_CANDIDATE','NO_CHANGE'].includes(packet.state))return {state:'HOLD',reason:'unknown_watch_state',review:[]};
  if(packet.state!=='CHANGE_DETECTED')return {state:'NO_CHANGE',review:[]};
  const review=new Map();
  for(const c of packet.candidates){
    if(!c||!validId(c.source_id)||!text(c.label,800)||typeof c.url!=='string'||c.url.length>1200||!reviewUrl(c.url)||c.human_gate_required!==true||c.automatic_promotion_allowed!==false)continue;
    const role=c.source_role;
    if(!['prepublication_early_warning','publication_provenance_primary','secondary_corroboration_signal','official_version_status_corroboration'].includes(role))continue;
    const id=hash([c.source_id,c.url,c.canonical_key||'',c.label,c.normalized_sha256||'']);
    review.set(id,{id,sourceId:c.source_id,sourceUrl:c.url,stage:role,state:'EDITORIAL_REVIEW_REQUIRED',externalDelivery:false,officialBindingRequired:role==='secondary_corroboration_signal',currentLawPromoted:false});
  }
  for(const p of packet.changed_pages){
    if(!p||!validId(p.source_id)||!validId(p.instrument_key)||!publicUrl(p.url,OFFICIAL_HOSTS))continue;
    const id=hash([p.source_id,p.url,p.instrument_key,p.previous_normalized_sha256||'',p.current_normalized_sha256||p.normalized_sha256||'']);
    review.set(id,{id,sourceId:p.source_id,sourceUrl:p.url,stage:'OFFICIAL_VERSION_STATUS_SIGNAL',state:'EDITORIAL_REVIEW_REQUIRED',externalDelivery:false,currentLawPromoted:false});
  }
  return {state:'REVIEW_ONLY',review:[...review.values()].sort((a,b)=>a.id.localeCompare(b.id)),externalDelivery:false};
}
// The strict record shape prevents raw case attachments, customer lists,
// raw prompts and arbitrary extra fields from entering the planning boundary.
const DRAFT_KEYS=['id','revision','kind','title','summary','canonicalUrl','visibility','containsPersonalData','topics','audiences','channels','sources','validUntil'];
const SOURCE_KEYS=['url','locator','verifiedAt'];
export function draftDigest(draft){
  if(!exactKeys(draft,DRAFT_KEYS)||!validId(draft.id)||!Number.isSafeInteger(draft.revision)||draft.revision<1||!['public_education','service_notice'].includes(draft.kind)||!text(draft.title,180)||!text(draft.summary,1500)||!publicUrl(draft.canonicalUrl,PORTAL_HOSTS)||draft.visibility!=='public'||draft.containsPersonalData!==false||!enumList(draft.topics,TOPICS)||!enumList(draft.audiences,AUDIENCES)||!enumList(draft.channels,Object.keys(CHANNELS))||!bounded(draft.sources,10)||!Number.isFinite(time(draft.validUntil)))return null;
  if(draft.kind==='public_education'&&(draft.sources.length===0||draft.topics.includes('service')))return null;
  if(draft.kind==='service_notice'&&(draft.topics.length!==1||draft.topics[0]!=='service'))return null;
  if(new URL(draft.canonicalUrl).search)return null;
  if(!draft.sources.every(s=>exactKeys(s,SOURCE_KEYS)&&publicUrl(s.url,OFFICIAL_HOSTS)&&text(s.locator,200)&&Number.isFinite(time(s.verifiedAt))))return null;
  const sources=draft.sources.map(s=>({url:s.url,locator:s.locator,verifiedAt:s.verifiedAt})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return hash([VERSION,draft.id,draft.revision,draft.kind,draft.title,draft.summary,draft.canonicalUrl,draft.visibility,draft.containsPersonalData,[...draft.topics].sort(),[...draft.audiences].sort(),[...draft.channels].sort(),sources,draft.validUntil]);
}
const APPROVAL_KEYS=['state','digest','reviewerRole','approvedAt','expiresAt','sourceChecked','privacyChecked','publicReleaseApproved'];
// Planning only: approval is a trusted fixture/receipt from a future external
// authenticated service. This function cannot establish the reviewer's identity.
export function planDistribution({draft,approval,nowIso,transports,subscribers=[],ledger=[],sourceHeartbeat}={}){
  const now=time(nowIso),digest=draftDigest(draft);
  if(!Number.isFinite(now)||!digest||time(draft.validUntil)<=now)return fail('invalid_or_expired_public_draft');
  if(!exactKeys(approval,APPROVAL_KEYS)||approval.state!=='APPROVED'||approval.digest!==digest||approval.reviewerRole!=='authorized_editor'||approval.sourceChecked!==true||approval.privacyChecked!==true||approval.publicReleaseApproved!==true||!fresh(approval.approvedAt,now,7*86400e3)||time(approval.expiresAt)<=now||!Number.isFinite(time(approval.expiresAt)))return fail('missing_stale_or_mismatched_review');
  if(draft.kind==='public_education'&&(!fresh(sourceHeartbeat,now,90*60e3)||!draft.sources.every(s=>fresh(s.verifiedAt,now,7*86400e3)&&time(s.verifiedAt)<=time(approval.approvedAt))))return fail('stale_or_unreviewed_sources');
  if(!bounded(subscribers)||!bounded(ledger,10000)||!ledger.every(x=>x&&typeof x.deliveryId==='string'&&/^[a-f0-9]{64}$/.test(x.deliveryId)&&Object.hasOwn(CHANNELS,x.channel)&&typeof x.recipient==='string'&&Number.isFinite(time(x.createdAt))&&time(x.createdAt)<=now)||!transports||typeof transports!=='object')return fail('invalid_planning_inputs');
  // Ledger is only a snapshot. A future transactional outbox must enforce
  // UNIQUE(delivery_id), compare-and-set claims, expiry and consent at send time.
  const known=new Set(ledger.map(x=>x?.deliveryId).filter(x=>typeof x==='string'));
  const out=[],holds=[];
  for(const channel of [...draft.channels].sort()){
    if(!Object.hasOwn(transports,channel)||transports[channel]?.state!=='SIMULATED_READY'||!fresh(transports[channel]?.heartbeat,now,15*60e3)){holds.push({channel,reason:'channel_not_ready'});continue;}
    const add=(recipient)=>{
      const deliveryId=hash([digest,channel,recipient]);
      if(known.has(deliveryId))return;
      known.add(deliveryId);
      out.push({deliveryId,draftId:draft.id,revision:draft.revision,digest,channel,recipient,state:'SIMULATED_PLANNED',externalDelivery:false,createdAt:iso(now),validUntil:iso(Math.min(time(draft.validUntil),time(approval.expiresAt))),canonicalUrl:draft.canonicalUrl});
    };
    if(CHANNELS[channel]==='public'){add('PUBLIC');continue;}
    // No identities or inferred profiles. Tokens must be opaque test fixtures.
    // Conflicting consent records are excluded; withdrawal always wins.
    const groups=new Map();
    for(const s of subscribers){if(!s||s.channel!==channel||typeof s.recipientToken!=='string'||!/^sim_[a-zA-Z0-9_-]{1,80}$/.test(s.recipientToken))continue;const g=groups.get(s.recipientToken)||[];g.push(s);groups.set(s.recipientToken,g);}
    for(const [recipient,records] of [...groups.entries()].sort(([a],[b])=>a.localeCompare(b))){
      if(records.length!==1)continue;
      const s=records[0];
      if(!exactKeys(s,['recipientToken','channel','consent','consentAt','topics','audiences'])||s.consent!=='OPT_IN'||!Number.isFinite(time(s.consentAt))||time(s.consentAt)>now||!enumList(s.topics,TOPICS)||!enumList(s.audiences,AUDIENCES)||!s.topics.some(t=>draft.topics.includes(t))||!s.audiences.some(a=>draft.audiences.includes(a)))continue;
      if(ledger.some(x=>x?.recipient===recipient&&x.channel===channel&&['SIMULATED_PLANNED','SIMULATED_DELIVERED','SIMULATED_UNKNOWN_OUTCOME'].includes(x.state)&&fresh(x.createdAt,now,86400e3)))continue;
      add(recipient);
    }
  }
  return {version:VERSION,state:'DRY_RUN_ONLY',digest,deliveries:out,holds,externalDelivery:false};
}
// Only definite rejections before acceptance are retried automatically.
// An uncertain outcome must be reconciled against a provider receipt first.
export function nextAttempt({delivery,nowIso,attempt,outcome}={}){
  const now=time(nowIso);
  if(!Number.isFinite(now)||!delivery||delivery.externalDelivery!==false||delivery.state!=='SIMULATED_PLANNED'||!Number.isSafeInteger(attempt)||attempt<1||attempt>3||!Number.isFinite(time(delivery.validUntil))||time(delivery.validUntil)<=now)return {state:'STOPPED',reason:'invalid_or_expired'};
  if(outcome==='accepted')return {state:'SIMULATED_DELIVERED'};
  if(outcome==='timeout_unknown')return {state:'SIMULATED_UNKNOWN_OUTCOME',reason:'reconcile_before_retry'};
  if(!['rate_limited_not_accepted','unavailable_not_accepted'].includes(outcome))return {state:'STOPPED',reason:'permanent_or_unknown_failure'};
  const retryAt=now+Math.min(300e3,30e3*2**(attempt-1));
  if(attempt>=3||retryAt>=time(delivery.validUntil))return {state:'STOPPED',reason:'retry_budget_or_expiry'};
  return {state:'SIMULATED_RETRY_WAIT',nextAttempt:attempt+1,retryAt:iso(retryAt)};
}
export function healthReport({nowIso,sourceHeartbeat,transports}={}){
  const now=time(nowIso);
  if(!Number.isFinite(now))return {state:'HOLD',externalDelivery:false};
  const channels=Object.keys(CHANNELS).map(channel=>({channel,state:transports?.[channel]?.state==='SIMULATED_READY'&&fresh(transports[channel].heartbeat,now,15*60e3)?'SIMULATED_READY':'HOLD'}));
  return {state:'DRY_RUN_ONLY',sourceFresh:fresh(sourceHeartbeat,now,90*60e3),channels,externalDelivery:false};
}
