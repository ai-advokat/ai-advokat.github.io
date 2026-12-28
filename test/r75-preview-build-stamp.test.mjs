import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const branch = 'review/r75-acceptance-gates-20261220';
const original = 'export const RUNTIME_RELEASE_SHA = null;\n';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-advokat-preview-stamp-'));
  t.after(() => rmSync(cwd,{recursive:true,force:true}));
  mkdirSync(join(cwd,'scripts'));
  mkdirSync(join(cwd,'src'));
  for (const file of ['stamp-runtime-release.mjs','stamp-r75-build.mjs']) {
    copyFileSync(new URL('../scripts/'+file,import.meta.url),join(cwd,'scripts',file));
  }
  const target = join(cwd,'src/runtime-release-id.js');
  writeFileSync(target,original);
  const git = (...args) => {
    const r = spawnSync('git',args,{cwd,encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    return r.stdout.trim();
  };
  git('init','-q');
  git('add','.');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','commit','-qm','fixture');
  const sha = git('rev-parse','HEAD');
  const run = (extra={}) => spawnSync(process.execPath,[join(cwd,'scripts/stamp-r75-build.mjs')],{
    cwd:tmpdir(),encoding:'utf8',
    env:{...process.env,WORKERS_CI:'1',WORKERS_CI_BRANCH:branch,WORKERS_CI_COMMIT_SHA:sha,...extra}
  });
  return {target,sha,run,body:()=> readFileSync(target,'utf8')};
}

test('exact branch and clean checkout stamp the full Git SHA',t=>{
  const f=fixture(t);
  const r=f.run();
  assert.equal(r.status,0,r.stderr);
  assert.match(f.body(),new RegExp('RUNTIME_RELEASE_SHA = "'+f.sha+'"'));
});
test('local runs and all other branches leave the tracked marker untouched',t=>{
  const f=fixture(t);
  for (const env of [{WORKERS_CI:''},{WORKERS_CI_BRANCH:'main'},{WORKERS_CI_BRANCH:branch+'-other'}]){
    assert.equal(f.run(env).status,0);
    assert.equal(f.body(),original);
  }
});
test('missing, malformed or different Git SHA fails without writing',t=>{
  const f=fixture(t);
  for (const value of ['', 'not-a-sha', '0'.repeat(40)]){
    const r=f.run({WORKERS_CI_COMMIT_SHA:value});
    assert.equal(r.status,1);
    assert.match(r.stderr,/invalid_release_sha|release_checkout_mismatch/);
    assert.equal(f.body(),original);
  }
});
test('a dirty checkout fails without overwriting the marker',t=>{
  const f=fixture(t);
  writeFileSync(f.target,original+'// local change\n');
  const r=f.run();
  assert.equal(r.status,1);
  assert.match(r.stderr,/release_tracked_tree_dirty/);
  assert.equal(f.body(),original+'// local change\n');
});
test('Wrangler registers the hook without changing preview guard',()=>{
  const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
  assert.equal(config.build.command,'node scripts/stamp-r75-build.mjs');
  assert.equal(config.previews.vars.R75_PREVIEW_READ_ONLY,'true');
});

test('R77 exact review branch stamps without widening production',t=>{
  const f=fixture(t);
  const r=f.run({WORKERS_CI_BRANCH:'review/r77-bounded-workflows-20261226'});
  assert.equal(r.status,0,r.stderr);
  assert.ok(f.body().includes(JSON.stringify(f.sha)));
});

test('R78 exact review branch stamps without widening production',t=>{
 const f=fixture(t);
 const r=f.run({WORKERS_CI_BRANCH:'review/r78-release-gates-20261226'});
 assert.equal(r.status,0,r.stderr);
 assert.match(f.body(),new RegExp('RUNTIME_RELEASE_SHA = "'+f.sha+'"'));
});

test('R79 exact review branch stamps; similar branch names do not',t=>{
 const f=fixture(t);
 const branch='review/r79-zpp-evidence-20261228';
 assert.equal(f.run({WORKERS_CI_BRANCH:branch+'-other'}).status,0);
 assert.equal(f.body(),original);
 assert.equal(f.run({WORKERS_CI_BRANCH:branch}).status,0);
 assert.ok(f.body().includes(JSON.stringify(f.sha)));
});

test('R80 exact review branch stamps without changing production',t=>{
 const f=fixture(t);const branch='review/r80-handover-preflight-20261228';
 assert.equal(f.run({WORKERS_CI_BRANCH:branch+'-other'}).status,0);
 assert.equal(f.body(),original);
 assert.equal(f.run({WORKERS_CI_BRANCH:branch}).status,0);
 assert.ok(f.body().includes(JSON.stringify(f.sha)));
});
