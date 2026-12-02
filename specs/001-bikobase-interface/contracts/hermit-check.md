# Contract: CI check against HermiT

Workflow: `.github/workflows/bikobase-check.yml`. Trigger: every pull request (and manual
run). Runs on `ubuntu-latest`. Required status check for merging into `main`.

## Jobs

| Job | Steps | Fails when |
|---|---|---|
| `tests` | matrix over Node 22 (minimum) and the current Node release → `node --test bikobase/_dev/tests/` | any test fails on either version |
| `hermit` (needs `tests`) | set up Java 17 → download pinned ROBOT jar, verify SHA-256 (cached) → `node bikobase/_dev/ci/site-results.mjs` → `node bikobase/_dev/ci/query-ontology.mjs` → `bikobase/_dev/ci/hermit.sh` → `node bikobase/_dev/ci/compare.mjs` | HermiT finds the ontology inconsistent; any unlisted difference |
| `a11y` (needs `tests`) | serve `bikobase/` locally → axe-core in headless browser on each Release 1 view at desktop and 375 px widths | any WCAG 2.1 A/AA violation |

## Inputs

- `bikobase/data/bikobase.ttl`
- `bikobase/queries/definitions.json`
- `bikobase/known-differences.json`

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

`bikobase/known-differences.json`: a list of `{ "path": "studies.BIKOkb_000123.pattern",
"site": [...], "hermit": [...], "reason": "…" }`. A listed difference passes only if both
sides still match the listed values; a stale entry fails the check. The About page shows the
reasons for every entry. Adding an entry is a reviewed change (Principle IV).

## Pinning

The ROBOT version and checksum are set once in the workflow file and updated deliberately.
No other network access is needed by the `tests` job.
