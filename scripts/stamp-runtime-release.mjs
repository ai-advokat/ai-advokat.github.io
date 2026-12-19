import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const sha=process.argv[2]||'';
if(!/^[0-9a-f]{40}$/.test(sha)) throw new Error('invalid_release_sha');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
if(git('rev-parse','HEAD')!==sha) throw new Error('release_checkout_mismatch');
if(git('status','--porcelain','--untracked-files=no')) throw new Error('release_tracked_tree_dirty');
writeFileSync(new URL('../src/runtime-release-id.js',import.meta.url),
  '// Generated from exact checked-out release; do not commit.\nexport const RUNTIME_RELEASE_SHA = '+JSON.stringify(sha)+';\n');
console.log('Stamped exact Worker release '+sha);
