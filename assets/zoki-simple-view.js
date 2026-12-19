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
    setView(url.searchParams.get('view')==='simple');
    document.querySelectorAll('[data-zoki-view-toggle]').forEach(button=>{
      button.addEventListener('click',()=>setView(!root.hasAttribute('data-zoki-simple')));
    });
    const evidence=document.querySelector('[data-zoki-external-evidence]');
    if(evidence)evidence.addEventListener('click',()=>document.getElementById('vnextHeaderEvidence')?.click());
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
