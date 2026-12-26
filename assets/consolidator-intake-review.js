/* Local intake and working-copy assessment for the existing Consolidator. */
(function(root){
  'use strict';
  const MAX_TEXT_CHARS=1200000;
  const MAX_LOCAL_FILE_BYTES=8*1024*1024;
  const LEGACY_CONVERSION_LIMIT=180000;
  function checkText(text,{converted=false}={}){
    if(typeof text!=='string'||!text.trim()) throw new Error('Документот нема читлив текст.');
    if(converted&&text.length>=LEGACY_CONVERSION_LIMIT) throw new Error('Конвертираниот текст е на границата за скратување. Не е вчитан. Извези целосен TXT од оригиналот и вчитај го локално.');
    if(text.length>MAX_TEXT_CHARS) throw new Error('Текстот е над локалниот лимит и не е вчитан. Подели го на проверливи, целосни делови.');
    return text;
  }
  function parseTextJson(raw){
    const d=JSON.parse(raw);
    if(typeof d==='string') return d;
    if(Array.isArray(d)){
      if(!d.length||!d.every(x=>typeof x==='string'&&x.trim())) throw new Error('JSON листата мора да содржи само текстуални делови.');
      return d.join('\n\n');
    }
    if(d&&typeof d==='object'){
      if(Object.hasOwn(d,'articles')||Object.hasOwn(d,'candidate')) throw new Error('Ова е структуриран извоз за преглед, не изворен текст. Користи оригинален TXT или Markdown.');
      const keys=['text','content','body','lawText','baseText','amendments'].filter(k=>typeof d[k]==='string'&&d[k].trim());
      if(keys.length===1)return d[keys[0]];
    }
    throw new Error('JSON нема едно јасно поле со изворен текст.');
  }
  function assess({base,amendments,con,validation,fidelity,workflow}){
    const reasons=[];
    if(!Array.isArray(con?.law?.articles)||!con.law.articles.length) reasons.push('NO_ARTICLES');
    const issues=validation?.issues;
    if(!Array.isArray(issues)||!validation?.counts) reasons.push('VALIDATION_MISSING');
    if(issues?.some(i=>i?.severity==='error')||Number(validation?.counts?.error)>0) reasons.push('VALIDATION_ERRORS');
    if(amendments?.trim()&&(!Array.isArray(con?.operations)||!con.operations.length)) reasons.push('AMENDMENT_NOT_RECOGNISED');
    if(con?.operations?.some(x=>x?.status!=='applied')||Number(con?.stats?.failed)>0||Number(con?.stats?.needsReview)>0) reasons.push('AMENDMENT_UNRESOLVED');
    if(fidelity?.clean!==true) reasons.push('FIDELITY_NOT_PROVEN');
    if(workflow?.allResolved!==true) reasons.push('EDITORIAL_PENDING');
    return {classification:reasons.length?'HOLD':'WORKING_COPY',reasons,baseChars:base.length,amendmentChars:amendments.length,humanGateRequired:true,publishable:false};
  }
  const api={MAX_LOCAL_FILE_BYTES,MAX_TEXT_CHARS,checkText,parseTextJson,assess};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ConsolidatorIntake=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
