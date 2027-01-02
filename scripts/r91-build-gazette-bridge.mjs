// Deterministic public-metadata/locators manifest; no original PDFs or legal text.
import fs from 'node:fs';
import {GAZETTE_INTAKE_R89 as intake} from '../src/gazette-source-intake-r89.js';
import {gazetteSnapshot} from '../assets/gazette-metadata-snapshot.mjs';
const r90=JSON.parse(fs.readFileSync(new URL('../data/gazette-discovery-state-r90.json',import.meta.url),'utf8'));
const extraction=JSON.parse(fs.readFileSync(new URL('../data/gazette-bridge-extraction-pins-r91.json',import.meta.url),'utf8'));
const sources=intake.documents.map(d=>({source_id:'sv-'+d.issue.replace('/','-')+'-'+d.sha256.slice(0,16),issue:d.issue,issue_number:d.identity.issue_number,issue_date:d.identity.issue_date,publication_type:d.identity.publication_type,scope:d.identity.scope,source_sha256:d.sha256,size_bytes:d.size_bytes,page_count:d.page_count,native_readable_pages:d.native_readable_pages,original_received:true,copy_restricted:d.copy_restricted===true,signature_state:d.signature.status,source_url:null,current_law_authority:false,redistribution_authorized:false}));
const acts=intake.acts.map(a=>{
 const s=sources.find(x=>x.issue===a.issue);const act_id=s.source_id+'-act-'+a.act;
 const pin=extraction.find(x=>x.act_id===act_id);
 if(!pin||pin.source_sha256!==s.source_sha256||pin.article_count!==a.article_heading_count)throw Error('Missing exact extraction pin');
 return {act_id,source_id:s.source_id,publication_act_number:a.act,title:a.title,role:'published_statute_working_base',scope:{first_page:a.first,first_column:a.first_col,last_page:a.last,last_column:a.last_col},article_count:a.article_heading_count,article_locators:a.article_locators,text_sha256:pin.text_sha256,text_chars:pin.text_chars,extraction_profile:'R91_NATIVE_SCOPED_COLUMNS_V1',legal_applicability_verified:false,effective_date:null,application_date:null};
});
const manifest={schema:'aiadvokat-gazette-consolidator-bridge-r91/v1',review_status:'PRIVATE_HOLD',catalogue:{source_sha256:gazetteSnapshot.sourceSha256,source_url:gazetteSnapshot.resourceUrl,historical_total:intake.historical_index.total,original_received_historical:intake.historical_index.received_candidates,missing_original_historical:intake.historical_index.missing_original_pdf,discovery_candidate_urls:r90.candidate_url_count,discovery_unique_preview_matches:r90.summary.preview_link_pending_pdf,discovery_is_not_intake:true},sources,acts,amendment_chains:[],counts:{source_candidates:sources.length,act_candidates:acts.length,article_heading_locators:acts.reduce((n,a)=>n+a.article_count,0)},governance:{human_gate_required:true,publishable:false,current_law_eligible:false,automatic_amendment_application:false,full_text_publication_authorized:false,legal_review_required:true,external_consolidator_compatibility_verified:false}};
const out=process.argv[2]||new URL('../data/gazette-consolidator-bridge-r91.json',import.meta.url);fs.writeFileSync(out,JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest.counts));
