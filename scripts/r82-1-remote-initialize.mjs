// R82.1 owner-operated initial schema migration. Never run from CI.
// Requires a separate short-lived D1 Write token restricted to the isolated account.
import { readFile, readdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { TARGET, auditR82, verifyFrozenMigrations } from './r82-isolated-staging-preflight.mjs';

const MANIFEST_SHA = 'be6c5b891033710898063ec0aa9a195e836f0accd988b11e00e2d237b67a7e6e';
const URL = 'https://api.cloudflare.com/client/v4/accounts/' + TARGET.account;
const DB = '/d1/database/' + TARGET.uuid;
const EMPTY_SQL = "SELECT name FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*' AND name <> '_cf_KV' ORDER BY name";
const APPLIED_SQL = 'SELECT name FROM d1_migrations ORDER BY name';
export const CONFIRM = 'INITIALIZE_R82_ONLY_' + TARGET.uuid;
const assert = (ok, msg) => { if (!ok) throw Error(msg); };

export async function prepare(root) {
  const [config, prod, legacy] = await Promise.all(['wrangler.r82-staging.jsonc','wrangler.jsonc','wrangler.staging.jsonc'].map(p => readFile(resolve(root,p),'utf8').then(JSON.parse)));
  assert(!auditR82(config,prod,legacy).issues.length,'closed config mismatch');
  const bytes = await readFile(resolve(root,'evidence/hg2-c/migration-manifest.json'));
  assert(createHash('sha256').update(bytes).digest('hex') === MANIFEST_SHA,'frozen manifest mismatch');
  await verifyFrozenMigrations(root);
  const names = JSON.parse(bytes).files.map(f => f.path.slice('migrations/'.length));
  assert(names.length === 53,'expected 53 migrations');
  assert(!(await readdir(root)).some(n => /^\.(?:env|dev\.vars)(?:\.|$)/.test(n)),'local env files present');
  return names;
}

export function makeApi(token, fetcher = fetch) {
  assert(/^cfat_[A-Za-z0-9_-]+$/.test(token),'dedicated account token missing or malformed');
  return async (suffix, sql) => {
    const response = await fetcher(URL + suffix, {
      method: sql === undefined ? 'GET' : 'POST',
      headers: {Authorization:'Bearer '+token, ...(sql === undefined ? {} : {'Content-Type':'application/json'})},
      ...(sql === undefined ? {} : {body:JSON.stringify({sql})}),
      redirect:'error', signal:AbortSignal.timeout(30000)
    });
    assert(response.ok,'Cloudflare API HTTP '+response.status);
    const j = await response.json();
    assert(j.success === true,'Cloudflare API returned unsuccessful result');
    return j;
  };
}
function identity(d) { return d?.uuid === TARGET.uuid && d?.name === TARGET.database; }
async function rows(api, sql) {
  const j = await api(DB+'/query',sql);
  assert(Array.isArray(j.result) && j.result.length === 1 && j.result[0].success === true && Array.isArray(j.result[0].results),'invalid query response');
  return j.result[0].results;
}
export async function initialize({api, names, apply, report = console.log}) {
  assert(names.length === 53,'wrong migration count');
  assert((await api('/tokens/verify')).result?.status === 'active','token not active');
  const list = await api('/d1/database?page=1&per_page=100');
  assert(Array.isArray(list.result) && list.result.length === 1 && identity(list.result[0]) && (list.result_info?.total_count ?? 1) === 1,'account D1 inventory not exactly the dedicated database');
  assert(identity((await api(DB)).result),'database identity mismatch');
  assert((await rows(api,EMPTY_SQL)).length === 0,'database is not empty; stop; no automatic resume');
  const bookmark = (await api(DB+'/time_travel/bookmark')).result?.bookmark;
  assert(typeof bookmark === 'string' && /^[A-Za-z0-9_-]+$/.test(bookmark),'missing valid pre-write recovery bookmark');
  report('R82.1 RECOVERY BOOKMARK: '+bookmark);
  // Recheck empty database immediately before invoking Wrangler.
  assert(identity((await api(DB)).result) && (await rows(api,EMPTY_SQL)).length === 0,'database changed during preflight');
  report('R82.1 PRECHECK: PASS; applying frozen migrations to isolated D1');
  await apply();
  assert(identity((await api(DB)).result),'post-migration identity mismatch');
  const applied = (await rows(api,APPLIED_SQL)).map(x=>x.name);
  assert(isDeepStrictEqual(applied,names),'remote migration ledger differs from frozen list');
  report('R82.1 REMOTE MIGRATIONS: PASS 53/53');
  return {status:'PASS',count:53};
}
async function main() {
  const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)),'..'));
  const names = await prepare(root);
  const args = process.argv.slice(2);
  if (args.length === 0 || (args.length===1 && args[0]==='--preflight')) {
    console.log('R82.1 OFFLINE PREFLIGHT: PASS 53/53; remote not tested');
    return;
  }
  assert(args.length===2 && args[0]==='--apply' && args[1]===CONFIRM,'invalid mandatory target confirmation');
  assert(!process.env.CI && !process.env.GITHUB_ACTIONS,'owner local shell only');
  const token = process.env.R82_D1_WRITE_TOKEN || '';
  const wrangler = resolve(root,'node_modules/wrangler/bin/wrangler.js');
  const version = JSON.parse(await readFile(resolve(root,'node_modules/wrangler/package.json'),'utf8')).version;
  assert(version==='4.156.0','wrong Wrangler version');
  const apply = () => {
    const env = {};
    for (const k of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','COMSPEC','TEMP','TMP','TMPDIR','HOME','USERPROFILE','APPDATA','LOCALAPPDATA','LANG','LC_ALL']) {
      if (process.env[k]) env[k]=process.env[k];
    }
    Object.assign(env,{CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:TARGET.account,WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'});
    const child = spawnSync(process.execPath,[wrangler,'d1','migrations','apply',TARGET.database,'--remote','--config',resolve(root,'wrangler.r82-staging.jsonc')],{cwd:root,env,stdio:['ignore','pipe','pipe'],maxBuffer:32*1024*1024,timeout:600000});
    assert(child.status===0,'Wrangler apply failed or interrupted; partial schema possible; do not rerun');
  };
  await initialize({api:makeApi(token),names,apply});
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  main().catch(e=>{ console.error('R82.1 HOLD: '+(e instanceof Error ? e.message : 'unknown failure')); process.exitCode=1; });
}
