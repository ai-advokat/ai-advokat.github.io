// Reviewed, versioned PUBLIC UI strings only. Never writes to a shared cache.
// A review declaration is metadata; the repository's Human Gate authorises publication.
export const UI_PUBLIC_PACK_VERSION="AI_ADVOCAT_PUBLIC_UI_TRANSLATION_PACK_V1";
export const UI_PUBLIC_PACK_MAX_ENTRIES=2048;
export const UI_PUBLIC_PACK_MAX_BYTES=2_000_000;
const LANGUAGES=new Set("sq ar bn bs bg zh hr en eo fr de el ha he hi hu id it ja ko la fa pt pa ru sr sl es sw tr ur vi".split(" "));
// "No" is an identifier prefix only when followed by a numeric identifier.
// Otherwise ordinary Albanian words such as noterizuar and norma, or "No Voice",
// are falsely treated as immutable legal citations.
const PROTECTED=/https?:\/\/[^\s<>"']+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|10\.\d{4,9}\/[A-Z0-9._;()\/:+-]+|@cf\/[A-Z0-9._\/-]+|\b(?:Human Gate|LEGAL HOLD|PRODUCTION NO-GO|AI Advokat|HUDOC|EUR-Lex|Zenodo|ORCID)\b|\b(?:Article|Art\.?|Член|чл\.?)\s*\d+[A-ZА-Я]?\b|\b(?:Case|case|предмет|Предмет|бр\.?)\s*[A-ZА-Я0-9][A-ZА-Я0-9./-]*\b|\bNo\.?\s*(?=[A-ZА-Я0-9./-]*[0-9])[A-ZА-Я0-9][A-ZА-Я0-9./-]*\b|\b\d{1,4}\/\d{2,4}\b|\b\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}\b|[A-Z0-9_.-]+\.(?:pdf|docx|zip|json|html|txt|md)\b/giu;
const tokens=value=>[...String(value).matchAll(new RegExp(PROTECTED.source,PROTECTED.flags))].map(x=>x[0]);
const numericTokens=value=>String(value).match(/\d+(?:[.,:/-]\d+)*/g)||[];

export function isPublicUiPackLanguage(language){
  return LANGUAGES.has(language);
}

export function validateReviewedPublicUiPack(pack,language){
  if(!isPublicUiPackLanguage(language)||!pack||pack.version!==UI_PUBLIC_PACK_VERSION||pack.language!==language) return null;
  if(pack.scope!=="public_fixture_requested_units"||!/^[0-9a-f]{40}$/.test(String(pack.sourceRevision||""))||!/^[0-9a-f]{64}$/.test(String(pack.inventorySha256||""))) return null;
  const review=pack.review;
  if(review?.status!=="approved"||typeof review.reviewedBy!=="string"||!review.reviewedBy.trim()||review.reviewedBy.length>160||typeof review.reviewedAt!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(review.reviewedAt)||!Number.isFinite(Date.parse(review.reviewedAt))) return null;
  if(!Array.isArray(pack.entries)||!pack.entries.length||pack.entries.length>UI_PUBLIC_PACK_MAX_ENTRIES) return null;
  const out=Object.create(null);
  for(const row of pack.entries){
    const source=row?.source,text=row?.text;
    if(typeof source!=="string"||!source.trim()||source.trim().length>1200||source.length>1600||typeof text!=="string"||!text.trim()||text.length>3600||Object.hasOwn(out,source)) return null;
    if(JSON.stringify(tokens(source))!==JSON.stringify(tokens(text))) return null;
    // Also preserve quantities and deadlines not caught by the citation regex.
    if(JSON.stringify(numericTokens(source))!==JSON.stringify(numericTokens(text))) return null;
    out[source]=text;
  }
  return out;
}

export async function loadReviewedPublicUiPack(language,{fetcher=globalThis.fetch}={}){
  if(!isPublicUiPackLanguage(language)||typeof fetcher!=="function") return Object.create(null);
  try{
    const response=await fetcher("/data/ui-translations/"+language+".json",{
      credentials:"omit",cache:"no-cache",signal:AbortSignal.timeout(2000)
    });
    if(!response.ok||Number(response.headers?.get("Content-Length")||0)>UI_PUBLIC_PACK_MAX_BYTES) return Object.create(null);
    const raw=await response.text();
    if(raw.length>UI_PUBLIC_PACK_MAX_BYTES) return Object.create(null);
    return validateReviewedPublicUiPack(JSON.parse(raw),language)||Object.create(null);
  }catch{return Object.create(null);}
}
