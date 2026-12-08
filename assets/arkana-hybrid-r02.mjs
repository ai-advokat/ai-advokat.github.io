// ARKANA Hybrid R02: read-only discovery + local public reference workspace.
// No provider calls, case text storage, legal-authority promotion or automated filing.
export const VERSION="ARKANA_HYBRID_WORKSPACE_R02";
export const STORE_KEY="aiAdvokatPublicReferencesR02";
export const FEATURES=Object.freeze([
 ["search","Правно пребарување","Пребарај го јавниот корпус, извори, закони, практика и литература.","#arkana-search","new"],
 ["library","Моја правна библиотека","Зачувај јавни референци на овој уред, со изречна согласност.","#arkana-library","new"],
 ["graph","Правна мрежа","Врски со подзаконски акти и судска практика.","/hybrid-legal-intelligence.html?module=bylaws","existing"],
 ["time","Временска машина","Член на референтен датум; провери извор и верзија.","/hybrid-legal-intelligence.html?module=time","existing"],
 ["diff","Консолидатор","Споредба на верзии, без автоматско прогласување важечко право.","/hybrid-legal-intelligence.html?module=diff","existing"],
 ["radar","Правен радар","Рачна споредба на јавни метаподатоци; постојниот календар.","#arkana-watch","new"],
 ["offline","Офлајн референци","Локална листа и пакет; не е офлајн закон или локален модел.","#arkana-library","partial"],
 ["sync","Размена на пакети","Рачен увоз/извоз со SHA-256; не е потпис или проверка на важност.","#arkana-library","partial"],
 ["studio","Студио за документи","Постоен професионален работен простор.","/professional-tools.html","existing"],
 ["agents","Регистар на агенти","Постоечки агенти и мандати; не е активна продавница.","/proactive-legal-agents.html","partial"],
 ["office","Правна канцеларија","Постоен одделен работен простор за предмети.","/casepilot-workspace.html","existing"],
 ["academy","Nenad Lex Nova Academy","Постоен академски портал; обуки и акредитации според објавен статус.","/academy/","existing"],
 ["bridge","Балкан и Европа","Ограничено пребарување MK / EU / ECHR; други корпуси се во план.","#arkana-search","partial"],
 ["cost","Контрола на AI трошоци","Рачна пресметка од внесени тарифи; без наплата.","#arkana-cost","new"],
 ["quality","Квалитет и Human Gate","Постоечка проверка на извори и правна тежина.","/gold-set-review-gate.html","existing"]
].map(([id,title,description,href,state])=>Object.freeze({id,title,description,href,state})));
const IDs=new Set(FEATURES.map(x=>x.id));
const KEY=/^[a-z]{2,8}:[a-z0-9][a-z0-9_.:-]{0,75}$/;
const TYPES=new Set(["all","source","law","case","paper","guide"]);
const JURISDICTIONS=new Set(["all","MK","EU","ECHR"]);
const STATUS=new Set(["all","official","verified","pending"]);
const bounded=(x,n=180)=>typeof x==="string"?x.slice(0,n):"";
const clean=x=>String(x??"").normalize("NFKC").toLocaleLowerCase("mk").trim();
export function catalogSearch(q,features=FEATURES){
 const words=clean(q).slice(0,120).split(/\s+/u).filter(Boolean);
 return features.filter(f=>words.every(w=>clean(f.title+" "+f.description+" "+f.id).includes(w)));
}
export function publicSearchPath({q,type="all",jurisdiction="all",status="all"}={}){
 const query=String(q??"").trim();
 if(query.length<2||query.length>120||!TYPES.has(type)||!JURISDICTIONS.has(jurisdiction)||!STATUS.has(status))throw Error("invalid_search");
 const params=new URLSearchParams({q:query,type,status,limit:"20"});
 if(jurisdiction!=="all")params.set("jurisdiction",jurisdiction);
 return "/api/search?"+params.toString();
}
export function articleSearchPath({instrument,query,date}={}){
 const q=String(query??"").trim();
 if(typeof instrument!=="string"||!KEY.test(instrument)||q.length<2||q.length>200||
 typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error("invalid_article_search");
 const d=new Date(date+"T00:00:00Z");
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)throw Error("invalid_date");
 return "/api/articles?"+new URLSearchParams({instrument,q,date,limit:"10",offset:"0"}).toString();
}
export function articleMatches(body,expectedInstrument){
 if(body?.ok!==true||body.mode!=="public_article_corpus"||body.instrument?.canonicalKey!==expectedInstrument||!Array.isArray(body.articles))throw Error("article_search_unavailable");
 return body.articles.slice(0,10).filter(x=>x&&typeof x.text==="string").map(x=>({
  number:bounded(String(x.articleNumber??""),40),heading:bounded(x.heading,240),
  text:x.text.slice(0,20000),truncated:x.text.length>20000,publicStatus:bounded(x.publicStatus,60),humanReviewStatus:bounded(x.humanReviewStatus,60),
  sourceUrl:bounded(x.sourceUrl,2000),sourceSha256:bounded(x.sourceSha256,64),validFrom:bounded(x.validFrom,40),validTo:bounded(x.validTo,40)
 }));
}
export function safePublicHref(value,origin){
 try{
  if(typeof value!=="string"||!value||value.length>2000||/[\u0000-\u001f\u007f\\]/u.test(value)||value.startsWith("//"))return null;
  if(!(value.startsWith("/")||/^https:\/\//iu.test(value)))return null;
  const u=new URL(value,origin);
  if(u.protocol!=="https:"||u.username||u.password||u.pathname.startsWith("/api/"))return null;
  return u.href;
 }catch{return null}
}
export function publicResults(body,{jurisdiction="all",type="all",status="all"}={}){
 if(body?.ok!==true||!Array.isArray(body.results))throw Error("search_unavailable");
 return body.results.slice(0,20).filter(r=>r&&typeof r.title==="string"&&
  (jurisdiction==="all"||r.jurisdiction===jurisdiction)&&
  (type==="all"||r.entityType===type)&&(status==="all"||r.status===status))
 .map(r=>({title:bounded(r.title,300),type:bounded(r.entityType,20),meta:bounded(r.meta,300),status:bounded(r.status,40),rawStatus:bounded(r.rawStatus,60),jurisdiction:bounded(r.jurisdiction,20),date:bounded(r.date,40),url:bounded(r.url,2000)}));
}
export function cleanReferences(input){
 if(!Array.isArray(input))return [];
 return [...new Set(input.slice(0,200).filter(x=>typeof x==="string"&&(IDs.has(x)||(x.startsWith("instrument/")&&KEY.test(x.slice(11))))))].sort().slice(0,100);
}
export function toggleReference(refs,id){
 const valid=cleanReferences([id]);if(!valid.length)return cleanReferences(refs);
 const list=cleanReferences(refs);return list.includes(id)?list.filter(x=>x!==id):cleanReferences([...list,id]);
}
export function instrumentCatalog(body){
 if(body?.ok!==true||!Array.isArray(body.instruments))throw Error("catalog_unavailable");
 const map=new Map();
 for(const x of body.instruments.slice(0,500)){
  if(!x||typeof x.canonicalKey!=="string"||!KEY.test(x.canonicalKey)||typeof x.title!=="string"||!x.title.trim())continue;
  const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
  map.set(x.canonicalKey,{key:x.canonicalKey,title:bounded(x.title,240),shortTitle:bounded(x.shortTitle,100),status:bounded(x.humanReviewStatus,60),articles:count(x.articleCount),versions:count(x.consolidationCount)});
 }
 return [...map.values()];
}
export function compareWatched(before,after,refs){
 if(!Array.isArray(before)||!Array.isArray(after))return [];
 const a=new Map(before.map(x=>[x.key,x])),b=new Map(after.map(x=>[x.key,x]));
 return cleanReferences(refs).filter(x=>x.startsWith("instrument/")).map(id=>{
 const key=id.slice(11),prev=a.get(key),next=b.get(key);
 const changed=prev&&next&&["title","shortTitle","status","articles","versions"].some(k=>prev[k]!==next[k]);
 return {key,state:!prev&&!next?"missing":!prev?"appeared":!next?"not_returned":changed?"metadata_changed":"unchanged"};
 });
}
export async function referenceDigest(refs,cryptoImpl=globalThis.crypto){
 if(!cryptoImpl?.subtle)throw Error("secure_crypto_unavailable");
 const data=new TextEncoder().encode(JSON.stringify({schema:VERSION,refs:cleanReferences(refs)}));
 return [...new Uint8Array(await cryptoImpl.subtle.digest("SHA-256",data))].map(x=>x.toString(16).padStart(2,"0")).join("");
}
export async function makePackage(refs,cryptoImpl=globalThis.crypto){
 const cleanRefs=cleanReferences(refs);
 return {schema:VERSION,refs:cleanRefs,sha256:await referenceDigest(cleanRefs,cryptoImpl)};
}
export async function readPackage(raw,cryptoImpl=globalThis.crypto){
 if(typeof raw!=="string"||raw.length>24000)throw Error("invalid_package");
 const p=JSON.parse(raw);
 if(!p||Object.keys(p).sort().join(",")!=="refs,schema,sha256"||p.schema!==VERSION||
 !Array.isArray(p.refs)||JSON.stringify(cleanReferences(p.refs))!==JSON.stringify(p.refs)||
 typeof p.sha256!=="string"||!(/^[0-9a-f]{64}$/).test(p.sha256)||
 await referenceDigest(p.refs,cryptoImpl)!==p.sha256)throw Error("invalid_package");
 return p.refs;
}
export function estimateCost({requests,inputTokens,outputTokens,inputRate,outputRate}={}){
 const vals=[requests,inputTokens,outputTokens,inputRate,outputRate].map(v=>typeof v==="number"?v:typeof v==="string"&&v.trim()!==""?Number(v):NaN);
 if(vals.some(v=>!Number.isFinite(v)||v<0||v>1e8)||vals.slice(0,3).some(v=>!Number.isInteger(v)))throw Error("invalid_estimate");
 const [n,i,o,ir,or]=vals;
 return {usd:n*(i*ir+o*or)/1e6,requests:n,inputTokens:n*i,outputTokens:n*o};
}
function mount(root){
 root.replaceChildren();
 const offline=root.dataset.r02Offline==="true";
 const apiBase=location.hostname==="ai-advokat.github.io"?"https://ai-advokat-github-io.aiadvokat16.workers.dev":"";
 const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
 const button=(txt,fn)=>{const b=el("button",txt);b.type="button";b.className="r02-btn";b.addEventListener("click",fn);return b};
 const link=(href,txt)=>{const a=el("a",txt);a.href=href;a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";return a};
 const label=(txt,input)=>{const l=el("label",txt);l.append(input);return l};
 const select=opts=>{const s=el("select");for(const [v,t] of opts){const o=el("option",t);o.value=v;s.append(o)}return s};
 const input=(type,val="")=>{const i=el("input");i.type=type;i.value=val;return i};
 const section=(id,title)=>{const s=el("section");s.id=id;s.className="r02-panel";s.append(el("h3",title));root.append(s);return s};
 const statusNode=()=>{const s=el("p");s.setAttribute("role","status");s.setAttribute("aria-live","polite");return s};
 let refs=[],persist=false,cat=[],previous=null;
 try{const p=JSON.parse(localStorage.getItem(STORE_KEY)||"null");if(p?.consent===true){persist=true;refs=cleanReferences(p.refs)}}catch{}
 const save=()=>{try{if(persist)localStorage.setItem(STORE_KEY,JSON.stringify({consent:true,refs}));else localStorage.removeItem(STORE_KEY);return true}catch{return false}};
 let drawLibrary=()=>{},drawTools=()=>{},drawCatalog=()=>{};
 const flip=id=>{refs=toggleReference(refs,id);if(!save())storeStatus.textContent="Локалното зачувување не е достапно.";drawLibrary();drawTools();drawCatalog()};
 root.append(el("h2","ARKANA · Hybrid Legal System R02"),el("p","Работна верзија · јавни референци и навигација. Не внесувајте доверливи податоци или лични податоци во јавното пребарување. Ниту еден резултат не добива правна тежина со зачувување. Системот е правно-технолошка алатка, без разузнавачка, надзорна или полициско-истражна функција."));
 const search=section("arkana-search","01 · Единствено пребарување");
 const q=input("search");q.maxLength=120;q.placeholder="Закон, тема или правен поим";
 const t=select([["all","Сите видови"],["law","Закони"],["source","Извори"],["case","Судска практика"],["paper","Литература"],["guide","Водичи"]]);
 const j=select([["all","Сите поддржани"],["MK","Македонија"],["EU","ЕУ"],["ECHR","ЕСЧП"]]);
 const s=select([["all","Сите статуси"],["official","Официјален"],["verified","Верификуван"],["pending","Во проверка"]]);
 const form=el("form");form.className="r02-fields";form.append(label("Пребарување",q),label("Вид",t),label("Јурисдикција",j),label("Статус",s));
 const submit=el("button","Пребарај јавен корпус");submit.type="submit";submit.className="r02-btn";submit.disabled=offline;form.append(submit);
 const searchStatus=statusNode(),results=el("div");results.className="r02-list";
 search.append(form,searchStatus,results);
 if(offline)searchStatus.textContent="Офлајн: јавниот API не се повикува.";
 let searchSeq=0,controller=null;
 form.addEventListener("submit",async e=>{
 e.preventDefault();if(offline)return;
 const seq=++searchSeq;controller?.abort();const ctl=new AbortController();controller=ctl;results.replaceChildren();searchStatus.textContent="Се пребарува јавниот корпус…";
 const timeout=setTimeout(()=>ctl.abort(),15000);
 try{
 const filters={q:q.value,type:t.value,jurisdiction:j.value,status:s.value};
 const response=await fetch(apiBase+publicSearchPath(filters),{headers:{accept:"application/json"},credentials:"omit",cache:"no-store",signal:ctl.signal,referrerPolicy:"no-referrer"});
 if(!response.ok)throw Error("http");
 const body=await response.json(),rows=publicResults(body,filters);if(seq!==searchSeq)return;
 searchStatus.textContent=rows.length+" резултати · "+(body.mode==="read_only_public_corpus_plus_guides"?"јавен корпус":"ограничена достапност / водичи")+". Проверете го примарниот извор.";
 for(const r of rows){const card=el("article");card.append(el("strong",r.title),el("p",[r.type,r.jurisdiction,r.status,r.rawStatus,r.date].filter(Boolean).join(" · ")),el("p",r.meta));const href=safePublicHref(r.url,location.origin);if(href)card.append(link(href,"Отвори извор"));results.append(card)}
 }catch{if(seq===searchSeq)searchStatus.textContent="Пребарувањето не е достапно или внесот е невалиден. Нема кеширани правни одговори."}
 finally{clearTimeout(timeout)}
 });

 const artHeading=el("h4","Пребарување на членови во една верзија на избран закон");
 const artSelect=select([["","Прво вчитајте го јавниот каталог"]]),artQuery=input("search"),artDate=input("date");
 artQuery.maxLength=200;artQuery.placeholder="Правен поим во член";artDate.required=true;artQuery.required=true;artSelect.required=true;
 const artForm=el("form");artForm.className="r02-fields";
 const artSubmit=el("button","Пребарај членови");artSubmit.type="submit";artSubmit.className="r02-btn";artSubmit.disabled=true;
 const artStatus=statusNode(),artResults=el("div");artResults.className="r02-list";
 artForm.append(label("Инструмент",artSelect),label("Поим",artQuery),label("Референтен датум",artDate),artSubmit);
 search.append(artHeading,el("p","Вчитајте го каталогот, изберете конкретен закон и датум. API ја разрешува верзијата; при нејасност пребарувањето запира."),button("Вчитај јавни инструменти",()=>{if(!offline&&!refresh.disabled)refresh.click()}),artForm,artStatus,artResults);
 let artSeq=0,artController=null;
 artForm.addEventListener("submit",async e=>{
  e.preventDefault();if(offline||!cat.some(x=>x.key===artSelect.value))return;
  const seq=++artSeq;artController?.abort();const ctl=new AbortController();artController=ctl;const timeout=setTimeout(()=>ctl.abort(),15000);
  artResults.replaceChildren();artStatus.textContent="Се проверува верзијата…";
  try{
   const instrument=artSelect.value,date=artDate.value;
   const path=articleSearchPath({instrument,query:artQuery.value,date});
   const r=await fetch(apiBase+path,{headers:{accept:"application/json"},cache:"no-store",credentials:"omit",signal:ctl.signal,referrerPolicy:"no-referrer"});
   if(!r.ok)throw Error("http");const body=await r.json(),rows=articleMatches(body,instrument);
   if(seq!==artSeq)return;
   artStatus.textContent=rows.length+" резултати · референтен датум "+date+" · прикажани статуси од API, не автоматска правна потврда.";
   for(const x of rows){
    const c=el("article"),pre=el("p",x.text);pre.className="r02-verbatim";
    c.append(el("strong","член "+x.number+" "+x.heading),el("p",[x.publicStatus,x.humanReviewStatus,x.validFrom,x.validTo].filter(Boolean).join(" · ")),pre);
    if(x.truncated)c.append(el("p","Прикажани се првите 20.000 знаци; проверете го целосниот текст."));
    if(x.sourceSha256)c.append(el("small","SHA-256 од изворот: "+x.sourceSha256));
    const href=safePublicHref(x.sourceUrl,location.origin);if(href)c.append(link(href,"Отвори извор"));
    c.append(link("/hybrid-legal-intelligence.html?module=time&instrument="+encodeURIComponent(instrument)+"&article="+encodeURIComponent(x.number),"Временска машина (повторно внесете го датумот)"));
    artResults.append(c);
   }
  }catch{if(seq===artSeq)artStatus.textContent="Верзијата или членот не се еднозначно достапни. Проверете ги официјалните извори; нема кеширан правен одговор."}
  finally{clearTimeout(timeout)}
 });
 const tools=section("arkana-tools","02 · Работни алатки и опфат");
 const f=input("search");f.placeholder="Филтрирај алатки";tools.append(label("Алатки",f));
 const cards=el("div");cards.className="r02-list";tools.append(cards);
 const labels={new:"R02 · функција",existing:"Постоен модул · провери достапност",partial:"Ограничен опфат"};
 drawTools=()=>{cards.replaceChildren();for(const v of catalogSearch(f.value)){const c=el("article");c.append(el("strong",v.title),el("p",v.description),el("small",labels[v.state]),el("p"));c.append(link(v.href,v.href.startsWith("#")?"Отвори во работниот простор":"Отвори модул (потребен интернет)"),button(refs.includes(v.id)?"Отстрани од библиотека":"Зачувај референца",()=>flip(v.id)));cards.append(c)}};
 f.addEventListener("input",drawTools);
 const library=section("arkana-library","03 · Моја библиотека / пренослив пакет");
 const consent=input("checkbox");consent.checked=persist;
 const storeStatus=statusNode(),saved=el("div");saved.className="r02-list";
 const notice=el("p","Само идентификатори на јавни алатки и инструменти. Изборот може да открие интерес за правна тема; на заеднички уред оставете го зачувувањето исклучено. Нема историја, белешки, предмети или AI одговори.");
 library.append(notice,label(" Зачувај на овој уред (доброволно)",consent),storeStatus,saved);
 consent.addEventListener("change",()=>{persist=consent.checked;storeStatus.textContent=save()?(persist?"Локално зачувување е вклучено.":"Трајното локално зачувување е исклучено."):"Зачувувањето не е достапно."});
 drawLibrary=()=>{saved.replaceChildren();if(!refs.length)saved.append(el("p","Нема зачувани референци."));for(const id of refs){const row=el("article"),feature=FEATURES.find(x=>x.id===id),instrument=cat.find(x=>"instrument/"+x.key===id);row.append(el("strong",feature?.title||instrument?.title||id),el("small"," · Референца, не правна потврда"),button("Отстрани",()=>flip(id)));if(feature)row.append(link(feature.href,"Отвори"));else if(!offline)row.append(link("/hybrid-legal-intelligence.html?instrument="+encodeURIComponent(id.slice(11))+"&module=time","Провери онлајн"));saved.append(row)}};
 const importFile=input("file");importFile.accept=".json,application/json";
 library.append(button("Извези JSON + SHA-256",async()=>{try{const pkg=await makePackage(refs);const url=URL.createObjectURL(new Blob([JSON.stringify(pkg,null,2)],{type:"application/json"}));const a=el("a");a.href=url;a.download="ai-advokat-references-r02.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);storeStatus.textContent="Извезени референци. SHA-256 проверува интегритет, не авторство, свежина или законска важност."}catch{storeStatus.textContent="Извозот не е достапен."}}),
 label("Увези пакет (не го заменува постојниот список)",importFile),button("Исчисти локални референци",()=>{refs=[];persist=false;consent.checked=false;storeStatus.textContent=save()?"Локалните референци се избришани.":"Бришењето од складиштето не е потврдено.";drawLibrary();drawTools();drawCatalog()}));
 importFile.addEventListener("change",async()=>{try{const file=importFile.files?.[0];if(!file||file.size>24000)throw Error("invalid");refs=cleanReferences([...refs,...await readPackage(await file.text())]);const ok=save();drawLibrary();drawTools();drawCatalog();storeStatus.textContent=ok?"Увоз: интегритетот помина. Референците остануваат непроверени за правна употреба.":"Увоз во меморија; трајното зачувување не е потврдено."}catch{storeStatus.textContent="Пакетот е одбиен: невалидна структура или SHA-256."}finally{importFile.value=""}});
 const watch=section("arkana-watch","04 · Правен радар — рачно следење на јавен каталог");
 const watchStatus=statusNode(),catalog=el("div");catalog.className="r02-list";
 const catQ=input("search");catQ.placeholder="Филтрирај јавни инструменти";
 drawCatalog=()=>{const wanted=artSelect.value;artSelect.replaceChildren();const blank=el("option","Изберете закон");blank.value="";artSelect.append(blank);for(const row of cat){const option=el("option",row.title);option.value=row.key;artSelect.append(option)}if(cat.some(x=>x.key===wanted))artSelect.value=wanted;artSubmit.disabled=offline||!cat.length;catalog.replaceChildren();for(const row of cat.filter(x=>clean(x.title+" "+x.shortTitle+" "+x.key).includes(clean(catQ.value))).slice(0,80)){const c=el("article");c.append(el("strong",row.title),el("p",row.key+" · "+(row.status||"непознат статус")+" · членови: "+(row.articles??"непознато")+" · верзии: "+(row.versions??"непознато")),button(refs.includes("instrument/"+row.key)?"Отстрани од следење":"Зачувај и следи",()=>flip("instrument/"+row.key)));catalog.append(c)}};
 const refresh=button("Освежи јавен каталог",async()=>{refresh.disabled=true;watchStatus.textContent="Се проверуваат јавни метаподатоци…";const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),15000);try{
 const r=await fetch(apiBase+"/api/hybrid/instruments",{headers:{accept:"application/json"},cache:"no-store",credentials:"omit",signal:ctl.signal,referrerPolicy:"no-referrer"});if(!r.ok)throw Error("http");
 const next=instrumentCatalog(await r.json());const changes=previous?compareWatched(previous,next,refs):[];
 watchStatus.textContent=next.length+" записи · "+(previous?changes.map(x=>x.key+": "+x.state).join("; ")||"нема избрани референци":"поставена почетна споредба")+". Разликата во каталогот не докажува законска измена.";
 previous=next;cat=next;drawCatalog();drawLibrary();
 }catch{watchStatus.textContent="Каталогот не е достапен; претходната споредба не е ажурирана."}finally{clearTimeout(timeout);refresh.disabled=offline}});
 refresh.disabled=offline;catQ.addEventListener("input",drawCatalog);
 watch.append(el("p","Споредбата се врши само на барање, во тековната сесија. Не испраќа известувања и не пресметува законски рокови."),refresh,watchStatus,label("Филтер",catQ),catalog,link("/hybrid-legal-intelligence.html?module=calendar","Постоен правен календар (онлајн)"));
 const cost=section("arkana-cost","05 · Калкулатор на AI трошоци");
 const fields=[["requests","Барања месечно","1000"],["inputTokens","Влезни токени по барање","1000"],["outputTokens","Излезни токени по барање","500"],["inputRate","USD / 1 милион влезни токени",""],["outputRate","USD / 1 милион излезни токени",""]];
 const cf=el("form");cf.className="r02-fields";const inputs={};
 for(const [k,title,val] of fields){const i=input("number",val);i.min="0";i.max="100000000";i.step=k.endsWith("Rate")?"any":"1";i.required=true;inputs[k]=i;cf.append(label(title,i))}
 const cb=el("button","Пресметај");cb.className="r02-btn";cb.type="submit";const costStatus=statusNode();cf.append(cb);cost.append(el("p","Внесете тарифи од избраниот провајдер. Само сценарио за токени; без даноци, инфраструктура, кеш, претплати или реална наплата."),cf,costStatus);
 cf.addEventListener("submit",e=>{e.preventDefault();try{const c=estimateCost(Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value])));costStatus.textContent="Проценка: "+c.usd.toLocaleString("mk-MK",{style:"currency",currency:"USD",maximumFractionDigits:4})+" месечно · "+c.requests+" барања."}catch{costStatus.textContent="Внесете валидни ненегативни вредности."}});
 drawTools();drawLibrary();drawCatalog();
}
if(typeof document!=="undefined"){const root=document.querySelector("[data-arkana-r02]");if(root)mount(root)}
