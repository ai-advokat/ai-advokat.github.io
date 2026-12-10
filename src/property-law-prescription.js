import {requestsPropertyComparativeAnalysis,requestsPropertyPleading,propertyAdversarialAnalysis} from "./source-first-adversarial-analysis.js";

export const PROPERTY_LAW_PRESCRIPTION_VERSION="AI_ADVOCAT_PROPERTY_LAW_PRESCRIPTION_V1";

export const PROPERTY_LAW_PRESCRIPTION_SNAPSHOT=Object.freeze({
  jurisdiction:"MK",
  verifiedOn:"2026-11-08",
  instrument:Object.freeze({
    title:"Закон за сопственост и други стварни права",
    officialUrl:"https://www.pravda.gov.mk/upload/Documents/%D0%97%D0%B0%D0%BA%D0%BE%D0%BD%20%D0%B7%D0%B0%20%D1%81%D0%BE%D0%BF%D1%81%D1%82%D0%B2%D0%B5%D0%BD%D0%BE%D1%81%D1%82%20%D0%B8%20%D0%B4%D1%80.%D1%81%D1%82%D0%B2%D0%B0%D1%80%D0%BD%D0%B8%20%D0%BF%D1%80%D0%B0%D0%B2%D0%B0%20-%20%D1%80%D0%B5%D0%B4%D0%B0%D0%BA%D1%86%D0%B8%D1%81%D0%BA%D0%B8%20%D0%BF%D1%80%D0%B5%D1%87%D0%B8%D1%81%D1%82%D0%B5%D0%BD%283%29.pdf",
    ldbisUrl:"https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=6552",
    activeLineage:"Сл. весник на РМ бр. 18/2001, 92/2008, 139/2009 и 35/2010"
  }),
  constitutionalCourt:Object.freeze({
    title:"Уставен суд · 90/2009-0-1",
    url:"https://ustavensud.mk/2009/10/902009-0-1/",
    doctrine:"одржувачката (usucapio) е оригинерен начин на стекнување право на сопственост преку квалификувано/совесно владение и протек на законско време"
  }),
  currentLineageCheck:Object.freeze({
    title:"LDBIS · Закон за сопственост и други стварни права",
    url:"https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=6552",
    checkedOn:"2026-11-08",
    activeLineage:"Сл. весник на РМ бр. 18/2001, 92/2008, 139/2009 и 35/2010"
  }),
  provisions:Object.freeze([
    Object.freeze({article:"124",role:"стекнување право на сопственост со одржувачка"}),
    Object.freeze({article:"125",role:"пресметување на времето за одржувачка"}),
    Object.freeze({article:"163",role:"деклараторна тужба за утврдување на правото"})
  ])
});

function norm(value){
  return String(value||"")
    .normalize("NFKC")
    .toLocaleLowerCase("mk")
    .replace(/[ќ]/g,"к")
    .replace(/[čć]/g,"c")
    .replace(/[ž]/g,"z")
    .replace(/[š]/g,"s")
    .replace(/\s+/g," ")
    .trim();
}

export function isPropertyPrescriptionQuery(query){
  const q=norm(query);
  if(!q) return false;
  const exact=/(?:одржувачк|odrzuvack|odrzhuvachk|usucapio|usucapi|acquisitive prescription)/u.test(q);
  if(exact) return true;

  const longPossession=/(?:долготрајн|долгогодишн|повеке\s+години|20\s+години|10\s+години).*?(?:владени|посед)/u.test(q)
    || /(?:владени|посед).*?(?:долготрајн|долгогодишн|повеке\s+години|20\s+години|10\s+години)/u.test(q);
  const propertyContext=/(?:сопственост|недвижн|имот|парцела|земјишт|кука|стан|стварн(?:о|и)\s+прав)/u.test(q);
  return longPossession&&propertyContext;
}

function asksDraft(query){
  return /(?:тужб|состави|подготви|изработи|напиши|поднесок|тужбено\s+барање)/u.test(norm(query));
}

function asksCaseLaw(query){
  return /(?:судск(?:а|и)\s+(?:практик|пракс)|пресуд|одлук|case\s*law)/u.test(norm(query));
}

function conceptAnswer({caseLawRequested=false,comparative=false}={}){
  const lines=[
    "ОДРЖУВАЧКА · СТВАРНО ПРАВО · SOURCE-FIRST",
    "",
    "„Одржувачка“ (usucapio) е стварноправен институт и оригинерен начин на стекнување право на сопственост. Не значи „одржување“ во секојдневна смисла.",
    "",
    "Правната суштина е: долготрајна фактичка власт врз туѓа ствар може, под законски утврдени услови, да се претвори во право на сопственост.",
    "",
    "КЛУЧНИ ПРЕТПОСТАВКИ",
    "1. Владение — лицето фактички ја држи/користи стварта како владетел.",
    "2. Совесност — владетелот не знае ниту според околностите треба да знае дека стварта не му припаѓа.",
    "3. Законитост — за пократкиот рок владението мора да се заснова на правен основ подобен за стекнување сопственост и да не е стекнато со сила, измама или злоупотреба.",
    "4. Протек на законски рок.",
    "",
    "ЧЛЕН 124 · РОКОВИ",
    "• Подвижна ствар: совесен и законит држател — 3 години.",
    "• Недвижна ствар: совесен и законит држател — 10 години.",
    "• Подвижна ствар: совесен држател — 10 години.",
    "• Недвижна ствар: совесен држател — 20 години.",
    "",
    "ЧЛЕН 125 · СМЕТАЊЕ НА ВРЕМЕТО",
    "Рокот почнува од денот кога држателот стапил во владение. Под законските услови може да се засмета и времето на претходниците; прекинот и застојот се ценат според правилата на законот.",
    "",
    "ВАЖНО",
    "Само тоа што некој долго време користел недвижност НЕ значи автоматски дека стекнал сопственост. Судот мора да ги цени видот и квалитетот на владението, совесноста, евентуалната законитост, точниот почеток и континуитет на владението, прекините, идентитетот на недвижноста и сите спротивни права.",
    "",
    "ПРАВНА КВАЛИФИКАЦИЈА",
    "Ова е стварноправен однос, а не облигационен однос и не е обична владетелска заштита. Кога се бара судско признавање на стекнатото право, суштината е утврдување право на сопственост по основ на одржувачка."
  ];
  if(caseLawRequested){
    lines.push(
      "",
      "СУДСКА ПРАКСА · PROVENANCE GATE",
      "Конкретни пресуди не се наведуваат автоматски. За секој предмет мора да се проверат официјалниот item, бројот на предметот, фактичката матрица, правниот став, конечноста и тековната применливост пред да се третира како authority."
    );
  }
  if(comparative) lines.push("",...propertyAdversarialAnalysis());
  lines.push(
    "",
    "HUMAN GATE",
    "За конкретен предмет провери: точна недвижност/ствар, катастарски податоци, кога и како започнало владението, правен основ, совесност, континуитет, претходници во владение, евентуални спорови/прекини и важечката верзија на Законот за сопственост и други стварни права."
  );
  return lines.join("\n");
}

function draftAnswer({caseLawRequested=false,comparative=false}={}){
  return [
    "ТУЖБА ЗА УТВРДУВАЊЕ ПРАВО НА СОПСТВЕНОСТ ПО ОСНОВ НА ОДРЖУВАЧКА",
    "",
    "SOURCE-FIRST · СТВАРНО ПРАВО · HUMAN GATE",
    "",
    "ДО: [СТВАРНО И МЕСНО НАДЛЕЖЕН ОСНОВЕН СУД — ДА СЕ ПРОВЕРИ]",
    "",
    "Тужител: [ИМЕ / НАЗИВ, АДРЕСА]",
    "Тужен: [ИМЕ / НАЗИВ, АДРЕСА]",
    "",
    "Предмет: Утврдување право на сопственост стекнато со одржувачка",
    "",
    "I. НЕДВИЖНОСТ / СТВАР",
    "[Прецизно наведи КП, КО, имотен лист, површина, објект/дел, граници и друг идентификатор. Идентитетот на предметот мора да биде доказно врзан.]",
    "",
    "II. ФАКТИЧКА ОСНОВА НА ВЛАДЕНИЕТО",
    "1. Тужителот стапил во владение на [ДАТУМ / ПЕРИОД] врз основа на [ДОГОВОР / НАСЛЕДУВАЊЕ / ДРУГ ФАКТ — ДА СЕ ДОКАЖЕ].",
    "2. Од тој момент владението било континуирано, јавно и фактички остварувано преку [ОПИШИ КОРИСТЕЊЕ, ОДРЖУВАЊЕ, ПЛАЌАЊА, ГРАДБА, ОГРАДУВАЊЕ И СЛ. — САМО ДОКОЛКУ ПОСТОЈАТ ДОКАЗИ].",
    "3. Тужителот бил совесен затоа што [КОНКРЕТНИ ФАКТИ ОД КОИ ПРОИЗЛЕГУВА УВЕРУВАЊЕТО ДЕКА ИМА ПРАВО].",
    "4. Ако се бара пократкиот рок, мора посебно да се наведе и докаже законитоста на владението и правниот основ.",
    "5. [Ако е релевантно] Во рокот се засметува и владението на претходникот [ИМЕ], со доказ за правното/фактичкото следство.",
    "",
    "III. ПРАВНА ОСНОВА",
    "Член 124 од Законот за сопственост и други стварни права ги уредува условите и роковите за стекнување сопственост со одржувачка.",
    "Член 125 го уредува почетокот и пресметувањето на времето потребно за одржувачка и засметувањето на времето на претходниците.",
    "Член 163 предвидува заштита на правото на сопственост и со тужба за утврдување на правото (деклараторна тужба).",
    "",
    "IV. ДОКАЗИ",
    "1. Имотен лист / катастарски податоци.",
    "2. Исправи за правниот основ или потеклото на владението, ако постојат.",
    "3. Даночни, комунални или други документи — само како фактички докази, не како автоматски доказ за сопственост.",
    "4. Сведоци за почетокот, континуитетот и начинот на владение.",
    "5. Фотографии, геодетски елаборати, стари договори, оставински акти или други релевантни исправи.",
    "",
    "V. ТУЖБЕНО БАРАЊЕ",
    "Се предлага судот да утврди дека тужителот стекнал право на сопственост по основ на одржувачка врз точно означената ствар/недвижност, доколку по изведување на доказите утврди дека се исполнети законските претпоставки.",
    "",
    ...(caseLawRequested ? [
      "VI. СУДСКА ПРАКСА · PROVENANCE GATE",
      "Не внесувај конкретен број на предмет без проверен официјален item-level извор. Одлуката мора да биде фактички споредлива и да го обработува токму член 124/125, совесноста, законитоста и почетокот/континуитетот на владението.",
      ""
    ] : []),
    ...(comparative ? [...propertyAdversarialAnalysis(),""] : []),
    "HUMAN GATE ПРЕД ПОДНЕСУВАЊЕ",
    "Провери: надлежност, пасивна легитимација, точниот катастарски идентитет, правниот интерес, почетокот на владението, совесноста, законитоста ако се бара пократок рок, прекини/застои, претходници, јавни книги, евентуална државна/јавна сопственост и важечката верзија на законите.",
    "",
    "Овој текст е работен source-first scaffold; конкретното тужбено барање мора да се усогласи со фактите и доказите во предметот."
  ].join("\n");
}

export function formatPropertyPrescriptionAnswer(query){
  if(!isPropertyPrescriptionQuery(query)) return null;
  const comparative=requestsPropertyComparativeAnalysis(query);
  const caseLawRequested=asksCaseLaw(query);
  const drafting=comparative ? requestsPropertyPleading(query) : asksDraft(query);
  return drafting
    ? draftAnswer({caseLawRequested,comparative})
    : conceptAnswer({caseLawRequested,comparative});
}

export function propertyPrescriptionLegalSources(){
  const snapshot=PROPERTY_LAW_PRESCRIPTION_SNAPSHOT;
  return [
    {
      title:snapshot.instrument.title+" · членови 124, 125 и 163",
      url:snapshot.instrument.officialUrl,
      jurisdiction:"MK",
      authorityClass:"official_ministry_legal_text",
      relation:"primary_statutory_basis",
      articles:["124","125","163"],
      verifiedOn:snapshot.verifiedOn
    },
    {
      title:snapshot.constitutionalCourt.title,
      url:snapshot.constitutionalCourt.url,
      jurisdiction:"MK",
      authorityClass:"constitutional_court_official",
      relation:"doctrinal_interpretation_of_usucapio",
      verifiedOn:snapshot.verifiedOn
    },
    {
      title:snapshot.currentLineageCheck.title,
      url:snapshot.currentLineageCheck.url,
      jurisdiction:"MK",
      authorityClass:"ministry_legal_database_metadata",
      relation:"active_statute_lineage_metadata",
      verifiedOn:snapshot.verifiedOn
    }
  ];
}
