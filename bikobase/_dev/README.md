# BIKObase development files

Tests and CI scripts for the BIKObase website. This folder is **not published**: GitHub Pages
builds the site with Jekyll, which skips folders whose names start with `_`.

## Run the tests

Needs Node 22 or newer (`node --version`). No npm packages and no network access.

From the repository root:

```sh
node --test "bikobase/_dev/tests/**/*.test.mjs"
```

## Folders

| Folder | What it holds |
|---|---|
| `tests/` | Node tests (`*.test.mjs`) and `helpers.mjs` |
| `tests/snapshot/` | Frozen copy of the data (`bikobase.ttl`) and HermiT's results for it (`expected-hermit.json`) |
| `tests/fixtures/` | Small test ontologies (axioms only) and, in `expected-hermit/`, HermiT's results for each |
| `ci/` | Scripts used by the GitHub Actions workflows (site results, HermiT via ROBOT, comparison) |

## Rules

- Tests read the snapshot or the fixtures, never the live data in `bikobase/data/`.
- `tests/snapshot/` and `tests/fixtures/expected-hermit/` are **never edited by hand**. They are
  regenerated only by the manually started workflow `.github/workflows/bikobase-snapshot.yml`,
  which opens a pull request for review. Adding or changing a fixture means re-running it.
  Until the workflow is on `main`, it also starts on pushes to `bikobase-Interface` that touch
  the snapshot, fixtures, CI scripts or query definitions (temporary; removed by tasks.md T079).
- Expected reasoning results always come from HermiT, never from hand-written values
  (constitution Principle VIII).
- HermiT and ROBOT run only in GitHub Actions; nothing here needs Java on your computer.
