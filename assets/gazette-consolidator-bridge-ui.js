(function(root){
'use strict';
const B=root.GazetteConsolidatorBridge;
const $=id=>document.getElementById(id);
let manifest=null,verified=null,workingText=null,generation=0;
const status=(msg,ok=false)=>{$('r91State').textContent=msg;$('r91State').className='status '+(ok?'ok':'warn')};
function invalidate(){generation++;verified=null;workingText=null;$('r91Use').disabled=true;$('r91Trace').disabled=true;$('r91Locator').textContent='—';root.dispatchEvent(new Event('r91-evidence-changed'));}
function refreshLocator(){
 const selected=$('r91Act').value;
 const a=manifest?.acts?.find(x=>x.act_id===selected);
 const n=Number($('r91Article').value);
 const l=a?.article_locators?.find(x=>x.article===n);
 const s=a&&manifest.sources.find(x=>x.source_id===a.source_id);
 if(manifest&&!selected){
  const candidates=B.qualifiedArticleCandidates(manifest,n);
  $('r91Locator').replaceChildren();
  const summary=document.createElement('div');summary.textContent=candidates.length>1?'Постојат '+candidates.length+' акти со овој број на член. Изберете точен акт.':candidates.length?'Изберете го соодветниот акт за локална проверка.':'Нема точна локација.';$('r91Locator').append(summary);
  for(const t of candidates){
   const row=document.createElement('button');row.type='button';row.className='secondary';row.style.margin='4px 4px 4px 0';
   row.textContent=t.title+' · '+t.issue+' · акт '+t.publication_act_number+' · PDF '+t.pdf_page+'/'+t.column;
   row.onclick=()=>{$('r91Act').value=t.act_id;$('r91Act').dispatchEvent(new Event('change'));};
   $('r91Locator').append(row);
  }
  return;
 }
 $('r91Locator').textContent=l&&s?'Службен весник '+s.issue+' · акт '+a.publication_act_number+' · член '+n+' · PDF стр. '+l.pdf_page+' · колона '+l.column+' · локација на насловот, не правна потврда.':'Нема точна локација.';
}
async function init(){
 if(!B){status('Моторот R91 не е вчитан.');return}
 try {
  const res=await fetch('/data/gazette-consolidator-bridge-r91.json',{cache:'no-store',credentials:'same-origin'});
  if(!res.ok)throw Error('HTTP '+res.status);
  manifest=await B.parsePinnedManifest(await res.text());
  const select=$('r91Act');
  for(const a of manifest.acts){const o=document.createElement('option');o.value=a.act_id;o.textContent=a.title+' · '+a.article_count+' членови';select.append(o);}
  $('r91Verify').disabled=false;$('r91Article').disabled=false;
  // Bot evidence cards may preselect only a known manifest act/article, never
  // verify the local PDF or enable export. Unknown parameters fail closed.
  const params=new URLSearchParams(root.location.search);
  const act=params.get('act'),article=params.get('article');
  const entry=act&&manifest.acts.find(a=>a.act_id===act);
  if(entry&&/^[1-9]\d{0,3}$/.test(article||'')&&entry.article_locators.some(x=>x.article===Number(article))){
   select.value=act;$('r91Article').value=article;
  }else if(!act&&/^[1-9]\d{0,3}$/.test(article||'')){$('r91Article').value=article;}

  $('r91Summary').textContent=manifest.catalogue.historical_total.toLocaleString('mk-MK')+' каталошки записи · '+manifest.counts.article_heading_locators+' локации · '+manifest.catalogue.missing_original_historical+' историски оригинали недостасуваат';
  status('Доказниот регистар е проверен. Изберете акт и локалните PDF + приватен JSON.');refreshLocator();
 }catch(e){status('R91 HOLD: '+(e?.message||e))}
}
$('r91Act').addEventListener('change',()=>{invalidate();refreshLocator();status('Изберете го соодветниот локален оригинал и работен JSON.')});
$('r91Article').addEventListener('input',refreshLocator);
for(const id of ['r91Pdf','r91Json'])$(id).addEventListener('change',()=>{invalidate();status('Датотеките се избрани, но не се проверени. Ништо не е испратено.')});
$('r91Verify').onclick=async()=>{
 invalidate();const token=generation;
 const pdf=$('r91Pdf').files?.[0],file=$('r91Json').files?.[0],selected=$('r91Act').value;
 if(!manifest||!pdf||!file){status('Изберете оригинален PDF и приватен R91 JSON.');return}
 if(pdf.size>40*1024*1024||file.size>8*1024*1024){status('Големина над локалниот лимит.');return}
 status('Локална SHA-256 проверка…');
 try{
  const [buffer,raw]=await Promise.all([pdf.arrayBuffer(),file.text()]);
  if(token!==generation)return;
  const b=JSON.parse(raw);
  if(b.act_id!==selected)throw Error('Избраниот акт не одговара на JSON.');
  const e=await B.verifyBundle(manifest,b,buffer);if(token!==generation)return;
  verified=e;workingText=b.text;root.dispatchEvent(new Event('r91-evidence-changed'));$('r91Use').disabled=false;$('r91Trace').disabled=false;status('Оригиналниот PDF, работниот текст и сите '+e.article_count+' локации се совпаѓаат. Правната примена и комплетноста на текстот не се одобрени.',true);refreshLocator();
 }catch(err){if(token===generation)status('HOLD: '+(err?.message||err))}
};
$('r91Use').onclick=()=>{
 if(!verified||typeof workingText!=='string')return;
 if($('baseText').value.trim()&&$('baseText').value!==workingText&&!root.confirm('Да се замени тековниот работен основен текст?'))return;
 $('baseText').value=workingText;$('baseText').dispatchEvent(new Event('input',{bubbles:true}));
 status('Работниот текст е внесен локално. Извршете консолидација; секоја структурна грешка останува HOLD.',true);
};
$('r91Trace').onclick=()=>{
 if(!verified)return;const l=B.trace(verified,$('r91Article').value);if(!l){status('Изберете постоечки член.');return;}
 const raw=JSON.stringify({schema:'aiadvokat-gazette-locator-r91/v1',review_status:'PRIVATE_HOLD',...l,current_law_eligible:false,human_gate_required:true},null,2);
 const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='R91-source-locator-REVIEW.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
root.R91GazetteEvidence=Object.freeze({getHandoff:(engineResult)=>B.createHandoff(verified,$('baseText').value,workingText,$('amdText').value,engineResult),getLocalSource:()=>verified&&typeof workingText==='string'&&$('baseText').value===workingText&&!$('amdText').value.trim()?Object.freeze({verified,text:workingText}):null});
init();
})(window);
