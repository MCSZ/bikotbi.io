# Contract: CI check against HermiT

Workflow: `.github/workflows/bikobase-check.yml`. Trigger: every pull request (and manual
run). Runs on `ubuntu-latest`. Required status check for merging into `main`.

## Jobs

| Job | Steps | Fails when |
|---|---|---|
| `tests` | matrix over Node 22 (minimum) and the current Node release → `node --test bikobase/_dev/tests/` (offline; snapshot tests compare with the committed `expected-hermit.json`) | any test fails on either version, including the snapshot checksum test |
| `hermit` (needs `tests`) | set up Java 17 → download pinned ROBOT jar, verify SHA-256 (cached) → `node bikobase/_dev/ci/site-results.mjs` → `node bikobase/_dev/ci/query-ontology.mjs` → `bikobase/_dev/ci/hermit.sh` → `node bikobase/_dev/ci/compare.mjs` | HermiT finds the ontology inconsistent; any unlisted difference |
| `a11y` (needs `tests`) | serve `bikobase/` locally → axe-core in headless browser on each Release 1 view at desktop and 375 px widths | any WCAG 2.1 A/AA violation |

## Inputs

- `bikobase/data/bikobase.ttl`
- `bikobase/queries/definitions.json`
- `bikobase/data/known-differences.json`

## Intermediate files (workflow artifacts, never committed)

- `site-results.json` — produced by the site's own modules.
- `queries.owl` — query classes generated from the definitions (two passes for functions,
  see research R7).
- `hermit-results.json` — from ROBOT `reason --reasoner hermit` (subclass and class-assertion
  axiom generators, indirect included) and SPARQL queries in `bikobase/_dev/ci/queries/`.
- `diff.md` — human-readable list of differences, attached to the run.

## Shape of results (both files)

```json
{
  "data": { "versionIri": "…", "sha256": "…" },
  "studies": { "BIKOkb_000001": { "skull": ["BIKO_00783"], "pattern": ["BIKO_01102"], "functions": ["BIKO_00543"] } },
  "models":  { "BIKO_000025": { "skull": [...], "pattern": [...], "mechanism": [...] } },
  "queries": { "uc1": ["BIKOkb_000001", "..."], "cq2": { "BIKO_00543": ["BIKO_…"] } }
}
```

Values are sorted IRI lists so the files compare exactly.

## Known differences

`bikobase/data/known-differences.json`: a list of `{ "path": "studies.BIKOkb_000123.pattern",
"site": [...], "hermit": [...], "reason": "…" }`. A listed difference passes only if both
sides still match the listed values; a stale entry fails the check. The About page shows the
reasons for every entry. Adding an entry is a reviewed change (Principle IV).

## Snapshot workflow (manual)

Workflow: `.github/workflows/bikobase-snapshot.yml`. Trigger: `workflow_dispatch` only.

During development, before the workflow exists on `main`, it also has a temporary `push` trigger
for `bikobase-Interface` (limited to changes in the snapshot, fixtures, CI scripts, query
definitions and the workflow itself), because GitHub offers "Run workflow" only for workflows on
the default branch. A push-triggered run behaves as `refresh_snapshot=false`. The trigger is
removed before merging to `main` (tasks.md T079).
Permissions: `contents: write`, `pull-requests: write`.

| Input | Default | Effect |
|---|---|---|
| `refresh_snapshot` | `false` | if `true`, copy `bikobase/data/bikobase.ttl` to `bikobase/_dev/tests/snapshot/bikobase.ttl` first |

Steps: check out → (optionally refresh the snapshot) → `query-ontology.mjs` and `hermit.sh` on
the snapshot → write `bikobase/_dev/tests/snapshot/expected-hermit.json` (results plus the
snapshot's version IRI and SHA-256) → `hermit.sh --all-entailments` on every file in
`bikobase/_dev/tests/fixtures/` → write `bikobase/_dev/tests/fixtures/expected-hermit/<name>.json`
(every inferred subclass and type assertion; for the release fixtures also the study, model and
query results) → commit to a new branch `bikobase-snapshot/<date>` →
open a pull request into the branch the workflow was started from.

The pull request body lists what changed (counts per study field, UC and CQ) and says that
checks must be started by closing and reopening the pull request, because GitHub does not
run workflows for pull requests opened with the default workflow token.

Ordinary pull-request workflows never write `expected-hermit.json`, the snapshot, or
`fixtures/expected-hermit/`.

## Pinning

The ROBOT version and checksum are set once in the workflow files and updated deliberately.
No other network access is needed by the `tests` job.
