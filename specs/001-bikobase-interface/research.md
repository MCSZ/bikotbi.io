# Research: BIKObase Interface

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Date**: 2026-12-02

Each entry records a decision, why it was made, and what else was considered. Facts about the
data come from inspecting `bikobase/data/bikobase.ttl` (BIKO v1.5, version IRI
`…/releases/2026-1-05/`, 501 study records) and the prototype in `private/prototype/`.

---

## R1. Page architecture and addresses

**Decision**: One application page, `bikobase/index.html`, renders every Release 1 view (home,
results, study panel, term page, about, how to cite, contact). View state lives in the query
string (see [contracts/url-state.md](contracts/url-state.md)) and is updated with
`history.pushState`. `bikobase/search.html` and `bikobase/about.html` become small redirect
pages that forward to the equivalent `index.html?…` address, carrying the old `q` parameter.

**Rationale**: GitHub Pages serves static files only, so shareable state must be in the URL
(Principle V). The query string, unlike the fragment, is visible in shared links and
survives redirects. One page means the data is loaded and reasoned over once per visit.

**Alternatives considered**: separate HTML files per view (each would reload and re-reason
4 MB of data); fragment-based routing (works, but `search.html?q=` must be translated anyway,
and two styles of address would coexist); a Jekyll layout (adds a build step that this site
otherwise does not use).

## R2. Loading and reasoning in the browser

**Decision**: Parse and reason inside a Web Worker. The main page shows progress ("Loading
data… / Classifying…") and stays responsive. The worker returns a compact, serialisable index
(studies, models, assessments, terms, classifications, derivations) to the page.

**Rationale**: SC-004 asks for a usable home view within 10 s and sub-second filter changes.
Parsing 4 MB of Turtle and saturating the ontology on the main thread would freeze the page
(edge case "slow devices"). Workers are plain browser features and need no build step.

**Alternatives considered**: main-thread processing (prototype; freezes on slower devices);
precomputed JSON produced by CI (fast, but adds a build step and a second copy of the data to
keep in sync, against Principle I's "update = replace files in `bikobase/data/`").

**Baseline**: the prototype loaded, parsed and reasoned over this same `bikobase.ttl` in about
1.5 s in a headless Chromium test (reported by the project lead). That is well within
SC-004's 10 s budget, so no caching is planned.

**Performance check**: an automated test measures load + parse + classify time on the
snapshot and fails if it exceeds 2× the 1.5 s baseline (3 s), so regressions from derivation
tracking or the new index are caught early. A second check requires a search and a
three-filter combination to update in ≤ 1 s (SC-004). Caching the worker's index in IndexedDB (keyed by
the data file's version IRI and size) is a fallback only, to be built if the check fails and
the slowdown cannot be fixed in the reasoner.

## R3. Reusing the prototype's Turtle parser

**Decision**: Copy `private/prototype/js/biko-turtle.js` into `bikobase/js/turtle.js` largely
unchanged. Add unit tests for every syntax form it claims to support, and a test that parses
the snapshot and checks the triple count against a count from ROBOT.

**Rationale**: it is dependency-free, already parses the real file, and is small (≈240 lines).

**Alternatives considered**: N3.js (mature, but would need vendoring a larger library for no
functional gain).

## R4. Reusing and extending the prototype's OWL EL reasoner

**Decision**: Start from `private/prototype/js/biko-reasoner.js` (an EL completion-based
classifier) and make four changes:

1. **Derivation tracking (Principle III)**. Record, for each subsumption `A ⊑ B` and each
   link `A → ∃r.B` the first time it is derived, the rule that fired and its premises
   (references to earlier derivations or to told axioms, each told axiom keeping a pointer
   to its source triples). An explanation is produced by walking back to told axioms. This
   replaces the prototype's `explain()`, which pattern-matches a likely axiom rather than
   reporting how the reasoner actually concluded.
2. **Remove guessed names (Principle II)**. Drop `fieldNames` from the config. A property
   without `rdfs:label` is displayed by its IRI.
3. **Name lookups by IRI, not label**. The prototype finds "Memory" and "Motor function" by
   label. The config will name them by IRI (`BIKO_00543`, `BIKO_00546`,
   `BIKO_01007` for Nervous System Function), so a relabelled term cannot silently change
   answers.
4. **Declare the reasoner's limits in one place**, for the About page and for CI.

**Known limits (disclosed on the About page)**: the reasoner ignores `disjointWith` (12
axioms in the current file), `allValuesFrom`, `complementOf`, `unionOf` on the right-hand side,
data-property reasoning, and treats qualified min-cardinality ≥ 1 as `some` only on the
right-hand side (8 cardinality axioms). Its results are therefore sound but can be incomplete
compared with HermiT, and it cannot detect an inconsistent ontology; the CI HermiT step (R7)
catches both.

**Conflicting classifications**: if a model is inferred to be both closed- and open-head (or
both focal and diffuse), the site shows both values with a "conflicting classification"
note and the explanation for each, instead of the prototype's "Both (check)". This reports
what the axioms entail without choosing between them.

**Alternatives considered**: a full OWL 2 DL reasoner in the browser (none mature in plain
JavaScript); shipping HermiT's materialised output (see R2).

## R5. Search semantics

**Decision**: Implement the clarified rule (spec FR-002). Search words are normalised
(case, whitespace, hyphens) and matched against term labels and all synonym annotations
(`oboInOwl:hasExactSynonym` — 931 uses; `hasRelatedSynonym` and `hasBroadSynonym` — 11),
term local IDs (e.g. `BIKO_00783`), full IRIs and PMIDs. For each matched term, studies are
collected whose injury/model individual or assessment is asserted or inferred to be an
instance of the term or any subterm. Text matches are found in the study's recorded literal
values. Each study row carries a set of match kinds: `asserted`, `inferred`, `text match`.

**Rationale**: matches the spec; keeps provenance visible.

**Alternatives considered**: fuzzy ranking (adds unexplained ordering; rejected under
Principle II).

## R6. Definitions, synonyms and labels on term pages

**Decision**: Definitions are read from `IAO_0000115` (69 terms) and `skos:definition`
(100 terms); if both exist, both are shown with their source property. Synonyms come from
the three `oboInOwl` synonym properties, each labelled by type. Anything absent reads
"not recorded".

## R7. Producing expected results with HermiT (CI)

There are two kinds of check: offline tests on a **frozen snapshot** (Principle VIII), and a
**live check** that compares the site with HermiT on the current data file on every pull request.

**Frozen snapshot and committed expected results**

- `bikobase/_dev/tests/snapshot/bikobase.ttl` is a committed copy of the data, with
  `bikobase/_dev/tests/snapshot/expected-hermit.json` beside it: HermiT's results for that copy
  (same shape as `hermit-results.json`, including the snapshot's version IRI and SHA-256).
- Node tests compare the site's results on the snapshot with `expected-hermit.json`. Nothing in
  the Node tests is hand-written as an expected UC/CQ answer or count.
- The small test ontologies in `bikobase/_dev/tests/fixtures/` (one per reasoning rule, plus
  two mini data releases) get the same treatment: the snapshot workflow runs HermiT on each and
  commits `fixtures/expected-hermit/<name>.json`. Rule tests compare with those files (exact
  match for supported constructs, subset for unsupported ones), so no expected result anywhere
  in the tests is written by hand (Principle VIII).
- `expected-hermit.json` is produced only by a manually started workflow,
  `.github/workflows/bikobase-snapshot.yml` (`workflow_dispatch`; until the workflow reaches
  `main`, a temporary `push` trigger on `bikobase-Interface` stands in for the manual start and is
  removed before merging, tasks.md T079). It optionally refreshes the
  snapshot from the live data file (an input), runs steps 3–4 below on the snapshot, and opens a
  pull request containing the new snapshot and expected file for review. Ordinary pull-request
  checks read these files and never rewrite them.
- A test fails if the snapshot's SHA-256 differs from the one recorded in `expected-hermit.json`
  (the snapshot was changed without regenerating the expected results).
- No Java or ROBOT is needed on the project lead's Mac.
- GitHub does not start workflows on pull requests opened with the default workflow token. The
  snapshot workflow therefore states in the pull request body that checks must be started by
  closing and reopening it (or by pushing an empty commit), unless a fine-grained token with
  pull-request rights is later added as a repository secret.

**Live check**: the workflow `.github/workflows/bikobase-check.yml` runs on every pull request:

1. **Node tests** (`node --test`) — unit tests and snapshot tests against
   `expected-hermit.json`; no network.
2. **Site results**: a Node script runs the site's own pipeline (same modules as the browser)
   on `bikobase/data/bikobase.ttl` and writes `site-results.json`.
3. **Query ontology**: a Node script turns the shared query definitions
   (`bikobase/queries/definitions.json`, see
   [contracts/query-definitions.md](contracts/query-definitions.md)) into OWL defined classes
   (`Q_uc1 ≡ 'Preclinical TBI study' and isAboutModel some 'Closed head injury model' and
   isAboutAssessment some (isMeasurementOf some Memory)`, and so on), plus one defined class
   per function for "functions measured" (`Q_fn_<F> ≡ isAboutAssessment some
   (isMeasurementOf some F)` for every subclass F of Nervous System Function).
4. **HermiT**: ROBOT (a pinned release, downloaded with a SHA-256 check) merges the data and
   query ontology, runs `reason --reasoner hermit` with class-assertion and subclass axiom
   generators including indirect ones, then runs SPARQL queries that list the instances and
   subclasses of each query class and of the four classification classes (closed/open,
   focal/diffuse). Output: `hermit-results.json`.
5. **Compare**: a Node script compares the two files per study, per model, per use case and
   per competency question. Any difference not listed in
   `bikobase/data/known-differences.json` fails the job and prints the differing items.

The function set in step 3 is taken from HermiT's own classification (two passes: classify,
list subclasses of Nervous System Function, generate query classes, classify again), so the
check cannot inherit a blind spot from the site's reasoner.

**Rationale**: the spec's clarified answer (automatic HermiT check on every pull request),
and the constitution's "Protégé count check" gate. Query classes are the standard way to
make HermiT answer existential questions, which its axiom generators do not materialise.

**Alternatives considered**: hand-exported Protégé results (rejected in clarification);
comparing counts only (would miss two errors that cancel out); regenerating expected results
on every pull request (the tests would then never check against a fixed reference); running
ROBOT locally (needs Java and ROBOT on the project lead's Mac; rejected).

**Local runs**: Node tests run offline against the committed snapshot and expected file. The
live HermiT check runs in CI only. Its outputs (`site-results.json`, `hermit-results.json`,
`diff.md`) are workflow artifacts and are never committed.

## R8. Where tests and tooling live

**Decision**: Tests and CI scripts live in `bikobase/_dev/`. The site is built by GitHub
Pages' Jekyll, which does not publish folders whose names start with `_`, so these files stay
in the repository but off the public site. The frozen snapshot and its expected results live in
`bikobase/_dev/tests/snapshot/`. The only files outside `bikobase/` are the two workflows,
`.github/workflows/bikobase-check.yml` and `.github/workflows/bikobase-snapshot.yml` (allowed by
Principle IX).

**Alternatives considered**: a root-level `tests/` folder (forbidden by Principle IX);
publishing tests under `bikobase/tests/` (harmless, but clutters the public site).

## R9. Test runner and accessibility checks

**Decision**: Core tests use Node's built-in test runner (`node --test`, Node 22 or newer;
only features available in Node 22 are used, and CI runs Node 22 and the current release) with no
npm packages, so they run offline. View code is written as pure functions that return
data or HTML strings, so views can be tested in Node without a browser. Automated WCAG checks
(SC-006) run in a separate CI job using axe-core in a headless browser, installed from npm
at pinned versions during CI only; nothing from that job is published.

**Rationale**: "tests run in Node with no external services" for the main suite; accessibility
checks need a real rendering engine and have no dependency-free alternative.

**Alternatives considered**: jsdom plus axe in the main suite (still needs npm packages, and
jsdom does not compute colour contrast reliably).

## R10. Fonts, styling and libraries

**Decision**: Self-host Montserrat (700) and Roboto (400, 700) as WOFF2 in
`bikobase/fonts/` with their licence files (both SIL OFL 1.1; Roboto is OFL in current Google Fonts releases). Keep `#0056b3` as
the primary colour: on white it has a contrast ratio of about 7.0:1, which passes WCAG AA for
text of any size. The prototype's category colours (closed, open, focal, diffuse) are kept and
re-checked by the accessibility job. No third-party JavaScript in Release 1. Release 2's
network view will vendor Cytoscape.js (MIT) into `bikobase/vendor/`.

**Rationale**: no external CDNs (user requirement; also avoids sending visitor requests to
third parties).

## R11. Versions shown on the site

**Decision**: Read the BIKO version from `owl:versionInfo` ("1.5") and the version IRI on the
ontology header. The current file has a single ontology header and no separate BIKObase
version, so the site shows "BIKObase version: not recorded" until one is added to the data
(for example an `owl:versionInfo` on a BIKObase ontology header, or a dated release IRI).

**Rationale**: FR-024 requires versions read from the data; inventing one would break
Principle II.

## R12. CSV export

**Decision**: UTF-8 with a byte-order mark (so Excel opens it correctly), comma-separated,
RFC 4180 quoting, multiple values joined with `; `, and the same wording as the screen
("not recorded", "not classified"). The file name includes the BIKO version and the date.
Details in [contracts/csv-export.md](contracts/csv-export.md).

## R13. Licences

**Decision**: `bikobase/LICENSE` (MIT) covers site code; `bikobase/data/LICENSE` (CC BY 4.0)
covers the data and content. Both are inside `bikobase/`, as Principle IX requires; no
root-level licence file is added.

## R14. Retiring the old files

**Decision**: Delete `bikobase/script.js` and `bikobase/papers.json`. Replace `index.html`,
`search.html` and `about.html` as described in R1, and replace `styles.css` with
`bikobase/css/bikobase.css`, deleting the old file. Remove the links to the missing
`resources.html` and `contact.html`.

## R15. Use case 2: parameters from the data

**Decision**: UC2's dimensions are model, skull integrity, damage pattern, species, strain,
sex, assessment and function, plus every data property BIKO places under hasTBIparameter
(`BIKO_00785`, 22 sub-properties in the current file, found through the reasoner's property
hierarchy rather than a list in code). A parameter is "recorded" when at least one injury
individual has a value for it (for example impact velocity on 69 injuries, impact depth on 61,
tip diameter on 69, drop height on 32 in the current file); the others are listed as "not yet
recorded in BIKObase". Numeric parameters get minimum/maximum inputs and text parameters get a
list of recorded values; filters compare recorded values exactly as stored (no unit
conversion). Data properties on injuries that are not under hasTBIparameter (for example
hasImpactWeight_g) are still shown in the study panel, but are not offered as UC2 filters until
BIKO places them under hasTBIparameter.

**Rationale**: FR-008 requires the parameter list to come from the data and to say which ones
have no data yet; the ontology already groups the parameters.

**Alternatives considered**: a hand-picked parameter list (breaks Principle II and FR-032);
every data property on injuries (would mix identifiers and notes in with parameters).

## R16. Disclosing known differences next to results

**Decision**: `bikobase/js/known-differences.js` loads `bikobase/data/known-differences.json`
and indexes it by path (`studies.<id>.<field>`, `models.<id>.<field>`, `queries.<id>`). Result
tables, CQ answers and the study panel show a small marker ("differs from HermiT") on any
affected value, linking to the reason on the About page (FR-022, Principle IV). The file sits
in `bikobase/data/` so it is replaced together with the data.
