#!/usr/bin/env bash
# Local-only runner: CI invokes this with an empty environment and loopback-only network.
set -euo pipefail
cd "$(dirname "$0")/.."
test "${CI:-}" = true
test "${WRANGLER_SEND_METRICS:-}" = false
test ! -e .dev.vars && test ! -e .env
test -z "${CLOUDFLARE_API_TOKEN:-}" && test -z "${CLOUDFLARE_ACCOUNT_ID:-}" && test -z "${OPENAI_API_KEY:-}" && test -z "${R82_D1_METADATA_READ_TOKEN:-}"
node scripts/r82-isolated-staging-preflight.mjs
state="$(mktemp -d "${RUNNER_TEMP:-/tmp}/r82-local-http-XXXXXX")"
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
"$wrangler" d1 migrations apply DB --local --config wrangler.r82-staging.jsonc --persist-to "$state/d1"
"$wrangler" dev --local --config wrangler.r82-staging.jsonc --persist-to "$state/d1" --ip 127.0.0.1 --port 18765 > "$state/worker.log" 2>&1 &
pid=$!
if ! node scripts/r78-local-worker-http-smoke.mjs; then
  echo 'R82 local HTTP acceptance HOLD.'
  tail -50 "$state/worker.log"
  exit 1
fi
echo 'R82 LOCAL HTTP PASS ONLY; NO REMOTE MIGRATION OR RELEASE AUTHORIZATION'
