#!/usr/bin/env bash
# Runs only on the disposable GitHub runner, within a no-egress network namespace.
set -euo pipefail
cd "$(dirname "$0")/.."
test "${CI:-}" = true
test "${WRANGLER_SEND_METRICS:-}" = false
test ! -e .dev.vars && test ! -e .env
test -z "${CLOUDFLARE_API_TOKEN:-}" && test -z "${CLOUDFLARE_ACCOUNT_ID:-}" && test -z "${OPENAI_API_KEY:-}"
state="$(mktemp -d "${RUNNER_TEMP:-/tmp}/r78-local-http-XXXXXX")"
pid=
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  rm -rf -- "$state"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
wrangler=./node_modules/.bin/wrangler
test -x "$wrangler"
"$wrangler" d1 migrations apply PREVIEW_DB --local --config wrangler.preview-migrations.jsonc --persist-to "$state/d1"
"$wrangler" dev --local --config wrangler.staging.jsonc --persist-to "$state/d1" --ip 127.0.0.1 --port 18765 --var R75_PREVIEW_READ_ONLY:true --var R75_ZPP_REVIEW:true --var ALARM_ENABLED:false > "$state/worker.log" 2>&1 &
pid=$!
if ! node scripts/r78-local-worker-http-smoke.mjs; then
  echo 'Isolated Worker startup or HTTP contract did not pass.'
  tail -50 "$state/worker.log"
  exit 1
fi
echo 'LOCAL HTTP ACCEPTANCE PASS ONLY; NO RELEASE AUTHORIZATION'
