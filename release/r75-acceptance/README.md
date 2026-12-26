# AI Advokat R75 · Offline evidence gate

No dependencies and no network. Use Node.js 20+:
```sh
node --test gate.test.mjs
node gate.mjs synthetic-ready.json
node gate.mjs synthetic-hold.json
node gate.mjs path/to/manual-evidence.json
```

Both fixtures use invented evidence only. Start a separate evidence file labelled
`"kind": "manual"` and replace every fixture value with the actual evidence for
the same full commit. Use references to private verification records, not
credentials, raw case records or unnecessary personal data.

`HOLD` (exit 1) means one or more requirements are missing, not tested, fail or
refer to a different revision/ZIP. `SYNTHETIC_PASS_ONLY` and `EVIDENCE_COMPLETE`
(exit 0) mean the JSON passes structure and internal consistency checks only.
Every result has `"authorized": false`. This gate does not independently verify
the source records, perform live tests, sign an approval, or deploy anything.

Required evidence: exact preview build identity in body and header with separate
test-only D1 certification; observed Pages identity with exact deploy SHA and
complete asset-hash comparison; original source bytes, reviewer and passing dated
tests for ZPP Articles 184/274/322; real-provider evidence for FINAL20, R3, both
bots, translation and microphone; clean ZIP extraction smoke, exact archive
digest and a separate explicit human decision for that commit and ZIP.
