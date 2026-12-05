# Quickstart: run and validate the BIKObase interface

## Prerequisites

- Python 3 (any local static server works; Python's is used here).
- Node 22 or newer for tests (the project lead's Mac has Node 26). Check with
  `node --version`.
- No Java or ROBOT: HermiT runs only in GitHub Actions
  ([contracts/hermit-check.md](contracts/hermit-check.md)).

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

Expected: all tests pass, offline. Snapshot tests compare with the committed
`bikobase/_dev/tests/snapshot/expected-hermit.json`.

## HermiT checks (GitHub Actions only)

- **Every pull request**: the `hermit` job compares the site with HermiT on the live data file.
  Expected: no differences, or only those in `bikobase/data/known-differences.json`.
- **After replacing the data** (when the snapshot should follow): on GitHub, open
  **Actions → bikobase-snapshot → Run workflow**, choose the branch, and set
  `refresh_snapshot` to `true`. It opens a pull request with the new snapshot and
  `expected-hermit.json`. Close and reopen that pull request to start its checks, review the
  listed changes, and merge it.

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
| 14 | Open the use case 2 card; in Refine set impact velocity 2–5 m/s | Studies with recorded velocity in range; parameters with no data listed as "not yet recorded in BIKObase" (FR-008) |
| 15 | Open `?view=dl` (a reserved Release 2 address) | Normal home view, no message |
