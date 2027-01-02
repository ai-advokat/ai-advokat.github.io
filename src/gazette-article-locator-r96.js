// R96 deterministic heading navigation only. No legal text, no provider or D1.
import {GAZETTE_INTAKE_R89 as basis} from "./gazette-source-intake-r89.js";
const origin="https://aiadvokat16.mk";
const prefix="(?:локација(?:\\s+на)?|(?:source\\s+)?locator|locate)";
const article="(?:член|чл\\.?|article)\\s+([1-9]\\d{0,3})";
const act="(?:акт|act)\\s+([1-9]\\d{0,5})";
const issue="(?:\\s+(?:(?:во|издание|issue|in)\\s+)?([1-9]\\d{0,3})\\s*\\/\\s*((?:19|20)\\d{2}))?";
const patterns=[
 new RegExp("^"+prefix+"\\s+"+article+"(?:\\s+"+act+")?"+issue+"[?.]?$","iu"),
 new RegExp("^"+prefix+"\\s+"+act+"\\s+"+article+issue+"[?.]?$","iu"),
];
export function parseArticleLocatorRequest(query){
 const q=String(query??"").normalize("NFKC").trim().replace(/\s+/gu," ");
 if(q.length>160)return null;
 let m=q.match(patterns[0]),articleNumber,actNumber,issueNumber,year;
 if(m){[,articleNumber,actNumber,issueNumber,year]=m;}
 else if((m=q.match(patterns[1]))){[,actNumber,articleNumber,issueNumber,year]=m;}
 else return null;
 return {article:Number(articleNumber),act:actNumber?Number(actNumber):null,issue:issueNumber?issueNumber+"/"+year:null,language:/^(?:source\s+)?(?:locator|locate)/iu.test(q)?"en":"mk"};
}
export function resolveArticleLocator(needle){
 if(!needle||!Number.isSafeInteger(needle.article)||needle.article<1)return {status:"not_found",candidates:[]};
 const candidates=[];
 for(const a of basis.acts){
  if(needle.act!==null&&needle.act!==a.act||needle.issue!==null&&needle.issue!==a.issue)continue;
  const loc=a.article_locators.find(x=>x.article===needle.article);
  const d=basis.documents.find(x=>x.issue===a.issue);
  if(!loc||!d||d.copy_restricted||!d.original_received||d.current_law_eligible!==false||!a.sequence_verified)continue;
  const source_id="sv-"+d.issue.replace("/","-")+"-"+d.sha256.slice(0,16);
  const act_id=source_id+"-act-"+a.act;
  const params=new URLSearchParams({act:act_id,article:String(loc.article)});
  candidates.push({act_id,source_id,publication_act_number:a.act,title:a.title,issue:d.issue,issue_date:d.identity.issue_date,publication_type:d.identity.publication_type,article:loc.article,pdf_page:loc.pdf_page,column:loc.column,source_sha256:d.sha256,locator_kind:"article_heading",source_status:"operator_supplied_original_heading_location_verified",evidence_card_url:origin+"/consolidator/?"+params.toString()+"#r91SourceBridge",official_pdf_url:null,local_pdf_verified:false,legal_text_authority:false,current_law_authority:false,case_specific_applicability_verified:false,human_gate_required:true,publishable:false});
 }
 return {status:candidates.length===0?"not_found":candidates.length===1?"matched":"ambiguous",candidates};
}
export function formatArticleLocator(result,needle,english=false){
 const {status,candidates}=result;
 const lines=english?["Source heading location (review only)."]:["Изворна локација на насловот на членот (само за проверка)."];
 if(status==="not_found")lines.push(english?"No exact location in the three scoped acts. This does not establish that the article does not exist.":"Нема точна локација во трите проверени акти. Тоа не докажува дека членот не постои.");
 if(status==="ambiguous")lines.push(english?"Several acts have this article number. Select the exact act; the issue number alone may be ambiguous.":"Повеќе акти го имаат овој број на член. Изберете точен акт; и бројот на издание може да биде двосмислен.");
 for(const x of candidates)lines.push(english? `• ${x.title} · issue ${x.issue} · act ${x.publication_act_number} · article ${x.article} · PDF page ${x.pdf_page}, column ${x.column}.`:`• ${x.title} · Службен весник ${x.issue} · акт ${x.publication_act_number} · член ${x.article} · PDF стр. ${x.pdf_page}, колона ${x.column}.`);
 lines.push(english?"Open the evidence card and verify the corresponding local PDF and extraction. No public PDF link, article text, current-law or case-specific determination is certified.":"Отворете ја доказната картичка и проверете ги точниот локален PDF и работниот JSON. Не се потврдени јавна PDF врска, текст на членот, важечко право или примена во конкретен предмет.");
 return lines.join("\n");
}
// These two records are distinct from official historical CC0 coverage.
// Candidate URL remains in the discovery ledger; it is not a bound public PDF.
const supplemental=[
 {issue:"266/2025",issue_date:"2025-12-29",source_status:"official_cover_preview_only",original_received:false,pdf_pages:null,native_readable_pages:null,source_sha256:null},
 {issue:"270/2025",issue_date:"2025-12-31",source_status:"operator_supplied_pdf_cover_matched_pending_completeness",original_received:true,pdf_pages:64,native_readable_pages:64,source_sha256:"4766da0172a4422bd0cb51e2f490108f384b0bf78ae4cab3e25086cd37bd0a85"}
];
export function lookup2025Candidate(query){
 const q=String(query??"").normalize("NFKC").trim().replace(/\s+/gu," ");
 const m=q.match(/^(?:(?:службен(?:иот)?\s+весник(?:\s+на\s+рсм)?\s+|official\s+gazette\s+)?(?:бр\.?\s*|број\s*|no\.?\s*)?)(266|270)\s*\/\s*2025[?.]?$/iu);
 if(!m)return null;
 const x=supplemental.find(x=>x.issue===m[1]+"/2025");
 return {...x,publication_type:"СЛУЖБЕН ВЕСНИК НА РСМ",public_pdf_url:null,pdf_complete_verified:false,legal_text_authority:false,current_law_authority:false,runtime_eligible:false,human_gate_required:true,publishable:false};
}
export function format2025Candidate(x,english=false){
 if(english)return `Official Gazette ${x.issue}, ${x.issue_date}. ${x.original_received?"Operator-supplied PDF with matched cover: 64/64 native text pages.":"Official cover preview only; PDF not received."} Complete original, public PDF binding, article text and current legal applicability remain unverified. HUMAN GATE.`;
 return `Службен весник ${x.issue}, ${x.issue_date}. ${x.original_received?"Доставен PDF со совпадната корица: 64/64 страници со нативен текст.":"Само официјален преглед на корицата; PDF не е доставен."} Комплетноста на оригиналот, јавната PDF врска, текстот на актовите и правната примена не се потврдени. HUMAN GATE.`;
}
