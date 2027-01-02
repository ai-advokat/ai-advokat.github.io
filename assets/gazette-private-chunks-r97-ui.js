(function(root){
'use strict';
const $=id=>document.getElementById(id);
let index=null,result=null,generation=0,readRevision=0;
const controls=['r97Article','r97Paragraph','r97ParagraphMode','r97Point','r97Query','r97Read','r97Search','r97Full','r97LawAnalysis'];
const source=()=>root.R91GazetteEvidence?.getLocalSource?.()??null;
const status=(message,ok=false)=>{$('r97Status').textContent=message;$('r97Status').className='status '+(ok?'ok':'warn')};
function reset(){
 generation++;readRevision++;index=null;result=null;
 for(const id of controls)$(id).disabled=true;
 $('r97Export').disabled=true;$('r97SearchResults').replaceChildren();$('r97Text').textContent='Нема локален изворен текст.';$('r97Analysis').textContent='Структурна анализа: —';
 $('r97Build').disabled=!source();
 status(source()?'Точниот извор е проверен. Изградете локален индекс.':'Нема целосно проверен локален извор; индексот и извозот се блокирани.');
}
function download(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('r97Build').onclick=async()=>{
 const s=source();if(!s)return reset();
 const token=++generation;index=null;result=null;$('r97Build').disabled=true;
 for(const id of controls)$(id).disabled=true;$('r97Export').disabled=true;
 status('Локално составување и пресметка на изворни хешови…');
 try{
  const built=await root.GazettePrivateChunks.buildIndex(s.verified,s.text,root.LFCore);
  if(token!==generation||!source())return;
  index=built;$('r97Article').value=$('r91Article').value||'1';$('r97Article').max=s.verified.article_count;
  for(const id of controls)$(id).disabled=false;$('r97Full').disabled=!index.summary.full_act_source_verified;
  $('r97Build').disabled=false;
  status(index.summary.assembled_articles+'/'+index.summary.expected_articles+' членови · '+index.summary.chunk_count+' чанкови · '+index.summary.blocked_articles.length+' блокирани · Human Gate',index.summary.blocked_articles.length===0);
 }catch(e){if(token===generation){status('HOLD: '+(e?.message||e));$('r97Build').disabled=!source();}}
};
$('r97Read').onclick=async()=>{
 if(!index||!source())return reset();
 const token=generation,requestId=++readRevision,article=Number($('r97Article').value),paragraph=$('r97Paragraph').value.trim()||null;
 result=null;$('r97Export').disabled=true;$('r97Text').textContent='Составување на избраниот изворен текст…';
 if(!Number.isSafeInteger(article)||article<1||paragraph!==null&&(!Number.isSafeInteger(Number(paragraph))||Number(paragraph)<1)){status('Внесете валиден број на член и редослед на став.');return;}
 try{
  const point=$('r97Point').value.trim();const selector=paragraph===null&&!point?null:{...(paragraph===null?{}:$('r97ParagraphMode').value==='number'?{number:paragraph}:{index:Number(paragraph)}),...(point?{point}:{})};
  const r=await index.article(article,selector);if(token!==generation||requestId!==readRevision||!source())return;
  result=r;$('r97Export').disabled=r.status!=='SOURCE_WORKING_COPY';
  if(r.status!=='SOURCE_WORKING_COPY'){$('r97Text').textContent='HOLD: нема целосен проверен баран извор.';$('r97Analysis').textContent='Структурна анализа: —';return;}
  $('r97Text').textContent=r.article_heading_source+'\n'+r.native_text;
  const a=r.analysis;$('r97Analysis').textContent=r.issue+' · '+r.act_id+' · PDF стр. '+r.pdf_page+', колона '+r.column+' (наслов) · '+a.paragraph_count+' ставови · '+a.point_count+' точки · '+a.alinea_count+' алинеи · печатени броеви на ставови: '+(a.explicit_paragraph_numbers.join(', ')||'ненумерирани')+' · упатувања: '+(a.referenced_article_numbers.join(', ')||'нема детектирани')+' (неразрешени) · SHA-256 '+r.sha256;
 }catch(e){if(token===generation&&requestId===readRevision){result=null;$('r97Export').disabled=true;status('HOLD: '+(e?.message||e));}}
};
$('r97Search').onclick=()=>{
 if(!index||!source())return reset();
 const r=index.search($('r97Query').value);const host=$('r97SearchResults');host.replaceChildren();
 const title=document.createElement('div');title.textContent=r.total+' совпаѓања · прикажани '+(r.returned||0)+(r.partial?' (првите резултати)':'');host.append(title);
 for(const x of r.results){
  const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Член '+x.article+' · PDF стр. '+x.pdf_page+'/'+x.column;b.onclick=()=>{$('r97Article').value=x.article;$('r97Paragraph').value='';$('r97Point').value='';$('r97Read').click();};host.append(b);
 }
};
$('r97LawAnalysis').onclick=()=>{if(!index||!source())return reset();const a=index.lawAnalysis;$('r97Analysis').textContent='Закон: '+a.article_count+' проверливи членови · '+a.paragraph_count+' ставови · '+a.point_count+' точки · '+a.alinea_count+' алинеи · '+a.articles_with_reference_mentions+' членови со детектирани упатувања (неразрешени) · структурна, не правна анализа.';};
$('r97Full').onclick=async()=>{
 if(!index||!source())return reset();
 const token=generation;try{const r=await index.fullAct();if(token!==generation||!source())return;if(r.status==='SOURCE_WORKING_COPY')download('R97-'+r.act_id+'-PRIVATE-HOLD.txt',r.native_text,'text/plain');else status('HOLD: целосноста не е докажана.');}catch(e){status('HOLD: '+(e?.message||e))}
};
$('r97Export').onclick=()=>{if(result?.status==='SOURCE_WORKING_COPY'&&source())download('R97-ARTICLE-'+result.article+'-PRIVATE-HOLD.json',JSON.stringify(result,null,2),'application/json');else reset()};
for(const id of ['baseText','amdText'])$(id).addEventListener('input',reset);
root.addEventListener('r91-evidence-changed',reset);
reset();
})(window);
