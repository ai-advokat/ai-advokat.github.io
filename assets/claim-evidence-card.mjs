const labels=Object.freeze({supports:'Го поткрепува тврдењето',contradicts:'Му противречи на тврдењето',insufficient:'Недоволно докази'});
const trim=(value,key,max)=>{if(typeof value!=='string')throw Error('Недостасува: '+key+'.');const t=value.trim();if(!t||t.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(t))throw Error('Провери го полето: '+key+'.');return t;};
export const fictionalExample=Object.freeze({quote:'Рокот за пријавување е 12 мај.',timestamp:'00:00:14',media:'Измислен видеоклип · јавен повик',source:'Измислен официјален повик · тестен пример',locator:'Точка 4 · рок за пријавување',excerpt:'Пријавите се примаат до 15 мај.',url:'',relation:'contradicts'});
export function safeEvidenceUrl(value){
  if(value==='')return '';
  const raw=trim(value,'врска до доказ',500);
  if(!/^https:\/\//i.test(raw)||/[\s\\]/u.test(raw))throw Error('Внеси јавна HTTPS врска без најавување.');
  let u;try{u=new URL(raw);}catch{throw Error('Врската до доказ не е валидна.');}
  if(u.username||u.password||u.port||u.search||!/\.[a-z]{2,}$/i.test(u.hostname)||/\.(local|localhost|internal)$/i.test(u.hostname))throw Error('Внеси јавна HTTPS врска без параметри или акредитиви.');
  return u.href;
}
export function createClaimEvidenceDraft(input){
  const quote=trim(input.quote,'точен цитат',700),media=trim(input.media,'извор на тврдењето',180);
  const time=trim(input.timestamp,'временска ознака',8);
  if(!/^(?:[0-9]{2}:)?[0-5][0-9]:[0-5][0-9]$/.test(time))throw Error('Временската ознака мора да е MM:SS или HH:MM:SS.');
  const timestamp=time.length===5?'00:'+time:time;
  const relation=input.relation;
  if(!Object.hasOwn(labels,relation))throw Error('Избери однос меѓу тврдењето и доказот.');
  const identified=[input.source,input.locator,input.excerpt,input.url].some(x=>typeof x==='string'&&x.trim());
  let evidence=null;
  if(identified){
    const source=trim(input.source,'независен извор',180);
    if(media.normalize('NFKC').toLowerCase()===source.normalize('NFKC').toLowerCase())throw Error('Клипот не може да се наведе како свој независен извор.');
    const locator=trim(input.locator,'место во изворот',220),excerpt=trim(input.excerpt,'извадок од доказот',700);
    evidence=Object.freeze({source,locator,excerpt,url:safeEvidenceUrl((input.url??'').trim())});
  }else if(relation!=='insufficient')throw Error('Без идентификуван извор одбери „Недоволно докази“.');
  return Object.freeze({quote,media,timestamp,relation,relationshipLabel:labels[relation],evidence,status:'DRAFT'});
}
export function reviewClaimEvidence(draft,acknowledged){
  if(acknowledged!==true)throw Error('Потребна е изречна човечка проверка.');
  const e=draft.evidence;
  const d=createClaimEvidenceDraft({quote:draft.quote,media:draft.media,timestamp:draft.timestamp,relation:draft.relation,source:e?.source,locator:e?.locator,excerpt:e?.excerpt,url:e?.url});
  return Object.freeze({...d,status:'HUMAN_REVIEW_RECORDED_LOCALLY',publicationApproved:false});
}
