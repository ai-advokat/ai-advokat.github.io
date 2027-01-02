import { enforceCanonicalContextProvenance } from "./canonical-provenance-gate.js";

// Complete source-article assembly, not a top-N excerpt. Source identity,
// authorization, all chunk checksums and parent article checksum must agree.
const MAX_GAZETTE_CHUNK_RESULTS=8, MAX_CANDIDATES=16, MAX_ROWS=512, MAX_ARTICLE_CHARS=40000, MAX_CONTEXT_CHARS=24000;
const SHA=/^[0-9a-f]{64}$/i, REVIEWED=new Set(["reviewed","approved"]), OFFICIAL=new Set(["official_gazette_source","primary_official","primary_official_gazette"]);
const STOP=new Set(["член","членот","број","службен","весник","закон","законот","според","согласно","може","треба","дали","како","кој","што","која","изворен","покажи","прописи","article","source","gazette","official","law","what","which","with","from","about","does"]);
function norm(v){return String(v??"").normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();}
function shaValid(x){return SHA.test(String(x??""));}
async function hashText(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function officialPdf(s){
 try{const u=new URL(String(s));return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&["slvesnik.com.mk","www.slvesnik.com.mk","ldbis.pravda.gov.mk"].includes(u.hostname)&&/\.pdf$/i.test(u.pathname)?u.href:null;}catch{return null;}
}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(s)))return false;const t=Date.parse(s+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;}
function terms(q){return [...new Set(norm(q).split(/[^\p{L}\p{N}-]+/u).filter(x=>x.length>=4&&!STOP.has(x)&&/\p{L}/u.test(x)))].slice(0,8);}
function exactArticleSelector(q){
 const raw=norm(q);
 const a=raw.match(/(?:^|[^\p{L}\p{N}])(?:член(?:от)?|чл\.?|article)\s*([0-9]+(?:[-–—][\p{L}]+)?)(?![\p{L}\p{N}])/u);
 const issue=raw.match(/(?:службен\s+весник|сл\.?\s*весник|издание|issue|бр\.?|број|во)\s*([0-9]{1,4})\s*\/\s*((?:19|20)\d{2})\b/u);
 const act=raw.match(/(?:^|[^\p{L}\p{N}])(?:акт|act)\s*([0-9]{1,6})(?!\d)/u);
 const instrument=raw.match(/(?:^|\s)(mk:[a-z0-9_-]{1,80})(?=$|\s|[.,?])/u);
 const named=[...raw.matchAll(/(?:^|[^\p{L}\p{N}])(?:член(?:от)?|чл\.?|article)\s*([0-9]+(?:[-–—][\p{L}]+)?)(?![\p{L}\p{N}])/gu)].map(m=>m[1].replace(/[–—]/g,"-"));
 return {multipleArticles:new Set(named).size>1,article:a?.[1]?.replace(/[–—]/g,"-")??null,issue:issue?.[1]??null,year:issue?Number(issue[2]):null,act:act?.[1]??null,instrument:instrument?.[1]??null,terms:terms(raw)};
}
export function parseGovernedSourceArticleRequest(q){
 const raw=String(q??"").normalize("NFKC").trim().replace(/\s+/gu," ");
 const m=raw.match(/^(?:изворен\s+член|source\s+article)\s+([1-9]\d{0,3}(?:[-–—][\p{L}]+)?)(?:\s+(?:акт|act)\s+([1-9]\d{0,5}))?(?:\s+(?:(?:во|издание|issue|in)\s+)?([1-9]\d{0,3})\s*\/\s*((?:19|20)\d{2}))?[?.]?$/iu);
 if(!m)return null;
 return {article:m[1].replace(/[–—]/g,"-").toLowerCase(),act:m[2]??null,issue:m[3]??null,year:m[4]?Number(m[4]):null,instrument:null,terms:[],language:/^source/iu.test(raw)?"en":"mk"};
}
export function scoreGazetteChunk(row,q){
 const n=exactArticleSelector(q);let score=0;
 if(n.article){if(norm(n.article)!==norm(row.article_number))return 0;score+=1000;}
 if(n.issue){if(![n.issue,n.issue+"/"+n.year].includes(String(row.source_issue_number))&&!(String(row.issue_number??"")===n.issue&&Number(row.issue_year)===n.year))return 0;score+=500;}
 if(n.act&&String(row.act_number??"")!==n.act)return 0;
 const hay=norm([row.canonical_instrument_key,row.act_title,row.text_content].join(" "));
 for(const t of n.terms)if(hay.includes(t))score+=8;
 // No approval or current-law bonus without an actual lexical/locator match.
 return score;
}
function candidateMeta(r){return {article_id:r.article_id,act_id:r.act_id,issue_id:r.issue_id,act_number:r.act_number,act_title:r.act_title,issue_number:r.issue_number,issue_year:r.issue_year,issue_date:r.issue_date,article_number:r.article_number,source_url:r.issue_url??r.source_url,source_sha256:r.issue_sha256??r.source_sha256,canonical_instrument_key:r.canonical_instrument_key??null,current_law_authority:false};}
export async function assembleGovernedGazetteArticle(rows){
 if(!Array.isArray(rows)||!rows.length)return {ok:false,reason:"NO_CHUNKS"};
 const sorted=[...rows].sort((a,b)=>a.chunk_order-b.chunk_order),first=sorted[0],meta=candidateMeta(first);
 const fail=reason=>({ok:false,reason,meta});
 if(!REVIEWED.has(first.parent_review)||!REVIEWED.has(first.act_review)||!REVIEWED.has(first.issue_review)||first.text_storage_policy!=="source_text_authorized"||first.source_access_class!=="official_public")return fail("SOURCE_NOT_AUTHORIZED");
 const url=officialPdf(first.issue_url);
 if(!url||!shaValid(first.issue_sha256)||!shaValid(first.article_sha256)||!validDate(first.issue_date)||!String(first.act_title??"").trim()||!String(first.issue_publication_name??"").trim())return fail("SOURCE_PROVENANCE_INCOMPLETE");
 let full="",previous=null;
 for(const [i,r] of sorted.entries()){
  if(r.article_id!==first.article_id||r.act_id!==first.act_id||r.issue_id!==first.issue_id||r.article_number!==first.article_number||r.article_sha256!==first.article_sha256||r.issue_sha256!==first.issue_sha256||r.canonical_instrument_key!==first.canonical_instrument_key||r.issue_date!==first.issue_date||r.issue_url!==first.issue_url||r.issue_publication_name!==first.issue_publication_name||r.act_title!==first.act_title||r.act_number!==first.act_number)return fail("MIXED_SOURCE_OR_VERSION");
  if(Number(r.runtime_eligible)!==1||!REVIEWED.has(r.human_review_status)||Number(r.superseded)!==0||!OFFICIAL.has(r.authority_class))return fail("CHUNK_NOT_REVIEWED_OR_ACTIVE");
  if(!r.text_content||typeof r.text_content!=="string"||!shaValid(r.text_sha256)||await hashText(r.text_content)!==r.text_sha256.toLowerCase()||Array.from(r.text_content).length!==Number(r.char_count))return fail("CHUNK_HASH_OR_LENGTH_MISMATCH");
  if(officialPdf(r.source_url)!==url||![String(first.issue_number),first.issue_number+"/"+first.issue_year].includes(String(r.source_issue_number))||r.source_issue_date!==first.issue_date||![first.issue_publication_name,first.issue_publication_name_historical].includes(r.source_publication_name))return fail("CHUNK_SOURCE_BINDING_MISMATCH");
  const before=Number(r.overlap_before_chars),after=Number(r.overlap_after_chars),arr=Array.from(r.text_content);
  if(Number(r.chunk_order)!==i+1||!Number.isSafeInteger(before)||!Number.isSafeInteger(after)||before<0||after<0||before>=arr.length||after>=arr.length||(!previous&&before!==0)||(i===sorted.length-1&&after!==0))return fail("CHUNK_SEQUENCE_OR_OVERLAP_INVALID");
  if(previous){
   if(Number(previous.overlap_after_chars)!==before||(before&&Array.from(previous.text_content).slice(-before).join("")!==arr.slice(0,before).join("")))return fail("CHUNK_OVERLAP_MISMATCH");
  }
  full+=arr.slice(before).join("");
  if(full.length>MAX_ARTICLE_CHARS)return fail("COMPLETE_ARTICLE_EXCEEDS_BOUND");
  previous=r;
 }
 if(await hashText(full)!==first.article_sha256.toLowerCase())return fail("COMPLETE_ARTICLE_HASH_MISMATCH");
 return {ok:true,article:{...meta,id:first.id,chunk_key:"complete-article:"+first.article_id,chunk_kind:"article_text",chunk_order:1,text_content:full,text_sha256:first.article_sha256.toLowerCase(),source_issue_number:first.issue_number+"/"+first.issue_year,source_issue_date:first.issue_date,source_publication_name:first.issue_publication_name,authority_class:first.authority_class,human_review_status:"reviewed",runtime_eligible:1,current_law_eligible:0,superseded:0,assembly_verified:true,assembled_chunk_count:sorted.length,source_version_status:"PUBLISHED_HISTORICAL_SOURCE_ONLY",human_gate_required:true,case_specific_applicability_verified:false}};
}
function buildCandidateSql(n){
 const where=["aa.paragraph_number IS NULL","aa.item_number IS NULL","aa.text_storage_policy='source_text_authorized'","aa.human_review_status IN ('reviewed','approved')","a.human_review_status IN ('reviewed','approved')","i.human_review_status IN ('reviewed','approved')","i.source_access_class='official_public'"],bind=[];
 if(n.article){where.push("aa.article_number=?");bind.push(n.article);}
 if(n.issue){where.push("i.issue_number=? AND i.year=?");bind.push(n.issue,n.year);}
 if(n.act){where.push("a.act_number=?");bind.push(n.act);}
 if(n.instrument){where.push("a.canonical_instrument_key=?");bind.push(n.instrument);}
 const active="x.runtime_eligible=1 AND x.human_review_status IN ('reviewed','approved') AND x.superseded=0";
 if(!n.article&&!n.instrument&&!n.act&&!n.issue){
  if(!n.terms?.length)return null;
  const matches=[];for(const t of n.terms){const variants=[t,t[0].toUpperCase()+t.slice(1),t.toUpperCase()];for(const v of new Set(variants)){matches.push("instr(x.text_content,?)>0 OR instr(a.title,?)>0");bind.push(v,v);}}
  where.push("EXISTS(SELECT 1 FROM gazette_article_chunks x WHERE x.article_id=aa.id AND "+active+" AND ("+matches.join(" OR ")+"))");
 }else where.push("EXISTS(SELECT 1 FROM gazette_article_chunks x WHERE x.article_id=aa.id AND "+active+")");
 // Read *all* rows of each selected article (including pending/superseded),
 // so filtering may not disguise a missing or unapproved middle chunk.
 const sql=`WITH candidates AS (
 SELECT aa.id AS article_id,aa.article_number,aa.text_sha256 AS article_sha256,aa.text_storage_policy,aa.human_review_status AS parent_review,
 a.id AS act_id,a.act_number,a.title AS act_title,a.canonical_instrument_key,a.human_review_status AS act_review,
 i.id AS issue_id,i.issue_number,i.year AS issue_year,i.issue_date,i.source_url AS issue_url,i.source_sha256 AS issue_sha256,
 i.publication_name AS issue_publication_name,i.publication_name_historical AS issue_publication_name_historical,i.source_access_class,i.human_review_status AS issue_review
 FROM gazette_act_articles aa JOIN gazette_acts a ON a.id=aa.act_id JOIN gazette_issues i ON i.id=a.issue_id
 WHERE ${where.join(" AND ")} ORDER BY aa.id LIMIT ${MAX_CANDIDATES+1}
 ) SELECT p.*,c.id,c.chunk_key,c.chunk_order,c.chunk_kind,c.text_content,c.text_sha256,c.char_count,c.overlap_before_chars,c.overlap_after_chars,c.source_url,c.source_issue_number,c.source_issue_date,c.source_publication_name,c.human_review_status,c.authority_class,c.runtime_eligible,c.current_law_eligible,c.superseded,c.act_id AS chunk_act_id,c.issue_id AS chunk_issue_id,c.article_number AS chunk_article,c.canonical_instrument_key AS chunk_instrument_key FROM candidates p JOIN gazette_article_chunks c ON c.article_id=p.article_id ORDER BY p.article_id,c.chunk_order,c.id LIMIT ${MAX_ROWS+1}`;
 return {sql,bind};
}
export async function findGovernedGazetteChunks(env,q,{limit=6,selector=null}={}){
 const take=Math.max(1,Math.min(MAX_GAZETTE_CHUNK_RESULTS,Number(limit)||6));
 const n=selector??exactArticleSelector(q);
 if(n.multipleArticles)return {state:"HOLD",chunks:[],reason:"MULTIPLE_ARTICLES_REQUIRE_QUALIFIED_SELECTION"};
 if(!n.article&&!n.act&&!n.issue&&!n.instrument&&!n.terms?.length)return {state:"no_match",chunks:[],reason:"NO_SUBSTANTIVE_QUERY"};
 try{
  const query=buildCandidateSql(n);if(!query)return {state:"no_match",chunks:[]};
  const rows=(await env.DB.prepare(query.sql).bind(...query.bind).all()).results||[];
  const grouped=new Map();for(const r of rows){if(!grouped.has(r.article_id))grouped.set(r.article_id,[]);grouped.get(r.article_id).push(r);}
  if(rows.length>MAX_ROWS||grouped.size>MAX_CANDIDATES)return {state:"HOLD",chunks:[],reason:"CANDIDATE_OR_CHUNK_LIMIT_REFINE_QUERY"};
  if(!rows.length)return {state:"no_match",chunks:[],reason:"NO_AUTHORIZED_COMPLETE_ARTICLE"};
  if(n.article&&grouped.size>1)return {state:"ambiguous",chunks:[],reason:"MULTIPLE_SOURCE_ACTS_OR_VERSIONS",alternatives:[...grouped.values()].map(x=>candidateMeta(x[0]))};
  const assembled=[],blocked=[];
  for(const a of grouped.values()){
   if(a.some(r=>r.chunk_act_id!==r.act_id||r.chunk_issue_id!==r.issue_id||r.chunk_article!==r.article_number||r.chunk_instrument_key!==r.canonical_instrument_key)){
    blocked.push({meta:candidateMeta(a[0]),reason:"CHUNK_RELATIONAL_BINDING_MISMATCH"});continue;
   }
   const result=await assembleGovernedGazetteArticle(a);
   if(!result.ok){blocked.push({meta:result.meta,reason:result.reason});continue;}
   const score=selector?1000:scoreGazetteChunk(result.article,q);
   if(score>0)assembled.push({...result.article,relevance_score:score});
  }
  // A failed exact article does not fall back to unrelated material. In general
  // searches, do not blend different issue/act versions of the same instrument.
  if(n.article&&blocked.length)return {state:"HOLD",chunks:[],reason:blocked[0].reason,blocked};
  const keys=new Map();for(const a of assembled){const k=a.canonical_instrument_key||norm(a.act_title);if(!keys.has(k))keys.set(k,new Set());keys.get(k).add(a.issue_id+"|"+a.act_id);}
  const ambiguousKeys=[...keys].filter(([,s])=>s.size>1).map(([k])=>k);
  const safe=assembled.filter(a=>!ambiguousKeys.includes(a.canonical_instrument_key||norm(a.act_title))).sort((a,b)=>b.relevance_score-a.relevance_score||a.article_id-b.article_id);
  const chunks=[];let size=0;
  const budget=selector&&n.article?MAX_ARTICLE_CHARS:MAX_CONTEXT_CHARS;
  for(const a of safe){if(chunks.length>=take)break;if(a.text_content.length+size>budget){blocked.push({meta:candidateMeta(a),reason:"COMPLETE_ARTICLE_EXCEEDS_CONTEXT_BOUND"});continue;}chunks.push(a);size+=a.text_content.length;}
  return {state:chunks.length?"matched":ambiguousKeys.length?"ambiguous":blocked.length?"HOLD":"no_match",chunks,blocked,ambiguous_instruments:ambiguousKeys,source_version_status:"PUBLISHED_HISTORICAL_SOURCE_ONLY",human_gate_required:true};
 }catch(error){return {state:"unavailable",chunks:[],error:String(error?.message||error).slice(0,180)};}
}
export function gazetteChunksToContext(bundle){
 if(!bundle||bundle.state!=="matched")return [];
 const raw=bundle.chunks.filter(c=>c.assembly_verified===true&&c.current_law_eligible===0).map(c=>({
  source:"Службен весник · complete reviewed source article",
  locator:`бр. ${c.source_issue_number} · ${c.source_issue_date} · акт ${c.act_number||c.act_id} · член ${c.article_number}`,
  version:"official-source-historical-or-versioned",
  provenance:{kind:"gazette_chunk",sourceIdentity:c.source_publication_name,authorityClass:c.authority_class,locator:`бр. ${c.source_issue_number} · ${c.source_issue_date} · акт ${c.act_number||c.act_id} · член ${c.article_number}`,releaseRole:"legal_authority",legalAuthority:true,humanReviewStatus:c.human_review_status,publicationName:c.source_publication_name,issueNumber:c.source_issue_number,issueDate:c.source_issue_date,articleNumber:String(c.article_number),sourceUrl:c.source_url,textSha256:c.text_sha256,currentLawClaim:false},
  text:["COMPLETE_SOURCE_ARTICLE=true","CURRENT_LAW_ELIGIBLE=false","DO NOT treat a published historical source as current law or merge different versions.", "SOURCE="+c.source_url,"SHA256="+c.text_sha256,"TEXT:",c.text_content].join("\n")
 }));
 return enforceCanonicalContextProvenance(raw).context;
}
