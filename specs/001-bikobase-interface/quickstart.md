# Quickstart: run and validate the BIKObase interface

## Prerequisites

- Python 3 (any local static server works; Python's is used here).
- Node 22 LTS for tests (not currently installed on the project lead's Mac:
  `brew install node@22`).
- Optional, for the HermiT check locally: Java 17+ and the ROBOT jar (see
  [contracts/hermit-check.md](contracts/hermit-check.md)).

## Run the site locally

```sh
cd bikotbi.io
python3 -m http.server 8000
# open http://localhost:8000/bikobase/
```

Opening `index.html` directly from disk (`file://`) does not work: browsers block loading the
data file and the Web Worker from disk.

## Run the tests

```sh
node --test bikobase/_dev/tests/
```

Expected: all tests pass, offline.

## Run the HermiT comparison (optional, locally)

```sh
node bikobase/_dev/ci/site-results.mjs
node bikobase/_dev/ci/query-ontology.mjs
bikobase/_dev/ci/hermit.sh
node bikobase/_dev/ci/compare.mjs
```

Expected: "No differences" (or only those in `bikobase/known-differences.json`).

## Validation scenarios (map to spec user stories)

| # | Do | Expect |
|---|---|---|
| 1 | Open `/bikobase/` | Loading progress, then only search, use-case cards with counts, CQ1–CQ3 (US1-1) |
| 2 | Expand CQ1, click a model | Grid by skull/pattern with "not classified" group; results list that model's studies; address has `term=` (US1-2, US1-5) |
| 3 | Expand CQ3 | Model table with three feature columns, rows grouped by identical combination, CSV button (US1-4) |
| 4 | Open use case "closed-head diffuse studies with memory assessments" | Count on card equals rows in results (US1-6) |
| 5 | Search a synonym of "closed head injury model" | Inferred and text matches, each row labelled (US2-1a) |
| 6 | Refine → species = mouse; export CSV | CSV rows/columns equal the screen (US2-5, [csv-export.md](contracts/csv-export.md)) |
| 7 | Open a study | Skull/pattern explanations down to axioms; PubMed, DOI; catalog ID + catalog link + RRID (US2-4) |
| 8 | Copy the address, open in a private window | Same view, same results (US2-6) |
| 9 | Open a term page (e.g. `?view=term&id=BIKO_00783`) | Label, definition or "not recorded", IRI, synonyms, parents/children, axioms, study count (US3) |
| 10 | Open `/bikobase/search.html?q=cortical` and `/bikobase/about.html` | Redirect to the new results and About views (US4-4) |
| 11 | Check header/footer on any view | About, How to cite, Contact (GitHub issues), versions, CC BY 4.0 / MIT notice, data download (US4-1, US4-3) |
| 12 | Keyboard only, and at 375 px width | Scenarios 1–9 completable (SC-006) |
| 13 | Rename `data/bikobase.ttl` temporarily | Error message naming the missing file (edge case) |
