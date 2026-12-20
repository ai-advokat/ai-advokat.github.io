import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Never stamp a local build or a build from a different branch.
const branch = 'review/r75-acceptance-gates-20261220';
if (process.env.WORKERS_CI === '1' && process.env.WORKERS_CI_BRANCH === branch) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const stamper = fileURLToPath(new URL('./stamp-runtime-release.mjs', import.meta.url));
  execFileSync(process.execPath, [stamper, process.env.WORKERS_CI_COMMIT_SHA ?? ''], {
    cwd: root,
    stdio: 'inherit',
  });
}
