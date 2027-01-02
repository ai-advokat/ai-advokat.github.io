import {gazetteSnapshot as s} from './gazette-metadata-snapshot.mjs';
// Historical, exact-match metadata only. Never answer legal-text or current-law questions from this module.
const metadata={source_authority:s.source,source_class:'PRIMARY_OFFICIAL_METADATA',human_review_status:'reviewed',runtime_eligible:0,legal_text_authority:0,current_law_authority:0};
const identityRows=s.rows.map(([type,issue,date,source_row_first,source_occurrences])=>({publication_type:s.types[type],issue_number:issue,issue_date:date,year:Number(date.slice(0,4)),source_row_first,source_occurrences,...metadata}));
// Explicit binary ordering matches SQLite UTF-8 lexicographic order for canonical Cyrillic types.
const cmp=(a,b)=>a===b?0:a<b?-1:1;
identityRows.sort((a,b)=>cmp(b.issue_date,a.issue_date)||cmp(a.publication_type,b.publication_type)||Number(b.issue_number)-Number(a.issue_number)||cmp(a.issue_number,b.issue_number));
export function snapshotIndex({q='',year='',type='',date='',issueNumber='',issueDate='',queryYear='',limit=100,offset=0}={}){
 const query=String(q).normalize('NFKC').trim();const yearNumber=String(year||'');const typeName=String(type||'');
 if(query&&!issueNumber&&!issueDate&&!queryYear){
  const iso=query.match(/\b((?:19|20)\d{2}-[01]\d-[0-3]\d)\b/u);
  const mk=query.match(/\b([0-3]?\d)[.\/-]([01]?\d)[.\/-]((?:19|20)\d{2})\b/u);
  const pair=(mk?query.replace(mk[0],' '):query).match(/([0-9]{1,4})\s*\/\s*((?:19|20)\d{2})/u);
  const num=query.match(/(?:бр\.?|број\.?)\s*([0-9]{1,4})\b/iu);
  const y=query.match(/\b((?:19|20)\d{2})\s*(?:г\.?|год(?:ина)?(?:та)?)(?!\p{L})/iu);
  issueDate=iso?.[1]||(mk?mk[3]+'-'+mk[2].padStart(2,'0')+'-'+mk[1].padStart(2,'0'):'');
  issueNumber=pair?.[1]||num?.[1]||'';queryYear=pair?.[2]||mk?.[3]||iso?.[1]?.slice(0,4)||y?.[1]||'';
 }
 const rows=identityRows.filter(x=>(!yearNumber||String(x.year)===yearNumber)&&(!typeName||x.publication_type===typeName)&&(!date||x.issue_date===date)&&(!queryYear||String(x.year)===String(queryYear))&&(!issueNumber||x.issue_number===String(issueNumber))&&(!issueDate||x.issue_date===issueDate)&&(!query||issueNumber||issueDate||queryYear||(/^(?:19|20)\d{2}$/.test(query)?String(x.year)===query:/^\d{1,4}$/.test(query)?x.issue_number===query:[x.issue_number,x.issue_date,x.publication_type].some(v=>v.includes(query.toUpperCase())))));
 return {ok:true,mode:'official_issue_metadata_index',metadataOnly:true,sourceLayer:'verified_cc0_snapshot',count:rows.length,limit,offset,entries:rows.slice(offset,offset+limit),coverage:{total:s.uniqueRows,firstIssueDate:'1944-01-01',lastIssueDate:'2017-12-29',years:74,publicationTypes:s.types.length},authority:{legalTextAuthorityCount:0,currentLawAuthorityCount:0,doctrine:'Само метаподатоци за идентитет на изданието; не правен текст.'},source:{publisher:s.source,classification:'PRIMARY_OFFICIAL_METADATA',publicLinkExposed:false,auditProvenanceRetainedInternally:true}};
}
export function snapshotExact(needles,limit=8){
 const data=snapshotIndex({issueNumber:needles.issueNumber||'',issueDate:needles.issueDate||'',queryYear:needles.year||'',limit});
 return data.entries.map(x=>({...x,dataset_id:s.datasetId,resource_id:s.resourceId,dataset_url:s.datasetUrl,resource_url:s.resourceUrl,snapshot_sha256:s.sourceSha256}));
}
