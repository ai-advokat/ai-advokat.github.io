// R6.4: explicit SQ release path. Read-only validation; never approves or publishes a pack.
import {createHash} from "node:crypto";
import {lstatSync,readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {buildPublicUiInventory,compileReviewedPublicUiPack} from "./build-ui-translation-pack.mjs";
import {UI_PUBLIC_PACK_MAX_BYTES} from "../assets/ui-translation-pack.mjs";

export const SQ_PACK_PATH="data/ui-translations/sq.json";
export const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");

export function verifySqPackBytes(bytes){
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>UI_PUBLIC_PACK_MAX_BYTES) throw new Error("invalid_sq_pack_size");
  const pack=JSON.parse(bytes.toString("utf8"));
  if(pack?.language!=="sq"||!Array.isArray(pack.entries)) throw new Error("invalid_sq_pack_identity");
  const inventory=buildPublicUiInventory({sourceRevision:pack.sourceRevision,language:"sq",sources:pack.entries.map(row=>row.source)});
  const compiled=compileReviewedPublicUiPack(inventory,pack);
  // Match the compiler's complete metadata and rows, not a self-declared hash alone.
  if(JSON.stringify(compiled)!==JSON.stringify(pack)) throw new Error("noncanonical_sq_pack");
  return {sha256:sha256(bytes),entries:compiled.entries.length,inventorySha256:inventory.inventorySha256,sourceRevision:inventory.sourceRevision};
}

export function readOptionalSqReleasePack(path=SQ_PACK_PATH){
  let stat;
  try{stat=lstatSync(path);}catch(error){if(error?.code==="ENOENT")return null;throw error;}
  if(!stat.isFile()||stat.size>UI_PUBLIC_PACK_MAX_BYTES)throw new Error("invalid_sq_pack_file");
  return verifySqPackBytes(readFileSync(path));
}

// Browser must actually have received the exact expected pack. A mixed
// static/provider result still needs successful provider responses for missing units.
export function sqBrowserProof({expectedPack=null,observedPacks=[],state={},successfulResponses=0,failedResponses=0}={}){
  const collected=state.collectedUnits;
  const matched=state.packMatchedUnits;
  const applied=state.packAppliedUnits;
  const pending=state.pendingUnits;
  const complete=state.translationState==="ready"&&state.translationScope==="all_collected_ui_units"
    &&Number.isSafeInteger(collected)&&collected>0&&pending===0;
  const exactPack=Boolean(expectedPack&&observedPacks.length>0&&observedPacks.every(row=>row.status===200&&row.sha256===expectedPack.sha256));
  const unexpectedPack=!expectedPack&&observedPacks.some(row=>row.status===200);
  const validApplication=Number.isSafeInteger(matched)&&Number.isSafeInteger(applied)&&matched>=0&&matched<=collected&&applied===matched;
  const staticComplete=exactPack&&matched===collected&&applied===collected;
  const providerComplete=successfulResponses>0;
  const pass=complete&&validApplication&&failedResponses===0&&!unexpectedPack&&(expectedPack?exactPack:matched===0)&&(staticComplete||providerComplete);
  return {pass,complete,exactPack,staticComplete,providerComplete,unexpectedPack,mode:staticComplete?"reviewed_static_pack":providerComplete?"live_or_mixed":"unverified"};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const result=readOptionalSqReleasePack(process.argv[2]||SQ_PACK_PATH);
  console.log(JSON.stringify({sqPack:result?"validated_metadata_and_inventory":"absent",...result}));
}
