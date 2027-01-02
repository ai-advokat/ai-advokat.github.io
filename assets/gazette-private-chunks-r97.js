/* R97 private browser-only source assembly; never uploads or confers authority. */
(function(root){
'use strict';
const MAX_CHARS=4200, PIN='34835d5e53dbb1626e6c159f7de1aba3c2d6265cb8c18753496f7ef4e72aa951';
const HEX=/^[a-f0-9]{64}$/;
const gates=Object.freeze({review_status:'PRIVATE_HOLD',human_gate_required:true,legal_text_authority:false,current_law_authority:false,publishable:false,case_specific_applicability_verified:false});
const compact=s=>String(s??'').replace(/\s/gu,'');
async function sha(s){const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}
function requireOK(ok,msg){if(!ok)throw Error(msg);}
function coordinates(text){
 const out=[];for(let i=0;i<text.length;){const c=String.fromCodePoint(text.codePointAt(i)),end=i+c.length;if(!/\s/u.test(c))out.push({start:i,end});i=end;}return out;
}
function splitSpan(text,start,end){
 const ranges=[];let cursor=start;
 while(cursor<end){
  let stop=Math.min(end,cursor+MAX_CHARS);
  if(stop<end){
   // Use a nearby whitespace boundary; no overlap, omission or fabricated characters.
   const low=cursor+Math.floor(MAX_CHARS*0.75);
   while(stop>low&&!/\s/u.test(text[stop-1]))stop--;
   if(stop<=low)stop=Math.min(end,cursor+MAX_CHARS);
   // Never separate a surrogate pair.
   if(stop<end&&/[\uDC00-\uDFFF]/u.test(text[stop]))stop--;
  }
  requireOK(stop>cursor,'Невалидна граница на чанк.');
  ranges.push([cursor,stop]);cursor=stop;
 }
 return ranges;
}
function components(a){
 const out=[];
 const add=(text,meta)=>{if(compact(text))out.push({text,...meta});};
 if(a.title)add(a.title,{kind:'article_title',paragraph_index:null,paragraph_number:null,item_marker:null});
 for(const [i,p] of a.paragraphs.entries()){
  const meta={paragraph_index:i+1,paragraph_number:p.number===null?null:String(p.number)};
  add((p.number?'('+p.number+')':'')+p.text,{...meta,kind:'paragraph',item_marker:null});
  for(const pt of p.points||[])add(pt.marker+')'+pt.text,{...meta,kind:'point',item_marker:String(pt.marker)});
  for(const al of p.alineas||[])add(al.marker+al.text,{...meta,kind:'alinea',item_marker:String(al.marker)});
 }
 return out;
}
function validateVerified(v,text){
 requireOK(v?.manifest_sha256===PIN&&v.source_pdf_byte_match===true&&v.working_extraction_hash_match===true&&v.current_law_eligible===false&&v.publishable===false&&v.human_gate_required===true,'Потребни се точниот проверен оригинал и работен JSON.');
 requireOK(HEX.test(v.source_sha256)&&HEX.test(v.text_sha256)&&Array.isArray(v.article_locators)&&v.article_count===v.article_locators.length&&typeof text==='string'&&text.length>0&&text.length<=1200000,'Неусогласен изворен запис.');
}
function identity(v,a){return {act_id:v.act_id,source_id:v.source_id,source_sha256:v.source_sha256,text_sha256:v.text_sha256,issue:v.issue,issue_date:v.issue_date,article:a.article,pdf_page:a.pdf_page,column:a.column,locator_kind:'article_heading',...gates};}
async function buildIndex(v,text,core){
 validateVerified(v,text);requireOK(await sha(text)===v.text_sha256,'Изворниот работен текст е изменет.');
 requireOK(typeof core?.parseBaseLaw==='function'&&typeof core?.normalizeText==='function','Недостасува локалниот парсер.');
 const law=core.parseBaseLaw(text,{letteredSectionTail:true});
 const heads=[...text.matchAll(/^\s*Член\s*([0-9]+)\s*$/gm)];
 requireOK(heads.length===v.article_count&&law.articles.length===v.article_count,'Не е зачуван целосниот редослед на членови.');
 const map=new Map(),blocked=[];
 for(const [i,a] of law.articles.entries()){
  const h=heads[i],loc=v.article_locators[i];
  requireOK(String(i+1)===h[1]&&a.number===h[1]&&loc.article===i+1,'Несовпаѓање на членот и локацијата.');
  const baseOffset=h.index+h[0].length,segment=text.slice(baseOffset,heads[i+1]?.index??text.length);
  const raw=compact(a.raw),normalized=compact(core.normalizeText(segment)),coords=coordinates(segment);
  const cs=components(a),joined=cs.map(c=>compact(c.text)).join('');
  // Fail closed rather than attributing a trailing section title or missing
  // point to the wrong article. Every component must consume the complete
  // parser body and map one-to-one to a contiguous native source span.
  const nativeMatch=raw.length>0&&normalized.startsWith(raw)&&normalized.lastIndexOf(raw)===0&&coords.length===Array.from(normalized).length&&joined===raw;
  if(!nativeMatch){blocked.push({article:loc.article,reason:'ARTICLE_BOUNDARY_OR_COMPONENT_FIDELITY_UNPROVEN'});continue;}
  const length=Array.from(raw).length,end=coords[length-1].end,native=segment.slice(0,end);
  const chunks=[];let cursor=0,chars=0;
  for(const [componentIndex,c] of cs.entries()){
   chars+=Array.from(compact(c.text)).length;
   const stop=coords[chars-1].end;
   for(const [from,to] of splitSpan(segment,cursor,stop)){
    const content=segment.slice(from,to);
    chunks.push({chunk_id:v.act_id+'-article-'+loc.article+'-chunk-'+(chunks.length+1),order:chunks.length+1,kind:c.kind,component_index:componentIndex+1,paragraph_index:c.paragraph_index,paragraph_number:c.paragraph_number,item_marker:c.item_marker,source_offset_start:baseOffset+from,source_offset_end:baseOffset+to,sha256:await sha(content),text:content});
   }
   cursor=stop;
  }
  requireOK(cursor===end&&chunks.map(x=>x.text).join('')===native,'Чанковите не ја зачувале изворната содржина.');
  const numbered=a.paragraphs.filter(p=>p.number!==null).map(p=>String(p.number));
  const refs=[...native.matchAll(/(?:член(?:от|овите)?|чл\.)\s+(\d+(?:[-–][а-шѓѕјљњќџ])?)/giu)].map(m=>String(m[1]));
  const analysis={paragraph_count:a.paragraphs.length,explicit_paragraph_numbers:numbered,point_count:a.paragraphs.reduce((n,p)=>n+(p.points||[]).length,0),alinea_count:a.paragraphs.reduce((n,p)=>n+(p.alineas||[]).length,0),referenced_article_numbers:[...new Set(refs)],references_resolved:false,legal_interpretation_performed:false};
  map.set(loc.article,{...identity(v,loc),article_body_sha256:await sha(native),native_characters:native.length,working_typography_differs:compact(native)!==raw,article_heading_source:h[0].trim(),analysis,chunks});
 }
 const summary={...gates,act_id:v.act_id,source_sha256:v.source_sha256,text_sha256:v.text_sha256,expected_articles:v.article_count,assembled_articles:map.size,blocked_articles:blocked,chunk_count:[...map.values()].reduce((n,a)=>n+a.chunks.length,0),full_act_source_verified:blocked.length===0};
 const lawAnalysis=Object.freeze({article_count:map.size,paragraph_count:[...map.values()].reduce((n,a)=>n+a.analysis.paragraph_count,0),point_count:[...map.values()].reduce((n,a)=>n+a.analysis.point_count,0),alinea_count:[...map.values()].reduce((n,a)=>n+a.analysis.alinea_count,0),articles_with_reference_mentions:[...map.values()].filter(a=>a.analysis.referenced_article_numbers.length).length,articles_with_legacy_typography_normalization:[...map.values()].filter(a=>a.working_typography_differs).length,legal_interpretation_performed:false,references_resolved:false,...gates});
 return Object.freeze({summary,lawAnalysis,article:async(article,paragraph=null)=>{
   const a=map.get(Number(article));if(!a)return {...gates,status:'HOLD',reason:'ARTICLE_NOT_VERIFIED',article:Number(article)};
   let selected=a.chunks,selection='COMPLETE_ARTICLE_BODY',selectedIndex=null,selectedNumber=null;
   if(paragraph!==null){
    const req=typeof paragraph==='object'?paragraph:{index:Number(paragraph)};
    if(req.number!=null){
     selectedNumber=String(req.number);
     const ids=[...new Set(a.chunks.filter(c=>c.paragraph_number===selectedNumber).map(c=>c.paragraph_index))];
     if(ids.length!==1)return {...gates,status:'HOLD',reason:'PARAGRAPH_NUMBER_NOT_UNIQUE_OR_MISSING',article:a.article};
     selectedIndex=ids[0];selection='COMPLETE_PARAGRAPH_BY_PRINTED_NUMBER';
    }else if(req.index!=null){selectedIndex=Number(req.index);selection='COMPLETE_PARAGRAPH_BY_INDEX';}
    if(selectedIndex!=null)selected=a.chunks.filter(x=>x.paragraph_index===selectedIndex);
    if(req.point!=null){
     const marker=String(req.point),hits=[...new Set(selected.filter(x=>x.kind==='point'&&x.item_marker===marker).map(x=>x.component_index))];
     if(hits.length!==1)return {...gates,status:'HOLD',reason:'POINT_NOT_UNIQUE_OR_MISSING',article:a.article};
     selected=selected.filter(x=>x.component_index===hits[0]);selection='COMPLETE_POINT';
    }
   }
   if(!selected.length)return {...gates,status:'HOLD',reason:'PARAGRAPH_NOT_VERIFIED',article:a.article};
   const native=selected.map(x=>x.text).join('');
   for(const c of selected){requireOK(await sha(c.text)===c.sha256&&text.slice(c.source_offset_start,c.source_offset_end)===c.text,'Неусогласен хеш или изворна локација на чанк.');}
   if(paragraph===null)requireOK(await sha(native)===a.article_body_sha256,'Неусогласен хеш на член.');
   return {...identity(v,a),status:'SOURCE_WORKING_COPY',selection,paragraph_index:selectedIndex,paragraph_number:selectedNumber,article_heading_source:a.article_heading_source,native_text:native,sha256:await sha(native),working_typography_differs:a.working_typography_differs,analysis:a.analysis,chunks:selected.map(x=>({...x}))};
  },fullAct:async()=>{
   if(blocked.length)return {...gates,status:'HOLD',reason:'ARTICLE_FIDELITY_UNPROVEN',blocked_articles:blocked};
   requireOK(await sha(text)===v.text_sha256,'Неусогласен хеш на закон.');
   return {...gates,status:'SOURCE_WORKING_COPY',selection:'COMPLETE_PINNED_ACT_EXTRACTION',act_id:v.act_id,source_sha256:v.source_sha256,text_sha256:v.text_sha256,article_count:v.article_count,native_text:text,sha256:v.text_sha256};
  },search:(query,limit=20)=>{
   const q=fold(query).trim(),terms=q.split(/\s+/u).filter(x=>x.length>=2);
   if(!terms.length)return {...gates,status:'NO_MATCH',total:0,results:[]};
   const rows=[...map.values()].flatMap(a=>{
    const hay=fold(a.chunks.map(c=>c.text).join('')).replace(/-\s+/gu,'');
    if(!terms.every(t=>hay.includes(t)))return [];
    return [{...identity(v,a),article_body_sha256:a.article_body_sha256,score:terms.reduce((n,t)=>n+hay.split(t).length-1,0)}];
   }).sort((a,b)=>b.score-a.score||a.article-b.article);
   const size=Math.max(1,Math.min(50,Number(limit)||20));
   return {...gates,status:rows.length?'MATCHED':'NO_MATCH',total:rows.length,returned:Math.min(rows.length,size),results:rows.slice(0,size),partial:rows.length>size};
  }});
}
const substitute={'A':'А','B':'В','E':'Е','K':'К','M':'М','H':'Н','O':'О','P':'Р','C':'С','T':'Т','X':'Х','a':'а','e':'е','o':'о','p':'р','c':'с','y':'у','x':'х','j':'ј'};
function fold(s){return String(s??'').normalize('NFKC').replace(/[\p{L}]+/gu,w=>/\p{Script=Cyrillic}/u.test(w)&&/[A-Za-z]/.test(w)?w.replace(/[A-Za-z]/g,c=>substitute[c]||c):w).toLowerCase().replace(/-\s+/gu,'').replace(/\s+/gu,' ');}
const api={MAX_CHARS,sha,buildIndex,fold,splitSpan};
if(typeof module==='object'&&module.exports)module.exports=api;else root.GazettePrivateChunks=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
