// Supplementary linguistic reference, not legal authority.
// Operational paraphrases; the handbook is not redistributed.
export const MK_LEGAL_STYLE_VERSION="MK_LEGAL_STYLE_SAZDOVA_R02";
export const MK_LEGAL_STYLE_SOURCE=Object.freeze({
  author:"д-р Матилда Саздова",
  title:"Прирачник за правилна употреба на македонскиот јазик во судските и во јавнообвинителските документи при нивното формирање (АС, ОС, ЈО)",
  publisher:"Мисија на ОБСЕ во Скопје",
  coverYear:2020,cipYear:2021,isbn:"978-608-4788-57-7",
  sha256:"826f3c2b85f2f4ff926bfed5c764da079c38075e2136267bc6742651911f9e8c",
  role:"supplementary_professional_language_reference",legalAuthority:false
});
export const MK_LEGAL_STYLE_RULES=Object.freeze([
  {id:"LS01",pages:"10–12",guidance:"Use objective, clear administrative prose for formal legal drafts; use plain language for citizens without losing legal precision. Avoid needless repetition."},
  {id:"LS02",pages:"13–18",guidance:"Apply context-sensitive capitalisation of official names and ordinary professional roles. Do not alter actual registered names."},
  {id:"LS03",pages:"18–19, 28–29",guidance:"Review monetary and date/time presentation in context; preserve exact numeric values, currency, identifiers, legally prescribed formats and banking precision."},
  {id:"LS04",pages:"19–21, 33–34",guidance:"Use standard word forms (for example презема, противвредност, сѐ уште); distinguish grammatical particles from homographs. Never replace forms inside original sources or names."},
  {id:"LS05",pages:"21–25, 28",guidance:"Use consistent abbreviations in newly drafted prose; preserve official court docket labels and prescribed forms, including exceptions, regardless of linguistic preference."},
  {id:"LS06",pages:"26–33",guidance:"Review quotation marks, punctuation, spacing and headings contextually. Preserve exact quotes, personal names, document identifiers and official labels."},
  {id:"LS07",pages:"35–41",guidance:"Check agreement in gender, number and definiteness from explicitly supplied facts; never infer identity or gender from a name, or modify a person's registered name."},
  {id:"LS08",pages:"42–48",guidance:"Review syntax, including да, за да, со оглед на тоа дека, согласно со and the placement of било; preserve negation, legal obligations and conditions."},
  {id:"LS09",pages:"49–57",guidance:"Distinguish prepositions and temporal adverbs; reduce unnecessary bureaucratic connectors and split unwieldy sentences only where the legal scope and logic stay unchanged."},
  {id:"LS10",pages:"58–60",guidance:"Choose context-appropriate verbs and pronouns; do not mechanically replace истиот or делува when the actual meaning is correct."},
  {id:"LS11",pages:"60–65",guidance:"Distinguish language preferences from statutory terminology; retain exact official titles and legal terms. Do not equate residence, temporary residence, address or registered office without verified legal context."},
  {id:"LS12",pages:"66–82",guidance:"Use original synthetic practice examples for review; never reuse real personal data or treat historical legal examples as current law."}
].map(Object.freeze));
export const MK_LEGAL_STYLE_SYSTEM_RULES=[
  "SUPPLEMENTARY PROFESSIONAL MACEDONIAN LEGAL STYLE — SAZDOVA R02.",
  "Use this linguistic reference in addition to the 2017 orthography, never as evidence of current law or as an authority for legal conclusions.",
  ...MK_LEGAL_STYLE_RULES.map(r=>r.id+" — "+r.guidance),
  "Mandatory orthography: write презема/преземе, противвредност, сѐ уште, не може, не знае, не сум, не би, на пример and затоа што. Use context-sensitive review for relative pronouns, agreement, institutional names, prepositions and legal terminology. Do not treat a style warning as legal evidence.",
  "For ambiguous, substantive or identity-related edits, propose review instead of rewriting. Do not change legal meaning, citations, amounts, dates, negation, legal modalities or official identifiers. Human review remains mandatory."
].join("\n");

// R02: narrow, unambiguous spelling repairs and separate contextual advice.
// Operational rules, not a reproduction of the reference publications.
// Pravopis 2017 rule 198 (adverbial expressions); Sazdova pp. 19–21, 79–81.
// Only generated prose is eligible; callers must preserve authenticated source text.
const STRICT=[
  ["LS04_PREZEMA", /(?<![\p{L}\p{N}_-])превзем(?:а(?:м|ш|ме|те|т|ат|ње|л|ла|ло|ле|јќи)?|е(?:м|ш|ме|те|ат|н|на|но|ни)?|ај(?:те)?)(?![\p{L}\p{N}_-])|(?<![\p{L}\p{N}_-])превзел(?:а|о|е)?(?![\p{L}\p{N}_-])|(?<![\p{L}\p{N}_-])превзед(?:е|ов|овме|овте|оа)(?![\p{L}\p{N}_-])/giu, w=>w.replace(/превз/iu,"през")],
  ["LS04_ACCENT", /(?<![\p{L}\p{N}_-])с[еѐèé](?:[ \t]+)?уште(?![\p{L}\p{N}_-])/giu, w=>/^сѐ уште$/iu.test(w)?w:"сѐ уште"],
  ["LS04_DOUBLE_V", /(?<![\p{L}\p{N}_-])противредност(?:а|и|ите)?(?![\p{L}\p{N}_-])/giu, w=>w.replace(/против/iu,"противв")],
  ["LS08_NEGATION", /(?<![\p{L}\p{N}_-])не(?:може(?:ш|ме|те)?|можам|можат|можеше|можев(?:ме|те)?|можел(?:а|о|е)?|знам|знаеш|знае(?:ме|те|ше|л|ла|ло|ле)?|знаат|знаев(?:ме|те)?|сум|сме|сте|би)(?![\p{L}\p{N}_-])/giu, w=>"не "+w.slice(2)],
  ["LS04_EXPRESSION", /(?<![\p{L}\p{N}_-])(?:например|затоашто|сегазасега)(?![\p{L}\p{N}_-])/giu, w=>({"например":"на пример","затоашто":"затоа што","сегазасега":"сега засега"})[w.toLocaleLowerCase("mk")]]
];
// "се уште" can be grammatical when "се" is the verb and "уште" a separate
// adverb. Do not rewrite that ambiguous spaced unaccented form. Advisory only.
const ADVISORY=[
  ["LS04_AMBIGUOUS_ACCENT", /(?<![\p{L}\p{N}_-])се[ \t]+уште(?![\p{L}\p{N}_-])/iu],
  ["LS08_CONJUNCTION",/(?<![\p{L}\p{N}_-])со оглед (?:да|дека)(?![\p{L}\p{N}_-])/iu],
  ["LS08_PREPOSITION",/(?<![\p{L}\p{N}_-])согласно[ \t]+(?:член|чл\.|став|ст\.)(?!\p{L})/iu],
  ["LS09_PREPOSITION",/(?<![\p{L}\p{N}_-])по однос на(?![\p{L}\p{N}_-])/iu],
  ["LS11_WORD_FORM",/(?<![\p{L}\p{N}_-])(?:допринос|идентификационен|идентификациона|идентификационо)(?![\p{L}\p{N}_-])/iu],
  ["LS08_RELATIVE_PRONOUN",/(?<![\p{L}\p{N}_-])(?:кој|која|кое|кои|чиј|чија|чие|чии)[ \t]+што(?![\p{L}\p{N}_-])/iu],
  ["LS08_PARTICLE_BILO",/(?<![\p{L}\p{N}_-])било[ \t]+(?:каков|каква|какво|какви|каде|кога|колку)(?![\p{L}\p{N}_-])/iu]
];
function caseLike(original,replacement){
  if(original===original.toLocaleUpperCase("mk")) return replacement.toLocaleUpperCase("mk");
  const lower=replacement.toLocaleLowerCase("mk");
  return /^\p{Lu}/u.test(original)?lower[0].toLocaleUpperCase("mk")+lower.slice(1):lower;
}
// Shared heuristic protection for explicitly quoted/code/linked source-like spans.
// It is not a provenance parser: unmarked verbatim text must bypass generated-prose editing.
export function splitLegalStyleSegments(text){
  const value=String(text??"");
  const protectedPattern=/\x60{3}[\s\S]*?(?:\x60{3}|(?![\s\S]))|~{3}[\s\S]*?(?:~{3}|(?![\s\S]))|\x60[^\x60\r\n]*\x60|„[^“]*“|“[^”]*”|«[^»]*»|"[^"\r\n]*"|'[^'\r\n]*'|^[ \t]{0,3}>[^\r\n]*|\[[^\]\r\n]*\](?:\([^\r\n)]*\))?|https?:\/\/[^\s<>"]+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|(?<![\p{L}\p{N}])(?:[A-ZА-ЯЃЅЈЉЊЌЏ]{1,8})[-/]?\d+(?:[-/]\d+)*(?![\p{L}\p{N}])/gmu;
  const parts=[];let last=0;
  for(const m of value.matchAll(protectedPattern)){
    if(m.index>last) parts.push({protected:false,text:value.slice(last,m.index)});
    parts.push({protected:true,text:m[0]});last=m.index+m[0].length;
  }
  if(last<value.length) parts.push({protected:false,text:value.slice(last)});
  return parts;
}
function strictReplacement(id,word,replace){
  // "се уште" is intentionally not a strict finding (see advisory rule).
  if(id==="LS04_ACCENT" && /^се[ \t]+уште$/iu.test(word))return word;
  return caseLike(word,replace(word.toLocaleLowerCase("mk")));
}
// This function takes an already unprotected segment; use the shared splitter
// before calling. It never changes legal terms based on semantic equivalence.
export function normaliseRequiredOrthographyInProse(text){
  let value=String(text??"");
  for(const [id,re,replace] of STRICT) value=value.replace(re,word=>strictReplacement(id,word,replace));
  return value;
}
export function reviewGeneratedLegalStyle(text){
  // No truncation: errors beyond the former 48,000-character advisory limit
  // must not silently pass a release decision.
  const parts=splitLegalStyleSegments(text).filter(p=>!p.protected).map(p=>p.text);
  const requiredRepairIds=STRICT.filter(([id,re,replace])=>parts.some(part=>
    [...part.matchAll(re)].some(m=>strictReplacement(id,m[0],replace)!==m[0])
  )).map(([id])=>id);
  const advisoryRuleIds=ADVISORY.filter(([,re])=>parts.some(part=>re.test(part))).map(([id])=>id);
  // Retain stable legacy diagnostic ordering for existing consumers.
  const order=["LS04_PREZEMA","LS04_ACCENT","LS04_DOUBLE_V","LS04_EXPRESSION","LS04_AMBIGUOUS_ACCENT","LS08_CONJUNCTION","LS08_PREPOSITION","LS08_NEGATION","LS09_PREPOSITION","LS11_WORD_FORM","LS08_RELATIVE_PRONOUN","LS08_PARTICLE_BILO"];
  const findings=new Set([...requiredRepairIds,...advisoryRuleIds]);
  return Object.freeze({
    version:MK_LEGAL_STYLE_VERSION,
    advisoryOnly:requiredRepairIds.length===0,
    humanReviewRequired:true,
    requiredRepairIds:Object.freeze(requiredRepairIds),
    advisoryRuleIds:Object.freeze(advisoryRuleIds),
    ruleIds:Object.freeze(order.filter(id=>findings.has(id)))
  });
}
