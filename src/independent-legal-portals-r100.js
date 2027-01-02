import {independentPortalsR100 as seed} from './independent-legal-portals-r100-snapshot.js';
const aliases=new Map(Object.entries({'македонија':'MK','северна македонија':'MK','mk':'MK','балкан':'regional','balkans':'regional','меѓународни':'international','international':'international','споредбени':'comparative','comparative':'comparative','еу':'EU','eu':'EU','есчп':'COE','echr':'COE','совет на европа':'COE','coe':'COE','он':'UN','un':'UN','обсе':'OSCE','osce':'OSCE','албанија':'AL','albania':'AL','косово':'XK','kosovo':'XK','србија':'RS','serbia':'RS','хрватска':'HR','croatia':'HR','црна гора':'ME','montenegro':'ME','босна и херцеговина':'BA','bosnia and herzegovina':'BA','бугарија':'BG','bulgaria':'BG','велика британија':'GB','uk':'GB','франција':'FR','france':'FR','германија':'DE','germany':'DE','италија':'IT','italy':'IT','шпанија':'ES','spain':'ES','канада':'CA','canada':'CA','сад':'US','usa':'US','api':'api'}));
export function parseIndependentPortalRequest(query){
 const q=String(query??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ').replace(/[?.]$/u,'');
 const m=q.match(/^(отворени портали|слободни портали|open portals)(?: (.+))?$/u);
 if(!m)return null;
 const selection=m[2]?aliases.get(m[2]):'all';
 return selection?{selection,english:m[1]==='open portals'}:null;
}
export function independentPortals(req){
 if(!req)return null;
 const s=req.selection;
 const records=seed.records.filter(r=>s==='all'||s===r.jurisdiction||s===r.group||s==='api'&&r.policy_evidence_url&&['REUSE_CONDITIONAL','DOCUMENTED_FREE_ACCESS'].includes(r.access_review));
 return {review_status:'PRIVATE_HOLD',selection:s,source_count:seed.source_count,returned:records.length,records:records.map(x=>({...x})),paid_cost_mkd:0,original_documents_added:0,automatic_ingestion:false,publishable:false,human_gate_required:true,current_law_authority:false,commercial_database_ingestion:false};
}
export function formatIndependentPortals(b,en=false){
 const labels=en?{VIEW_ONLY_PENDING_TERMS:'link only; reuse not verified',REUSE_CONDITIONAL:'conditional reuse policy',DOCUMENTED_FREE_ACCESS:'documented free data access; conditions apply'}:{VIEW_ONLY_PENDING_TERMS:'само врска; повторна употреба непроверена',REUSE_CONDITIONAL:'условна повторна употреба',DOCUMENTED_FREE_ACCESS:'документиран бесплатен пристап; важат услови'};
 return [en?'Independent official legal portals — navigation only.':'Независни официјални правни портали — само навигација.',en?`${b.returned} of ${b.source_count} portals.`:`${b.returned} од ${b.source_count} портали.`,...b.records.map(r=>`• ${en?r.title_en:r.title_mk} [${r.jurisdiction}] · ${labels[r.access_review]}`),en?'Foreign legislation is comparative, not Macedonian law. Drafts, translations and consolidated texts are not automatically authentic or applicable. No paid access, database copying, bulk import or current-law determination.':'Странското право е споредбено, не македонско право. Предлозите, преводите и пречистените текстови не се автоматски автентични или применливи. Без платен пристап, копирање комерцијална база, масовен внес или утврдување важечко право.'].join('\n');
}
