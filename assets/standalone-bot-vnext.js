/* AI Advokat Bot vNext
 * LexNova UX + AI Advokat governed backend.
 * Professional-workspace patterns inspired by modern legal AI products:
 * unified threads, search, evidence/context, workflows, documents and Human Gate.
 */

document.documentElement.dataset.externalExperience='conversation';
const nativeFetch = window.fetch.bind(window);
const SOURCE_KEYS = ['sources','legalSources','caseLawSources','guideSources','publicationSources'];
const workspace = {
  threads: [],
  activeId: null,
  panelTab: 'sources',
  panelOpen: true,
  sidebarOpen: false,
  lastArtifact: null,
};

function uid(){ return crypto.randomUUID ? crypto.randomUUID() : 't'+Math.random().toString(36).slice(2); }
function now(){ return Date.now(); }
function titleFrom(text){
  const clean=String(text||'').replace(/\s+/g,' ').trim();
  if(!clean) return 'Нов разговор';
  const words=clean.split(' ');
  return words.slice(0,8).join(' ')+(words.length>8?'…':'');
}
function makeThread(){
  const thread={id:uid(),sessionId:uid(),title:'Нов разговор',history:[],latestSources:[],model:'',provider:'',sourceMode:'',qualityReview:null,governance:null,providerRecovery:null,createdAt:now(),updatedAt:now()};
  workspace.threads.unshift(thread); workspace.activeId=thread.id; return thread;
}
function activeThread(){ return workspace.threads.find(t=>t.id===workspace.activeId) || workspace.threads[0] || makeThread(); }
function sourceRowLabel(row){
  const explicit=String(row?.title||row?.label||row?.name||row?.citation||'').trim();
  if(explicit) return explicit;
  const instrument=String(row?.instrumentTitle||row?.instrument||row?.sourceIdentity||'').trim();
  const articleNumber=String(row?.articleNumber||'').trim();
  if(instrument&&articleNumber) return instrument+' · член '+articleNumber;
  if(instrument) return instrument;
  if(articleNumber) return 'Правен извор · член '+articleNumber;
  return 'Правен извор';
}
function sourceRowMeta(row){
  const parts=[];
  if(row?.version) parts.push('верзија '+String(row.version));
  if(row?.humanReviewStatus) parts.push('член: '+String(row.humanReviewStatus));
  if(row?.versionHumanReviewStatus) parts.push('верзија: '+String(row.versionHumanReviewStatus));
  return parts.join(' · ');
}
function flattenSources(data){
  const rows=[]; const seen=new Set();
  for(const key of SOURCE_KEYS){
    for(const row of Array.isArray(data?.[key])?data[key]:[]){
      const label=sourceRowLabel(row);
      const raw=String(row?.url||row?.sourceUrl||row?.source_url||'').trim();
      const articleNumber=String(row?.articleNumber||'').trim();
      const version=String(row?.version||'').trim();
      const sig=[raw,articleNumber,label,version].join('|').toLowerCase();
      if(!sig||seen.has(sig)) continue; seen.add(sig);
      rows.push({label,url:raw,kind:key,meta:sourceRowMeta(row),articleNumber,version});
    }
  }
  return rows.slice(0,40);
}
makeThread();
window.AIAdvokatVNext = workspace;

/* Interpose only on the governed /api/bot call so each visible vNext thread gets
 * its own bounded history while the existing privacy/access/runtime controls stay intact. */
window.fetch = async function(input, init={}){
  const rawUrl=typeof input==='string' ? input : String(input?.url||'');
  if(!/\/api\/bot(?:\?|$)/.test(rawUrl) || !init?.body) return nativeFetch(input,init);
  let body;
  try{ body=JSON.parse(init.body); }catch{ return nativeFetch(input,init); }
  const thread=activeThread();
  const q=String(body.visibleQ||body.q||'').trim();
  delete body.visibleQ;
  body.history=thread.history.slice(-12).map(({role,text})=>({role,text}));
  body.sessionId=thread.sessionId;
  if(q){
    // New user intent invalidates source/artifact state from the previous turn.
    // This prevents stale legal-source cards from leaking into an unrelated query or error state.
    thread.latestSources=[];
    thread.model='';
    thread.provider='';
    thread.sourceMode='';
    thread.qualityReview=null;
    thread.governance=null;
    thread.providerRecovery=null;
    workspace.lastArtifact=null;
    const last=thread.history.at(-1);
    if(!(last?.role==='user' && String(last.text||'').trim()===q)){
      thread.history.push({role:'user',text:q,time:now()});
    }
    if(thread.title==='Нов разговор') thread.title=titleFrom(q);
    thread.updatedAt=now();
    window.dispatchEvent(new CustomEvent('aiadvokat:vnext-thread-change'));
  }
  const response=await nativeFetch(input,{...init,body:JSON.stringify(body)});
  if(response.ok){
    response.clone().json().then(data=>{
      if(!data || data.ok===false) return;
      const answer=String(data.answer||'').trim();
      if(answer) thread.history.push({role:'assistant',text:answer,model:String(data.model||''),time:now()});
      thread.latestSources=flattenSources(data);
      thread.model=String(data.model||'');
      thread.provider=String(data.provider||'');
      thread.sourceMode=String(data.sourceMode||data.displayMode||'');
      thread.qualityReview=data.qualityReview?.state==='INFORMATIONAL_UNVERIFIED'?data.qualityReview:null;
      thread.governance=(data.legalGovernance&&typeof data.legalGovernance==='object')?data.legalGovernance:null;
      thread.providerRecovery=(data.providerRecovery&&typeof data.providerRecovery==='object')?data.providerRecovery:null;
      thread.updatedAt=now();
      window.dispatchEvent(new CustomEvent('aiadvokat:vnext-response',{detail:{threadId:thread.id,data}}));
    }).catch(()=>{});
  }
  return response;
};

const $=id=>document.getElementById(id);
const qs=(s,r=document)=>r.querySelector(s);
const qsa=(s,r=document)=>[...r.querySelectorAll(s)];
const coreNewChat=$('newChat')?.onclick;
const coreLogout=$('logout')?.onclick;

function safeUrl(raw){
  try{ const u=new URL(raw,location.origin); return ['https:','http:'].includes(u.protocol)?u:null; }catch{return null;}
}
function mk(tag,attrs={},...kids){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){
    if(k==='class') n.className=v;
    else if(k==='text') n.textContent=v;
    else if(k==='html') n.innerHTML=v;
    else if(k.startsWith('on')&&typeof v==='function') n.addEventListener(k.slice(2),v);
    else if(v!==null&&v!==undefined) n.setAttribute(k,String(v));
  }
  for(const child of kids.flat()) if(child!==null&&child!==undefined) n.append(child.nodeType?child:document.createTextNode(String(child)));
  return n;
}

function buildShell(){
  const header=qs('body>header'); const main=qs('body>main'); if(!header||!main) return;
  const shell=mk('div',{class:'vnext-shell'});
  const side=mk('aside',{class:'vnext-sidebar',id:'vnextSidebar','aria-label':'AI Advokat workspace'});
  const center=mk('div',{class:'vnext-center'});
  const evidence=mk('aside',{class:'vnext-evidence',id:'vnextEvidence','aria-label':'Извори, контекст и Human Gate'});
  document.body.insertBefore(shell,header); center.append(header,main); shell.append(side,center,evidence);
  side.innerHTML=`
    <div class="vnext-side-head">
      <div class="vnext-product"><span class="vnext-product-mark">§</span><div><strong>AI Advokat</strong><small>Professional Workspace · vNext</small></div></div>
      <button class="vnext-icon" id="vnextSidebarClose" type="button" aria-label="Затвори мени">×</button>
    </div>
    <button class="vnext-new" id="vnextNewThread" type="button">＋ Нов разговор</button>
    <button class="vnext-search-launch" id="vnextSearchLaunch" type="button"><span>⌕</span><span>Пребарај</span><kbd>Ctrl K</kbd></button>
    <nav class="vnext-nav" aria-label="Работни модули по папки">
      <details class="vnext-nav-folder" open><summary>⚡ AI анализа и подготовка</summary><div>
        <button data-vnext-action="assistant" class="active"><span class="vnext-nav-symbol" aria-hidden="true">◈</span><span>Правен асистент</span></button>
        <button data-vnext-action="analyzer"><span class="vnext-nav-symbol" aria-hidden="true">⌁</span><span>Анализатор</span></button>
        <button data-vnext-action="consolidator"><span class="vnext-nav-symbol" aria-hidden="true">≋</span><span>Консолидатор</span></button>
        <button data-vnext-action="predictor"><span class="vnext-nav-symbol" aria-hidden="true">◎</span><span>Предиктор</span></button>
        <button data-vnext-action="hybrid-intelligence"><span class="vnext-nav-symbol" aria-hidden="true">⌘</span><span>Hybrid Legal Intelligence</span></button>
        <button data-vnext-action="contract-intelligence" title="Contract Intelligence · AI Contract PRO"><span class="vnext-nav-symbol" aria-hidden="true">▤</span><span>AI Contract PRO</span></button>
        <button data-vnext-action="fact-evidence-graph"><span class="vnext-nav-symbol" aria-hidden="true">◫</span><span>Fact & Evidence Graph</span></button>
      </div></details>
      <details class="vnext-nav-folder"><summary>⚖ Судови и предмети</summary><div>
        <button data-vnext-action="justice-daily"><span class="vnext-nav-symbol" aria-hidden="true">◉</span><span>Justice Daily</span></button>
        <button data-vnext-action="cases"><span class="vnext-nav-symbol" aria-hidden="true">⚖</span><span>Судска пракса</span></button>
        <button data-vnext-action="case-law-radar"><span class="vnext-nav-symbol" aria-hidden="true">⌖</span><span>Case-Law Radar</span></button>
        <button data-vnext-action="echr-crosswalk" title="F0-FAST-27 · research HOLD · HG-F0 OPEN"><span class="vnext-nav-symbol" aria-hidden="true">§</span><span>ECHR Crosswalk</span></button>
        <button data-vnext-action="casepilot"><span class="vnext-nav-symbol" aria-hidden="true">▣</span><span>CasePilot</span></button>
      </div></details>
      <details class="vnext-nav-folder"><summary>§ Службени извори</summary><div>
        <button data-vnext-action="sources"><span class="vnext-nav-symbol" aria-hidden="true">▤</span><span>Правни извори</span></button>
        <button data-vnext-action="public-evidence"><span class="vnext-nav-symbol" aria-hidden="true">⌕</span><span>Јавни докази</span></button>
      </div></details>
      <details class="vnext-nav-folder"><summary>◫ Материјали и документи</summary><div>
        <button data-vnext-action="documents"><span class="vnext-nav-symbol" aria-hidden="true">▧</span><span>Документи</span></button>
        <button data-vnext-action="connector-library"><span class="vnext-nav-symbol" aria-hidden="true">⛓</span><span>Connector Library</span></button>
        <button data-vnext-action="library"><span class="vnext-nav-symbol" aria-hidden="true">◫</span><span>Library</span></button>
      </div></details>
      <details class="vnext-nav-folder"><summary>◇ Работа и контрола</summary><div>
        <button data-vnext-action="proactive-runtime"><span class="vnext-nav-symbol" aria-hidden="true">⚡</span><span>Proactive Runtime</span></button>
        <button data-vnext-action="proactive-agents"><span class="vnext-nav-symbol" aria-hidden="true">◎</span><span>Proactive Agents</span></button>
        <button data-vnext-action="legal-command-center"><span class="vnext-nav-symbol" aria-hidden="true">⌘</span><span>Legal Command Center</span></button>
        <button data-vnext-action="professional-ecosystem"><span class="vnext-nav-symbol" aria-hidden="true">◆</span><span>Pro Ecosystem</span></button>
        <button data-vnext-action="review-vault"><span class="vnext-nav-symbol" aria-hidden="true">▦</span><span>Review Tables / Vault</span></button>
        <button data-vnext-action="workflows"><span class="vnext-nav-symbol" aria-hidden="true">◇</span><span>Workflows</span></button>
        <button data-vnext-action="zoki-guide"><span class="vnext-nav-symbol" aria-hidden="true">?</span><span>Водилка</span></button>
        <button data-vnext-action="review"><span class="vnext-nav-symbol" aria-hidden="true">✓</span><span>Human Gate</span></button>
      </div></details>
    </nav>
    <div class="vnext-history-head"><span>◷ Историја · оваа сесија</span><button id="vnextTheme" type="button" class="vnext-icon" aria-label="Промени тема" title="Промени тема">◐</button></div>
    <input id="vnextThreadSearch" class="vnext-thread-search" type="search" placeholder="Пребарај разговори…" aria-label="Пребарај разговори">
    <div id="vnextThreadList" class="vnext-thread-list"></div>
    <div class="vnext-side-foot"><strong>Source-first · Human Gate</strong><span>Разговорите од vNext history не се чуваат трајно. Идентификаторите се маскираат локално; Secure Case Workspace користете го кога е неопходен оригиналниот документ или точниот идентитет.</span></div>`;
  evidence.innerHTML=`
    <div class="vnext-evidence-head"><div><strong id="vnextPanelTitle">Извори</strong><small id="vnextPanelSub">Проверлив контекст за активниот разговор</small></div><button id="vnextEvidenceClose" class="vnext-icon" type="button" aria-label="Затвори панел">×</button></div>
    <div class="vnext-evidence-tabs" role="tablist">
      <button class="active" data-panel="sources" type="button"><span aria-hidden="true">▤</span> Извори</button>
      <button data-panel="context" type="button"><span aria-hidden="true">◫</span> Контекст</button>
      <button data-panel="human" type="button"><span aria-hidden="true">✓</span> Human Gate</button>
      <button data-panel="artifact" type="button"><span aria-hidden="true">◇</span> Артефакт</button>
    </div>
    <div id="vnextPanelBody" class="vnext-panel-body"></div>`;

  const tools=mk('div',{class:'vnext-header-tools'});
  tools.innerHTML='<button id="vnextMobileMenu" type="button" aria-label="Отвори workspace мени">☰</button><button id="vnextHeaderSearch" type="button" aria-label="Пребарај">⌕</button><button id="vnextHeaderEvidence" type="button">▤ Извори</button>';
  header.insertBefore(tools,header.lastElementChild);
  const conversationTools=mk('div',{class:'vnext-conversation-tools','aria-label':'Разговорни поставки'});
  conversationTools.innerHTML='<button id="vnextConversationTheme" type="button" aria-label="Промени тема" title="Промени тема">◐</button>';
  header.insertBefore(conversationTools,header.lastElementChild);
  buildWorkflowDialog(); buildSearchDialog();
}

function buildWorkflowDialog(){
  const d=mk('dialog',{id:'vnextWorkflowDialog',class:'vnext-dialog'});
  d.innerHTML=`<div class="vnext-dialog-head"><div><strong>AI Advokat Workflows</strong><small>Структурирани почетоци врз governed backend</small></div><button type="button" data-close>×</button></div>
  <div class="vnext-workflow-grid">
    <button data-prompt="Истражи го правното прашање source-first. Прво утврди применливи официјални извори и важечка верзија, потоа дај анализа, ризици и отворени прашања."><strong>⌕ Правно истражување</strong><span>Извори → правило → анализа → ризици</span></button>
    <button data-prompt="Подготви професионален правен меморандум со: прашање, релевантни факти, правна рамка, анализа, спротивни аргументи, заклучок и Human Gate точки за проверка."><strong>▧ Правен меморандум</strong><span>Issue · Facts · Law · Analysis · Conclusion</span></button>
    <button data-prompt="Прегледај го договорниот проблем. Издвои обврски, рокови, ризични клаузули, можни повреди, докази што недостигаат и точки за човечка проверка."><strong>≋ Contract Review</strong><span>Клаузули · ризици · недостиг на докази</span></button>
    <button data-prompt="Изгради хронологија на предметот од дадените факти. Оддели потврдени факти, спорни факти, докази, правни прашања и следни чекори."><strong>⌁ Case Chronology</strong><span>Факти · докази · спорни точки · задачи</span></button>
    <button data-prompt="Направи source verification audit на претходниот одговор. За секое материјално правно тврдење наведи дали има примарен извор, важечка верзија и што останува непотврдено."><strong>▤ Source Check</strong><span>Authority · version · provenance</span></button>
    <button data-prompt="Спореди ги двете верзии на документот. Издвои суштински промени, правен ефект, ризици и прашања за Human Gate. Не измислувај разлики што не се во документите."><strong>⇄ Redline / Compare</strong><span>Промени · ефект · ризик · review</span></button>
    <button data-vnext-tool="consolidator"><strong>≋ Консолидатор</strong><span>v10.4 · official consolidated / editorial consolidated / working consolidation · provenance · Human Gate</span></button>
    <button data-prompt="PREDICTOR MODE — GOVERNED SCENARIO ANALYSIS. Не давај процент на успех и не гарантирај исход. Изгради најмалку три сценарија: поволно, мешано и неповолно. За секое наведи: одлучувачки факти, докази, применлива правна основа и source status, спротивни аргументи/authority, процесни ризици, што недостига и кои факти би го смениле сценариото. Ако точниот идентитет или оригиналниот доверлив документ се неопходни за задачата, користи Secure Case Workspace / CasePilot; инаку продолжи со локално маскирани идентификатори. Заврши со HUMAN GATE REQUIRED."><strong>◎ Предиктор</strong><span>Сценарија · фактори · ризици · без лажни проценти</span></button>
  </div><p class="vnext-dialog-note">Овие Workflows не се автономно поднесување или потпишување. Тие подготвуваат работна задача за постојниот AI Advokat backend.</p>`;
  document.body.append(d);
  qs('[data-close]',d).onclick=()=>d.close();
  qsa('[data-prompt]',d).forEach(b=>b.onclick=()=>{ $('question').value=b.dataset.prompt; $('question').dispatchEvent(new Event('input')); d.close(); $('question').focus(); });
  qsa('[data-vnext-tool="consolidator"]',d).forEach(b=>b.onclick=()=>{d.close();window.open('/consolidator/','_blank','noopener');});
}

function buildSearchDialog(){
  const d=mk('dialog',{id:'vnextSearchDialog',class:'vnext-dialog vnext-search-dialog'});
  d.innerHTML=`<div class="vnext-dialog-head"><div><strong>Global Search</strong><small>Разговори, workspaces и алатки</small></div><button type="button" data-close>×</button></div><input id="vnextGlobalSearch" type="search" placeholder="Пребарај разговор, CasePilot, извор…" autocomplete="off"><div id="vnextSearchResults" class="vnext-search-results"></div>`;
  document.body.append(d); qs('[data-close]',d).onclick=()=>d.close();
  $('vnextGlobalSearch').addEventListener('input',renderGlobalSearch);
}

async function copyText(value){
  const text=String(value||'').trim();
  if(!text) return false;
  try{
    await navigator.clipboard.writeText(text);
    return true;
  }catch{
    const area=document.createElement('textarea');
    area.value=text; area.setAttribute('readonly',''); area.style.position='fixed'; area.style.opacity='0';
    document.body.append(area); area.select();
    let ok=false;
    try{ok=document.execCommand('copy');}catch{}
    area.remove(); return ok;
  }
}
function setComposerText(value){
  const q=$('question'); if(!q) return;
  q.value=String(value||'').trim();
  q.dispatchEvent(new Event('input',{bubbles:true}));
  q.focus();
}
function priorUserText(article){
  let node=article?.previousElementSibling;
  while(node){
    if(node.classList?.contains('message') && node.classList.contains('user')){
      return String(node.querySelector('.text')?.dataset.vnextOriginalText||node.querySelector('.text')?.textContent||'').trim();
    }
    node=node.previousElementSibling;
  }
  const history=activeThread().history;
  for(let i=history.length-1;i>=0;i--) if(history[i]?.role==='user') return String(history[i].text||'').trim();
  return '';
}
function ensureMessageActions(article){
  if(!article?.classList?.contains('message') || article.querySelector('.vnext-message-actions')) return;
  if(article.classList.contains('response-pending')) return;
  const body=article.querySelector('.text'); if(!body) return;
  if(!body.dataset.vnextOriginalText) body.dataset.vnextOriginalText=String(body.textContent||'').trim();
  const original=body.dataset.vnextOriginalText;
  const actions=mk('details',{class:'vnext-message-actions vnext-message-menu','aria-label':'Акции за порака'});
  const summary=mk('summary',{class:'vnext-message-menu-summary','aria-label':'Отвори акции за порака',title:'Акции',text:'⋯'});
  const panel=mk('div',{class:'vnext-message-menu-panel'});
  actions.append(summary,panel);

  const copy=mk('button',{type:'button',class:'vnext-message-action',title:'Копирај','aria-label':'Копирај порака',text:'⧉ Копирај'});
  copy.onclick=async()=>{
    const ok=await copyText(original);
    const previous=copy.textContent;
    copy.textContent=ok?'✓ Копирано':'! Не успеа';
    setTimeout(()=>{copy.textContent=previous;},1200);
  };
  panel.append(copy);

  if(article.classList.contains('user')){
    const edit=mk('button',{type:'button',class:'vnext-message-action',title:'Уреди го прашањето','aria-label':'Уреди прашање',text:'✎ Уреди'});
    edit.onclick=()=>setComposerText(original);
    const repeat=mk('button',{type:'button',class:'vnext-message-action',title:'Повтори го прашањето','aria-label':'Повтори го прашањето',text:'↺ Повтори'});
    repeat.onclick=()=>setComposerText(original);
    panel.append(edit,repeat);
  }else if(article.classList.contains('assistant')){
    const repeat=mk('button',{type:'button',class:'vnext-message-action',title:'Повтори го претходното прашање','aria-label':'Повтори го претходното прашање',text:'↺ Повтори'});
    repeat.onclick=()=>{
      const q=priorUserText(article);
      if(!q) return;
      setComposerText(q);
      queueMicrotask(()=>$('composer')?.requestSubmit());
    };
    const evidence=mk('button',{type:'button',class:'vnext-message-action',title:'Отвори ги изворите','aria-label':'Отвори ги изворите',text:'▤ Извори'});
    evidence.onclick=()=>openEvidence('sources');
    const review=mk('button',{type:'button',class:'vnext-message-action',title:'Отвори Human Gate','aria-label':'Отвори Human Gate',text:'✓ Проверка'});
    review.onclick=()=>openEvidence('human');
    const docx=mk('button',{type:'button',class:'vnext-message-action',title:'Извези ја оваа порака во DOCX','aria-label':'Извези во DOCX',text:'▧ DOCX'});
    docx.onclick=()=>exportMessageText(original,'docx');
    const pdf=mk('button',{type:'button',class:'vnext-message-action',title:'Извези ја оваа порака во PDF','aria-label':'Извези во PDF',text:'▧ PDF'});
    pdf.onclick=()=>exportMessageText(original,'pdf');
    const md=mk('button',{type:'button',class:'vnext-message-action',title:'Извези ја оваа порака во MD','aria-label':'Извези во MD',text:'◇ MD'});
    md.onclick=()=>exportMessageText(original,'md');
    const json=mk('button',{type:'button',class:'vnext-message-action',title:'Извези ја оваа порака во JSON','aria-label':'Извези во JSON',text:'{ } JSON'});
    json.onclick=()=>exportMessageText(original,'json');
    const csv=mk('button',{type:'button',class:'vnext-message-action',title:'Извези ја оваа порака во CSV','aria-label':'Извези во CSV',text:'▦ CSV'});
    csv.onclick=()=>exportMessageText(original,'csv');
    panel.append(repeat,evidence,review,docx,pdf,md,json,csv);
  }
  article.classList.add('has-vnext-actions');
  article.insertBefore(actions,body);
}

function renderThreadList(){
  const list=$('vnextThreadList'); if(!list) return;
  const q=String($('vnextThreadSearch')?.value||'').trim().toLowerCase(); list.replaceChildren();
  const threads=workspace.threads.filter(t=>!q || t.title.toLowerCase().includes(q) || t.history.some(m=>String(m.text||'').toLowerCase().includes(q)));
  for(const t of threads){
    const row=mk('div',{class:'vnext-thread'+(t.id===workspace.activeId?' active':'')});
    const open=mk('button',{class:'vnext-thread-open',type:'button',text:t.title});
    const rename=mk('button',{class:'vnext-thread-rename',type:'button','aria-label':'Преименувај',text:'⋯'});
    open.onclick=()=>switchThread(t.id); rename.onclick=()=>renameThread(t.id); row.append(open,rename); list.append(row);
  }
}
function renameThread(id){
  const t=workspace.threads.find(x=>x.id===id); if(!t) return;
  const next=prompt('Име на разговорот:',t.title); if(next?.trim()){t.title=next.trim().slice(0,90);renderThreadList();}
}
function createNewThread(){
  coreNewChat?.call($('newChat')); workspace.lastArtifact=null; makeThread(); renderThreadList(); renderEvidence(); closeMobileSidebar(); $('question')?.focus();
}
function switchThread(id){
  workspace.lastArtifact=null;
  const t=workspace.threads.find(x=>x.id===id); if(!t||id===workspace.activeId) return;
  coreNewChat?.call($('newChat')); workspace.activeId=id; renderTranscript(t); renderThreadList(); renderEvidence(); closeMobileSidebar();
}
function renderTranscript(t){
  const host=$('messages'); if(!host) return; host.replaceChildren();
  if(!t.history.length){
    const w=mk('div',{id:'welcome'}); w.innerHTML='<div class="mark mark-logo" aria-hidden="true"><img src="/assets/ai-advokat-hero-brand.webp" width="400" height="225" alt=""></div><h1>На што работиме денес?</h1><p>Прашајте слободно. Правните извори ги проверуваме во позадина.</p>'; host.append(w); return;
  }
  for(const item of t.history){
    const a=mk('article',{class:'message '+item.role}); const body=mk('div',{class:'text',text:item.text}); a.append(body);
    if(item.role==='assistant'&&item.model) a.append(mk('small',{text:item.model})); host.append(a); ensureMessageActions(a); if(item.role==='assistant') enhanceLegalMarkers(body);
  }
  if(t.latestSources.length) addSourceTray(qs('.message.assistant:last-of-type',host),t.latestSources);
  host.scrollTop=host.scrollHeight;
}

function addSourceTray(article,rows){
  if(!article||article.querySelector('.vnext-source-tray')||!rows.length) return;
  const tray=mk('div',{class:'vnext-source-tray'});
  tray.append(mk('span',{text:rows.length===1?'Извор':'Извори'}));
  rows.slice(0,5).forEach((row,i)=>{
    const b=mk('button',{type:'button',text:' · '+String(i+1),'aria-label':'Отвори извор '+(i+1)});
    b.title=row.meta ? row.label+' · '+row.meta : row.label;
    b.onclick=()=>openArtifact(row); tray.append(b);
  }); article.append(tray);
}
function enhanceLegalMarkers(node){
  if(!node||node.dataset.vnextMarkers==='1'||node.classList.contains('ai-answer-formatted')) return; const text=node.dataset.vnextOriginalText||node.textContent||'';
  const rx=/\{\{(LAW|CASE):([^:|}]+):([^|}]+)\|([^}]+)\}\}/g; if(!rx.test(text)){if(node.dataset.answerFormatAttempted!=='1'&&window.AIAdvokatAnswerFormat){node.dataset.answerFormatAttempted='1';window.AIAdvokatAnswerFormat.render(node,text);}return;} rx.lastIndex=0;
  const frag=document.createDocumentFragment(); let last=0,m;
  while((m=rx.exec(text))){
    frag.append(document.createTextNode(text.slice(last,m.index)));
    const kind=m[1],code=m[2].trim(),id=m[3].trim(),label=m[4].trim();
    const path=kind==='LAW'?'/zakoni/'+code.toLowerCase()+'.html#clen-'+id.replace(/\D+/g,''):'/odluki/'+code.toLowerCase()+'/'+id.trim().replace(/\s+/g,'-').replace(/\//g,'-').toLowerCase()+'.html';
    const b=mk('button',{class:'vnext-legal-ref',type:'button',text:(kind==='LAW'?'⚖ ':'📄 ')+label}); b.onclick=()=>openArtifact({label,url:path,kind}); frag.append(b); last=rx.lastIndex;
  }
  frag.append(document.createTextNode(text.slice(last))); node.replaceChildren(frag); node.dataset.vnextMarkers='1';
}
function scanMessages(){
  qsa('.message.user,.message.assistant').forEach(ensureMessageActions);
  qsa('.message.assistant .text').forEach(enhanceLegalMarkers);
  const last=qs('.message.assistant:last-of-type'); if(last) addSourceTray(last,activeThread().latestSources);
}

function renderEvidence(){
  const body=$('vnextPanelBody'); if(!body) return; const t=activeThread(); body.replaceChildren();
  qsa('.vnext-evidence-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.panel===workspace.panelTab));
  const titles={sources:['▤ Извори','Проверлив контекст за активниот разговор'],context:['◫ Контекст','Избран режим, библиотека и thread'],human:['✓ Human Gate','Човечка проверка пред последична употреба'],artifact:['◇ Артефакт','Преглед на правен извор или работен материјал']};
  $('vnextPanelTitle').textContent=titles[workspace.panelTab][0]; $('vnextPanelSub').textContent=titles[workspace.panelTab][1];
  if(workspace.panelTab==='sources'){
    if(t.qualityReview?.state==='INFORMATIONAL_UNVERIFIED') body.append(infoCard('Правна проверка','Општо објаснување без потврден правен извор; семантичка правна проверка не е извршена.'));
    if(!t.latestSources.length){ body.append(emptyCard('Нема прикажани извори','Кога backend ќе врати правни извори, тие ќе се појават тука. Ова не значи дека нема правна рамка — само дека за овој thread нема зачуван source payload.')); return; }
    t.latestSources.forEach((row,i)=>{
      const card=mk('section',{class:'vnext-evidence-card'});
      card.append(mk('span',{class:'vnext-evidence-num',text:String(i+1).padStart(2,'0')}),mk('strong',{text:row.label}));
      if(row.meta) card.append(mk('small',{text:row.meta}));
      const u=safeUrl(row.url);
      if(u){const a=mk('button',{type:'button',class:'vnext-open-source',text:'↗ Отвори оригинал'}); a.onclick=()=>openArtifact(row); card.append(a);}
      else card.append(mk('small',{text:'Изворот е наведен без јавен URL.'}));
      body.append(card);
    }); return;
  }
  if(workspace.panelTab==='context'){
    const mode=$('researchMode')?.selectedOptions?.[0]?.textContent||'Автоматски'; const guides=$('useLocalGuides')?.checked?'Вклучени':'Исклучени';
    const recovery=t.providerRecovery?.direction
      ? String(t.providerRecovery.direction)+(t.providerRecovery.recovered===true?' · recovered':'')
      : 'Нема активен provider recovery';
    body.append(
      infoCard('Активен thread',t.title),
      infoCard('Research mode',mode),
      infoCard('Проверени локални водичи',guides),
      infoCard('Provider',t.provider||'Се прикажува по AI одговор'),
      infoCard('Модел',t.model||'Се прикажува по AI одговор'),
      infoCard('Source mode',t.sourceMode||'Се прикажува по AI одговор'),
      infoCard('Provider recovery',recovery),
      infoCard('Privacy boundary','Препознатливите лични идентификатори се маскираат локално пред испраќање. Secure Case Workspace е потребен кога за задачата е неопходен оригиналниот документ или точниот идентитет.')
    ); return;
  }
  if(workspace.panelTab==='human'){
    const card=mk('section',{class:'vnext-human-card'});
    const g=t.governance&&typeof t.governance==='object'?t.governance:null;
    const humanRequired=g?.humanReviewRequired===true;
    card.innerHTML='<span class="vnext-status-pill">HUMAN GATE</span><h3>'+(humanRequired?'Човечка проверка е задолжителна':'Професионална човечка проверка')+'</h3><p>AI одговорите и извозите се работен материјал. Нема автоматско потпишување, поднесување, испраќање или правно овластување.</p>';
    if(g){
      const rows=[
        ['Mission profile',g.missionProfile],
        ['Release state',g.releaseState],
        ['Verification state',g.verificationState],
        ['Execution',g.executionAuthorization],
        ['Source verification',g.sourceVerificationState],
        ['Temporal verification',g.temporalVerificationState],
        ['Jurisdiction verification',g.jurisdictionVerificationState]
      ].filter(([,value])=>String(value||'').trim());
      for(const [label,value] of rows) card.append(infoCard(label,String(value)));
      const gates=Array.isArray(g.requiredGateTypes)?g.requiredGateTypes.filter(Boolean):[];
      if(gates.length) card.append(infoCard('Required gates',gates.join(', ')));
      if(g.warning) card.append(infoCard('Governance warning',String(g.warning)));
    }else{
      card.append(infoCard('Governance status','Нема зачуван legalGovernance payload за активниот thread.'));
    }
    const actions=mk('div',{class:'vnext-panel-actions'});
    const cp=mk('button',{type:'button',text:'▣ Отвори CasePilot'}); cp.onclick=()=>window.open('/casepilot-workspace.html','_blank','noopener');
    const docx=mk('button',{type:'button',text:'⇩ Извези DOCX'}); docx.onclick=()=>exportActive('docx');
    const pdf=mk('button',{type:'button',text:'⇩ Извези PDF'}); pdf.onclick=()=>exportActive('pdf'); actions.append(cp,docx,pdf); card.append(actions); body.append(card); return;
  }
  if(workspace.lastArtifact){ renderArtifact(workspace.lastArtifact); }
  else body.append(emptyCard('Нема отворен артефакт','Кликнете правен извор, citation chip или интерна правна референца.'));
}
function emptyCard(title,text){ const c=mk('section',{class:'vnext-empty-card'}); c.append(mk('strong',{text:title}),mk('p',{text})); return c; }
function infoCard(label,value){ const c=mk('section',{class:'vnext-info-card'}); c.append(mk('small',{text:label}),mk('strong',{text:value})); return c; }
function openArtifact(row){ workspace.lastArtifact=row; workspace.panelTab='artifact'; openEvidence(); renderEvidence(); }
function renderArtifact(row){
  const body=$('vnextPanelBody'); const u=safeUrl(row.url); const card=mk('section',{class:'vnext-artifact-card'}); card.append(mk('strong',{text:row.label||'Правен извор'}));
  if(!u){card.append(mk('p',{text:'Нема јавен URL за директен преглед.'}));body.append(card);return;}
  if(u.origin===location.origin){ const frame=mk('iframe',{class:'vnext-artifact-frame',src:u.href,title:row.label||'Правен извор'}); card.append(frame); }
  else { card.append(mk('p',{text:'Надворешните извори се отвораат во посебен таб за да се почитуваат нивните безбедносни политики.'})); }
  const a=mk('a',{href:u.href,target:'_blank',rel:'noopener noreferrer',class:'vnext-artifact-open',text:'↗ Отвори оригинал'}); card.append(a); body.append(card);
}

function openEvidence(tab){ if(tab) workspace.panelTab=tab; workspace.panelOpen=true; document.documentElement.classList.add('vnext-evidence-open'); renderEvidence(); }
function closeEvidence(){ workspace.panelOpen=false; document.documentElement.classList.remove('vnext-evidence-open'); }
function openMobileSidebar(){ document.documentElement.classList.add('vnext-sidebar-open'); workspace.sidebarOpen=true; }
function closeMobileSidebar(){ document.documentElement.classList.remove('vnext-sidebar-open'); workspace.sidebarOpen=false; }

function openGlobalSearch(){ const d=$('vnextSearchDialog'); d.showModal(); $('vnextGlobalSearch').value=''; renderGlobalSearch(); setTimeout(()=>$('vnextGlobalSearch').focus(),0); }
function renderGlobalSearch(){
  const host=$('vnextSearchResults'); if(!host) return; const q=String($('vnextGlobalSearch')?.value||'').trim().toLowerCase(); host.replaceChildren();
  const tools=[
    ['⌁ Анализатор','analyzer'],['≋ Консолидатор','consolidator'],['⌘ Hybrid Legal Intelligence','hybrid-intelligence'],['§ ECHR Crosswalk · HOLD','echr-crosswalk'],['◎ Предиктор','predictor'],['▤ Правни извори','sources'],['⌕ Јавни докази','public-evidence'],['◆ Pro Ecosystem','professional-ecosystem'],['◉ Justice Daily','justice-daily'],['⚖ Судска практика','cases'],['▣ CasePilot','casepilot'],['▧ Документи','documents'],['◇ Workflows','workflows'],['✓ Human Gate','review'],['◫ Library','library']
  ];
  const matches=workspace.threads.filter(t=>!q||t.title.toLowerCase().includes(q)||t.history.some(m=>String(m.text||'').toLowerCase().includes(q))).slice(0,8);
  if(matches.length){host.append(mk('small',{class:'vnext-search-group',text:'Разговори'}));matches.forEach(t=>{const b=mk('button',{type:'button',text:t.title});b.onclick=()=>{$('vnextSearchDialog').close();switchThread(t.id)};host.append(b);});}
  const tm=tools.filter(([label])=>!q||label.toLowerCase().includes(q)); if(tm.length){host.append(mk('small',{class:'vnext-search-group',text:'Алатки'}));tm.forEach(([label,act])=>{const b=mk('button',{type:'button',text:label});b.onclick=()=>{$('vnextSearchDialog').close();runAction(act)};host.append(b);});}
}

function runAction(action){
  qsa('.vnext-nav button').forEach(b=>b.classList.toggle('active',b.dataset.vnextAction===action));
  if(action==='assistant'){ closeMobileSidebar(); $('question')?.focus(); return; }
  if(action==='analyzer'){window.open('/professional-tools.html#analyzer','_blank','noopener');return;}
  if(action==='consolidator'){window.open('/consolidator/','_blank','noopener');return;}
  if(action==='hybrid-intelligence'){window.open('/hybrid-legal-intelligence.html','_blank','noopener');return;}
  if(action==='echr-crosswalk'){window.open('/echr-crosswalk.html','_blank','noopener');return;}
  if(action==='predictor'){
    $('question').value='PREDICTOR MODE — GOVERNED SCENARIO ANALYSIS. Анализирај го прашањето преку поволно, мешано и неповолно сценарио. Не давај процент на успех и не гарантирај исход. За секое сценарио наведи одлучувачки факти, доказна поддршка, применлива правна основа и source status, спротивни аргументи/authority, процесни ризици, празнини во доказите и што би го сменило сценариото. Ако точниот идентитет или оригиналниот документ се неопходни, користи Secure Case Workspace / CasePilot; инаку продолжи со локално маскирани идентификатори. HUMAN GATE REQUIRED.\n\nПрашање/предмет: ';
    $('question').dispatchEvent(new Event('input')); closeMobileSidebar(); $('question').focus(); return;
  }
  if(action==='sources'){openEvidence('sources');return;}
  if(action==='public-evidence'){window.AIAdvokatStandaloneToolkits?.openPublicEvidence?.();return;}
  if(action==='professional-ecosystem'){window.AIAdvokatStandaloneToolkits?.openProfessionalEcosystem?.();return;}
  if(action==='justice-daily'){window.AIAdvokatStandaloneToolkits?.openJusticeDaily?.();return;}
  if(action==='review'){openEvidence('human');return;}
  if(action==='cases'){window.open('/judicial-practice.html','_blank','noopener');return;}
  if(action==='case-law-radar'){window.open('/case-law-curation.html','_blank','noopener');return;}
  if(action==='proactive-runtime'){window.open('/proactive-agent-runtime.html','_blank','noopener');return;}
  if(action==='proactive-agents'){window.open('/proactive-legal-agents.html','_blank','noopener');return;}
  if(action==='legal-command-center'){window.open('/legal-command-center.html','_blank','noopener');return;}
  if(action==='contract-intelligence'){window.open('/ai-contract.html','_blank','noopener');return;}
  if(action==='fact-evidence-graph'){window.open('/fact-evidence-graph.html','_blank','noopener');return;}
  if(action==='connector-library'){window.open('/connector-library.html','_blank','noopener');return;}
  if(action==='review-vault'){window.open('/professional-tools.html#batch-review','_blank','noopener');return;}
  if(action==='casepilot'){window.open('/casepilot-workspace.html','_blank','noopener');return;}
  if(action==='documents'){const d=$('materialsDialog');d?.showModal();setTimeout(()=>qs('.export-actions',d)?.scrollIntoView({block:'center'}),0);return;}
  if(action==='workflows'){$('vnextWorkflowDialog').showModal();return;}
  if(action==='zoki-guide'){window.open('/zoki-legal-ai-guide.html','_blank','noopener');return;}
  if(action==='library'){$('materialsDialog')?.showModal();return;}
}

window.AIAdvokatVNext.runAction=runAction;
window.AIAdvokatVNext.capabilityMode="conversation-first-full-parity";

function downloadTextBlob(body,filename,type){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=mk('a',{href:url,download:filename,rel:'noopener'});
  a.style.display='none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function latestAssistantText(){
  const t=activeThread();
  const fromThread=[...(t?.history||[])].reverse().find(m=>m.role==='assistant'&&String(m.text||'').trim());
  if(fromThread) return String(fromThread.text||'').trim();
  const nodes=[...document.querySelectorAll('#messages .message.assistant .text')];
  return String(nodes.at(-1)?.dataset.vnextOriginalText||nodes.at(-1)?.textContent||'').trim();
}

function workingExportReport(text){
  const thread=activeThread();
  return {
    caseId:'external-'+String(thread?.id||'working-draft').replace(/[^A-Za-z0-9._-]+/g,'-').slice(0,80),
    title:'AI Advokat — работен одговор',
    caseVersion:'working-1',
    generatedAt:new Date().toISOString(),
    mode:'working',
    humanGate:{status:'pending',reviewer:'',decidedAt:'',decisionRef:''},
    summary:text,
    sections:[{
      id:'assistant-response',
      title:'AI Advokat',
      items:[{heading:'Работен одговор',text,status:'WORKING COPY',sources:[]}]
    }],
    sourceManifest:[],
    provenance:[]
  };
}

async function exportMessageText(value,format){
  const text=String(value||'').trim();
  if(!text){$('status').textContent='Нема содржина за извоз.';return;}
  const fmt=String(format||'txt').toLowerCase();
  const report=workingExportReport(text);
  if(fmt==='txt'){
    downloadTextBlob('AI Advokat — работен одговор\n\n'+text,'AI-Advokat-working-draft.txt','text/plain;charset=utf-8');
    $('status').textContent='✓ TXT е подготвен за преземање.';
    return;
  }
  if(fmt==='md'){
    downloadTextBlob('# AI Advokat — работен одговор\n\n> WORKING COPY — HUMAN GATE PENDING\n\n'+text+'\n','AI-Advokat-working-draft.md','text/markdown;charset=utf-8');
    $('status').textContent='✓ MD е подготвен за преземање.';
    return;
  }
  if(fmt==='json'){
    downloadTextBlob(JSON.stringify(report,null,2)+'\n','AI-Advokat-working-draft.json','application/json;charset=utf-8');
    $('status').textContent='✓ JSON е подготвен за преземање.';
    return;
  }
  try{
    const mod=await import('./casepilot-export.js');
    await mod.downloadCasePilotExport(report,fmt,{filename:'AI-Advokat-working-draft.'+fmt});
    $('status').textContent='✓ '+fmt.toUpperCase()+' е подготвен за преземање.';
  }catch(error){
    console.error('external_export_failed',fmt,error);
    $('status').textContent='Извозот во '+fmt.toUpperCase()+' не успеа. Обидете се повторно или користете TXT/MD/JSON.';
  }
}
async function exportActive(format){
  const latest=latestAssistantText();
  if(!latest){$('status').textContent='Сè уште нема AI одговор за извоз.';return;}
  return exportMessageText(latest,format);
}
function exportThread(){
  const t=activeThread();
  const items=Array.isArray(t?.history)?t.history:[];
  if(!items.length){$('status').textContent='Сè уште нема завршен разговор за преземање.';return;}
  const text='AI Advokat — работен разговор\nПотребна е професионална човечка проверка пред професионална употреба.\n\n'+items.map(m=>(m.role==='user'?'Вие':'AI Advokat')+':\n'+m.text).join('\n\n');
  downloadTextBlob(text,'AI-Advokat-razgovor.txt','text/plain;charset=utf-8');
}
function takeOverExports(){
  if($('exportChat')) $('exportChat').onclick=exportThread;
  qsa('[data-export]').forEach(old=>{const b=old.cloneNode(true);old.replaceWith(b);b.addEventListener('click',()=>exportActive(String(b.dataset.export||'txt')));});
}

const THEME_KEY='aiadvokat-vnext-theme';
function readTheme(){
  try{return localStorage.getItem(THEME_KEY)||'auto';}catch{return 'auto';}
}
function writeTheme(mode){
  try{localStorage.setItem(THEME_KEY,mode);}catch{}
}
function setTheme(mode){
  const allowed=['auto','light','dark']; if(!allowed.includes(mode)) mode='auto';
  writeTheme(mode); applyTheme(mode); updateThemeButton(mode);
}
function applyTheme(mode=readTheme()){
  const actual=mode==='auto'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):mode;
  document.documentElement.dataset.vnextTheme=actual; document.documentElement.dataset.vnextThemeMode=mode;
}
function updateThemeButton(mode=readTheme()){
  $('vnextTheme')?.setAttribute('title','Тема: '+mode);
  $('vnextConversationTheme')?.setAttribute('title','Тема: '+mode);
  $('vnextConversationTheme')?.setAttribute('aria-label','Тема: '+mode+' · промени');
}
function cycleTheme(){ const m=readTheme(); setTheme(m==='auto'?'light':m==='light'?'dark':'auto'); }

function wire(){
  if($('downloadResponse')) $('downloadResponse').onclick=()=>{$('downloadDialog')?.showModal();};
  if($('closeDownload')) $('closeDownload').onclick=()=>{$('downloadDialog')?.close();};
  $('vnextNewThread').onclick=createNewThread;
  $('vnextThreadSearch').addEventListener('input',renderThreadList);
  $('vnextSearchLaunch').onclick=openGlobalSearch; $('vnextHeaderSearch').onclick=openGlobalSearch;
  $('vnextHeaderEvidence').onclick=()=>openEvidence('sources'); $('vnextEvidenceClose').onclick=closeEvidence;
  $('vnextMobileMenu').onclick=openMobileSidebar; $('vnextSidebarClose').onclick=closeMobileSidebar;
  if($('vnextTheme')) $('vnextTheme').onclick=cycleTheme;
  if($('vnextConversationTheme')) $('vnextConversationTheme').onclick=cycleTheme;
  qsa('.vnext-nav button').forEach(b=>b.onclick=()=>runAction(b.dataset.vnextAction));
  qsa('.vnext-evidence-tabs button').forEach(b=>b.onclick=()=>{workspace.panelTab=b.dataset.panel;renderEvidence();});
  $('researchMode')?.addEventListener('change',renderEvidence); $('useLocalGuides')?.addEventListener('change',renderEvidence);
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openGlobalSearch();}
    if(e.key==='Escape'){closeMobileSidebar(); if(matchMedia('(max-width:1180px)').matches) closeEvidence();}
  });
  matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',()=>{if(readTheme()==='auto')applyTheme('auto');});
  if($('newChat')) $('newChat').onclick=()=>createNewThread();
  if($('logout')) $('logout').onclick=()=>{coreLogout?.call($('logout'));workspace.threads=[];makeThread();renderThreadList();renderEvidence();};
  window.addEventListener('aiadvokat:vnext-thread-change',()=>{renderThreadList();renderEvidence();});
  window.addEventListener('aiadvokat:vnext-response',()=>{renderThreadList();renderEvidence();setTimeout(scanMessages,0);});
  new MutationObserver(()=>scanMessages()).observe($('messages'),{childList:true,subtree:true});
}

function bootStage(stage,fn){
  try{fn();return true;}
  catch(error){
    window.AIAdvokatFrontendGuard?.report?.('external',stage,error);
    return false;
  }
}
const shellReady=bootStage('build-shell',buildShell);
bootStage('exports',takeOverExports);
const wiringReady=bootStage('wire-controls',wire);
bootStage('theme',()=>{applyTheme();updateThemeButton();});
bootStage('thread-list',renderThreadList);
bootStage('evidence',renderEvidence);
bootStage('message-scan',scanMessages);
if(shellReady&&wiringReady) window.AIAdvokatFrontendGuard?.markReady?.('external');
