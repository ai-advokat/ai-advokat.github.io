// Presentation-only, per-tab preview. No persistence, network, provider or legal mutations.
(()=>{
  const root=document.documentElement;
  const url=new URL(location.href);
  function setView(simple){
    root.toggleAttribute('data-zoki-simple',simple);
    document.querySelectorAll('[data-zoki-view-toggle]').forEach(button=>{
      button.setAttribute('aria-pressed',String(simple));
      button.textContent=simple?'Целосен приказ':'Едноставен приказ';
    });
  }
  const init=()=>{
    setView(url.searchParams.get('view')!=='full');
    document.querySelectorAll('[data-zoki-view-toggle]').forEach(button=>{
      button.addEventListener('click',()=>setView(!root.hasAttribute('data-zoki-simple')));
    });
    const evidence=document.querySelector('[data-zoki-external-evidence]');
    if(evidence)evidence.addEventListener('click',()=>document.getElementById('vnextHeaderEvidence')?.click());
    if(typeof document.createElement==='function')installTaskLauncher();
  };
  // An allowlisted navigation catalogue, never a model/router or autonomous action.
  // Links open only after a deliberate user click. No composer text or document
  // is copied into URLs, storage, or the target tool.
  const tools=[
    ['Консолидатор','/consolidator/','Прописи','consolidator консолидирај закон'],
    ['Правен анализатор','/professional-tools.html#analyzer','Работни материјали','analyzer анализатор analysis'],
    ['Предиктор и сценарија','@predictor','Работни материјали','predictor предиктор ризик'],
    ['Human Gate — проверка','@review','Човечка контрола','human gate проверка'],
    ['Justice Daily','@justice-daily','Извори','правосуден бриф'],
    ['Professional Ecosystem','@professional-ecosystem','Правна интелигенција','калкулатори'],
    ['Извоз и материјали','@documents','Работни материјали','export документи'],
    ['Batch Review','/professional-tools.html#batch-review','Работни материјали','review table'],
    ['CasePilot — приватен предмет','/casepilot-workspace.html','Работни материјали','casepilot secure case приватен предмет документи'],
    ['AI Contract','/ai-contract.html','Работни материјали','договор contract'],
    ['Документ рутер','/document-router.html','Работни материјали','document router'],
    ['Судска практика','/judicial-practice.html','Извори','case law'],
    ['Судски метаподатоци','/case-law-metadata.html','Извори','case metadata'],
    ['Case-Law Radar','/case-law-curation.html','Извори','радaр'],
    ['Службен весник','/sluzben-vesnik/','Извори','gazette'],
    ['Правни извори','/open-legal-sources.html','Извори','legal sources'],
    ['Професионална библиотека','/professional-library/','Извори','library библиотека'],
    ['Hybrid Legal Intelligence','/hybrid-legal-intelligence.html','Правна интелигенција','hybrid'],
    ['Hybrid Matter Command','/hybrid-matter-command.html','Правна интелигенција','matter command'],
    ['Legal AI Suite','/legal-ai-suite.html','Правна интелигенција','suite'],
    ['Legal Command Center','/legal-command-center.html','Правна интелигенција','command center'],
    ['Operating Desk','/operating-desk.html','Правна интелигенција','desk работни текови'],
    ['Јавни докази и e-услуги','/public-legal-data-services.html','Извори','public evidence open data'],
    ['Gold Review Gate','/gold-set-review-gate.html','Човечка контрола','human gate review'],
    ['ECHR Crosswalk — HOLD','/echr-crosswalk.html','Човечка контрола','есчп hudoc'],
    ['Факти и докази','/fact-evidence-graph.html','Работни материјали','fact evidence'],
    ['Проактивни агенти','/proactive-legal-agents.html','Правна интелигенција','proactive agents'],
    ['Agent Runtime','/proactive-agent-runtime.html','Правна интелигенција','runtime'],
    ['Connector Library','/connector-library.html','Правна интелигенција','connector'],
    ['Водилка','/zoki-legal-ai-guide.html','Помош','guide'],
    ['Академија','/academy/','Помош','academy']
  ];
  function normalize(v){return String(v||'').trim().toLocaleLowerCase().replace(/\s+/g,' ');}
  function installTaskLauncher(){
    const toggle=document.querySelector('[data-zoki-view-toggle]');
    if(!toggle||document.getElementById('zokiTaskLauncher'))return;
    const make=(tag,text,attrs={})=>{
      const el=document.createElement(tag);if(text)el.textContent=text;
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;
    };
    const launcher=make('button','Алатки',{id:'zokiTaskLauncher',type:'button',class:'zoki-view-toggle','aria-haspopup':'dialog'});
    toggle.insertAdjacentElement('beforebegin',launcher);
    const dialog=make('dialog','',{id:'zokiTaskDialog','aria-labelledby':'zokiTaskTitle'});
    const heading=make('h2','Правни алатки',{id:'zokiTaskTitle'});
    const close=make('button','Затвори',{type:'button',class:'zoki-view-toggle'});
    const header=make('div','',{class:'zoki-task-header'});header.append(heading,close);
    const search=make('input','',{type:'search',placeholder:'Пребарај алатка…','aria-label':'Пребарај алатка'});
    const list=make('div','',{class:'zoki-task-list','aria-live':'polite'});
    const note=make('p','Алатките се отвораат само со ваш избор. Правните извори и Human Gate остануваат задолжителни каде што се применливи.',{class:'zoki-task-note'});
    const settings=make('button','Јазик, глас, извоз и пристап',{type:'button',class:'zoki-view-toggle'});
    dialog.append(header,search,settings,list,note);document.body.append(dialog);
    const link=([label,path,group])=>{
      const a=path.startsWith('@')
        ?make('button','',{type:'button',class:'zoki-task-action'})
        :make('a','',{href:path,target:'_blank',rel:'noopener noreferrer'});
      if(path.startsWith('@'))a.addEventListener('click',()=>{
        const action=path.slice(1);
        const input=document.getElementById('aiChatInput')||document.getElementById('question');
        if(action==='predictor'&&input?.value.trim()&&!/^(?:отвори|open) (?:предиктор|predictor|предиктор и сценарија)$/iu.test(input.value.trim())){
          note.textContent='Предикторот подготвува ново прашање. Зачувајте или испратете го тековниот нацрт пред да го отворите.';
          if(!dialog.open)dialog.showModal();
          return;
        }
        const internal=action==='review'?'human-gate':action;
        const target=document.querySelector('[data-ai-workbench="'+internal+'"]')||
          document.querySelector('[data-vnext-action="'+action+'"]');
        if(!target){note.textContent='Оваа алатка не е подготвена во активниот приказ. Отворете го целосниот приказ и проверете ја достапноста.';if(!dialog.open)dialog.showModal();return;}
        if(dialog.open)dialog.close();
        target.click();
      });
      a.append(make('strong',label),make('small',group));return a;
    };
    function render(){
      const q=normalize(search.value);
      const matches=tools.filter(row=>normalize(row.join(' ')).includes(q));
      list.replaceChildren(...matches.map(link));
      if(!matches.length)list.append(make('p','Нема совпаѓање. Пробај друго име.'));
    }
    launcher.addEventListener('click',()=>{search.value='';render();dialog.showModal();search.focus();});
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>launcher.focus());
    search.addEventListener('input',render);
    settings.addEventListener('click',()=>{
      dialog.close();
      const menu=document.getElementById('aiChatMenu')||document.getElementById('menu');
      if(menu){menu.open=true;menu.querySelector('summary')?.focus();}
      // Internal language and recording controls remain in their original shell.
      root.setAttribute('data-zoki-settings-open','');
    });
    const input=document.getElementById('aiChatInput')||document.getElementById('question');
    const composer=input?.closest('.ai-chat-composer')||input?.closest('form');
    if(!input||!composer)return;
    const suggestion=make('div','',{class:'zoki-task-suggestion',role:'status',hidden:''});
    composer.insertAdjacentElement('beforebegin',suggestion);
    const update=()=>{
      suggestion.replaceChildren();suggestion.hidden=true;
      // Strict exact commands only. Ordinary legal questions are not intercepted.
      const match=normalize(input.value).match(/^(?:отвори|open) (.+)$/u);
      if(!match)return;
      const requested=match[1];
      const row=tools.find(t=>normalize(t[0])===requested||
        (t[0]==='Консолидатор'&&requested==='consolidator')||
        (t[0]==='Правен анализатор'&&['анализатор','analyzer'].includes(requested))||
        (t[0]==='Предиктор и сценарија'&&['предиктор','predictor'].includes(requested))||
        (t[0].startsWith('CasePilot')&&requested==='casepilot'));
      if(row){suggestion.append(make('span','Достапна алатка:'),link(row));suggestion.hidden=false;}
    };
    input.addEventListener('input',update);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
