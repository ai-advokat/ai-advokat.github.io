import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Never stamp a local build or a build from a different branch.
const branches = new Set(['review/r75-acceptance-gates-20261220', 'review/r77-bounded-workflows-20261226', 'review/r78-release-gates-20261226', 'review/r79-zpp-evidence-20261228', 'review/r80-handover-preflight-20261228']);
if (process.env.WORKERS_CI === '1' && branches.has(process.env.WORKERS_CI_BRANCH)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const stamper = fileURLToPath(new URL('./stamp-runtime-release.mjs', import.meta.url));
  execFileSync(process.execPath, [stamper, process.env.WORKERS_CI_COMMIT_SHA ?? ''], {
    cwd: root,
    stdio: 'inherit',
  });
}
