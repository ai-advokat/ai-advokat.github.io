import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('assets/zoki-simple-view.js','utf8');
test('R73 default simple, explicit full, safe in-place switch',()=>{
 for(const [query,expected] of [['',true],['?view=simple',true],['?view=full',false]]){
  const attrs=new Set(),handlers={};
  const button={textContent:'',setAttribute(k,v){this[k]=v},addEventListener(k,cb){handlers[k]=cb}};
  const document={documentElement:{toggleAttribute(k,v){v?attrs.add(k):attrs.delete(k)},hasAttribute:k=>attrs.has(k)},readyState:'complete',querySelectorAll:()=>[button],querySelector:()=>null};
  vm.runInNewContext(source,{document,URL,location:{href:'https://example.test/bot/'+query}});
  assert.equal(attrs.has('data-zoki-simple'),expected);
  handlers.click();assert.equal(attrs.has('data-zoki-simple'),!expected);
 }
});
test('R73 directory only contains existing local destinations and governed native actions',()=>{
 const paths=[...source.matchAll(/\['[^']+','(\/[^']+|@[^']+)'/g)].map(m=>m[1]);
 assert.ok(paths.length>=30);
 const native=new Set(['@predictor','@review','@justice-daily','@professional-ecosystem','@documents']);
 for(const dest of paths){
  if(dest.startsWith('@')){assert.ok(native.has(dest),dest);continue;}
  assert.ok(!dest.startsWith('//')&&!dest.includes('..'),dest);
  const [path,fragment]=dest.slice(1).split('#');
  const file=path.endsWith('/')?path+'index.html':path;
  assert.ok(fs.existsSync(file),file);
  if(fragment)assert.ok(fs.readFileSync(file,'utf8').includes('id="'+fragment+'"'),dest);
 }
 assert.match(source,/target:'_blank',rel:'noopener noreferrer'/);
 assert.doesNotMatch(source,/\bfetch\(|localStorage|sessionStorage|\.submit\(/);
 assert.match(source,/Предикторот подготвува ново прашање/);
});
test('R73 both bot pages use new cache version and privacy/status remains visible',()=>{
 for(const path of ['index.html','bot/index.html']){
  const html=fs.readFileSync(path,'utf8');
  assert.match(html,/zoki-simple-view\.js\?v=20261219-r73/);
  assert.match(html,/zoki-simple-view\.css\?v=20261219-r73/);
 }
 const css=fs.readFileSync('assets/zoki-simple-view.css','utf8');
 assert.match(css,/#aiChatRecordStop:not\(\[disabled\]\)/);
 assert.match(css,/#aiChatRecordDownload:not\(\[disabled\]\)/);
 assert.doesNotMatch(css,/#aiChatVoiceStatus[^\n]*display:none|#aiChatMessages[^\n]*display:none/);
});
