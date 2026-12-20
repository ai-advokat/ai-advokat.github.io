import {createClaimEvidenceDraft,reviewClaimEvidence,fictionalExample} from "./claim-evidence-card.mjs";

const fields={quote:"claim-quote",timestamp:"claim-time",media:"claim-media",source:"claim-source",locator:"claim-location",excerpt:"claim-evidence",url:"claim-url",relation:"claim-relation"};
const el=id=>document.getElementById(id);
const form=el("claim-form"), note=el("claim-note"), ack=el("claim-reviewed"), out=el("claim-output"), save=el("claim-download");
const display={supports:"Поткрепено со наведениот извор",contradicts:"Во спротивност со наведениот извор",insufficient:"Нема доволно докази"};
let stored=null, frozen=null;
const read=()=>Object.fromEntries(Object.entries(fields).map(([k,id])=>[k,el(id).value.trim()]));
function reset(){ack.checked=false;save.disabled=true;stored=null;frozen=null;out.textContent="Внесот е изменет. Прикажи ја новата картичка пред потврда.";}
form.addEventListener("input",e=>{if(e.target!==ack)reset();});
ack.addEventListener("change",()=>{save.disabled=true; stored=null;});
el("claim-demo").addEventListener("click",()=>{
 const data=fictionalExample;
 for(const [k,id] of Object.entries(fields))el(id).value=data[k]??"";
 note.value="Измислената изјава наведува 12 мај; во истиот измислен повик, во точка 4, стои 15 мај.";
 reset();out.textContent="Вчитан е измислен пример. Кликни „Прикажи картичка“ за да ја видиш споредбата.";
});
form.addEventListener("submit",event=>{
 event.preventDefault(); save.disabled=true; stored=null;
 try {
  const input=read();
  const rationale=note.value.trim();
  if(!input.quote||!input.media||!input.timestamp)throw new Error("Внеси точен цитат, извор и место на изјавата.");
  if(input.relation!=="insufficient"&&(!input.source||!input.locator||!input.excerpt||!rationale))
    throw new Error("Внеси примарен извор, место во документот, извадок и образложение.");
  if(input.url&&(!/^https:\/\//i.test(input.url)))throw new Error("Внеси целосна HTTPS адреса или остави го полето празно.");
  const draft=createClaimEvidenceDraft(input);
  const fingerprint=JSON.stringify([input,rationale]);
  if(ack.checked&&frozen!==fingerprint){
   ack.checked=false; frozen=null; throw new Error("Прво прикажи ја оваа верзија, па потврди ја споредбата.");
  }
  const card=ack.checked?reviewClaimEvidence(draft,true):draft;
  frozen=fingerprint;
  stored=Object.freeze({...card,rationale,publicationApproved:false,legalDetermination:false});
  const label=ack.checked?"Човечка проверка е запишана локално":"Работна картичка · без човечка потврда";
  out.textContent=[label,"Цитат: „"+card.quote+"“","Изјава: "+card.media+" · "+card.timestamp,
   card.evidence?"Извор: "+card.evidence.source+" · "+card.evidence.locator:"Извор: нема наведен",
   card.evidence?"Извадок: „"+card.evidence.excerpt+"“":"",
   card.evidence?.url?"Линк: "+card.evidence.url:"",
   "Споредба: "+display[card.relation],rationale?"Образложение: "+rationale:"",
   "Не е одобрување за објавување или правен заклучок."].filter(Boolean).join("\n");
  save.disabled=false;
 }catch(error){
  const msg=String(error?.message??"");
  out.textContent=/[А-Яа-яЃ-џ]/u.test(msg)?msg:"Провери ги цитатот, местото и изворот. Адресата не смее да содржи пристапни податоци.";
 }
});
save.addEventListener("click",()=>{
 if(!stored)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(stored,null,2)+"\n"],{type:"application/json"}));
 const link=document.createElement("a");link.href=url;link.download="ai-advokat-karticka-za-proverka.json";link.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
});
