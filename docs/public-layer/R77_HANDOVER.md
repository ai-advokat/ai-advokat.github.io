# R77 · Bounded recurring legal workflows — review candidate
26 December 2026. Base R76: 574677a2a6535c2ed3bbfa26d00654331f93bd0f.

## Run locally (Node.js 22+)
Extract the ZIP; open a terminal at its root. No provider, credentials or network
are necessary for these commands. Never run deploy, remote migrations, or upload
private case material to GitHub from this package.
```sh
node --no-warnings scripts/r77-run-four-processes.mjs test/fixtures/r77/synthetic-review.json
node --no-warnings --test test/r77-four-processes.test.mjs test/r77-release-safety.test.mjs
node --no-warnings --test test/*.test.mjs
node --no-warnings scripts/r76-weekly-legal-review.mjs /path/to/public-watch-snapshot.json
```
Optional npm ci for the existing Wrangler development workflow; the four offline
processes have no third-party dependency. For a real local document create a
private JSON following the synthetic example, using one document ID and supplied
page per text segment (TXT input only, no OCR). Select one or all four templates
with the optional `processes` array. Redirect output to a securely stored local
file, not public logs. Input SHA is the JSON file digest, not original PDF identity.

- Matter: extract literal date mentions sorted by calendar date, flag invalid
  calendar dates, point to deadline wording; does not compute legal deadlines.
- Contracts: reuse contract clause catalogue and compare user-supplied playbook;
  a keyword or missing keyword is not proof of legal effect/absence.
- Research: extract references and check exact supplied citation literals against
  the referenced local text, with UTF-16 source offsets; no live authority validation.
- Compliance: compare user-defined controls to literal evidence and prepare a
  review checklist; not a finding of compliance. No automatic legal drafting or approval.
- R76 source coverage report remains available; the existing agent templates are
  linked for planning. No schedule, private data connector, paid model, external
  action, UI change, or autonomous agent execution is enabled.

## Release repairs
- Exact R77 review branch added to the existing Cloudflare build-stamp allowlist,
  retaining WORKERS_CI, exact SHA and clean checkout conditions. Production
  config and preview read-only flags unchanged.
- Pages post-delivery check now includes all 77 copied assets (previously 72),
  with existing production environment and exact-main checks unchanged.
- Invalid calendar dates in the ZPP review gate now fail closed. A local original
  PDF byte check requires PDF structure and compares the independent R75 anchors
  for 7/2011 and 151/2026. The 124/2015 digest remains unverified; no import.

## Live read-only evidence, 26 December 2026
Production main ad71568bf17d2fd1c75cddbfe5e695b60d8f62a4: health HTTP 200,
body and x-ai-advokat-release match exact main. This is identity only.
Public Pages marker c27f78bc22bc6f2d6a8ea675c901d5555953ac5c differs from main;
15/15 current-main public verification assets exact byte and marker match.
Pages release **HOLD**. Only the protected production workflow can publish the
correct marker; this branch does not run it. No bypass.
Official LDBIS records for 7/2011, 124/2015 and 151/2026 already identified.
Five direct PDF URLs (LDBIS 2011/2015/2026, Gazette 2011/2015) and one alternate
LDBIS 2026 URL returned 503, not PDF. Exact original bytes unavailable.
ZPP corpus **HOLD**, applicability and article import not approved.
LDBIS register: https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234
reports 18 Jan 2027 as application start; case-specific transitional review remains required.

Live provider UAT (both bots, FREE, R3, FINAL20, translator, microphone) remains
NOT TESTED unless separate evidence certifies the isolated test binding,
preview exact SHA, authorized provider credentials and synthetic cases.
The protected private-Zoki UAT workflow is not unlocked here. Production
has not been changed. Do not claim a release PASS on the basis of local tests.
