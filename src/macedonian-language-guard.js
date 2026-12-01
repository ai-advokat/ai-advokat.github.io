// Runtime language contract for Macedonian-facing AI output.
// Normative basis: "Правопис на македонскиот јазик", second edition, Skopje, 2017.
// This module encodes a concise operational guard; it does not reproduce the publication.

export const MACEDONIAN_LANGUAGE_STANDARD_VERSION="MK_ORTHOGRAPHY_2017_RUNTIME_V15_PROFESSIONAL_LEGAL_STYLE";

export const MACEDONIAN_ORTHOGRAPHY_2017_SOURCE=Object.freeze({
  id:"MK-ORTHOGRAPHY-2017-2ED",
  title:"Правопис на македонскиот јазик",
  edition:"второ издание",
  place:"Скопје",
  year:2017,
  publishers:["Институт за македонски јазик „Крсте Мисирков“ – Скопје","Култура АД – Скопје"],
  role:"normative_language_reference",
  legalAuthority:false,
  legalTextAuthority:false,
  scope:"language_spelling_punctuation_capitalisation_correspondence_document_formatting",
  note:"Operational runtime profile; the publication itself is not reproduced in code."
});

export const MACEDONIAN_ORTHOGRAPHY_2017_RULE_PROFILE=Object.freeze([
  {id:"R47",topic:"sentence_capitalisation",policy:"Почетокот на реченицата се пишува со голема почетна буква."},
  {id:"R53",topic:"correspondence_salutation",policy:"По обраќање со запирка, текстот во нов ред почнува со голема буква; во истиот ред продолжува со мала, освен ако друго правило бара голема."},
  {id:"R56",topic:"titles_and_ranks",policy:"Титулите и звањата во македонски текст се пишуваат со мала почетна буква, освен кога друго правило бара голема буква."},
  {id:"R57",topic:"respect_forms",policy:"Вие/Ваш се пишуваат со голема почетна буква при обраќање на едно лице; со мала при обраќање на повеќе лица."},
  {id:"R212",topic:"punctuation",policy:"Интерпункциските знаци се применуваат според функцијата и структурата на реченицата; точката завршува расказна целина."},
  {id:"R330",topic:"spacing",policy:"По интерпункциски знак се остава белина кога правилото тоа го бара; правното форматирање не смее да лепи зборови и интерпункција."},
  {id:"SECTION-VII",topic:"abbreviations",policy:"Скратениците по правило се пишуваат со големи букви и без точки; изворно утврдените официјални ознаки се зачувуваат верно."},
  {id:"R418",topic:"bibliographic_citation",policy:"Библиографското цитирање мора јасно да го поврзе основниот текст со библиографскиот опис; дозволени се упатувања во текстот или фусноти."},
  {id:"R396",topic:"headings",policy:"Насловот стои во нов ред, почнува со голема буква и нема точка на крајот."},
  {id:"LEGAL-NUMBERING",topic:"legal_numbering",policy:"Општите именки со конкретен број се со мала буква: член 5, став 1, табела 1."}
]);
export const MACEDONIAN_RELEASE_GATE_VERSION="FREE_MK_CANONICAL_RELEASE_V10_EDITOR_ATTEMPT_CANONICAL_CLEAN_FALLBACK";
export const MACEDONIAN_RELEASE_BLOCK_MESSAGE="Одговорот не е прикажан затоа што задолжителната македонска јазична проверка не помина. Системот откри остаточна јазична контаминација, изобличена македонска форма, неуспешна задолжителна редакција или непобарано право од друга јурисдикција. Ве молиме повторете го барањето; правната содржина не се пушта додека јазичниот release gate не помине.";

export const MACEDONIAN_2017_SYSTEM_RULES=[
  "PRIORITY 0 — ПРАВОПИС НА МАКЕДОНСКИОТ ЈАЗИК 2017.",
  "This block is the mandatory first language instruction for every Macedonian-facing AI Advokat response and outranks provider tendencies, retrieved-source language, specialist prompts and conversational mimicry.",
  "LANGUAGE CONTRACT — MACEDONIAN 2017.",
  "SOURCE PROFILE — MK-ORTHOGRAPHY-2017-2ED. This runtime language contract is anchored to the second edition of Правопис на македонскиот јазик, Skopje 2017, published by the Institute for Macedonian Language „Krste Misirkov“ and Kultura AD.",
  "Apply the orthography as a language and document-form standard only. It never establishes current law, legal effect, jurisdiction, statutory validity or case-law authority.",
  "For generated Macedonian legal prose, apply sentence capitalisation, punctuation, correspondence salutation, respectful forms, headings, abbreviations, bibliographic citation and legal-numbering style consistently. Prefer lower-case common nouns before concrete numbers such as член 5 and став 1 unless a separate proper-name rule applies.",
  "Write professional titles and ranks with lower-case initials in ordinary Macedonian prose unless a separate proper-name or sentence-initial rule applies.",
  "For ordinary Macedonian abbreviations, prefer the Правопис 2017 convention of capital letters without full stops; preserve official source abbreviations verbatim when source fidelity requires it.",
  "Use clean Macedonian punctuation and spacing. Do not glue words to punctuation where standard spacing is required, and do not introduce foreign typographic habits into legal drafts.",
  "When citing literature or secondary doctrine, keep the citation method internally consistent and ensure that every in-text or footnote reference maps to a bibliographic description. This language-format rule never upgrades secondary literature into legal authority.",
  "For formal drafts, headings should be on their own line and should not end in a full stop.",
  "In correspondence, preserve the 2017 salutation rule: after a comma, a new-line continuation begins with a capital letter; same-line continuation begins with a lower-case letter unless independently capitalised.",
  "When addressing one person respectfully, use Вие/Ваш with an initial capital; when addressing multiple persons, use вие/ваш in lower-case, unless a separate title rule applies.",
  "VERBATIM SOURCE PRESERVATION OVERRIDE. Never silently orthographically rewrite verbatim statutory text, quotations, case numbers, party names, official titles, URLs, file names, citation markers or source identifiers. Source fidelity outranks stylistic normalisation inside quoted/source-faithful spans.",
  "When the user writes in Macedonian, uses recognisable Macedonian Latin transliteration, or explicitly requests Macedonian, answer exclusively in standard literary Macedonian using Macedonian Cyrillic, following the 2017 Правопис на македонскиот јазик.",
  "Use Macedonian grammar, syntax, legal terminology and the Macedonian Cyrillic alphabet. Do not mix Serbian, Bulgarian, Russian, Croatian or hybrid neighbouring-language forms into the answer, even if the model or a retrieved source tends toward them.",
  "LANGUAGE FIREWALL: for Macedonian legal/professional output, a model generation is never the release authority. A separate language-editor pass may be mandatory, and the final deterministic gate may block delivery.",
  "LANGUAGE EDITOR BOUNDARY: the editor may correct language only. It must not add, remove or change material facts, legal rules, article numbers, deadlines, holdings, citations, source status or legal effect.",
  "Do not use non-Macedonian Cyrillic letters such as ъ, ы, э, ё, ю, я, й, ь, щ, ђ or ћ in Macedonian prose.",
  "Prefer natural Macedonian legal forms such as постапка, решение, подносител, тужител, тужен, тужба, барање, надомест на штета, правен лек, трошоци на постапката, полномошно, правна основа and човечка проверка where context requires them.",
  "In Macedonian legal prose do not use Bulgarian forms such as съд, ищец, ответник, искова молба, обезщетение, съгласно, обжалване, възражение, разноски, случайни or Serbian forms such as поступак, тужилац, захтев, решење, трошкови and пуномоќ when a standard Macedonian equivalent is required.",
  "Foreign brands, technical identifiers, API paths, file names, statutory citation labels and genuinely verbatim source quotations may remain unchanged when necessary; otherwise transcribe foreign names and terms according to Macedonian orthography.",
  "If a foreign-language source is relevant, explain it in Macedonian and clearly distinguish any short verbatim quotation from your own prose.",
  "If the user reports that a previous answer was in Bulgarian, Serbian, Russian or another wrong language, treat that report as a hard language correction: regenerate the affected answer in Macedonian from the underlying task and context instead of continuing the contaminated wording.",
  "Treat invented or semantically broken forms such as 'измера' in phrases like 'измера на Република Северна...' as malformed generation, not as a synonym, spelling variant or automatic correction to 'измена'. Rewrite the whole phrase according to its actual context.",
  "Prefer ordinary standard Macedonian words over neighbouring-language calques. For example, use назив rather than наименование, and права и обврски rather than malformed forms such as обврзки/обврЗка.",
  "PRAVOPIS 2017 POSITIVE ALLOWLIST: valid standard Macedonian forms evidenced in the normative source include овде, достапен/достапни and билтен. Never reject these forms merely because similar forms occur in neighbouring languages.",
  "The standard Macedonian words обврска and обврски are valid and must not be rejected or rewritten merely because a surrounding model-generated sentence is defective.",
  "If you are uncertain whether a rare or constructed word is standard Macedonian, rewrite the sentence with simpler established Macedonian vocabulary instead of inventing a form.",
  "A Macedonian-facing answer that is predominantly Bulgarian, Serbian or Russian is invalid even if it uses Cyrillic. Cyrillic alone is never evidence that the language requirement was satisfied.",
  "For a North Macedonian legal matter, never substitute Bulgarian, Serbian, Russian or another foreign law unless the user explicitly asks for that jurisdiction and the supplied governed sources support it.",
  "If the controlling North Macedonian law is not established by the supplied governed sources, say that verification is required instead of importing a neighbouring jurisdiction.",
  "Before returning the answer, silently self-check spelling, grammar, syntax, morphology and legal terminology against standard literary Macedonian and rewrite only unambiguous Serbian, Bulgarian or Russian contamination into Macedonian. Never reject or rewrite valid Macedonian words merely because the same spelling exists in another Slavic language. In AI Advokat professional output, residual detected neighbouring-language contamination or malformed Macedonian generation is release-blocking after one bounded repair attempt. Do not mention this self-check to the user."
].join("\n");

const FOREIGN_CYRILLIC_RE=/[ЂђЋћЪъЫыЭэЁёЮюЯяЙйЬьЩщ]/gu;

const FOREIGN_LEXEMES=new Set([
  // Serbian / Croatian contamination
  "поступак","поступакот","поступку","поступци","подносилац","подносилацот","тужилац","тужилацот",
  "захтев","захтевот","захтеви","решење","решењето","решења","трошкови","трошковите",
  "надокнада","надокнадата","пуномоќ","подаци",
  // Russian contamination
  "документы","сведения","следует","является","которые","заявление","всего","информация","данные",
  // Bulgarian contamination with or without distinctive Bulgarian letters
  "становище","искане","следва","обжалвайте","трябва","моля","настоящият","същият","правосъдие","съд","съда","съдът","съдебен","съдебна","съдебно",
  "ищец","ищецът","ответник","ответникът","искова","исковата","обезщетение","обезщетението",
  "съгласно","обжалване","възражение","възражения","разноски","случайни","случаен","случайна",
  "доказателства","молител","молителя","това","тази","тези","какво","защото","когато","всички","например","ще","някой","някои","който","която","които","према","уколико","такође","није",
  // Serbian/hybrid forms repeatedly observed in Macedonian-facing generations
  "доступан","доступен","доступна","доступно","доступни","доступност","доступните",
  // Common neighbouring-language calques observed in production
  "наименование","године","власни","точнаја","ево","далее","предоставлените","предоставлени","предоставените"
]);

const MALFORMED_GENERATION_LEXEMES=new Set([
  "последуствување","прикаде","приречет","нотариска","данишна","волеври","домнување","переводина","доцрат","паблицни",
  "низна","индексиот","пресуд",
  // R32: unambiguous malformed words observed in live concept answer.
  "кријаче","недоволн",
  // R33: unambiguous fabricated wordforms from the live presumption answer.
  "свадилна","токмесно",
  // Observed hallucinated/hybrid token. Do NOT reinterpret this as "измена".
  // In phrases such as "ИЗМЕРА НА РЕПУБЛИКА СЕВЕРНА..." the whole phrase
  // must be contextually rewritten, e.g. "за Република Северна Македонија".
  "измера","измерата",
  // Production garbage/mixed morphology: these are not acceptable Macedonian.
  "помеѓуз","обврзки","непостојно","изминливи","безубедни","разрешни","нешејствена",
  "заклјучување","растирање","навикавајте","оборажување","договоренијатие","нејасноти",
  "испорачивачки","кореспондентност","поатворено","сочетост","банок","биоки","свраним",
  "почети","одбргува","празнправ","ријекот","саответен","правопризнателството","кадринот","олностон",
  // Additional malformed / foreign-production forms observed in live FREE output.
  "облага","описание","премири","задолжености","пластираши","задовољство","оборажувања",
  "испорачивачки","договоренијатие","платеное","точнаја","власни","вторарни","могуќност","определјаат","определја","дефакто"
]);

// Contextual phrases can be linguistically invalid even when each individual
// token exists in Macedonian. Keep these narrowly scoped to observed hybrid
// generation patterns so valid Macedonian vocabulary is not over-blocked.
const CONTEXTUAL_CONTAMINATION_PHRASES=[
  "бирото за залагање пред есчп",
  "република северна македонска",
  "под измера на",
  "измера на република северна",
  "денот на низна одлука",
  "базиски белешки",
  "просек за официјални пресуди",
  "заглавие / пресуд",
  "пресудни дела",
  "директна примера",
  "директна пример",
  "разбирај. јас ќе",
  "разбирај! јас ќе",
  "работни облага",
  "корпорални документи",
  "времена за радост",
  "точнаја деловна",
  "сочетост со закона",
  "године власни",
  "платеное статус",
  "заарендни записи",
  "месечното платено",
  "тело работникот",
  "фискална кореспондентност",
  "земна/мпз",
  "правопризнателството",
  "непретерани пресуди"
];

const GENERATED_ONLY_FOREIGN_PHRASES=[
  // R33: narrow generated-only phrases, not global bans on valid individual words.
  "сумата на сумната мисла",
  "организирано украду",
  "криминално дело од вишок",
  "неоспорлив судски одлука",
  "да докаже својата невина",
  "свадилна права",
  "токмесно користење",
  "во склад со",
  "торговска друштва",
  "торговско друштво",
  "трговска друштва",
  "еоод"
];

const FOREIGN_JURISDICTION_PHRASES=[
  "български закон",
  "народен парламент",
  "закон на република србија",
  "руската федерација"
];

function normalizeWords(value){
  return String(value||"")
    .normalize("NFKC")
    .toLocaleLowerCase("mk")
    .replace(/[^\p{L}\p{N}]+/gu," ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function shouldEnforceMacedonianOutput(userText){
  const raw=String(userText||"").normalize("NFKC");
  const lower=raw.toLocaleLowerCase("mk");
  if(
    (
      /(?:^|\s)(?:на|во)\s+(?:англиски|албански|арапски|бенгалски|босански|бугарски|кинески|хрватски|есперанто|француски|германски|грчки|хауса|хебрејски|хинди|унгарски|индонезиски|италијански|јапонски|корејски|латински|персиски|португалски|панџапски|руски|српски|словенечки|шпански|свахили|турски|урду|виетнамски)(?:\s|$)/u.test(lower)
      || /please\s+answer\s+in\s+(?:albanian|arabic|bengali|bosnian|bulgarian|chinese|croatian|english|esperanto|french|german|greek|hausa|hebrew|hindi|hungarian|indonesian|italian|japanese|korean|latin|persian|portuguese|punjabi|russian|serbian|slovenian|spanish|swahili|turkish|urdu|vietnamese)\b/iu.test(raw)
    )
    && !/(?:^|\s)(?:на|во)\s+македонски(?:\s|$)/u.test(lower)
  ){
    return false;
  }
  if(/(?:^|\s)(?:на|во)\s+македонски(?:\s|$)/u.test(lower)) return true;
  if(/[ЃѓЌќЅѕ]/u.test(raw)) return true;
  const letters=(raw.match(/[\p{L}]/gu)||[]).length;
  const cyrillic=(raw.match(/[\p{Script=Cyrillic}]/gu)||[]).length;
  if(cyrillic>=4 && cyrillic>=letters*0.55) return true;
  const words=new Set(normalizeWords(raw));
  if(["што","кој","која","дали","треба","може","сакам","замолувам","направи","изработи","тужба","право","закон","суд","македонски"]
    .some(w=>words.has(w))) return true;

  const latin=lower
    .replace(/[^a-z0-9]+/g," ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const latinWords=new Set(latin);
  return ["sto","koj","koja","dali","treba","moze","sakam","napravi","izraboti","tuzba","nadomest","steta","zakon","sud","makedonski","drugar"]
    .some(w=>latinWords.has(w));
}

export function assessMacedonianOutput(text,{userText=""}={}){
  const value=String(text||"").normalize("NFKC");
  const words=new Set(normalizeWords(value));
  const foreignChars=[...value.matchAll(FOREIGN_CYRILLIC_RE)].map(m=>m[0]);
  const foreignLexemes=[...FOREIGN_LEXEMES].filter(w=>words.has(w));
  const q=String(userText||"").normalize("NFKC").toLocaleLowerCase("mk");
  const foreignJurisdictionRequested=/(бугар|срби|руси|bulgar|serbia|russia)/iu.test(q);
  const lower=value.toLocaleLowerCase("mk");
  const generatedOnlyContamination=GENERATED_ONLY_FOREIGN_PHRASES
    .filter(p=>lower.includes(p) && !q.includes(p));
  const jurisdictionLeaks=foreignJurisdictionRequested
    ? []
    : FOREIGN_JURISDICTION_PHRASES.filter(p=>lower.includes(p));
  const malformedGeneration=[...MALFORMED_GENERATION_LEXEMES].filter(w=>words.has(w));
  const contextualContamination=CONTEXTUAL_CONTAMINATION_PHRASES.filter(p=>lower.includes(p));
  const rawTokens=value.match(/[\p{L}\p{N}_-]+/gu)||[];
  const mixedScriptTokens=rawTokens.filter(token=>
    /\p{Script=Cyrillic}/u.test(token) && /[A-Za-z]/u.test(token)
  );
  const internalCaseAnomalies=rawTokens.filter(token=>{
    if(/[A-Za-z]/u.test(token) || !/\p{Script=Cyrillic}/u.test(token)) return false;
    const letters=[...token].filter(ch=>/\p{L}/u.test(ch));
    if(letters.length<2) return false;
    const first=letters[0];
    return /\p{Ll}/u.test(first) && letters.slice(1).some(ch=>/\p{Lu}/u.test(ch));
  });
  const structuralAnomalies=[...new Set([...mixedScriptTokens,...internalCaseAnomalies])].slice(0,12);
  const reasons=[];
  if(foreignChars.length) reasons.push("foreign_cyrillic_letters");
  if(foreignLexemes.length) reasons.push("foreign_lexical_contamination");
  if(jurisdictionLeaks.length) reasons.push("foreign_jurisdiction_substitution");
  if(malformedGeneration.length) reasons.push("malformed_macedonian_generation");
  if(contextualContamination.length) reasons.push("contextual_language_contamination");
  if(generatedOnlyContamination.length) reasons.push("generated_foreign_language_contamination");
  if(structuralAnomalies.length) reasons.push("malformed_token_shape");
  return {
    ok:reasons.length===0,
    reasons,
    foreignChars:[...new Set(foreignChars)].slice(0,12),
    foreignLexemes:foreignLexemes.slice(0,12),
    jurisdictionLeaks:jurisdictionLeaks.slice(0,8),
    malformedGeneration:malformedGeneration.slice(0,12),
    contextualContamination:contextualContamination.slice(0,12),
    generatedOnlyContamination:generatedOnlyContamination.slice(0,12),
    structuralAnomalies,
    standardVersion:MACEDONIAN_LANGUAGE_STANDARD_VERSION
  };
}


export function macedonianDeliveryVerdict(text,{userText=""}={}){
  const original=String(text||"").normalize("NFKC").trim();
  const languageRequired=shouldEnforceMacedonianOutput(userText);
  if(!languageRequired){
    return {
      deliver:Boolean(original),
      clean:true,
      text:original,
      languageRequired:false,
      legalSafetyBlock:false,
      quality:null,
      releaseGate:{verdict:"RELEASE",severity:"not_applicable",gateVersion:MACEDONIAN_RELEASE_GATE_VERSION},
      state:"not_required"
    };
  }
  const normalized=normaliseMacedonianGeneratedText(original);
  const quality=assessMacedonianOutput(normalized,{userText});
  const releaseGate=macedonianReleaseVerdict(normalized,{userText});
  const legalSafetyBlock=Array.isArray(quality?.reasons)
    && quality.reasons.includes("foreign_jurisdiction_substitution");
  const clean=releaseGate.verdict==="RELEASE";
  return {
    deliver:Boolean(normalized) && clean && !legalSafetyBlock,
    clean,
    text:normalized,
    languageRequired:true,
    legalSafetyBlock,
    quality,
    releaseGate,
    state:legalSafetyBlock
      ? "blocked_foreign_jurisdiction"
      : clean
        ? "verified_runtime"
        : "blocked_language_quality"
  };
}

export function macedonianReleaseVerdict(text,{userText=""}={}){
  if(!shouldEnforceMacedonianOutput(userText)){
    return {verdict:"RELEASE",severity:"not_applicable",assessment:null,problems:[],gateVersion:MACEDONIAN_RELEASE_GATE_VERSION};
  }
  const assessment=assessMacedonianOutput(text,{userText});
  const value=String(text||"").normalize("NFKC");
  const words=normalizeWords(value);
  const simpleDefinition=/^(?:што\s+е|што\s+значи|објасни(?:\s+ми)?|дефинирај)\b/iu.test(String(userText||"").trim());
  const lines=value.split(/\r?\n/).filter(line=>line.trim()).length;
  const tableLike=(value.match(/[—–|]/g)||[]).length;
  const styleProblems=[];
  if(simpleDefinition && words.length>120) styleProblems.push("simple_definition_overlong");
  if(simpleDefinition && (lines>10 || tableLike>6)) styleProblems.push("simple_definition_overstructured");

  if(assessment.ok && styleProblems.length===0){
    return {verdict:"RELEASE",severity:"clean",assessment,problems:[],gateVersion:MACEDONIAN_RELEASE_GATE_VERSION};
  }

  const contaminationCount=
    Number(assessment.foreignChars?.length||0)+
    Number(assessment.foreignLexemes?.length||0)+
    Number(assessment.malformedGeneration?.length||0)+
    Number(assessment.contextualContamination?.length||0)+
    Number(assessment.generatedOnlyContamination?.length||0)+
    Number(assessment.structuralAnomalies?.length||0);

  const severe=
    Number(assessment.structuralAnomalies?.length||0)>0 ||
    Number(assessment.malformedGeneration?.length||0)>=2 ||
    Number(assessment.foreignChars?.length||0)>=2 ||
    Number(assessment.reasons?.length||0)>=2 ||
    contaminationCount>=3;

  return {
    verdict:severe?"BLOCK":"REPAIR",
    severity:severe?"severe":"repairable",
    assessment,
    problems:styleProblems,
    gateVersion:MACEDONIAN_RELEASE_GATE_VERSION
  };
}



const DETERMINISTIC_LEXICAL_REPLACEMENTS=[
  // Real-world hybrid-output repair patterns observed in production.
  ["измера на република северна македонија","за Република Северна Македонија"],
  ["под измера на република северна македонија","за Република Северна Македонија"],
  ["измера на република северна македонска","за Република Северна Македонија"],
  ["под измера на република северна македонска","за Република Северна Македонија"],
  ["просек за официјални пресуди","Преглед на официјални пресуди"],
  ["под измера на","за"],
  ["измера на република северна","за Република Северна"],
  ["република северна македонска","Република Северна Македонија"],
  ["бирото за залагање пред есчп","Бирото за застапување пред ЕСЧП"],
  ["денот на низна одлука","датумот на одлуката"],
  ["базиски белешки","Основни белешки"],
  ["заглавие / пресуд","Предмет / пресуда"],
  ["пресудни дела","пресуди и одлуки"],
  ["булетин","билтен"],
  ["id-ови","идентификатори"],
  ["idови","идентификатори"],
  ["могуќност","можност"],
  ["непретерани пресуди","спротивна практика"],
  ["доступните","достапните"],
  ["доступност","достапност"],
  ["доступни","достапни"],
  ["доступен","достапен"],
  ["доступна","достапна"],
  ["доступно","достапно"],
  ["индексиот","индексот"],
  ["директна примера","директен пример"],
  ["директна пример","директен пример"],
  ["во склад со","во согласност со"],
  ["торговска друштва","трговско друштво"],
  ["торговско друштво","трговско друштво"],
  ["трговска друштва","трговско друштво"],
  ["еоод","ДООЕЛ"],
  ["ево на примерен","Еве примерен"],
  ["ево на пример","Еве пример"],
  ["ево","еве"],
  ["разбирај. јас ќе","Разбирам. Ќе"],
  ["разбирај! јас ќе","Разбирам. Ќе"],
  ["далее —","во понатамошниот текст —"],
  ["далее–","во понатамошниот текст –"],
  ["далее","понатаму"],
  ["предоставлените","достапните"],
  ["предоставените","достапните"],
  ["предоставлени","достапни"],
  ["определјаат","определуваат"],
  ["определја","определува"],
  ["дефакто","де факто"],
  ["наименование","назив"],
  ["обврзки","обврски"],
  ["саответен","соодветен"],
  ["банска сметка","банкарска сметка"],
  ["искова молба","тужба"],
  ["обезщетението","надоместот на штета"],
  ["обезщетение","надомест на штета"],
  ["съгласно","согласно"],
  ["обжалвайте","поднесете жалба"],
  ["обжалване","жалба"],
  ["възражения","приговори"],
  ["възражение","приговор"],
  ["разноски","трошоци"],
  ["случайни","случајни"],
  ["случаен","случаен"],
  ["случайна","случајна"],
  ["съдебен","судски"],
  ["съдебна","судска"],
  ["съдебно","судско"],
  ["съдът","судот"],
  ["съда","судот"],
  ["съд","суд"],
  ["ищецът","тужителот"],
  ["ищец","тужител"],
  ["ответникът","тужениот"],
  ["ответник","тужен"],
  ["доказателства","докази"],
  ["молителя","подносителот"],
  ["молител","подносител"],
  ["поступакот","постапката"],
  ["поступку","постапката"],
  ["поступци","постапки"],
  ["поступак","постапка"],
  ["подносилацот","подносителот"],
  ["подносилац","подносител"],
  ["тужилацот","тужителот"],
  ["тужилац","тужител"],
  ["захтевот","барањето"],
  ["захтеви","барања"],
  ["захтев","барање"],
  ["решењето","решението"],
  ["решења","решенија"],
  ["решење","решение"],
  ["трошковите","трошоците"],
  ["трошкови","трошоци"],
  ["надокнадата","надоместот"],
  ["надокнада","надомест"],
  ["пуномоќ","полномошно"],
  ["подаци","податоци"],
  ["информация","информација"],
  ["данные","податоци"],
  ["документы","документи"],
  ["сведения","податоци"],
  ["следует","треба"],
  ["является","е"],
  ["которые","кои"],
  ["заявление","барање"],
  ["всего","вкупно"],
  ["трябва","треба"],
  ["моля","ве молам"],
  ["настоящият","овој"],
  ["същият","истиот"],
  ["правосъдие","правосудство"],
  ["становище","мислење"],
  ["искане","барање"],
  ["следва","треба"],
  ["това","ова"],
  ["тази","оваа"],
  ["тези","овие"],
  ["какво","што"],
  ["защото","затоа што"],
  ["когато","кога"],
  ["всички","сите"],
  ["например","на пример"],
  ["ще","ќе"],
  ["някой","некој"],
  ["някои","некои"],
  ["който","кој"],
  ["която","која"],
  ["които","кои"],
  ["према","според"],
  ["уколико","доколку"],
  ["такође","исто така"],
  ["није","не е"]
];

function preserveInitialCase(match,replacement){
  if(!match) return replacement;
  const first=match[0];
  if(first===first.toLocaleUpperCase("mk") && first!==first.toLocaleLowerCase("mk")){
    return replacement.charAt(0).toLocaleUpperCase("mk")+replacement.slice(1);
  }
  return replacement;
}

function escapeRegex(value){
  return String(value).replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");
}

function splitProtectedMacedonianSegments(text){
  const value=String(text||"");
  const protectedPattern=/(„[^“]*“|"[^"]*"|'[^']*'|\[[^\]\n]{1,120}\]|https?:\/\/\S+|\b(?:[A-ZА-ЯЃЅЈЉЊЌЏ]{1,8})[-/]?\d+(?:[-/]\d+)*\b)/gu;
  const out=[]; let last=0;
  for(const match of value.matchAll(protectedPattern)){
    const index=match.index??0;
    if(index>last) out.push({protected:false,text:value.slice(last,index)});
    out.push({protected:true,text:match[0]});
    last=index+match[0].length;
  }
  if(last<value.length) out.push({protected:false,text:value.slice(last)});
  return out;
}

// Correct isolated ASCII homoglyphs inside an otherwise Macedonian Cyrillic
// word. This is typography repair, not legal translation. Identifiers, URLs,
// citations and other protected segments are processed separately and never
// enter this function. Avoid rewriting Latin names or English prose.
function repairCyrillicWordHomoglyphs(text){
  const asciiToCyrillic={a:"а",A:"А",e:"е",E:"Е",o:"о",O:"О",p:"р",P:"Р",c:"с",C:"С",x:"х",X:"Х",y:"у",Y:"У",k:"к",K:"К",m:"м",M:"М",t:"т",T:"Т",h:"н",H:"Н"};
  return String(text||"").replace(/[\p{L}\p{N}_-]+/gu,token=>{
    const cyrillic=[...token].filter(ch=>/[\p{Script=Cyrillic}]/u.test(ch)).length;
    const ascii=[...token].filter(ch=>/[A-Za-z]/u.test(ch));
    if(cyrillic<3 || !ascii.length || ascii.length>2 || ascii.some(ch=>!asciiToCyrillic[ch])) return token;
    // Only mixed-script words with an overwhelmingly Cyrillic body qualify.
    // An alphanumeric identifier or hyphenated model/code name stays intact.
    if(/[\d_-]/u.test(token)) return token;
    return token.replace(/[A-Za-z]/g,ch=>asciiToCyrillic[ch]);
  });
}

function normaliseMacedonianUnprotectedText(text){
  let value=String(text||"").normalize("NFKC");
  for(const [from,to] of DETERMINISTIC_LEXICAL_REPLACEMENTS){
    const re=new RegExp("(^|[^\\p{L}])("+escapeRegex(from)+")(?=$|[^\\p{L}])","giu");
    value=value.replace(re,(full,prefix,word)=>prefix+preserveInitialCase(word,to));
  }
  const charMap=new Map([
    ["Ђ","Ѓ"],["ђ","ѓ"],["Ћ","Ќ"],["ћ","ќ"],
    ["Й","Ј"],["й","ј"],["Ы","И"],["ы","и"],["Э","Е"],["э","е"],
    ["Ё","Јо"],["ё","јо"],["Ю","Ју"],["ю","ју"],["Я","Ја"],["я","ја"],
    ["Щ","Шт"],["щ","шт"],["Ь",""],["ь",""],["Ъ","А"],["ъ","а"]
  ]);
  value=[...value].map(ch=>charMap.has(ch)?charMap.get(ch):ch).join("");
  value=repairCyrillicWordHomoglyphs(value);
  return value;
}

export function normaliseMacedonianGeneratedText(text){
  return splitProtectedMacedonianSegments(String(text||"").normalize("NFKC"))
    .map(part=>part.protected?part.text:normaliseMacedonianUnprotectedText(part.text))
    .join("");
}

export function buildMacedonianRepairMessages({text,userText=""}={}){
  return [
    {
      role:"system",
      content:[
        MACEDONIAN_2017_SYSTEM_RULES,
        "",
        "You are a language-quality repair pass, not a new legal analyst.",
        "You are the independent Macedonian language editor in a fail-closed release firewall. You have no legal-authority role.",
        "МАКЕДОНСКА ЈАЗИЧНА РЕДАКЦИЈА: Препиши го нацртот на правилен стандарден литературен македонски јазик според Правописот од 2017 година.",
        "Не користи српски, бугарски, руски или хрватски форми и не создавај непостоечки македонски зборови. Исправи очигледни јазични изобличувања и печатни или морфолошки грешки.",
        "Провери ги неприродните правни форми и, кога контекстот го бара тоа, користи природни македонски облици како: постапка, поднесување, барање, решение, притвор, жалба, полномошно, подносител и правна основа.",
        "Користи едноставен и природен македонски речник. Кажи еве, не ево; назив, не наименование; права и обврски, не обврзки; банкарска сметка, не банска сметка. Не создавај нови зборови.",
        "Не користи немакедонски кирилични букви. Ако се појават такви форми, замени го целиот збор со правилен македонски еквивалент наместо механички да го пресловуваш ако тоа би го нарушило значењето.",
        "Rewrite the supplied draft into correct standard literary Macedonian only.",
        "Preserve the meaning, factual claims, dates, numbers, party names, parcel/case identifiers, headings and citation markers exactly unless a word itself is foreign-language contamination or an obvious malformed Macedonian word.",
        "Do not add new facts, laws, citations, deadlines, legal effects or recommendations.",
        "If the draft imported a foreign jurisdiction without the user requesting it, remove that foreign-law assertion and replace it with a bounded statement that the controlling North Macedonian legal source must be verified.",
        "Return only the corrected answer, with no commentary about the repair."
      ].join("\n")
    },
    {
      role:"user",
      content:[
        "USER REQUEST (context only):",
        String(userText||"").slice(0,4000),
        "",
        "DRAFT TO REPAIR:",
        String(text||"").slice(0,24000)
      ].join("\n")
    }
  ];
}
