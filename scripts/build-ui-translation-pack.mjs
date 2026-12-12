// Offline inventory/review compiler. No network, provider calls or publication.
// Usage: node scripts/build-ui-translation-pack.mjs inventory.json reviewed.json candidate.json
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {UI_PUBLIC_PACK_VERSION,UI_PUBLIC_PACK_MAX_ENTRIES,UI_PUBLIC_PACK_MAX_BYTES,isPublicUiPackLanguage,validateReviewedPublicUiPack} from "../assets/ui-translation-pack.mjs";
export const UI_INVENTORY_VERSION="AI_ADVOCAT_PUBLIC_UI_TRANSLATION_INVENTORY_V1";
const scope="public_fixture_requested_units";
const digest=value=>createHash("sha256").update(JSON.stringify(value),"utf8").digest("hex");

export function buildPublicUiInventory({sourceRevision,language,sources}){
  if(!/^[0-9a-f]{40}$/.test(String(sourceRevision||""))||!isPublicUiPackLanguage(language)||!Array.isArray(sources)) throw new Error("invalid_inventory_identity");
  const unique=[...new Set(sources)].sort();
  if(!unique.length||unique.length>UI_PUBLIC_PACK_MAX_ENTRIES||unique.some(s=>typeof s!=="string"||!s.trim()||s.trim().length>1200||s.length>1600)) throw new Error("invalid_inventory_sources");
  const body={version:UI_INVENTORY_VERSION,scope,sourceRevision,language,sources:unique};
  return {...body,inventorySha256:digest(body)};
}

export function compileReviewedPublicUiPack(inventory,reviewed){
  const expected=buildPublicUiInventory(inventory);
  if(inventory.version!==expected.version||inventory.scope!==scope||inventory.inventorySha256!==expected.inventorySha256) throw new Error("inventory_integrity_mismatch");
  if(reviewed?.inventorySha256!==expected.inventorySha256||reviewed?.language!==expected.language||reviewed?.sourceRevision!==expected.sourceRevision) throw new Error("review_inventory_mismatch");
  const pack={
    version:UI_PUBLIC_PACK_VERSION,scope,sourceRevision:expected.sourceRevision,language:expected.language,
    inventorySha256:expected.inventorySha256,review:reviewed.review,entries:reviewed.entries
  };
  const rows=validateReviewedPublicUiPack(pack,expected.language);
  if(!rows||Object.keys(rows).length!==expected.sources.length||expected.sources.some(s=>!Object.hasOwn(rows,s))) throw new Error("missing_unreviewed_or_invalid_translation");
  // Deterministic output ordered by the inventory; no source keys added by translation.
  pack.entries=expected.sources.map(source=>({source,text:rows[source]}));
  if(Buffer.byteLength(JSON.stringify(pack),"utf8")>UI_PUBLIC_PACK_MAX_BYTES) throw new Error("pack_too_large");
  return pack;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [inventoryPath,reviewPath,outPath]=process.argv.slice(2);
  if(!inventoryPath||!reviewPath||!outPath) throw new Error("Usage: node scripts/build-ui-translation-pack.mjs inventory.json reviewed.json candidate.json");
  const inventory=JSON.parse(await readFile(inventoryPath,"utf8"));
  const reviewed=JSON.parse(await readFile(reviewPath,"utf8"));
  const pack=compileReviewedPublicUiPack(inventory,reviewed);
  // Never overwrite a prior candidate; this command has no deploy action.
  await writeFile(outPath,JSON.stringify(pack,null,2)+"\n",{flag:"wx"});
  console.log(JSON.stringify({candidate:true,language:pack.language,entries:pack.entries.length,inventorySha256:pack.inventorySha256}));
}
