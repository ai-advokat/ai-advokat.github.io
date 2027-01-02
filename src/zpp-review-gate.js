// 16 January is the start of a review hold, not a legal date of application.
const QUARANTINE_FROM='2027-01-16';
const SOURCE='https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234';
const COURT_SOURCE='https://ustavensud.mk/2026/10/%D1%83-%D0%B1%D1%80-106-2026/';
// R89: operator supplied the complete 151/2026 issue. Printed and PDF page 59 verified.
// Cryptographic signatures validated; certificate trust/full file coverage not established.
function transitionEvidence(){
  return {
    status:'original_issue_received_content_checked',originalPdfReceived:true,originalPdfVerified:false,originalPageContentVerified:true,legalReviewRequired:true,
    document:{sha256:'61e5f84906ab586df3bea07d74967f3827c8ef5fc40cd7f3775bef80bdd21fa7',issue:'151/2026',act:2194,pdfPage:59,printedPage:59,column:2,signaturesMathValid:2,certificateTrustVerified:false,entireFileSignatureCoverageVerified:false,directPublicPdfVerified:false},
    registry:{url:SOURCE,published:'2026-07-08',entryIntoForce:'2026-07-16',applicationDateListed:'2027-01-18'},
    quarantineFrom:QUARANTINE_FROM,
    court:{url:COURT_SOURCE,decision:'У.бр.106/2026',date:'2026-10-07',section:'IV'},
    provisions:[
      {article:517,status:'operator_supplied_original_page_checked',summary:'Ако пред почетокот на примената е донесена првостепена пресуда или решение со кое завршува првостепената постапка, постапката се спроведува според претходниот ЗПП; по укинување на таквата одлука по почетокот на примената, натамошната постапка се спроведува според новиот ЗПП.',pdfPage:59,column:2},
      {article:518,status:'original_page_checked_and_court_corroborated',pdfPage:59,column:2,summary:'Претходниот ЗПП престанува да важи со почетокот на примената на новиот закон.',priorGazetteIssues:['79/2005','110/2008','83/2009','116/2010','124/2015']},
      {article:519,status:'original_page_checked_and_court_corroborated',pdfPage:59,column:2,summary:'Општата примена следи по шест месеци од стапувањето во сила; за наведените електронски постапки од член 103 е предвиден посебен рок од 18 месеци.',generalMonths:6,exceptionArticle:103,exceptionMonths:18}
    ],
    dateSelectionAuthorized:false,articleImportAuthorized:false
  };
}
const NAMED=/(?:^|[^\p{L}\p{N}])(?:зпп|zpp|закон(?:от)?\s+за\s+парничната\s+постапка|(?:north macedonian|macedonian)\s+law\s+on\s+civil\s+procedure)(?=$|[^\p{L}\p{N}])/iu;
export const namesZpp=value=>NAMED.test(String(value??''));
export function zppReviewHold(instrument,date=null){
  if(instrument!=='mk:zpp') return null;
  let reference=null;
  if(typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)){
    const t=Date.parse(date+'T00:00:00Z');
    if(Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===date)reference=date;
  }
  if(reference&&reference<QUARANTINE_FROM) return null;
  return {
    ok:false,error:reference?'zpp_transition_review_required':'zpp_reference_date_required',
    classification:'HOLD',versions:[],
    message:'Не е избрана применлива верзија на ЗПП. Наведете релевантен датум. Дали пред почетокот на примената била донесена првостепена пресуда или решение со кое завршила првостепената постапка? Ако да, дали и кога одлуката била укината? Не внесувајте лични податоци. Преодните правила и календарскиот датум бараат правна проверка. Уставниот суд (У.бр.106/2026) ги потврдува правилата од чл. 518–519, вклучително посебниот рок за наведените електронски постапки од чл. 103. ЛДБИС наведува 18.01.2027; 16.01.2027 е само праг за претпазливост. Чл. 517–519 се проверени на стр. 59 од доставеното целосно издание 151/2026; доверливоста на сертификатите, директната официјална PDF врска и применливоста за конкретен предмет остануваат за човечка правна проверка.',
    source:{title:'Службен весник бр. 151/2026 · чл. 517–519',url:SOURCE,documentPage:59,documentPageVerified:true,documentSha256:"61e5f84906ab586df3bea07d74967f3827c8ef5fc40cd7f3775bef80bdd21fa7",sourceRole:"official_registry_and_operator_supplied_issue_page"},
    transitionEvidence:transitionEvidence(),
    articleMap:{kind:'related_provisions_not_substitutions',verificationStatus:'candidate_heading_locators_verified_mapping_not_approved',historicEdition:'7/2011 + 124/2015',candidateEdition:'151/2026',entries:[
      {historic:184,historicPage:23,candidate:183,candidatePage:24,candidateColumn:1,priorCandidatePage:47},
      {historic:274,historicPage:32,candidate:284,candidatePage:34,candidateColumn:2,priorCandidatePage:69},
      {historic:322,historicPage:38,candidate:342,candidatePage:41,candidateColumn:2,priorCandidatePage:85}
    ]},providerCalled:false
  };
}
