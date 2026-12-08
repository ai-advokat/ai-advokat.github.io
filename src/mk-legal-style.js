// Supplementary linguistic reference, not legal authority.
// Operational paraphrases; the handbook is not redistributed.
export const MK_LEGAL_STYLE_VERSION="MK_LEGAL_STYLE_SAZDOVA_R01";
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
  "SUPPLEMENTARY PROFESSIONAL MACEDONIAN LEGAL STYLE — SAZDOVA R01.",
  "Use this linguistic reference in addition to the 2017 orthography, never as evidence of current law or as an authority for legal conclusions.",
  ...MK_LEGAL_STYLE_RULES.map(r=>r.id+" — "+r.guidance),
  "For ambiguous, substantive or identity-related edits, propose review instead of rewriting. Do not change legal meaning, citations, amounts, dates, negation, legal modalities or official identifiers. Human review remains mandatory."
].join("\n");

// Diagnostics are advisory only, not automatic corrections or release blockers.
// Return rule identifiers, never excerpts or personal data.
const CHECKS=[
  ["LS04_PREZEMA",/(?<![\p{L}\p{N}_-])превзем(?:а|е|ал|ала|але|ени|ен|ена|ено|ање|аат)(?![\p{L}\p{N}_-])/iu],
  ["LS04_ACCENT",/(?<![\p{L}\p{N}_-])сеуште(?![\p{L}\p{N}_-])/iu],
  ["LS04_DOUBLE_V",/(?<![\p{L}\p{N}_-])противредност(?:а|и|ите)?(?![\p{L}\p{N}_-])/iu],
  ["LS08_CONJUNCTION",/(?<![\p{L}\p{N}_-])со оглед (?:да|дека)(?![\p{L}\p{N}_-])/iu],
  ["LS08_PREPOSITION",/(?<![\p{L}\p{N}_-])согласно[ \t]+(?:член|чл\.|став|ст\.)(?!\p{L})/iu],
  ["LS08_NEGATION",/(?<![\p{L}\p{N}_-])неможе(?![\p{L}\p{N}_-])/iu],
  ["LS09_PREPOSITION",/(?<![\p{L}\p{N}_-])по однос на(?![\p{L}\p{N}_-])/iu],
  ["LS11_WORD_FORM",/(?<![\p{L}\p{N}_-])(?:допринос|идентификационен|идентификациона|идентификационо)(?![\p{L}\p{N}_-])/iu]
];
export function reviewGeneratedLegalStyle(text){
  const value=String(text??"").slice(0,48000);
  // Heuristic masking, not a source-span parser.
  const prose=value.replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)|\x60[^\x60\n]*\x60|„[^“]*“|“[^”]*”|"[^"]*"|'[^']*'|\[[^\]\n]*\](?:\([^\)\n]*\))?|https?:\/\/\S+/gu," ");
  return Object.freeze({
    version:MK_LEGAL_STYLE_VERSION,
    advisoryOnly:true,
    humanReviewRequired:true,
    ruleIds:Object.freeze(CHECKS.filter(([,re])=>re.test(prose)).map(([id])=>id))
  });
}
