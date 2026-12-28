import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectPdfBytes,inspectEditionText,stagingOperatorPlan} from '../scripts/r81-operator-preflight.mjs';
const read=p=>readFileSync(p,'utf8');
const config=()=>({production:JSON.parse(read('wrangler.jsonc')),staging:JSON.parse(read('wrangler.staging.jsonc')),workflow:read('.github/workflows/private-zoki-uat-activation.yml')});
test('HTML error and truncated PDF cannot become candidate',()=>{
 for(const b of ['<html>503 Service Unavailable</html>','%PDF-1.7\ntruncated file'])assert.equal(inspectPdfBytes(Buffer.from(b)).status,'INVALID_PDF');
});
test('header and hash alone are never legal authenticity',()=>{
 const r=inspectPdfBytes(Buffer.from('%PDF-1.7\nsynthetic fake data, not an actual Gazette\n%%EOF\n'));
 assert.equal(r.status,'CANDIDATE_BYTES_ONLY');assert.match(r.sha256,/^[a-f0-9]{64}$/);
});
test('new law missing any transition heading is not a text candidate',()=>{
 const body='Закон за парничната постапка 2026 Член 517 Член 518 Член 519';
 assert.equal(inspectEditionText('151/2026',body),true);
 for(const n of ['517','518','519'])assert.equal(inspectEditionText('151/2026',body.replace(n,'500')),false);
 assert.equal(inspectEditionText('124/2015',body),false);
});
test('operator plan does not claim remote authorization',()=>{
 const r=stagingOperatorPlan(config());assert.equal(r.status,'OWNER_REMOTE_VERIFICATION_REQUIRED');assert.equal(r.remoteVerified,false);assert.equal(r.authorized,false);assert.equal(r.exactCandidateDispatchAvailable,false);assert.equal(r.secretNames.length,3);
});
test('missing secret declaration and accidental production D1 alias stop plan',()=>{
 let c=config();c.workflow=c.workflow.replaceAll('secrets.UAT_OPENAI_API_KEY','secrets.WRONG');assert.equal(stagingOperatorPlan(c).status,'DECLARED_CONFIG_HOLD');
 c=config();c.staging.d1_databases[0].database_id=c.production.d1_databases[0].database_id;assert.equal(stagingOperatorPlan(c).status,'DECLARED_CONFIG_HOLD');
});
