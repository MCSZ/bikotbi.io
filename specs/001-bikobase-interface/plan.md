# Implementation Plan: BIKObase Interface

**Branch**: `bikobase-Interface` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-bikobase-interface/spec.md`

**Scope of this plan**: Release 1 (User Stories 1–4). Release 2 (network view, DL query) is
noted only where Release 1 must leave room for it.

## Summary

Replace the non-working `bikobase/` pages with a static, single-page interface that loads
BIKO + BIKObase from `bikobase/data/bikobase.ttl`, classifies it in the browser with an
OWL EL reasoner, and offers: a home view (search, use cases, competency questions), a results
view (study table, Refine filters, CSV export, study panel with inference explanations), term
pages, and About / How to cite / Contact. Every view's state is in its address. A GitHub
Actions workflow runs the Node test suite and then checks the site's results against HermiT
(via ROBOT) on every pull request. The prototype's parser and reasoner are reused, with
derivation tracking added and guessed field names removed. Details in [research.md](research.md).

## Technical Context

**Language/Version**: HTML5, CSS3, JavaScript (ES2022, native modules and Web Workers); no
framework, no build step. Node 22 or newer for tests and CI scripts (the project lead runs
Node 26 locally; CI tests on Node 22, the minimum, and on the current Node release).

**Primary Dependencies**: none at runtime in Release 1. Self-hosted fonts (Montserrat,
Roboto). Release 2 adds Cytoscape.js, vendored. CI only: ROBOT (pinned release, includes
HermiT) on Java 17+; axe-core with a headless browser for the accessibility job.

**Storage**: static files. Data: `bikobase/data/bikobase.ttl` (≈4 MB Turtle). No database,
no server-side state, no cookies.

**Testing**: `node --test` (built-in runner, no npm packages, offline) for parser, reasoner,
derivations, index, queries, search, URL state, CSV and view rendering; CI HermiT comparison
(R7); CI accessibility job (R9); performance check against the 1.5 s baseline (R2).

**Target Platform**: GitHub Pages (`https://mcsz.github.io/bikotbi.io/bikobase/`); current
desktop and mobile browsers (last two versions of Chrome, Edge, Firefox, Safari, iOS Safari).

**Project Type**: static web application (client-only).

**Performance Goals**: home view usable ≤ 10 s on first visit (typical laptop, broadband);
search and filter updates ≤ 1 s (SC-004).

**Constraints**: no server, no build step, no external CDNs, everything inside `bikobase/`
except one workflow file; WCAG 2.1 AA; usable at 375 px width; works with JavaScript only
(a `<noscript>` message explains this).

**Scale/Scope**: 501 study records, ≈3,500 ontology entities, ≈1,700 individuals; 6 views in
Release 1; 3 competency questions, 2+ use cases.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design (below).*

| Principle | How the plan complies | Status |
|---|---|---|
| I. Static only | Plain files on GitHub Pages; reasoning in a Web Worker; data update = replace `bikobase/data/bikobase.ttl` | Pass |
| II. No invention | `fieldNames` removed; unlabelled properties shown by IRI; "not recorded" / "not classified" everywhere incl. CSV; conflicting classifications shown, not resolved; BIKObase version shown as "not recorded" until the data has one (R11) | Pass |
| III. Transparent inference | Reasoner records derivations; study panel and term pages explain each inferred value down to told axioms (R4) | Pass |
| IV. Scientific accuracy | CI compares every study, model, UC and CQ result with HermiT; reasoner limits listed on About and in `known-differences.json` (R4, R7) | Pass |
| V. FAIR and open | Data download, IRIs on term pages and study panels, CSV export, URL state for every view (contracts) | Pass |
| VI. Simplicity first | Home shows only search, UC cards, CQs; Refine hides filters; details on demand | Pass |
| VII. Accessible | Semantic HTML, keyboard paths, contrast-checked palette (`#0056b3` ≈ 7:1 on white), axe CI job, 375 px layout | Pass |
| VIII. Tested | Node tests for every reasoning rule, UC and CQ against the committed snapshot; expected results from HermiT (R7) | Pass |
| IX. Contained | All site code, data, tests and tooling under `bikobase/` (tests in `bikobase/_dev/`, unpublished); only `.github/workflows/bikobase-check.yml` outside | Pass |
| Data and Privacy | `private/` stays ignored; Contact uses GitHub issues, no personal email; prototype code is copied into `bikobase/` deliberately, its `private/` copy stays uncommitted | Pass |
| Development Workflow | Work on `bikobase-Interface`; PR into `main`; CI workflow enforces tests + HermiT check before merge | Pass |

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-bikobase-interface/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R14
├── data-model.md        # Phase 1: entities, fields, IRIs, rules
├── quickstart.md        # Phase 1: how to run and validate
├── contracts/
│   ├── url-state.md          # shareable addresses for every view
│   ├── query-definitions.md  # shared UC/CQ definitions used by site and CI
│   ├── csv-export.md         # CSV columns and formatting
│   └── hermit-check.md       # CI inputs, outputs, pass/fail rules
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks; not created here)
```

### Source Code

```text
bikobase/
├── index.html                 # the application (all Release 1 views)
├── search.html                # redirect: old ?q= links → index.html?view=results&q=…
├── about.html                 # redirect → index.html?view=about
├── LICENSE                    # MIT (site code)
├── known-differences.json     # reviewed differences from HermiT (empty if none)
├── css/
│   └── bikobase.css
├── fonts/                     # Montserrat, Roboto WOFF2 + OFL/Apache licence files
├── js/
│   ├── config.js              # key IRIs (study, model, closed/open, focal/diffuse,
│   │                          #   memory, motor, nervous-system function…); no display-name guesses
│   ├── turtle.js              # Turtle parser (from prototype)
│   ├── reasoner.js            # EL reasoner + derivation tracking (from prototype)
│   ├── explain.js             # derivation → readable explanation
│   ├── kb-index.js            # builds studies, models, assessments, terms from graph + reasoner
│   ├── queries.js             # evaluates queries/definitions.json (UCs, CQs)
│   ├── search.js              # FR-002/002a matching
│   ├── state.js               # URL ⇄ view state (contracts/url-state.md)
│   ├── csv.js                 # CSV export (contracts/csv-export.md)
│   ├── worker.js              # load + parse + reason off the main thread
│   ├── app.js                 # routing, rendering, events
│   └── views/                 # pure render functions: chrome (header/footer), home, cq,
│                              #   results, study, term, about, cite, contact,
│                              #   messages (loading/error/empty/stale address)
├── queries/
│   └── definitions.json       # UC/CQ definitions (single source for site and CI)
├── data/
│   ├── bikobase.ttl           # BIKO + BIKObase (unchanged)
│   ├── LICENSE                # CC BY 4.0 (data and content)
│   └── README.md              # what the file is, how to replace it
├── vendor/                    # empty in Release 1; Cytoscape.js in Release 2
└── _dev/                      # not published (Jekyll skips "_" folders)
    ├── README.md
    ├── tests/
    │   ├── helpers.mjs        # load fixtures/snapshot with the site's own modules
    │   ├── fixtures/          # tiny hand-written ontologies, one per reasoning rule
    │   ├── redirects.test.mjs
    │   ├── links.test.mjs
    │   ├── turtle.test.mjs
    │   ├── reasoner.test.mjs
    │   ├── explain.test.mjs
    │   ├── kb-index.test.mjs
    │   ├── queries.test.mjs   # UC/CQ on the snapshot vs. expected (from HermiT)
    │   ├── search.test.mjs
    │   ├── state.test.mjs
    │   ├── csv.test.mjs
    │   ├── views.test.mjs
    │   └── performance.test.mjs  # load + parse + classify ≤ 3 s (2× the 1.5 s baseline)
    └── ci/
        ├── site-results.mjs   # runs the site pipeline in Node → site-results.json
        ├── query-ontology.mjs # definitions.json → OWL query classes
        ├── hermit.sh          # downloads pinned ROBOT, reasons, runs SPARQL
        ├── queries/*.rq       # SPARQL used on HermiT output
        └── compare.mjs        # site vs. HermiT, honours known-differences.json

.github/workflows/bikobase-check.yml   # PR gate: tests → HermiT → compare → a11y

Removed: bikobase/script.js, bikobase/papers.json, bikobase/styles.css
```

**Structure Decision**: a single static web application under `bikobase/`, with
development-only files under `bikobase/_dev/` and one CI workflow, as Principle IX allows.
Modules are plain ES modules loaded by the browser and imported unchanged by the Node tests
and CI scripts, so the site and the checks run the same code.

## Phase 0: Research

Complete. See [research.md](research.md). No open `NEEDS CLARIFICATION` items remain.
Performance baseline: the prototype loads, parses and classifies the current file in about
1.5 s (headless Chromium). An automated check fails above 3 s (R2); caching is a fallback
only.

## Phase 1: Design

- [data-model.md](data-model.md): entities (Study, Injury, Model, Assessment, Function, Term,
  Derivation, Query, DataRelease), their source IRIs, derived fields and display rules.
- [contracts/url-state.md](contracts/url-state.md): every view's address.
- [contracts/query-definitions.md](contracts/query-definitions.md): one definitions file for
  UCs and CQs, evaluated by the site and translated into OWL for HermiT.
- [contracts/csv-export.md](contracts/csv-export.md): CSV format.
- [contracts/hermit-check.md](contracts/hermit-check.md): CI job contract.
- [quickstart.md](quickstart.md): local run and validation scenarios.

### Post-design Constitution re-check

Re-checked after writing the design documents: no new violations. Two points to watch during
implementation:

- **Principle II**: the conflicting-classification display (R4) and "BIKObase version: not
  recorded" (R11) must be implemented exactly as specified; tests cover both.
- **Principle IV**: any entry added to `known-differences.json` changes what the site
  discloses; reviewers must check it in the pull request, and the About page reads from it.

## Risks

| Risk | Mitigation |
|---|---|
| Derivation tracking or the new index slows loading | Baseline 1.5 s (prototype, headless Chromium); automated check fails above 3 s; Web Worker keeps the page responsive; IndexedDB caching only as a fallback (R2) |
| EL reasoner misses an inference HermiT makes | CI comparison fails the PR; fix reasoner or disclose in `known-differences.json` |
| Data turns out inconsistent under HermiT (disjointness) | CI reports it; fixed in Protégé source, not on the site |
| Swapped min/max weight labels in current data | Shown as recorded (spec); fixed in Protégé by the project lead |
| ROBOT download unavailable in CI | Pinned version with checksum; cache the jar between workflow runs |

## Complexity Tracking

None.
