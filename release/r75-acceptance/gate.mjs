import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const namedTests = ['FINAL20','R3','botA','botB','translation','microphone'];
const articles = ['184','274','322'];
const sha40 = /^[0-9a-f]{40}$/;
const sha64 = /^[0-9a-f]{64}$/;
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isGit = (v) => isStr(v) && sha40.test(v);
const isDigest = (v) => isStr(v) && sha64.test(v);
const isTime = (v) => isStr(v) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,19) === v.slice(0,19);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const validRef = (v) => isObj(v) && isStr(v.ref) && isTime(v.checkedAt);

export function evaluate(input) {
  const e = isObj(input) ? input : {};
  const rev = e.revision;
  const mode = e.kind === 'synthetic' || e.kind === 'manual' ? e.kind : 'invalid';
  const issues = [];
  const require = (test, issue) => { if (!test) issues.push(issue); };
  const stamp = (part) => isGit(rev) && part?.revision === rev;
  const gate = (key) => {
    const p = e[key];
    require(p?.status === 'PASS' && stamp(p) && validRef(p), `${key}: requires PASS, exact revision, evidence reference and UTC check time`);
    return isObj(p) ? p : {};
  };
  require(mode !== 'invalid', 'metadata: kind must be manual or synthetic');
  if (mode === 'manual') {
    const pending = [e];
    let syntheticMarker = false;
    while (pending.length && !syntheticMarker) {
      const v = pending.pop();
      if (typeof v === 'string' && /\bsynthetic(?::|\s)/i.test(v)) syntheticMarker = true;
      else if (v && typeof v === 'object') pending.push(...Object.values(v));
    }
    require(!syntheticMarker, 'metadata: synthetic fixtures cannot count as manual evidence');
  }
  require(isGit(rev), 'metadata: full lowercase 40-hex revision required');
  const preview = gate('preview');
  require(isGit(rev) && preview.bodySha === rev && preview.headerSha === rev,
    'preview: body and header must identify the exact candidate SHA');
  const isolation = gate('d1Isolation');
  require(isStr(isolation.certifiedBy) && isolation.bindingIsTestOnly === true
    && isolation.productionBindingExcluded === true && isStr(isolation.bindingRef)
    && isolation.ref !== preview.ref, 'd1Isolation: independent signed-off isolation evidence required');
  const pages = gate('pages');
  require(isGit(rev) && pages.renderedSha === rev && pages.deploymentSha === rev,
    'pages: deployment and observed page must identify the exact revision');
  const assets = Array.isArray(pages.assets) ? pages.assets : [];
  const paths = assets.map((a) => a?.path);
  require(pages.completeInventory === true && assets.length > 0 && new Set(paths).size === paths.length
    && assets.every((a) => isStr(a?.path) && isDigest(a?.expectedSha256) && a.observedSha256 === a.expectedSha256),
    'pages: complete unique asset inventory with SHA-256 parity required');
  const zpp = gate('zpp');
  for (const n of articles) {
    const a = isObj(zpp.articles) && Object.hasOwn(zpp.articles,n) ? zpp.articles[n] : undefined;
    require(a?.status === 'PASS' && stamp(a) && validRef(a) && isDigest(a.originalBytesSha256)
      && isStr(a.originalSourceRef) && isStr(a.reviewedBy) && isTime(a.reviewedAt)
      && Array.isArray(a.datedTests) && a.datedTests.length > 0 && a.datedTests.every((t) =>
        validRef(t) && stamp(t) && t.status === 'PASS' && /^\d{4}-\d\d-\d\d$/.test(t.asOf ?? '')
        && isTime(`${t.asOf}T00:00:00Z`)),
      `zpp.${n}: requires original-byte digest, cited source, review and passing dated tests`);
  }
  const live = gate('provider');
  for (const name of namedTests) {
    const t = isObj(live.tests) && Object.hasOwn(live.tests,name) ? live.tests[name] : undefined;
    require(t?.status === 'PASS' && stamp(t) && validRef(t) && t.realProvider === true
      && t.mock === false && isStr(t.providerRef) && (name !== 'FINAL20' || (
        t.acceptanceCases === 20 && t.passedCases === 20
      )), `provider.${name}: requires exact-revision real-provider evidence`);
  }
  const zip = gate('zip');
  require(isDigest(zip.sha256) && zip.cleanExtract === true && zip.smokeFromExtract === true
    && stamp(zip.smoke) && zip.smoke?.status === 'PASS' && validRef(zip.smoke),
    'zip: matching release archive digest and clean-extract smoke required');
  const approval = gate('approval');
  require(isStr(approval.approvedBy) && approval.decision === 'APPROVE_EXACT_RELEASE'
    && isDigest(zip.sha256) && approval.zipSha256 === zip.sha256
    && (!validRef(zip.smoke) || Date.parse(approval.checkedAt) >= Date.parse(zip.smoke.checkedAt)),
    'approval: explicit human decision for exact revision and final ZIP after smoke');
  return {
    schema: 'aiadv-r75-release-result/1', kind: mode, revision: isGit(rev) ? rev : null,
    status: issues.length ? 'HOLD' : mode === 'synthetic' ? 'SYNTHETIC_PASS_ONLY' : 'EVIDENCE_COMPLETE',
    authorized: false, issues,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = evaluate(JSON.parse(await readFile(process.argv[2], 'utf8')));
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.status === 'HOLD' ? 1 : 0;
  } catch {
    console.log(JSON.stringify({status:'HOLD', authorized:false, issues:['Could not read or parse evidence JSON.']}));
    process.exitCode = 1;
  }
}
