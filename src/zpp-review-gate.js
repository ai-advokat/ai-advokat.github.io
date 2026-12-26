// 16 January is the start of a review hold, not a legal date of application.
const QUARANTINE_FROM='2027-01-16';
const SOURCE='https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234';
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
    message:'Не е избрана применлива верзија на ЗПП. Наведете релевантен датум. Дали пред почетокот на примената била донесена првостепена пресуда или решение со кое завршила првостепената постапка? Ако да, дали и кога одлуката била укината? Не внесувајте лични податоци. Преодните правила и календарскиот датум бараат правна проверка.',
    source:{title:'Службен весник бр. 151/2026 · чл. 517–519',url:SOURCE,documentPage:123},
    articleMap:{kind:'related_provisions_not_substitutions',historicEdition:'7/2011 + 124/2015',candidateEdition:'151/2026',entries:[
      {historic:184,historicPage:23,candidate:183,candidatePage:47},
      {historic:274,historicPage:32,candidate:284,candidatePage:69},
      {historic:322,historicPage:38,candidate:342,candidatePage:85}
    ]},providerCalled:false
  };
}
