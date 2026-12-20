import { writeFile } from 'node:fs/promises';
const revision = '1234567890abcdef1234567890abcdef12345678';
const sha256 = 'ab'.repeat(32);
const checkedAt = '2026-12-20T09:00:00Z';
const row = (key, more = {}) => ({status:'PASS', revision, checkedAt, ref:'synthetic:'+key, ...more});
const ready = {
  kind:'synthetic', revision,
  preview:row('preview',{bodySha:revision,headerSha:revision}),
  d1Isolation:row('preview-test-d1',{certifiedBy:'Synthetic reviewer',bindingRef:'synthetic:binding',bindingIsTestOnly:true,productionBindingExcluded:true}),
  pages:row('pages',{deploymentSha:revision,renderedSha:revision,completeInventory:true,assets:[{path:'/app.js',expectedSha256:sha256,observedSha256:sha256}]}),
  zpp:row('zpp',{articles:Object.fromEntries(['184','274','322'].map((n)=>[n,row('zpp-'+n,{originalBytesSha256:sha256,originalSourceRef:'synthetic:source-'+n,reviewedBy:'Synthetic reviewer',reviewedAt:checkedAt,datedTests:[row('dated-'+n,{asOf:'2026-12-19'})]})]))}),
  provider:row('provider',{tests:Object.fromEntries(['FINAL20','R3','botA','botB','translation','microphone'].map((n)=>[n,row('test-'+n,{realProvider:true,mock:false,providerRef:'synthetic:provider',...(n==='FINAL20'?{passedCases:20,acceptanceCases:20}:{})})]))}),
  zip:row('zip',{sha256,cleanExtract:true,smokeFromExtract:true,smoke:row('zip-smoke')}),
  approval:row('approval',{approvedBy:'Synthetic reviewer',decision:'APPROVE_EXACT_RELEASE',zipSha256:sha256,checkedAt:'2026-12-20T09:10:00Z'}),
};
const hold = structuredClone(ready);
hold.preview.bodySha = 'f'.repeat(40);
hold.provider.tests.microphone.status = 'NOT_TESTED';
delete hold.approval;
for (const [name,val] of Object.entries({ready,hold})) {
 await writeFile(new URL(`synthetic-${name}.json`,import.meta.url), JSON.stringify(val,null,2)+'\n');
}
