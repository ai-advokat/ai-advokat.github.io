import {productDossiersR101 as seed} from './legal-product-dossiers-r101-snapshot.js';
const aliases=new Map(Object.entries({'македонија':'mk','mk':'mk','macedonia':'mk','балкан':'balkan','balkans':'balkan','регион':'region','region':'region','европа':'region','europe':'region','свет':'world','world':'world','еу договор':'eu_agreement','eu agreement':'eu_agreement'}));
const titles={mk:'Macedonian legal research map',balkan:'Balkan comparative legal map',region:'European and regional legal research map',world:'Global legal research map'};
export function parseLegalProductRequest(query){
 const q=String(query??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/[?.]$/u,'');
 const m=q.match(/^(правна карта|legal map)(?: (.+))?$/u);
 if(!m)return null;
 const scope=m[2]?aliases.get(m[2]):'overview';
 return scope?{scope,english:m[1]==='legal map'}:null;
}
export function legalProduct(req){
 if(!req)return null;
 const p=seed.products.find(x=>x.scope===req.scope);
 const records=p?seed.source_records.filter(x=>p.source_ids.includes(x.id)):[];
 return {scope:req.scope,review_status:'PRIVATE_HOLD',product_count:seed.product_count,source_count:seed.source_count,products:seed.products.map(x=>({...x})),records,archive_cycle:req.scope==='mk'||req.scope==='overview'?seed.archive_cycle:null,
 eu_source_observations:req.scope==='eu_agreement'?seed.eu_source_observations:[],eu_direct_originals_obtained:0,paid_cost_mkd:0,human_gate_required:true,current_law_authority:false,case_specific_applicability_verified:false,publishable:false};
}
export function formatLegalProduct(b,en=false){
 const lines=[];
 const p=b.products.find(x=>x.scope===b.scope);
 if(b.scope==='overview'){
  lines.push(en?'Four legal research dossiers — source navigation':'Четири правни истражувачки производи — изворна навигација',...b.products.map(x=>`• ${en?titles[x.scope]:x.title_mk} — ${x.source_count}`));
  lines.push(en?'Use “legal map macedonia”, “legal map balkans”, “legal map region”, “legal map world”, or “legal map eu agreement”.':'Команди: „правна карта македонија“, „правна карта балкан“, „правна карта регион“, „правна карта свет“, „правна карта ЕУ договор“.');
 }else if(p){
  lines.push(en?titles[p.scope]:p.title_mk,...b.records.map(r=>`• ${en?r.title_en:r.title_mk} [${r.jurisdiction}]${r.source_type==='scholarly_metadata_or_repository'?(en?' — scholarly reference, not law':' — научен извор, не пропис'):''}`));
 }else if(b.scope==='eu_agreement'){
  lines.push(en?'EU–North Macedonia: source identity dossier':'ЕУ–Северна Македонија: изворно досие',...b.eu_source_observations.map(r=>`• ${en?r.title_en:r.title_mk} · CELEX ${r.celex}`),en?'Official public metadata observed; all three CELLAR retrieval attempts returned HTTP 404. Original bytes not verified. Dated consolidation is informational and does not establish the current text.':'Набљудувани официјални јавни метаподатоци; трите CELLAR обиди вратија HTTP 404. Оригиналните датотеки не се потврдени. Датираниот пречистен текст е информативен, не доказ за денешната верзија.');
 }
 if(b.archive_cycle){const a=b.archive_cycle;lines.push(en?`Last recorded archive cycle #${a.sequence} (${a.completed_at}): ${a.catalogue_records} catalogue entries, ${a.pdf_candidates} PDF candidates, ${a.heading_locators} article headings, ${a.verified_complete_issues} fully approved issues.`:`Последен евидентиран архивски циклус #${a.sequence} (${a.completed_at}): ${a.catalogue_records} каталошки записи, ${a.pdf_candidates} PDF кандидати, ${a.heading_locators} локации на членови, ${a.verified_complete_issues} целосно одобрени изданија.`);lines.push(a.motors.map(x=>x.motor+' '+x.status).join(' · '));}
 lines.push(en?'Research/navigation only; foreign law is not Macedonian law. No legal opinion, automatic authority promotion or paid AI use. Human Gate.':'Само истражување и навигација; странското право не е македонско право. Без правно мислење, автоматско одобрување извори или платен ВИ повик. Human Gate.');
 return lines.join('\n');
}
