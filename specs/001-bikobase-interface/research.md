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
tracking or the new index are caught early. Caching the worker's index in IndexedDB (keyed by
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

**Decision**: Implement the clarified rule (spec FR-002a). Search words are normalised
(case, whitespace, hyphens) and matched against term labels and all synonym annotations
(`oboInOwl:hasExactSynonym` — 931 uses; `hasRelatedSynonym` and `hasBroadSynonym` — 11),
term local IDs (e.g. `BIKO_00783`), full IRIs and PMIDs. For each matched term, studies are
collected whose injury/model individual or assessment is asserted or inferred to be an
instance of the term or any subterm. Text matches are found in the study's recorded literal
values. Each study row carries a set of match kinds: `asserted`, `inferred`, `text`.

**Rationale**: matches the spec; keeps provenance visible.

**Alternatives considered**: fuzzy ranking (adds unexplained ordering; rejected under
Principle II).

## R6. Definitions, synonyms and labels on term pages

**Decision**: Definitions are read from `IAO_0000115` (69 terms) and `skos:definition`
(100 terms); if both exist, both are shown with their source property. Synonyms come from
the three `oboInOwl` synonym properties, each labelled by type. Anything absent reads
"not recorded".

## R7. Producing expected results with HermiT (CI)

**Decision**: A GitHub Actions workflow, `.github/workflows/bikobase-check.yml`, runs on every
pull request:

1. **Node tests** (`node --test`) — unit and snapshot tests; no network.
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
   `bikobase/known-differences.json` fails the job and prints the differing items.

The function set in step 3 is taken from HermiT's own classification (two passes: classify,
list subclasses of Nervous System Function, generate query classes, classify again), so the
check cannot inherit a blind spot from the site's reasoner.

**Rationale**: the spec's clarified answer (automatic HermiT check on every pull request),
and the constitution's "Protégé count check" gate. Query classes are the standard way to
make HermiT answer existential questions, which its axiom generators do not materialise.

**Alternatives considered**: hand-exported Protégé results (rejected in clarification);
comparing counts only (would miss two errors that cancel out).

**Local runs**: Java is present on the project lead's machine, so the same script can run
locally after downloading ROBOT. The last CI output is not committed; Node tests that do not
need HermiT run offline.

## R8. Where tests and tooling live

**Decision**: Tests and CI scripts live in `bikobase/_dev/`. The site is built by GitHub
Pages' Jekyll, which does not publish folders whose names start with `_`, so these files stay
in the repository but off the public site. The only file outside `bikobase/` is
`.github/workflows/bikobase-check.yml` (allowed by Principle IX).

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
`bikobase/fonts/` with their licence files (SIL OFL 1.1 and Apache 2.0). Keep `#0056b3` as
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
