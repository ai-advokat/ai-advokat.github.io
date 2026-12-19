import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
test('R72 both bots share a reversible compact view and real Consolidator link',()=>{
 for(const file of ['index.html','bot/index.html']){
  const s=read(file);
  assert.match(s,/zoki-simple-view\.js/);
  assert.match(s,/zoki-simple-view\.css/);
  assert.match(s,/data-zoki-view-toggle type="button" aria-pressed="false"/);
  assert.match(s,/href="\/consolidator\/" target="_blank" rel="noopener noreferrer">Консолидатор v10\.4/);
 }
 const con=read('consolidator/index.html');
 assert.match(con,/\/assets\/legal-formatter-v10\.4\/lfcore\.js/);
 assert.match(con,/C\.consolidate\(state\.base,state\.ops\)/);
 assert.match(con,/C\.buildResolutionWorkflow/);
 assert.match(con,/HUMAN GATE/);
});
test('R72 toggle operates in-place without storing or transmitting data',()=>{
 for(const initial of ['simple','full']){
  const attrs=new Set(),handlers={};
  const button={textContent:'',setAttribute(k,v){this[k]=v},addEventListener(k,cb){handlers[k]=cb}};
  const evidence={addEventListener(k,cb){handlers.evidence=cb}};
  let clicks=0;
  const document={documentElement:{toggleAttribute(k,v){v?attrs.add(k):attrs.delete(k)},hasAttribute:k=>attrs.has(k)},readyState:'complete',querySelectorAll:()=>[button],querySelector:()=>evidence,getElementById:()=>({click(){clicks++}})};
  vm.runInNewContext(read('assets/zoki-simple-view.js'),{document,URL,location:{href:'https://example.test/bot/?view='+initial}});
  assert.equal(attrs.has('data-zoki-simple'),initial==='simple');
  handlers.click();assert.equal(attrs.has('data-zoki-simple'),initial!=='simple');
  assert.equal(button['aria-pressed'],String(initial!=='simple'));
  handlers.click();assert.equal(attrs.has('data-zoki-simple'),initial==='simple');
  handlers.evidence();assert.equal(clicks,1);
 }
});
test('R72 preserves evidence UI and publishes both assets only through existing protected Pages workflow',()=>{
 const css=read('assets/zoki-simple-view.css');
 assert.match(css,/#aiChatEvidence\.is-open/);
 assert.match(css,/#aiWorkspaceEvidenceToggle\{display:grid\}/);
 assert.doesNotMatch(css,/#aiChatMessages[^\n]*display:none|#messages[^\n]*display:none|#aiChatVoiceStatus[^\n]*display:none/);
 const pages=read('.github/workflows/sync-pages-runtime.yml');
 for(const asset of ['assets/zoki-simple-view.js','assets/zoki-simple-view.css'])assert.ok(pages.split(asset).length>=4);
 assert.match(pages,/environment: production/);
});
