// R83 closed Worker creation only. No migrations, routes, DNS, provider or secret upload.
import {TARGET} from './r82-isolated-staging-preflight.mjs';
import {makeApi} from './r82-1-remote-initialize.mjs';
const base='/workers/scripts/'+TARGET.worker;
const check=(yes,msg)=>{if(!yes)throw Error(msg);};
const identity=d=>d?.uuid===TARGET.uuid&&d?.name===TARGET.database;
const metadata=async api=>{
 const list=await api('/d1/database?page=1&per_page=100');
 check(Array.isArray(list.result)&&list.result.length===1&&identity(list.result[0])&&(list.result_info?.total_count??1)===1,'D1 inventory not dedicated');
 check(identity((await api('/d1/database/'+TARGET.uuid)).result),'D1 identity mismatch');
};
export async function initialWorkerDeploy({api,deploy,report=console.log}){
 check((await api('/tokens/verify')).result?.status==='active','dedicated account token not active');
 await metadata(api);
 const before=(await api('/workers/scripts')).result;
 check(Array.isArray(before)&&before.length===0,'Worker inventory not empty; no overwrite or auto retry');
 report('R83 REMOTE PRECHECK PASS; one new closed Worker allowed');
 await deploy();
 await metadata(api);
 const after=(await api('/workers/scripts')).result;
 check(Array.isArray(after)&&after.length===1&&after[0].id===TARGET.worker,'unexpected Worker inventory after deployment');
 const sub=(await api(base+'/subdomain')).result;
 check(sub?.enabled===false&&sub?.previews_enabled===false,'Worker ingress not explicitly closed');
 const settings=(await api(base+'/settings')).result;
 const bindings=settings?.bindings;
 check(Array.isArray(bindings),'Worker bindings not returned');
 const d1=bindings.filter(b=>b.type==='d1');
 check(d1.length===1&&d1[0].name==='DB'&&(d1[0].id??d1[0].database_id)===TARGET.uuid,'Worker D1 binding mismatch');
 const vars={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''};
 check(bindings.every(b=>b===d1[0]||(b.name==='ASSETS'&&b.type==='assets')||(b.type==='plain_text'&&Object.hasOwn(vars,b.name)&&b.text===vars[b.name])),'unexpected Worker binding');
 check(Object.keys(vars).every(name=>bindings.some(b=>b.name===name&&b.type==='plain_text'&&b.text===vars[name])),'closed variables missing');
 report('R83 CLOSED WORKER DEPLOY PASS; HTTP/provider tests NOT TESTED');
 return {status:'CLOSED_DEPLOY_PASS',providerTests:'NOT TESTED'};
}
export { makeApi };
