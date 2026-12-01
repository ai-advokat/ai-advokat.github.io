// Bounded educational explanation, not a model answer or current-law opinion.
// Official judicial source: U. no. 74/2023 (published 2024), discusses ZPP arts. 175 and 337.
export const PROCEDURAL_CONCEPT_COMPARISON_VERSION="R32_PROCEDURAL_CONCEPT_COMPARISON_V1";
export const PROCEDURAL_CONCEPT_SOURCE=Object.freeze({
  title:"Уставен суд — У.бр.74/2023 (објавено 2024)",
  url:"https://ustavensud.mk/2024/01/%D0%A3-%D0%B1%D1%80-742023/",
  jurisdiction:"MK",
  authorityClass:"official_domestic_court_decision",
  currentLawAuthority:false,
  sourceBoundary:"Концептуално разграничување според законските одредби разгледани во одлуката; не е потврда на тековната редакција или рок во конкретен предмет."
});

// Fully anchored, narrowly scoped to stand-alone Macedonian concept questions.
// Never intercept case analysis, drafting, deadlines, comparative law or translations.
export function isProceduralConceptComparisonRequest(value){
  const q=String(value||"").normalize("NFKC").trim().toLocaleLowerCase("mk").replace(/\s+/gu," ");
  return /^(?:(?:која е|каква е) разликата (?:помеѓу|меѓу)|објасни(?: ми)? ја разликата (?:помеѓу|меѓу)|разлика (?:помеѓу|меѓу)) (?:тужба(?:та)? и жалба(?:та)?|жалба(?:та)? и тужба(?:та)?)[.?!]?(?: објасни(?: ми)? на (?:литературен )?македонски јазик[.?!]?)?$/u.test(q);
}

export function formatProceduralConceptComparison(){
  return [
    "Тужбата и жалбата се различни процесни инструменти.",
    "Тужбата е поднесок со кој, по правило, се поведува судска постапка и се бара судска заштита на право или правен интерес. Во парничната постапка, тужителот може, на пример, да бара исплата на долг или надомест на штета.",
    "Жалбата е правен лек со кој овластено лице оспорува веќе донесена одлука и бара нејзино преиспитување, изменување или укинување, кога законот го дозволува тоа. Во парничната постапка таа може да се однесува на првостепена пресуда.",
    "Пример: доверител поднесува тужба за неисплатен долг. Ако странката не е задоволна од првостепената пресуда, може да изјави жалба доколку се исполнети законските услови.",
    "Во управната материја редоследот и надлежноста зависат од видот на актот и постапката. Не постои универзално правило дека тужбата секогаш следува по жалба. Точниот рок, надлежниот орган и правните последици бараат проверка на применливиот закон и неговата важечка редакција.",
    "Извор за парничното разграничување: Уставен суд, У.бр.74/2023, во кој се разгледуваат одредбите за поведување парнична постапка и жалба против првостепена пресуда. Ова е општо објаснување, не правно мислење за конкретен предмет."
  ].join("\n\n");
}

// R33: source-reviewed educational entry, not a case-specific legal opinion.
export const PRESUMPTION_OF_INNOCENCE_VERSION="R33_PRESUMPTION_OF_INNOCENCE_V1";
export const PRESUMPTION_OF_INNOCENCE_SOURCES=Object.freeze([
  Object.freeze({title:"Уставен суд — У.бр.149/2013 (2014)",url:"https://ustavensud.mk/2014/05/1492013-0-1/",jurisdiction:"MK",authorityClass:"official_domestic_court_decision",currentLawAuthority:false,sourceBoundary:"Член 13 од Уставот и член 2 од ЗКП, како што се разгледани во одлуката."}),
  Object.freeze({title:"Уставен суд — У.бр.99/2024",url:"https://ustavensud.mk/2024/06/%D0%A3-%D0%B1%D1%80-992024/",jurisdiction:"MK",authorityClass:"official_domestic_court_decision",currentLawAuthority:false,sourceBoundary:"Начелата од членовите 2 и 4 од ЗКП, разгледани во одлуката."}),
  Object.freeze({title:"ЕСЧП — Водич за член 6 (кривичен аспект), §§ 409–410",url:"https://ks.echr.coe.int/documents/d/echr-ks/guide_art_6_criminal_eng",jurisdiction:"ECHR",authorityClass:"official_court_educational_guide",currentLawAuthority:false,sourceBoundary:"Судски водич за товарот на докажувањето; не е пресуда или самостоен обврзувачки пропис."})
]);

export function isPresumptionOfInnocenceRequest(value){
  const q=String(value||"").normalize("NFKC").trim().toLocaleLowerCase("mk").replace(/\s+/gu," ");
  return /^(?:(?:што е|што значи|објасни(?: ми)? ја|дефинирај ја) )?презумпција(?:та)? на невиност(?:(?: и какво е нејзиното значење| и кое е нејзиното значење| и што значи) во кривичната постапка| во кривичната постапка)?[.?!]?(?: објасни(?: ми)? на (?:литературен )?македонски јазик[.?!]?)?$/u.test(q);
}

export function formatPresumptionOfInnocence(){
  return [
    "Презумпцијата на невиност е уставно и процесно начело. Обвинетото лице се смета за невино сè додека неговата вина не биде утврдена со правосилна судска одлука.",
    "Товарот на докажувањето на вината е на обвинението. Обвинетиот не е должен да ја докажува својата невиност. Сомневањето во релевантните факти се разрешува во корист на обвинетиот (in dubio pro reo).",
    "Притворот и другите законски процесни мерки не се доказ за вина. Нивните услови се проверуваат посебно.",
    "Правна основа: член 13 став 1 од Уставот, член 2 и член 4 од Законот за кривичната постапка, член 6 став 2 од Европската конвенција за човекови права. Општо објаснување; за конкретен предмет се проверува важечката редакција."
  ].join("\n\n");
}
