import { snapshotExact } from "../assets/gazette-snapshot-lookup.mjs";
import { enforceCanonicalContextProvenance } from "./canonical-provenance-gate.js";

export const GAZETTE_OPEN_DATA_DATASET_URL="https://data.gov.mk/dataset/n3dahnja-ha-cjiyx6eh-bechnk-do-2017";
export const GAZETTE_OPEN_DATA_RESOURCE_URL="https://data.gov.mk/dataset/05342c32-f4a6-49c3-b8fa-5a555a6df6ff/resource/9a039791-1abb-411f-bc04-bf136776a83a/download/izdanija-sluzben-vesnik-do-2017.xlsx";
export const GAZETTE_OPEN_DATA_SHA256="4d111eb03ed0b8e877d151e030bf38096831cedc7a26f4a09121d9e6dfac5a18";
const MAX_RESULTS=8;

function norm(v){
  return String(v??"").normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
}

export function extractGazetteIssueNeedles(q){
  const raw=norm(q);
  const explicitSignal=/(службен(?:иот|и)?\s+(?:весник(?:от)?|веслник(?:от)?|лист(?:от)?)|сл\.?\s*(?:весник|веслник|лист)|газет|official\s+gazette)/u.test(raw);
  const isoDate=raw.match(/\b((?:19|20)[0-9]{2}-[01][0-9]-[0-3][0-9])\b/u);
  const mkDate=raw.match(/\b([0-3]?[0-9])[.\/-]([01]?[0-9])[.\/-]((?:19|20)[0-9]{2})\b/u);
  // A slash-separated calendar date must never be interpreted as issue/month + year.
  const pairInput=mkDate ? raw.replace(mkDate[0]," ") : raw;
  const pair=pairInput.match(/(?:бр\.?|број\.?)?\s*([0-9]{1,4})\s*\/\s*((?:19|20)[0-9]{2})/u);
  const labeledIssue=raw.match(/(?:бр\.?|број\.?)\s*([0-9]{1,4})\b/u);
  const labeledYear=raw.match(/\b((?:19|20)[0-9]{2})\s*(?:г\.?|год(?:ина)?(?:та)?)(?!\p{L})/u);
  let issueDate=isoDate?.[1]||null;
  if(!issueDate && mkDate){
    issueDate=mkDate[3]+"-"+String(mkDate[2]).padStart(2,"0")+"-"+String(mkDate[1]).padStart(2,"0");
  }
  return {
    issueNumber:pair?.[1]||labeledIssue?.[1]||null,
    year:pair?.[2]||mkDate?.[3]||(isoDate?.[1]?.slice(0,4)||null)||labeledYear?.[1]||null,
    issueDate,
    explicitSignal,
    usable:Boolean(pair || isoDate || mkDate || (explicitSignal && labeledIssue))
  };
}

// Only exact historical issue identifiers or explicit Gazette requests enter this
// no-model lane. Do not capture arbitrary case numbers, free-form dates or ZPP.
export function isDirectGazetteLookup(q, needles=extractGazetteIssueNeedles(q)){
  const y=Number(needles.year||0);
  const bare=/^\s*[0-9]{1,4}\s*\/\s*(?:19|20)[0-9]{2}\s*$/u.test(String(q||""));
  return needles.usable===true && ((needles.explicitSignal===true && y>=1944 && y<=2025) || (bare && y>=1944 && y<=2017));
}

export function gazetteIssueCardUrl(row){
  const params=new URLSearchParams({q:String(row.issue_number)+"/"+String(row.year),date:String(row.issue_date),type:String(row.publication_type)});
  return "https://aiadvokat16.mk/sluzben-vesnik/?"+params.toString()+"#official-issue-index";
}

// Only a separately reviewed exact issue binding may expose a direct PDF URL.
// The open-data row itself never supplies a PDF, title of act or legal authority.
export async function findGazetteBoundDocument(env,row){
  try{
    const res=await env.DB.prepare(`SELECT source_url,source_sha256,page_count
      FROM gazette_issues WHERE year=? AND issue_number=? AND issue_date=?
      AND (publication_name_historical=? OR publication_name=?)
      AND source_access_class='official_public' AND human_review_status='approved'`).bind(Number(row.year),String(row.issue_number),String(row.issue_date),String(row.publication_type),String(row.publication_type)).all();
    const unique=new Map();
    for(const item of res.results||[]){
      if(!/^[0-9a-f]{64}$/i.test(String(item.source_sha256||"")))continue;
      let url;try{url=new URL(item.source_url);}catch{continue;}
      if(url.protocol!=="https:" || url.username || url.password || url.port || !["slvesnik.com.mk","www.slvesnik.com.mk","ldbis.pravda.gov.mk"].includes(url.hostname) || !/\.pdf$/i.test(url.pathname)) continue;
      const key=url.href+"|"+item.source_sha256.toLowerCase();
      unique.set(key,{url:url.href,sha256:item.source_sha256.toLowerCase(),pageCount:Number(item.page_count)||null});
    }
    if(unique.size!==1)return {state:unique.size>1?"ambiguous":"not_bound",document:null};
    return {state:"approved_public_source_bound",document:[...unique.values()][0]};
  }catch{return {state:"unavailable",document:null};}
}

export function scoreGazetteIssueMetadata(row,q){
  const needles=extractGazetteIssueNeedles(q);
  let score=0;
  if(needles.issueNumber && String(row.issue_number)===needles.issueNumber) score+=700;
  if(needles.year && String(row.year)===needles.year) score+=500;
  if(needles.issueDate && String(row.issue_date)===needles.issueDate) score+=1000;
  if(needles.explicitSignal) score+=50;
  const query=norm(q);
  const hay=norm([row.publication_type,row.issue_number,row.issue_date,row.year].join(" "));
  for(const token of [...new Set(query.split(/[^\p{L}\p{N}-]+/u).filter(x=>x.length>=3).slice(0,18))]){
    if(hay.includes(token)) score+=4;
  }
  return score;
}

export async function findGazetteIssueMetadata(env,q,{limit=6}={}){
  const take=Math.max(1,Math.min(MAX_RESULTS,Number(limit)||6));
  const n=extractGazetteIssueNeedles(q);
  if(!n.usable) return {state:"no_match",issues:[]};
  try{
    const where=[];
    const binds=[];
    if(n.issueNumber){where.push("issue_number=?");binds.push(n.issueNumber);}
    if(n.year){where.push("year=?");binds.push(Number(n.year));}
    if(n.issueDate){where.push("issue_date=?");binds.push(n.issueDate);}
    if(!where.length) return {state:"no_match",issues:[]};
    const sql=`SELECT publication_type,issue_number,issue_date,year,source_row_first,source_occurrences,
                      source_authority,dataset_id,resource_id,dataset_url,resource_url,snapshot_sha256,
                      source_class,human_review_status,runtime_eligible,legal_text_authority,current_law_authority
                 FROM gazette_issue_metadata
                WHERE ${where.join(" AND ")}
                ORDER BY issue_date DESC,publication_type
                LIMIT 40`;
    const res=await env.DB.prepare(sql).bind(...binds).all();
    const ranked=(res.results||[])
      .map(row=>({row,score:scoreGazetteIssueMetadata(row,q)}))
      .filter(x=>x.score>0)
      .sort((a,b)=>b.score-a.score || String(b.row.issue_date).localeCompare(String(a.row.issue_date)))
      .slice(0,take);
    if(ranked.length)return {state:"matched",sourceLayer:"cloudflare_d1",issues:ranked.map(x=>({...x.row,relevance_score:x.score}))};
    const historic=snapshotExact(n,take);
    return {state:historic.length?"matched":"no_match",sourceLayer:"verified_cc0_snapshot",issues:historic};
  }catch(error){
    const historic=snapshotExact(n,take);
    return {state:historic.length?"matched":"no_match",sourceLayer:"verified_cc0_snapshot",issues:historic};
  }
}

function gazetteReviewLabel(value){
  const raw=String(value||"").trim().toLowerCase();
  if(raw==="approved") return "ОДОБРЕНО (approved)";
  if(raw==="reviewed") return "ПРЕГЛЕДАНО (reviewed)";
  if(raw==="pending") return "ЧЕКА ПРОВЕРКА (pending)";
  return raw ? raw : "НЕПОЗНАТО";
}

function gazetteBoolLabel(value){
  return Number(value)===1 ? "ДА" : "НЕ";
}

function gazetteDisplayDate(value){
  const raw=String(value||"").trim();
  const m=raw.match(/^((?:19|20)\d{2})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

export function formatGazetteIssueMetadataAnswer(issues){
  const rows=Array.isArray(issues)?issues.filter(Boolean):[];
  if(!rows.length) return "Нема канонски metadata запис за бараното издание.";

  const lines=["Метаподатоци од официјалниот индекс на изданија на „Службен весник“:"];
  rows.forEach((i,index)=>{
    if(rows.length>1) lines.push("",`Запис ${index+1}`);
    const iso=String(i.issue_date||"").trim();
    const displayDate=gazetteDisplayDate(iso);
    lines.push(
      `• Вид на издание: ${String(i.publication_type||"Службен весник")}`,
      `• Број на издание: ${String(i.issue_number||"—")}/${String(i.year||"—")}`,
      `• Датум на издание: ${displayDate||"—"}${displayDate&&iso&&displayDate!==iso?` (${iso})`:""}`,
      `• Година: ${String(i.year||"—")}`,
      `• Издавач / изворен орган: ${String(i.source_authority||"ЈП „Службен весник на РСМ“")}`,
      `• Класа на извор: ${String(i.source_class||"primary_official_metadata")}`,
      `• Статус на човечка проверка: ${gazetteReviewLabel(i.human_review_status)}`,
      "• Детерминистички metadata lookup: ДА",
      `• Промовиран во општ AI/corpus runtime: ${gazetteBoolLabel(i.runtime_eligible)}`,
      `• Појавувања во изворниот snapshot: ${Number(i.source_occurrences||1)}`,
      `• Прв изворен ред во snapshot: ${String(i.source_row_first??"—")}`,
      `• Авторитет за текст на акт/член: ${gazetteBoolLabel(i.legal_text_authority)}`,
      `• Авторитет за тековно важечко право: ${gazetteBoolLabel(i.current_law_authority)}`
    );
  });

  const first=rows[0];
  lines.push(
    "",
    "Доказно потекло:",
    `• Dataset ID: ${String(first.dataset_id||"—")}`,
    `• Resource ID: ${String(first.resource_id||"—")}`,
    `• Dataset каталог: ${String(first.dataset_url||GAZETTE_OPEN_DATA_DATASET_URL)}`,
    `• Snapshot SHA-256: ${String(first.snapshot_sha256||GAZETTE_OPEN_DATA_SHA256)}`,
    "",
    "Правна граница:",
    "• Овој запис е PRIMARY OFFICIAL METADATA: го потврдува идентитетот на изданието, бројот, датумот и типот.",
    "• Не го докажува текстот на конкретен акт или член, датумот на стапување во сила, ниту тековната важност на право.",
    "• Ако ви треба содржината на овој број (кои акти се објавени), мора да се врзе официјалниот full-text извор; metadata индексот не смее да ја измислува."
  );
  return lines.join("\n");
}

export function gazetteIssueMetadataToContext(bundle){
  if(!bundle || bundle.state!=="matched") return [];
  const raw=bundle.issues.map(i=>({
    source:"ЈП Службен весник на РСМ · data.gov.mk issue metadata",
    locator:`${i.publication_type} · бр. ${i.issue_number}/${i.year} · ${i.issue_date}`,
    version:"official-issue-metadata-only",
    provenance:{
      kind:"gazette_issue",
      sourceIdentity:"ЈП Службен весник на РСМ · data.gov.mk",
      authorityClass:"primary_official_metadata",
      locator:`${i.publication_type} · бр. ${i.issue_number}/${i.year} · ${i.issue_date}`,
      releaseRole:"source_registry",
      legalAuthority:false,
      humanReviewStatus:String(i.human_review_status||"reviewed"),
      publicationName:String(i.publication_type||""),
      issueNumber:`${i.issue_number}/${i.year}`,
      issueDate:String(i.issue_date||""),
      sourceUrl:String(i.resource_url||GAZETTE_OPEN_DATA_RESOURCE_URL),
      sourceSha256:String(i.snapshot_sha256||GAZETTE_OPEN_DATA_SHA256),
      currentLawClaim:false
    },
    text:[
      "OFFICIAL_ISSUE_METADATA_ONLY=true",
      "LEGAL_TEXT_AUTHORITY=false",
      "CURRENT_LAW_AUTHORITY=false",
      "The record proves only the issue identity/date/publication type represented in the official data.gov.mk dataset.",
      `PUBLICATION_TYPE=${i.publication_type}`,
      `ISSUE=${i.issue_number}/${i.year}`,
      `ISSUE_DATE=${i.issue_date}`,
      `SOURCE_DATASET=${i.dataset_url||GAZETTE_OPEN_DATA_DATASET_URL}`,
      "Do not infer the contents of the issue, an act, an article, effective date or current-law status from this metadata record."
    ].join("\n")
  }));
  return enforceCanonicalContextProvenance(raw).context;
}
