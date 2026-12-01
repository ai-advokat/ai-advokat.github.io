import { DETENTION_PROCEDURAL_TERMINOLOGY_EVIDENCE, isDetentionContext } from "./detention-procedural-terminology.js";
import { caseDraftAct, isDirectAppealResponseRequest, checkCaseDraftAct } from "./case-draft-act.js";

// Final user-facing response quality helpers.
// Deterministic postflight only: no source expansion, no new legal reasoning.

const FORMAL_DOCUMENT_TERM_RE=/(?:судск(?:а|о)\s+наплат|опомена|opomena|ту[жѓ]б|жалб|приговор|поднесок|поднес|барање|договор|полномош|правно\s+мислење|tuzb|zalb|prigovor|podnes|baranje|dogovor|polnomos)/iu;
const FORMAL_DRAFT_ACTION_RE=/(?:изработи|изработете|подготви|подгответе|направи|направете|напиши|напишете|состави|составете|изготви|изгответе|izraboti|podgotvi|napravi|napishi|sostavi|izgotvi|сакам\s+да\s+ми\s+(?:изработиш|подготвиш|направиш|напишеш|составиш|изготвиш)|би\s+сакал(?:а)?\s+да\s+ми\s+(?:изработиш|подготвиш|направиш|напишеш|составиш|изготвиш))/iu;
const PRIMARY_FORMAL_DRAFT_RE=/(?:^|[.!?]\s+)(?:те\s+молам\s+)?(?:изработи|изработете|подготви|подгответе|направи|направете|напиши|напишете|состави|составете|изготви|изгответе|izraboti|podgotvi|napravi|napishi|sostavi|izgotvi)\s+(?:ми\s+|mi\s+)?(?:(?:целос(?:ен|на)|работ(?:ен|на)|пример(?:ен|на)|формал(?:ен|на)|celosen|celosna|raboten|rabotna|primeren|primerna|formalen|formalna)\s+){0,2}(?:судск(?:а|о)\s+наплат|опомена|ту[жѓ]б|жалб|приговор|поднесок|барање|договор|полномош|правно\s+мислење|sudska\s+naplat|opomena|tuzb|zalb|prigovor|podnes|baranje|dogovor|polnomos)/iu;
const FACT_PREAMBLE_FORMAL_DRAFT_RE=/^\s*факти\s*:[\s\S]{0,1200}(?:подготви|изработи|направи|напиши|состави|изготви)\s+(?:ми\s+)?(?:работен\s+нацрт\s+за\s+судск(?:а|о)\s+наплат|(?:целос(?:ен|на)|работ(?:ен|на)|пример(?:ен|на)|формал(?:ен|на)\s+){0,2}(?:опомена|ту[жѓ]б|жалб|приговор|поднесок|барање|договор|полномош|правно\s+мислење))/iu;
const POLITE_FORMAL_DRAFT_RE=/(?:можеш|може|би\s+можел|би\s+сакал(?:а)?|сакам)[\s\S]{0,120}(?:ту[жѓ]б|жалб|приговор|поднесок|барање|договор|полномош|правно\s+мислење)[\s\S]{0,120}(?:изработ|подготв|направ|напиш|состав|изготв)|(?:ту[жѓ]б|жалб|приговор|поднесок|барање|договор|полномош|правно\s+мислење)[\s\S]{0,120}(?:можеш|може)[\s\S]{0,120}(?:изработ|подготв|направ|напиш|состав|изготв)/iu;
const ANALYTICAL_TASK_RE=/(?:анализирај|разграничи|испитај|објасни|процени|утврди|провери|аргументи\s+за\s+двете|двостран(?:а|о)\s+анализ|матрица\s+на\s+доказ|условни\s+исход|процесна\s+стратег|правно\s+образложение)/iu;
const ANALYTICAL_SUBDRAFT_RE=/(?:краток\s+)?нацрт\s+(?:на|за)\s+(?:аргументациј|аргумент|образложени|клучн(?:ите)?\s+барањ|издвојување|оспорување|професионален\s+одговор)|структура\s+на\s+жалб/iu;
const STRUCTURED_FACTS_FORMAL_REQUEST_RE=/^\s*факти\s*:[\s\S]{0,2400}(?:^|\n)\s*барам\s*:[\s\S]{0,900}(?:формал(?:но|ен|на)?\s+(?:и\s+правно\s+)?соодветн(?:а|о|и)?\s+)?(?:опомена(?:\s+пред\s+(?:поведување\s+)?тужб[аеи]?)?|ту[жѓ]ба|жалба|приговор|поднесок|барање|договор|полномошно|правно\s+мислење)/iu;

const CRIMINAL_EVENT_DRAFT_RE=/(?:кражб|разбојништ|измам|фалсифик|напад|закан|насил|убиств|поткуп|проневер|кривичн(?:о|а)\s+дел)/iu;
const CIVIL_REMEDY_DRAFT_RE=/(?:надомест|штет|исплат|враќањ|сопственост|долг|побарувањ|неосновано\s+збогатување)/iu;

export function hasProceduralInstrumentMismatch(userText){
  const text=String(userText||"").normalize("NFKC");
  const lawsuitRequested=/(?:ту[жѓ]б|tuzb)/iu.test(text);
  return lawsuitRequested
    && CRIMINAL_EVENT_DRAFT_RE.test(text)
    && !CIVIL_REMEDY_DRAFT_RE.test(text);
}

// An explicitly unbound article number is a clarification task, not a model
// generation task. Source identity is mandatory before stating legal content.
export function isExplicitAmbiguousArticleRequest(userText){
  const text=String(userText||"").normalize("NFKC");
  return /(?:член|чл\.)\s*\d+/iu.test(text)
    && /(?:ако\s+не\s+е\s+јасно\s+од\s+кој\s+закон|не\s+избирај\s+закон\s+самостојно)/iu.test(text);
}

export function isFormalLegalDraftRequest(userText){
  const text=String(userText||"").normalize("NFKC").trim();
  if(!text) return false;

  // A bare instrument name is still a legitimate direct drafting request.
  if(/^\s*(?:опомена|ту[жѓ]ба|жалба|приговор|поднесок|барање|договор|полномошно|правно\s+мислење|opomena|tuzba|zalba|prigovor|podnesok|baranje|dogovor|polnomosno)\s*[.!?]?\s*$/iu.test(text)) return true;

  // Analysis prompts often mention lawsuits, objections and contracts as facts,
  // or request a small drafting fragment inside a broader analytical answer.
  // Those must remain ANALYSIS, not collapse into a full-document scaffold.
  const analyticalTask=ANALYTICAL_TASK_RE.test(text);
  const analyticalSubdraft=ANALYTICAL_SUBDRAFT_RE.test(text);
  if(analyticalTask && analyticalSubdraft) return false;
  if(isDirectAppealResponseRequest(text)) return true;

  // Structured professional intake may express the drafting mandate under
  // a dedicated "Барам:" section instead of using an imperative verb.
  // Keep this narrow so analytical prompts that merely mention instruments
  // are not promoted into full-document drafting.
  if(STRUCTURED_FACTS_FORMAL_REQUEST_RE.test(text) && !analyticalSubdraft) return true;

  if(PRIMARY_FORMAL_DRAFT_RE.test(text)) return true;
  if(FACT_PREAMBLE_FORMAL_DRAFT_RE.test(text) && !analyticalTask) return true;
  if(POLITE_FORMAL_DRAFT_RE.test(text) && !analyticalTask) return true;

  // Never classify a legal concept merely because the noun is also a document
  // type (e.g. "Објасни ми што е договор").
  if(ANALYTICAL_TASK_RE.test(text)) return false;

  // Conservative final fallback: creation verb + formal instrument, but only
  // when the request is not framed as an analytical task.
  return FORMAL_DRAFT_ACTION_RE.test(text) && FORMAL_DOCUMENT_TERM_RE.test(text);
}

const FICTIONAL_DATA_REQUEST_RE=/(?:измислен(?:и|а|о|ите)?|фиктивн(?:и|а|о|ите)?|пример(?:ен|на|но)?\s+(?:со|со\s+целосно)\s+измислен)/iu;
const PUBLIC_FALSE_INFORMATION_RE=/(?:лажн(?:и|а|о|ите)?\s+(?:информац|тврдењ)|невистинит(?:и|а|о|ите)?\s+(?:информац|тврдењ)|клевет|навред|дезинформац|лиферувањ|изнесувањ|ширењ|пласирањ|објавувањ)/iu;
const PUBLIC_CONTEXT_RE=/(?:јавност|јавно|јавен|јавна|медиум|портал|социјалн(?:а|и)?\s+мреж|фејсбук|facebook|instagram|инстаграм|телевизи|радио|веб[-\s]?страниц)/iu;

export function isFictionalPublicFalseInformationLawsuitRequest(userText){
  const text=String(userText||"").normalize("NFKC");
  return isFormalLegalDraftRequest(text)
    && /(?:ту[жѓ]б|tuzb)/iu.test(text)
    && FICTIONAL_DATA_REQUEST_RE.test(text)
    && PUBLIC_FALSE_INFORMATION_RE.test(text)
    && PUBLIC_CONTEXT_RE.test(text);
}

const FORMAL_DRAFT_RECOVERY_REQUEST_RE=/(?:изработи|подготви|направи|напиши|состави|работен\s+нацрт|судск(?:а|о)\s+наплат|ту[жѓ]б|жалб|приговор|опомена|поднесок|полномош|правно\s+мислење)/iu;

function normalisedMonetaryAmounts(text){
  return [...String(text||"").normalize("NFKC").matchAll(/\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?|\d{4,}/gu)]
    .map(match=>String(match[0]||"").replace(/\D/gu,""))
    .filter(Boolean);
}

export function shouldUseDeterministicFormalDraftRecovery(text,{userText=""}={}){
  const input=String(userText||"").normalize("NFKC");
  if(!isFormalLegalDraftRequest(input) || !FORMAL_DRAFT_RECOVERY_REQUEST_RE.test(input)) return false;

  const clean=cleanFormalDraftForExport(text);
  // A requested legal instrument that ends before a minimally usable structure
  // is complete is treated as an incomplete provider generation, not a valid draft.
  if(clean.length<500) return true;

  // User-supplied monetary facts are evidence, not optional prose. If a formal
  // draft silently loses such a fact, recover with the bounded deterministic
  // scaffold rather than release a materially incomplete work product.
  const suppliedAmounts=normalisedMonetaryAmounts(input);
  if(suppliedAmounts.length){
    const releasedAmounts=new Set(normalisedMonetaryAmounts(clean));
    if(suppliedAmounts.some(amount=>!releasedAmounts.has(amount))) return true;
  }
  return false;
}

export function requestedFormalDraftHeading(userText,{draftType=null}={}){
  const selected=caseDraftAct(draftType);
  if(selected) return selected.heading;
  if(isDirectAppealResponseRequest(userText)) return caseDraftAct("response").heading;
  const text=String(userText||"").normalize("NFKC").toLocaleLowerCase("mk");
  const candidates=[
    [/(?:опомена|opomena)(?:\s+пред\s+(?:поведување\s+)?(?:тужб|tuzb))?/u,"ОПОМЕНА ПРЕД ПОВЕДУВАЊЕ СУДСКА ПОСТАПКА"],
    [/(?:ту[жѓ]б|tuzb)/u,hasProceduralInstrumentMismatch(text)
      ? "РАБОТЕН НАЦРТ · ПРОЦЕСЕН ИНСТРУМЕНТ ЗА ПРОВЕРКА"
      : "ТУЖБА"],
    [/(?:жалб|zalb)/u,"ЖАЛБА"],
    [/(?:приговор|prigovor)/u,"ПРИГОВОР"],
    [/(?:поднесок|поднес|podnes)/u,"ПОДНЕСОК"],
    [/(?:барање|baranje)/u,"БАРАЊЕ"],
    [/(?:полномош|polnomos)/u,"ПОЛНОМОШНО"],
    [/правно\s+мислење/u,"ПРАВНО МИСЛЕЊЕ"],
    [/(?:судск(?:а|о)\s+наплат|наплат[аеи]\s+(?:на\s+)?(?:долг|побарувањ))/u,"РАБОТЕН НАЦРТ ЗА СУДСКА НАПЛАТА"],
    [/(?:договор|dogovor)/u,"ДОГОВОР"]
  ];
  for(const [pattern,label] of candidates){
    if(pattern.test(text)) return label;
  }
  return null;
}

export function ensureRequestedFormalDraftHeading(text,{userText="",draftType=null}={}){
  const clean=String(text||"").trim();
  const heading=requestedFormalDraftHeading(userText,{draftType});
  if(!heading || !clean) return clean;
  const type=heading===caseDraftAct("response").heading?"response":heading===caseDraftAct("appeal").heading?"appeal":null;
  if(type){
    const checked=checkCaseDraftAct(clean,type,{addMissing:true});
    if(checked.ok) return checked.text;
    // Preserve contradictory provider text. The CasePilot route rejects it.
    // In general chat explicitly mark it as not a verified instrument.
    const notice="ВИДОТ НА АКТОТ НЕ Е ПОТВРДЕН — ПОТРЕБНА Е АДВОКАТСКА ПРОВЕРКА";
    return caseDraftAct(draftType) || clean.startsWith(notice) ? clean : notice+"\n\n"+clean;
  }
  const firstLine=clean.split(/\n+/u).find(line=>String(line||"").trim())?.trim()||"";
  if(firstLine.toLocaleUpperCase("mk").startsWith(heading)) return clean;
  return heading+"\n\n"+clean;
}

function markdownTableRowToText(line){
  const cells=String(line||"").trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim()).filter(Boolean);
  if(!cells.length) return "";
  if(cells.length===1) return cells[0];
  if(cells.length===2) return cells[0]+": "+cells[1];
  return cells.join(" — ");
}

export function cleanFormalDraftForExport(text){
  const lines=String(text||"").normalize("NFKC").replace(/\r\n?/g,"\n").split("\n");
  const out=[];
  for(let line of lines){
    if(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) continue;
    if(/^\s*\|?\s*:?-{3,}:?(?:\s*\|\s*:?-{3,}:?)+\s*\|?\s*$/.test(line)) continue;
    if(/^\s*\|.*\|\s*$/.test(line)) line=markdownTableRowToText(line);
    line=line
      .replace(/^\s{0,3}#{1,6}\s*/,"")
      .replace(/^\s*>\s?/,"")
      .replace(/\*\*/g,"")
      .replace(/__/g,"")
      .replace(/[ \t]+$/g,"");
    out.push(line);
  }
  let clean=out.join("\n").replace(/\n{3,}/g,"\n\n").trim();

  // Deterministic cleanup for malformed drafting artefacts observed in live
  // Macedonian legal generations. These are language/style repairs only and do
  // not add legal authority, facts, deadlines or jurisdiction.
  clean=clean
    .replace(/Развој на бракот/gu,"Развод на бракот")
    .replace(/развије/giu,"разведе")
    .replace(/страстно сотварување/giu,"брачна заедница")
    .replace(/зајавка/giu,match=>/^[А-ШЃЅЈЉЊЌЏ]/u.test(match)?"Барање":"барање")
    .replace(/далечински подносител/giu,match=>/^[А-ШЃЅЈЉЊЌЏ]/u.test(match)?"Подносител":"подносител")
    .replace(/да погоди долгот/giu,"да го намири долгот")
    .replace(/погоди долгот/giu,"го намири долгот");

  // Collapse immediately repeated boilerplate paragraphs without changing
  // substantive non-adjacent legal text.
  const paragraphs=clean.split(/\n{2,}/u);
  const deduped=[];
  for(const paragraph of paragraphs){
    const current=String(paragraph||"").trim();
    if(!current) continue;
    const previous=deduped.at(-1)||"";
    if(current===previous) continue;
    deduped.push(current);
  }
  return deduped.join("\n\n").trim();
}

// R33: independent last-mile check for source-free, stand-alone concept answers.
// A numbered statute reference is not authority by itself. Never silently
// remove only the number and leave an unsupported rule looking verified.
export function assessSourceFreeConceptArticleClaims(text,{userText=""}={}){
  const q=String(userText||"").normalize("NFKC").trim();
  const concept=/^(?:што\s+е|што\s+значи|објасни(?:\s+ми)?|дефинирај|која\s+е\s+разликата|каква\s+е\s+разликата)(?=\s|$)/iu.test(q)
    && /(?:правн|кривичн|парничн|управн|суд|жалб|тужб|презумпц|закон|договор|обвин|притвор|доказ|наслед|застар)/iu.test(q)
    && !isFormalLegalDraftRequest(q);
  const refs=value=>[...String(value||"").normalize("NFKC").matchAll(/(?<![\p{L}\p{N}_])(?:член(?:от|ови(?:те)?)?|чл\.)\s*\d+(?:[-–]?[а-яА-Я])?(?![\p{L}\p{N}_])/giu)].map(m=>m[0]);
  // Article-specific questions belong to the existing source/version gate.
  if(!concept || refs(q).length) return {ok:true,applicable:false,unsupported:[]};
  const unsupported=[...new Set(refs(text))];
  return {ok:unsupported.length===0,applicable:true,unsupported};
}

// R35: bounded, provider-independent precision screen, not legal verification.
// A number is not evidence of an applicable statute or procedural deadline.
export const SOURCE_FREE_CONCEPT_REVIEW_VERSION="R35_SOURCE_FREE_CONCEPT_PRECISION_V1";
export function assessSourceFreeConceptPrecision(text,{userText=""}={}){
  const articles=assessSourceFreeConceptArticleClaims(text,{userText});
  if(!articles.applicable) return null;
  const answer=String(text||"").normalize("NFKC");
  const deadlines=[...answer.matchAll(/(?:рок(?:от|ови(?:те)?)?\s*(?:е|изнесува|од|до|трае|за\s+поднесување\s+е)?\s*|најдоцна\s+(?:во|за)\s+|(?:жалбата|тужбата|приговорот|барањето)\s+се\s+поднесува\s+во\s+)(?:\*{1,2})?\d+\s*(?:\*{1,2})?\s*(?:работни\s+|календарски\s+)?(?:дена|ден(?:ови)?|часа|часови|месеци?|години)(?![\p{L}\p{N}_])/giu)];
  const error=articles.unsupported.length?"source_free_concept_article_unverified":deadlines.length?"source_free_concept_deadline_unverified":null;
  return Object.freeze({
    version:SOURCE_FREE_CONCEPT_REVIEW_VERSION,
    scope:"standalone_source_free_legal_concept",
    state:error?"BLOCKED_UNSUPPORTED_PRECISION":"INFORMATIONAL_UNVERIFIED",
    error,
    articleReferenceCount:articles.unsupported.length,
    numericDeadlineCount:deadlines.length,
    currentLawVerified:false,
    semanticLegalVerification:"NOT_PERFORMED",
    humanReviewRequired:true
  });
}

function normaliseArticleRef(value){
  return String(value||"").normalize("NFKC").toLocaleLowerCase("mk").replace(/\s+/g," ").trim();
}

export function replaceUngroundedArticleReferences(text,{
  userText="",
  hasGovernedLegalContext=false,
  governedArticleNumbers=[]
}={}){
  const supplied=new Set(
    [...String(userText||"").matchAll(/(?:член|чл\.)\s*\d+[а-яА-Я-]*/giu)]
      .map(m=>normaliseArticleRef(m[0]))
  );
  const governed=new Set(
    (Array.isArray(governedArticleNumbers)?governedArticleNumbers:[])
      .map(value=>String(value||"").normalize("NFKC").trim())
      .filter(Boolean)
      .map(value=>normaliseArticleRef("член "+value))
  );
  return String(text||"").replace(/(?:член|чл\.)\s*\d+[а-яА-Я-]*/giu,match=>{
    const normalized=normaliseArticleRef(match);
    if(supplied.has(normalized) || governed.has(normalized)) return match;
    // Generic corpus presence is not sufficient authority for a concrete article
    // number. A generated article survives only when the exact number is grounded
    // in the user request or in the governed article allow-list.
    return "[правна основа — да се провери во важечки официјален извор]";
  });
}

export function applyProceduralInstrumentSafety(text,{userText=""}={}){
  let clean=String(text||"").trim();
  if(!hasProceduralInstrumentMismatch(userText) || !clean) return clean;

  const heading="РАБОТЕН НАЦРТ · ПРОЦЕСЕН ИНСТРУМЕНТ ЗА ПРОВЕРКА";
  const note="Забелешка: Барањето опишува можен кривично-правен настан. Не се претпоставува дека „тужба“ е точниот процесен инструмент; видот на поднесокот мора да се провери според важечкиот закон и конкретните факти.";

  clean=clean.replace(/^\s*ТУЖБА(?:[^\n]*)?\s*(?:\n+|$)/iu,"").trim();
  clean=clean.replace(/^\s*TUZBA(?:[^\n]*)?\s*(?:\n+|$)/iu,"").trim();

  if(clean.toLocaleUpperCase("mk").startsWith(heading)){
    return clean.includes(note) ? clean : heading+"\n\n"+note+"\n\n"+clean.slice(heading.length).trim();
  }
  return heading+"\n\n"+note+(clean?"\n\n"+clean:"");
}

export function deterministicProceduralInstrumentFallback({userText=""}={}){
  if(!hasProceduralInstrumentMismatch(userText)) return null;
  const heading="РАБОТЕН НАЦРТ · ПРОЦЕСЕН ИНСТРУМЕНТ ЗА ПРОВЕРКА";
  return [
    heading,
    "",
    "Забелешка: Барањето опишува можен кривично-правен настан. Не се претпоставува дека „тужба“ е точниот процесен инструмент. Пред поднесување, овластен правен професионалец треба да ги провери видот на поднесокот, надлежниот орган и важечката правна основа.",
    "",
    "РАБОТЕН ПРИМЕР СО ИЗМИСЛЕНИ ПОДАТОЦИ",
    "",
    "Подносител: [ИЗМИСЛЕНО ИМЕ И ПРЕЗИМЕ]",
    "Адреса: [ИЗМИСЛЕНА АДРЕСА]",
    "Контакт: [ИЗМИСЛЕН КОНТАКТ]",
    "Надлежен орган: [ДА СЕ УТВРДИ ПО ПРОФЕСИОНАЛНА ПРОВЕРКА]",
    "",
    "Предмет: Известување за настан и доставување фактички податоци",
    "",
    "Опис на настанот",
    "На [ИЗМИСЛЕН ДАТУМ], во [ИЗМИСЛЕНО МЕСТО], подносителот забележал дека велосипедот опишан подолу недостасува. Според работниот пример, велосипедот бил одземен без согласност на подносителот. Сторителот е [НЕПОЗНАТ / ИЗМИСЛЕНО ЛИЦЕ].",
    "",
    "Податоци за велосипедот",
    "Марка и модел: [ИЗМИСЛЕНИ ПОДАТОЦИ]",
    "Боја: [ИЗМИСЛЕНА БОЈА]",
    "Сериски број: [ИЗМИСЛЕН БРОЈ]",
    "Други особености: [ОПИС]",
    "",
    "Можни прилози и докази",
    "1. Фотографија од велосипедот.",
    "2. Документ или друг доказ за сопственост, ако постои.",
    "3. Снимка од видеонадзор, ако е законски достапна.",
    "4. Податоци за сведоци, ако постојат.",
    "",
    "Цел на работниот поднесок",
    "Надлежниот орган да го евидентира пријавениот настан и да постапи во рамките на своите законски надлежности, откако ќе се утврди точниот процесен инструмент.",
    "",
    "ЧОВЕЧКА ПРОВЕРКА",
    "Пред потпишување или поднесување мора да се проверат точниот вид на поднесокот, надлежноста, важечката правна основа, роковите и фактичките податоци. Овој текст е работен пример и не претставува конечен правен поднесок."
  ].join("\n");
}


export function deterministicFictionalPublicFalseInformationDraftFallback({userText=""}={}){
  const input=String(userText||"").normalize("NFKC");
  if(!isFictionalPublicFalseInformationLawsuitRequest(input)) return null;

  return [
    "ТУЖБА",
    "",
    "РАБОТЕН ПРИМЕР СО ЦЕЛОСНО ИЗМИСЛЕНИ ПОДАТОЦИ",
    "Сите имиња, датуми, настани и содржини во овој пример се измислени и служат само за подготовка на работен нацрт.",
    "",
    "Надлежен суд: [ДА СЕ УТВРДИ ПРЕД ПОДНЕСУВАЊЕ]",
    "",
    "Тужител: Александар Јованов",
    "Адреса: ул. „Пример“ бр. 10, Скопје",
    "",
    "Тужен: Марко Петров",
    "Адреса: ул. „Илустративна“ бр. 20, Скопје",
    "",
    "Предмет: Работен нацрт за судска заштита поради јавно објавени невистинити фактички тврдења",
    "",
    "Фактичка основа",
    "1. На 15 октомври 2026 година, тужениот на јавно достапен интернет-профил објавил тврдење дека тужителот присвоил средства што му биле доверени за заедничка активност.",
    "2. Во овој измислен пример, наведеното тврдење не е поткрепено со документ, одлука на надлежен орган или друг проверлив доказ.",
    "3. Објавата била достапна на поширок круг лица и била споделена од повеќе корисници.",
    "4. Тужителот тврди дека по објавата претрпел нарушување на угледот, вознемиреност и негативни реакции во професионалната и приватната средина.",
    "5. Пред поднесување мора одделно да се утврди кои од наведените искази се фактички тврдења, кои се вредносни судови и кои докази го потврдуваат нивното објавување, содржина и досег.",
    "",
    "Докази за проверка",
    "1. Снимки од екранот на спорната објава со датум, време и целосна веб-адреса, ако се законски прибавени.",
    "2. Архивирана копија или друг технички запис што ја потврдува содржината и времето на објавување.",
    "3. Сведоци што непосредно ја виделе објавата и можат да ја потврдат нејзината содржина.",
    "4. Документи или други докази што се релевантни за вистинитоста или невистинитоста на конкретните фактички тврдења.",
    "5. Докази за евентуална штета, само ако навистина постојат.",
    "",
    "Правна основа",
    "Точната правна квалификација, важечкиот закон, надлежноста, роковите и достапните видови судска заштита мора да се проверат во важечки официјални извори пред професионална употреба. Овој пример не наведува непроверен закон или конкретен член.",
    "",
    "Предлог за барања што треба да се формулираат по правна проверка",
    "1. Да се утврди точната природа на спорните јавно објавени искази и дали се исполнети условите за граѓанско-правна одговорност.",
    "2. Да се разгледа барање за повлекување, исправка или друго соодветно средство на заштита, само ако е дозволено според важечкото право и конкретните факти.",
    "3. Да се разгледа барање за надомест на штета само ако постојат законски услови и докази за штетата.",
    "4. Трошоците на постапката да се формулираат по проверка на процесните услови.",
    "",
    "Место и датум: [ДА СЕ ПОПОЛНИ]",
    "Тужител: Александар Јованов",
    "Потпис: [ПОТПИС]",
    "",
    "ЧОВЕЧКА ПРОВЕРКА",
    "Пред потпишување или поднесување, адвокат треба да ги провери фактичките тврдења, доказите, правната квалификација, важечкиот закон, надлежниот суд, роковите, петитумот и сите процесни услови. Овој текст е работен пример и не е конечен правен поднесок."
  ].join("\n");
}


export function deterministicFormalDraftCapacityFallback({userText=""}={}){
  const input=String(userText||"").normalize("NFKC");
  if(!isFormalLegalDraftRequest(input)) return null;
  if(hasProceduralInstrumentMismatch(input)) return deterministicProceduralInstrumentFallback({userText:input});

  const heading=requestedFormalDraftHeading(input)||"РАБОТЕН ПРАВЕН НАЦРТ";
  const damages=/(?:надомест|штет)/iu.test(input);
  const divorce=/(?:развод|брак)/iu.test(input);
  const debt=/(?:судск(?:а|о)\s+наплат|долг|доверител|должник|побарувањ)/iu.test(input);
  const detention=isDetentionContext(input);
  const principal=String(input.match(/(?:^|[^\p{L}\p{N}])(\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?\s*денар(?:и)?)(?=$|[^\p{L}\p{N}])/iu)?.[1]||"").trim();
  const creditor=String(input.match(/Доверител\s*:\s*([^.\n]+)/iu)?.[1]||"").trim();
  const debtor=String(input.match(/Должник\s*:\s*([^.\n]+)/iu)?.[1]||"").trim();
  const basis=String(input.match(/Основа\s*:\s*([^.\n]+)/iu)?.[1]||"").trim();
  const dueDateMissing=/(?:рок(?:от)?\s+за\s+плаќање[^.\n]*(?:не\s+е\s+наведен|не\s+е\s+даден|недостасува))/iu.test(input);

  // A pre-suit demand is an out-of-court communication, never a court filing.
  // On provider failure retain the user's factual allegations without
  // fabricating legal authority, a payment deadline, a remedy or a court.
  if(/^ОПОМЕНА ПРЕД ПОВЕДУВАЊЕ СУДСКА ПОСТАПКА/u.test(heading)){
    const due=String(input.match(/Рок\s+за\s+плаќање[^:\n]*:\s*(\d{1,2}[.]\d{1,2}[.]\d{4})/iu)?.[1]||"").trim();
    return [
      heading,
      "",
      "РАБОТЕН ПРИМЕР — ПРАВНАТА ОСНОВА НЕ Е ВЕРИФИКУВАНА",
      "Ова е работен нацрт на вонсудска опомена, а не испратен правен акт. Сите факти и правни основи мора да се проверат пред употреба.",
      "",
      "До должникот: "+(debtor||"[НАЗИВ НА ДОЛЖНИКОТ]"),
      "Од доверителот: "+(creditor||"[НАЗИВ НА ДОВЕРИТЕЛОТ]"),
      "Адреса за доставување: [ДА СЕ ПОПОЛНИ]",
      "",
      "Предмет: Опомена за неплатено побарување",
      "",
      "Според податоците наведени од доверителот, побарувањето произлегува од "+(basis||"[ДОГОВОРНА ИЛИ ДРУГА ОСНОВА — ДА СЕ УТВРДИ]")+".",
      "Наведена главнина: "+(principal||"[ИЗНОС — ДА СЕ ПОПОЛНИ]")+".",
      due ? "Наведен рок за плаќање: "+due+" година." : "Рок за плаќање: [ДА СЕ УТВРДИ ОД ДОГОВОРОТ И ДОКАЗИТЕ].",
      "Според тврдењето на доверителот, побарувањето не е платено. Ова тврдење треба да се спореди со книговодствената евиденција и извршените уплати.",
      "",
      "Барање за плаќање",
      "Ве повикуваме да ја проверите и, доколку е основана, да ја намирите наведената обврска. Рокот за постапување по оваа опомена и податоците за плаќање треба да се утврдат пред испраќањето.",
      "Рок по опомената: [ДА СЕ УТВРДИ ПО ПРАВНА ПРОВЕРКА].",
      "Сметка за уплата: [ДА СЕ ПОПОЛНИ ПО ПРОВЕРКА].",
      "",
      "Докази за проверка",
      "Договор за услуги, фактури, записници за извршените услуги, изводи за уплати и претходна кореспонденција, само доколку постојат.",
      "",
      "Правна основа",
      "[ДА СЕ ПРОВЕРИ ВО ВАЖЕЧКИ ОФИЦИЈАЛЕН ИЗВОР. Не се наведува непотврден закон или член.]",
      "",
      "Место и датум: [ДА СЕ ПОПОЛНИ]",
      "Потпис: [ОВЛАСТЕНО ЛИЦЕ — ДА СЕ ПОТВРДИ]",
      "",
      "ЧОВЕЧКА ПРОВЕРКА ПРЕД ПРОФЕСИОНАЛНА УПОТРЕБА",
      "Пред испраќање адвокат треба да ги провери договорот, странките, износот, доспеаноста, доказите, рокот по опомената, применливото право, начинот на доставување и целосниот текст. Ништо не е испратено автоматски."
    ].join("\n");
  }
  const subject=divorce
    ? "Предмет: Работен нацрт за постапка во врска со развод на брак"
    : detention
      ? "Предмет: Работен нацрт за правен лек во врска со притвор"
      : damages
        ? "Предмет: Работен нацрт за барање за надомест на штета"
        : debt
          ? "Предмет: Работен нацрт за судска наплата на договорен долг"
          : "Предмет: Работен правен поднесок";

  const specialisedSections=detention
    ? [
        "Процесна терминологија за притвор",
        "Одлуката со која се определува, продолжува или укинува притвор е решение, а не пресуда.",
        "За жалба во притворски контекст користете „жалба против решението за притвор“, освен ако конкретниот правен лек и процесната фаза бараат поинакво формулирање според важечкиот ЗКП.",
        "Законска терминолошка основа: "+DETENTION_PROCEDURAL_TERMINOLOGY_EVIDENCE.boundary,
        "",
        "Судска практика",
        "Поддржувачка и спротивна судска практика не се именува автоматски без проверени официјални судски извори. За конкретното барање треба да се изберат потврдени решенија од контролираниот корпус; до тогаш не се наведуваат конкретни предмети, броеви или судови.",
        "",
        "ЧОВЕЧКА ПРОВЕРКА НА ПРАВНИОТ ЛЕК",
        "Пред поднесување мора да се проверат точниот член, рокот, надлежниот суд/совет и процесната фаза според важечката верзија на ЗКП.",
        ""
      ]
    : divorce
    ? [
        "Податоци за бракот",
        "Бракот е склучен на [ДАТУМ] во [МЕСТО] и е запишан во матичната книга на венчаните под [БРОЈ / ГОДИНА — ДА СЕ ПОПОЛНИ].",
        "Последно заедничко живеалиште: [АДРЕСА / МЕСТО — ДА СЕ ПОПОЛНИ].",
        "",
        "Фактичка основа за развод",
        "1. [ОПИШЕТЕ КОГА И КАКО НАСТАНАЛЕ НАРУШУВАЊАТА НА БРАЧНИТЕ ОДНОСИ.]",
        "2. [НАВЕДЕТЕ ДАЛИ И ОД КОГА БРАЧНИТЕ ДРУГАРИ ЖИВЕАТ ОДДЕЛНО.]",
        "3. [НАВЕДЕТЕ ДАЛИ ИМАЛО ОБИДИ ЗА НАДМИНУВАЊЕ НА ПРОБЛЕМИТЕ И КАКОВ БИЛ ИСХОДОТ.]",
        "",
        "Заеднички малолетни деца",
        "[АКО НЕМА: наведете дека брачните другари немаат заеднички малолетни деца.]",
        "[АКО ИМА: наведете име/иницијали, возраст, со кого живеат, фактичка грижа, школување, здравствени потреби и расположливи податоци за трошоците.]",
        "",
        "Предлог за судска одлука",
        "1. Да се разведе бракот меѓу странките, по проверка на точните матични податоци и процесните услови.",
        "2. [АКО ИМА МАЛОЛЕТНИ ДЕЦА: формулирајте предлог за грижа, живеење, лични односи и издршка само по професионална проверка на фактите и важечкото право.]",
        "3. [ТРОШОЦИ НА ПОСТАПКАТА — ДА СЕ ФОРМУЛИРААТ ПО ПРОВЕРКА.]",
        ""
      ]
    : debt
      ? [
          "Опис на побарувањето",
          "Доверителот го заснова побарувањето на: "+(basis||"[ДОГОВОР / ФАКТУРА / ДРУГА ОСНОВА — ДА СЕ ПОПОЛНИ]")+".",
          "Главнина: "+(principal||"[ИЗНОС — ДА СЕ ПОПОЛНИ]")+".",
          dueDateMissing
            ? "Доспеаност: рокот за плаќање не е наведен во барањето. Не смее да се претпостави; мора да се утврди од договорот, фактурата, опомената или друг доказ."
            : "Доспеаност: [ДАТУМ / УСЛОВ ЗА ДОСПЕАНОСТ — ДА СЕ ПРОВЕРИ].",
          "",
          "Фактички наводи",
          "1. [ОПИШЕТЕ КОГА И КАКО Е СКЛУЧЕН ДОГОВОРОТ / НАСТАНАТА ОБВРСКАТА.]",
          "2. [ОПИШЕТЕ ШТО Е ИСПОЛНЕТО ОД СТРАНА НА ДОВЕРИТЕЛОТ И СО КОИ ДОКАЗИ СЕ ПОТВРДУВА.]",
          "3. [ОПИШЕТЕ ШТО НЕ Е ПЛАТЕНО / ИСПОЛНЕТО ОД ДОЛЖНИКОТ.]",
          "4. [НАВЕДЕТЕ ДАЛИ Е ИСПРАТЕНА ОПОМЕНА ИЛИ ДРУГА КОМУНИКАЦИЈА, САМО АКО ПОСТОИ.]",
          "",
          "Предлог за судска заштита",
          "1. Да се задолжи должникот да ја плати главнината од "+(principal||"[ИЗНОС]")+" — само ако износот е потврден со доказите.",
          "2. [КАМАТА / СПОРЕДНИ ПОБАРУВАЊА — ДА НЕ СЕ ФОРМУЛИРААТ БЕЗ ПРОВЕРЕНА ПРАВНА ОСНОВА И ПОЧЕТЕН ДАТУМ.]",
          "3. [ТРОШОЦИ НА ПОСТАПКАТА — ДА СЕ ФОРМУЛИРААТ ПО ПРОВЕРКА.]",
          ""
        ]
      : [];

  return [
    heading,
    "",
    "РАБОТЕН ПРИМЕР — ПРАВНАТА ОСНОВА НЕ Е ВЕРИФИКУВАНА",
    "Овој текст е резервен структурен нацрт создаден затоа што автоматизираната обработка не заврши успешно. Не утврдува важечки закон, конкретен член, рок, надлежност, такса, задолжителен прилог или правен ефект.",
    "",
    "ДО: [НАДЛЕЖЕН СУД / ОРГАН — ДА СЕ ПРОВЕРИ]",
    "Подносител / тужител: "+(creditor||"[ИМЕ / НАЗИВ]"),
    "Адреса: [АДРЕСА]",
    "Спротивна страна: "+(debtor||"[ИМЕ / НАЗИВ]"),
    "Адреса: [АДРЕСА]",
    "",
    subject,
    "",
    ...specialisedSections,
    ...(debt ? [
      "Кориснички наведени факти",
      "Доверител: "+(creditor||"[ДА СЕ ПОПОЛНИ]"),
      "Должник: "+(debtor||"[ДА СЕ ПОПОЛНИ]"),
      "Основа: "+(basis||"[ДА СЕ ПОПОЛНИ]"),
      "Главен долг: "+(principal||"[ДА СЕ ПОПОЛНИ]"),
      dueDateMissing
        ? "Рок за плаќање: НЕ Е НАВЕДЕН — да се утврди и провери пред поднесување."
        : "Рок за плаќање: [ДА СЕ УТВРДИ И ПРОВЕРИ]",
      ""
    ] : []),
    "Фактичка основа",
    debt && principal
      ? "1. Корисникот наведе главен долг од "+principal+"."
      : "1. [ОПИШЕТЕ ГИ РЕЛЕВАНТНИТЕ ФАКТИ ПО ХРОНОЛОШКИ РЕД.]",
    debt && basis
      ? "2. Наведената основа е: "+basis+"."
      : "2. [НАВЕДЕТЕ ГИ ДАТУМИТЕ, НАСТАНИТЕ И ОДНОСОТ МЕЃУ СТРАНИТЕ.]",
    dueDateMissing
      ? "3. Рокот за плаќање не е наведен во барањето и не смее да се претпостави; мора да се утврди од договорот, фактурата, опомената или друг релевантен документ."
      : "3. [ОДДЕЛЕТЕ ГО ОНА ШТО Е НЕСПОРНО ОД ОНА ШТО ТРЕБА ДА СЕ ДОКАЖУВА.]",
    "",
    "Докази",
    "1. [ДОКУМЕНТ / ДОГОВОР / ИЗВЕШТАЈ / ИЗВОД — АКО ПОСТОИ.]",
    "2. [СВЕДОК — АКО Е РЕЛЕВАНТЕН.]",
    "3. [ДРУГ ДОКАЗ — ДА СЕ ПРОВЕРИ ДОПУШТЕНОСТА И РЕЛЕВАНТНОСТА.]",
    "",
    "Правна основа",
    "[ДА СЕ ПРОВЕРИ ВО ВАЖЕЧКИ ОФИЦИЈАЛЕН ИЗВОР ПРЕД ПРОФЕСИОНАЛНА УПОТРЕБА.]",
    "",
    "Предлог / барање",
    "[ФОРМУЛИРАЈТЕ ГО ТОЧНОТО БАРАЊЕ ПО ПРОВЕРКА НА НАДЛЕЖНОСТА, ПРАВНАТА ОСНОВА И ПРОЦЕСНИТЕ УСЛОВИ.]",
    "",
    "Место и датум: [МЕСТО, ДАТУМ]",
    "Потпис: [ПОТПИС]",
    "",
    "ЧОВЕЧКА ПРОВЕРКА",
    "Пред потпишување, поднесување или испраќање, правен професионалец мора да ги провери фактите, надлежноста, важечкиот закон, точните членови, роковите, доказите, прилозите, таксите и правниот лек. Овој резервен текст не е конечен правен поднесок."
  ].join("\n");
}

export function finaliseFormalLegalDraft(text,{
  userText="",
  hasGovernedLegalContext=false,
  governedArticleNumbers=[],
  draftType=null
}={}){
  const clean=cleanFormalDraftForExport(text);
  const grounded=replaceUngroundedArticleReferences(clean,{
    userText,
    hasGovernedLegalContext,
    governedArticleNumbers
  });
  const instrumentSafe=caseDraftAct(draftType)?grounded:applyProceduralInstrumentSafety(grounded,{userText});
  return ensureRequestedFormalDraftHeading(instrumentSafe,{userText,draftType});
}
