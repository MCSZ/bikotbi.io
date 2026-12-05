---

description: "Task list for the BIKObase Interface, Release 1 (User Stories 1–4)"
---

# Tasks: BIKObase Interface (Release 1)

**Input**: Design documents from `specs/001-bikobase-interface/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. Constitution Principle VIII and spec FR-034 require automated tests for
every reasoning rule, use case and competency question against a fixed snapshot, with expected
results from HermiT. Tests use `node --test` (Node 22 or newer, no npm packages, offline) and
read the frozen snapshot in `bikobase/_dev/tests/snapshot/`, never the live data file. Expected
UC/CQ answers and counts come only from `expected-hermit.json`, never from hand-written values.

**Scope**: Release 1 = User Stories 1–4 (spec FR-035). User Stories 5–6 (network view, DL
query) are Release 2 and have no tasks here.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: User story from spec.md (US1–US4)

## Path Conventions

Everything is under `bikobase/` (Principle IX). Site modules in `bikobase/js/`, views in
`bikobase/js/views/`, tests in `bikobase/_dev/tests/`, CI scripts in `bikobase/_dev/ci/`.
The only files outside `bikobase/` are `.github/workflows/bikobase-check.yml` and
`.github/workflows/bikobase-snapshot.yml`. `private/prototype/` is read-only source material
and is never committed.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Folder structure, licences, fonts, frozen snapshot and the test harness

- [X] T001 Create the folder structure from plan.md: `bikobase/css/`, `bikobase/fonts/`, `bikobase/js/views/`, `bikobase/queries/`, `bikobase/vendor/` (with a `.gitkeep`), `bikobase/_dev/tests/fixtures/`, `bikobase/_dev/tests/snapshot/`, `bikobase/_dev/ci/queries/`
- [X] T002 [P] Add `bikobase/LICENSE` (MIT, site code) and `bikobase/data/LICENSE` (CC BY 4.0, data and content) per research R13
- [X] T003 [P] Write `bikobase/data/README.md`: what `bikobase.ttl` and `known-differences.json` contain, their licence, how to replace them (Principle I, spec FR-032), and when to run the snapshot workflow (quickstart.md "HermiT checks")
- [X] T004 [P] Add self-hosted Montserrat 700 and Roboto 400/700 WOFF2 files and their licence files (both SIL OFL 1.1) to `bikobase/fonts/` per research R10
- [X] T005 [P] Create the frozen snapshot `bikobase/_dev/tests/snapshot/bikobase.ttl` as a byte-identical copy of the current `bikobase/data/bikobase.ttl` (research R7)
- [X] T006 [P] Create `bikobase/_dev/tests/helpers.mjs`: load a fixture or the frozen snapshot (never `bikobase/data/`), load `snapshot/expected-hermit.json`, and build graph + reasoner + index with the site's own modules
- [X] T007 [P] Add `bikobase/_dev/README.md`: `_dev/` is unpublished (Jekyll skips `_` folders); how to run `node --test bikobase/_dev/tests/` (Node 22+); snapshot and expected files are regenerated only by `bikobase-snapshot.yml`, never by hand

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Data loading, reasoning with derivations, the knowledge index, query definitions,
URL state, the app shell, both CI workflows and the first HermiT expected results. Every user
story depends on this phase.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests for the foundation (write first; they must fail before implementation)

- [X] T008 [P] Write parser tests in `bikobase/_dev/tests/turtle.test.mjs`: every syntax form listed in the parser header (prefixes, base, IRIs, prefixed names, all literal forms with lang/datatype, numbers, booleans, blank nodes, collections, `a`, `;` and `,`), parse errors report a line number, and the snapshot parses without error
- [X] T009 [P] Create fixtures in `bikobase/_dev/tests/fixtures/`: one tiny ontology per reasoning rule (subClassOf, equivalentClass, intersectionOf, someValuesFrom, hasValue, unionOf on the left, subPropertyOf, inverseOf, class and object-property assertions, min-cardinality ≥ 1 on the right), and a two-release mini dataset (`release-a.ttl`, `release-b.ttl`) that differ in studies, classifications and version. Fixtures contain axioms only; their expected results are never written by hand but come from HermiT via T036 (`fixtures/expected-hermit/<name>.json`)
- [X] T010 Write reasoner tests in `bikobase/_dev/tests/reasoner.test.mjs`: one test per rule fixture from T009 asserting that the site's inferred subclass and type assertions equal HermiT's in `fixtures/expected-hermit/<name>.json`; for fixtures using unsupported constructs (disjointWith, allValuesFrom, complementOf, right-hand unionOf), the site's assertions must be a subset of HermiT's (sound, possibly incomplete; research R4)
- [X] T011 [P] Write derivation tests in `bikobase/_dev/tests/explain.test.mjs`: every inferred subsumption and link in the fixtures has a derivation whose leaves are told axioms with their source triples (data-model.md Derivation.premises), and explanations render as ordered steps
- [X] T012 [P] Write index tests in `bikobase/_dev/tests/kb-index.test.mjs` against the snapshot: the set of study IRIs equals the study set in `expected-hermit.json`; Study.pmid, Study.doi, Study.citation, Study.inTextCitation, Study.modelCatalogId, Study.articleUrl, Study.reportedModel, Study.species, Study.sex, Study.strain, Study.injury, Study.assessments and Study.injuryParameters (data-model.md) each read from their source IRI; data-model.md "Display rules" (missing → `not recorded`, unentailed → `not classified`, conflicting → both values + note, unlabelled property → IRI); several studies sharing one PMID each appear as their own record with the shared citation; no display name exists that is not an `rdfs:label` in the data; InjuryParameter.status is `recorded` or `not yet recorded in BIKObase` per data-model.md InjuryParameter
- [X] T013 [P] Write URL state tests in `bikobase/_dev/tests/state.test.mjs` per contracts/url-state.md: parse ⇄ serialise round trip for every Release 1 view, `p.<property>` parameter filters, fixed parameter order, unknown parameters ignored, term ids as local names or encoded IRIs, reserved Release 2 views (`view=network`, `view=dl`) resolve to the home view with no message
- [X] T014 [P] Write `bikobase/_dev/tests/snapshot.test.mjs`: the SHA-256 and version IRI of `snapshot/bikobase.ttl` equal those recorded in `snapshot/expected-hermit.json` (research R7)
- [X] T015 [P] Write `bikobase/_dev/tests/performance.test.mjs` (load section): load + parse + classify the snapshot in ≤ 3 s (2× the 1.5 s prototype baseline, research R2), reporting the measured time

### Implementation for the foundation

- [X] T016 [P] Copy `private/prototype/js/biko-turtle.js` to `bikobase/js/turtle.js` as an ES module usable in browser and Node; fix anything T008 exposes
- [X] T017 Copy `private/prototype/js/biko-reasoner.js` to `bikobase/js/reasoner.js` as an ES module, keep each told axiom's source triples, and record a derivation (rule + premises) for every subsumption and link per research R4 and data-model.md Derivation (depends on T016)
- [X] T018 Expose the reasoner's unsupported-construct list from `bikobase/js/reasoner.js` (for the About page and CI) and make T010 pass
- [X] T019 [P] Implement `bikobase/js/explain.js`: turn a derivation tree into ordered, readable steps with term labels and IRIs (data-model.md Derivation); make T011 pass
- [X] T020 [P] Create `bikobase/js/config.js` with the key IRIs from data-model.md (study `BIKO_01010`, model `BIKO_000028`/`BIKO_001252`, closed `BIKO_00783`, open `BIKO_01073`, focal `BIKO_01101`, diffuse `BIKO_01102`, behavioral test `BIKO_00594`, Nervous System Function `BIKO_01007`, Memory `BIKO_00543`, Motor function `BIKO_00546`, Biomechanical feature `BIKO_01066`, specifiesBiomechanicalFeature `BIKO_001274`, isMeasurementOf `BIKO_000019`, hasTBIparameter `BIKO_00785`, and the study/injury properties), the hidden organisational model classes, and the data file list; no `fieldNames` or other display-name guesses (research R4)
- [X] T021 Implement `bikobase/js/kb-index.js` (depends on T017, T019, T020); make T012 pass. Build:
  - Study (data-model.md): Study.iri, Study.id, Study.pmid, Study.doi, Study.citation, Study.inTextCitation, Study.modelCatalogId, Study.articleUrl, Study.reportedModel, Study.species, Study.sex, Study.strain, Study.injury, Study.assessments, Study.injuryParameters, Study.otherMetadata, and the inferred Study.skullIntegrity, Study.damagePattern, Study.functionsMeasured, each with its derivation
  - Model (data-model.md): Model.skullIntegrity, Model.damagePattern, Model.biomechanicalMechanism, Model.studyCount
  - InjuryParameter (data-model.md): InjuryParameter.iri, InjuryParameter.label, InjuryParameter.valueKind, InjuryParameter.recordedCount, InjuryParameter.status, using the property hierarchy under hasTBIparameter (research R15)
  - Term basics (data-model.md): Term.label, Term.iri
  - DataRelease (data-model.md): DataRelease.bikoVersion, DataRelease.bikoVersionIri, DataRelease.bikobaseVersion (`not recorded` when absent, research R11), DataRelease.files (with sizes), DataRelease.licence
  - the display rules for every field
- [X] T022 [P] Implement `bikobase/js/known-differences.js` and create `bikobase/data/known-differences.json` as `[]`: load the file and look up entries by path (data-model.md KnownDifference.path, KnownDifference.reason; research R16)
- [X] T023 [P] Implement `bikobase/js/state.js` per contracts/url-state.md, including `p.<property>` filters, unknown and reserved views → home view with no message, and stale-parameter detection that returns the names of missing items; make T013 pass
- [X] T024 Implement `bikobase/js/worker.js`: fetch the data files and `known-differences.json`, parse, classify, build the index, and post progress messages (`loading-data`, `classifying`, `ready`, `error` naming the file and reason) per data-model.md "State transitions" (depends on T021, T022)
- [X] T025 Create the application shell `bikobase/index.html`: semantic landmarks (header, main, footer), skip link, `<noscript>` message, live region for status messages, loading/progress and error areas; loads `bikobase/js/app.js` as a module
- [X] T026 Implement `bikobase/js/app.js`: start the worker, show progress and errors, route between views from `state.js`, update the address with `history.pushState`, handle back/forward, show stale-address messages (depends on T023, T024, T025)
- [X] T027 [P] Implement `bikobase/js/views/messages.js` (pure functions): loading, classifying, error (naming the file), empty results with "clear filters", stale-address message
- [X] T028 [P] Create `bikobase/css/bikobase.css`: `@font-face` for the self-hosted fonts, `#0056b3` primary colour, the category colours (closed, open, focal, diffuse, warning) checked to ≥ 4.5:1 on their backgrounds, the "differs from HermiT" marker style, visible focus styles, and a single-column layout at ≤ 375 px (FR-028, FR-033)
- [X] T029 Write `bikobase/queries/definitions.json` per contracts/query-definitions.md: UC1 and UC1b expressions, the UC2 entry (dimensions and `injuryParametersUnder: "BIKO_00785"`), and CQ1 (classification grid), CQ2 (assessment lists for `BIKO_00546`, `BIKO_00543`), CQ3 (feature table: skull integrity, damage pattern, biomechanical mechanism); titles and descriptions only, no answers
- [X] T030 Implement `bikobase/js/queries.js`: load `definitions.json`, parse the term-id Manchester subset (`and`, `or`, `some`, `value`, parentheses), evaluate use-case expressions to study sets, compute the three CQ kinds, and list UC2 dimensions and InjuryParameters per contracts/query-definitions.md (depends on T021, T029)
- [X] T031 Create `bikobase/_dev/ci/site-results.mjs`: run the site modules on a given data file (default `bikobase/data/bikobase.ttl`) and write `site-results.json` in the shape in contracts/hermit-check.md (sorted IRI lists, data SHA-256 and version IRI)
- [X] T032 [P] Create `bikobase/_dev/ci/query-ontology.mjs`: turn `definitions.json` into OWL query classes (`Q_<id>`, `Q_<cq>_<fn>`, `Q_mech_<F>`, `Q_fn_<F>`) per research R7, with the two-pass function list taken from HermiT's own classification
- [X] T033 [P] Create `bikobase/_dev/ci/hermit.sh` and the SPARQL files in `bikobase/_dev/ci/queries/`: for a given data file, download the pinned ROBOT jar and verify its SHA-256, merge data + query ontology, `reason --reasoner hermit` with subclass and class-assertion generators including indirect ones, run the queries, and write `hermit-results.json` with the data file's SHA-256 and version IRI; with `--all-entailments`, instead write every inferred subclass and type assertion for any input ontology (used for the test fixtures); exit non-zero if HermiT reports the ontology inconsistent
- [X] T034 Create `bikobase/_dev/ci/compare.mjs`: compare site and HermiT results per study, model, use case and CQ; honour `bikobase/data/known-differences.json`; fail on stale entries; write `diff.md` (depends on T031, T033)
- [X] T035 Create `.github/workflows/bikobase-check.yml` per contracts/hermit-check.md: on every pull request and manual run; `tests` job on a Node 22 + current-release matrix; `hermit` job on the live data (Java 17, cached pinned ROBOT, T031 → T032 → T033 → T034, artifacts uploaded); `a11y` job placeholder wired in Phase 7 (depends on T034)
- [X] T036 Create `.github/workflows/bikobase-snapshot.yml` per contracts/hermit-check.md "Snapshot workflow": `workflow_dispatch` with `refresh_snapshot` input; run T032 and T033 on the snapshot and write `bikobase/_dev/tests/snapshot/expected-hermit.json`; run `hermit.sh --all-entailments` on every file in `bikobase/_dev/tests/fixtures/` and write `bikobase/_dev/tests/fixtures/expected-hermit/<name>.json` (all inferred subclass and type assertions, plus the release fixtures' study/model/query results); commit to `bikobase-snapshot/<date>` and open a pull request whose body lists the changes and says to close and reopen it to start checks (depends on T032, T033)
- [X] T037 Generate the first `bikobase/_dev/tests/snapshot/expected-hermit.json`: push the branch; because the workflow is not yet on `main` (GitHub offers "Run workflow" only for workflows on the default branch), `.github/workflows/bikobase-snapshot.yml` carries a temporary `push` trigger for `bikobase-Interface` and starts on that push with `refresh_snapshot=false` (the trigger is removed in T079); in GitHub Settings → Actions → General, allow GitHub Actions to create pull requests; close and reopen its pull request so checks run, review, and merge it into `bikobase-Interface`; this also creates `bikobase/_dev/tests/fixtures/expected-hermit/`; T010, T014 and T075 then pass (depends on T005, T009, T029, T036)

**Checkpoint**: Foundation ready. `node --test bikobase/_dev/tests/` passes offline, `expected-hermit.json` exists, and the `hermit` job runs on a pull request.

---

## Phase 3: User Story 1 - Answer a competency question or use case from the home page (Priority: P1) 🎯 MVP

**Goal**: The home view shows search, use-case cards with counts (UC1, UC1b, UC2) and CQ1–CQ3;
answers are derived from the ontology; clicking a model, test or term lists its studies.

**Independent Test**: Open `/bikobase/` on the snapshot; expand CQ1–CQ3 and open each use
case; every answer and count matches `expected-hermit.json` (Node tests) and HermiT on live data
(CI `hermit` job); quickstart scenarios 1–4 pass.

### Tests for User Story 1 (write first; they must fail before implementation)

- [X] T038 [P] [US1] Write `bikobase/_dev/tests/queries.test.mjs`: every id in `definitions.json` exists in the snapshot; UC1 and UC1b study sets, CQ1 model cells (including "not classified"), CQ2 assessment lists per function, and CQ3 rows (one per model, three columns) each equal the corresponding entries in `snapshot/expected-hermit.json`; CQ3 rows are grouped by identical combination and carry no scores
- [X] T039 [P] [US1] Write home and CQ view tests in `bikobase/_dev/tests/views.test.mjs` (US1 section): home renders only search, UC cards (UC1, UC1b, UC2) and CQ1–CQ3 (FR-001); the UC2 card links to `?view=results&uc=uc2&refine=1` and shows recorded/defined parameter counts; CQs render collapsed with `aria-expanded`; every model, test or term in an answer links to `?view=results&term=…` (FR-005); "not classified" groups are shown, never hidden; a value listed in a test `known-differences.json` shows the "differs from HermiT" marker in CQ answers

### Implementation for User Story 1

- [X] T040 [US1] Make T038 pass in `bikobase/js/queries.js`, including CQ3's grouping by identical feature combination with a group label, using Model.skullIntegrity, Model.damagePattern and Model.biomechanicalMechanism (data-model.md) and showing conflicting classifications per the display rules
- [X] T041 [P] [US1] Implement `bikobase/js/views/home.js`: search form (submits to `?view=results&q=…`), UC cards with titles from `definitions.json` and counts from results, the UC2 card (FR-008), and the three CQs as disclosure buttons with answers rendered on expand
- [X] T042 [P] [US1] Implement `bikobase/js/views/cq.js`: CQ1 grid with "classified on one dimension only" and "not classified" groups; CQ2 two lists with the specific function each test measures; CQ3 grouped table; "differs from HermiT" markers from `known-differences.js` (FR-022); each answer has a CSV export button (contracts/csv-export.md) and every item links to its studies
- [X] T043 [US1] Implement the basic study list in `bikobase/js/views/results.js` for `?view=results&uc=…` and `?view=results&term=…`: columns citation (Study.inTextCitation), model (Study.reportedModel and inferred models), skull integrity (Study.skullIntegrity), damage pattern (Study.damagePattern), species (Study.species), functions measured (Study.functionsMeasured) from data-model.md (FR-010); row count shown and equal to the UC card count
- [X] T044 [US1] Wire home, CQ expansion (`?cq=n`) and the UC/term study lists into `bikobase/js/app.js` routing; make T039 pass
- [X] T045 [US1] Confirm the `hermit` job on a pull request compares every `definitions.json` entry and every study/model classification (extend `bikobase/_dev/ci/compare.mjs` if any is missing) and is green

**Checkpoint**: User Story 1 works on its own: the home page answers CQ1–CQ3 and the use cases, matching HermiT.

---

## Phase 4: User Story 2 - Search, filter, inspect and export studies (Priority: P1)

**Goal**: Search from the home page; results with match kinds; Refine filters including UC2's
injury parameters; CSV export; a study panel that explains each inference; known-difference
markers; shareable addresses.

**Independent Test**: Run searches and filter combinations on the snapshot; table, CSV and a
reopened shared address all match the expected results (quickstart scenarios 5–8 and 14).

### Tests for User Story 2 (write first; they must fail before implementation)

- [X] T046 [P] [US2] Write `bikobase/_dev/tests/search.test.mjs` per FR-002 and research R5: matches on label, each synonym type, local id, IRI and PMID; a synonym of "closed head injury model" returns studies with match kinds "asserted", "inferred" and "text match", and its inferred set equals HermiT's instances of that term in `expected-hermit.json`; each study listed once with all its match kinds; a search matching several terms lists all of them
- [X] T047 [P] [US2] Write `bikobase/_dev/tests/csv.test.mjs` per contracts/csv-export.md: BOM, CRLF, RFC 4180 quoting, header wording equals the screen, `; ` joins, `not recorded`/`not classified`, conflicting-classification wording, "text match", injury-parameter columns, "HermiT difference" column, file-name pattern
- [X] T048 [P] [US2] Write results and study-panel view tests in `bikobase/_dev/tests/views.test.mjs` (US2 section): filters hidden until Refine (FR-011); every dimension and `p.<property>` filter round-trips through the URL; UC2 Refine lists recorded InjuryParameters with filters and the others as "not yet recorded in BIKObase" (FR-008); a study with no value for a filtered parameter is excluded and counted as "not recorded"; study panel shows each inferred value with its explanation, PubMed and DOI links, catalog ID as text plus the catalog link and `RRID:SCR_024626` (FR-013); missing DOI or catalog ID shows `not recorded`, not a broken link; "differs from HermiT" markers appear in the table and panel for listed values (FR-022)
- [X] T049 [P] [US2] Write `bikobase/_dev/tests/provenance.test.mjs` (SC-002): for every study in the snapshot, every value the study panel and table would display has either a source triple or a derivation, or is `not recorded`/`not classified`
- [X] T050 [P] [US2] Extend `bikobase/_dev/tests/performance.test.mjs` (search and filter section, SC-004): a search and a three-filter combination each update the result set in ≤ 1 s on the snapshot

### Implementation for User Story 2

- [X] T051 [P] [US2] Implement `bikobase/js/search.js` per FR-002 and research R5 (normalised matching on Term.label and Term.synonyms from data-model.md, local ids, IRIs, Study.pmid; term subsumption; text matches on Study literals; match kinds "asserted", "inferred", "text match"); make T046 pass
- [X] T052 [P] [US2] Implement `bikobase/js/csv.js` per contracts/csv-export.md; make T047 pass
- [X] T053 [US2] Extend `bikobase/js/views/results.js`: `q=` search results with matched terms listed and a match-kind column, empty-results message with "clear filters", and the shareable address shown next to the export button (depends on T051)
- [X] T054 [US2] Implement the Refine panel (dimensions) in `bikobase/js/views/results.js`: filters for skull integrity, damage pattern (including "not classified"), model, function, test, species, strain, sex, each stored in the URL per contracts/url-state.md; filter values listed from the data, with no hard-coded values
- [X] T055 [US2] Add UC2 injury-parameter filters to the Refine panel in `bikobase/js/views/results.js` (FR-008, research R15): list InjuryParameter.label with InjuryParameter.recordedCount for parameters whose InjuryParameter.status is `recorded` (data-model.md), min/max inputs when InjuryParameter.valueKind is `number` and a value list when `string`, compare against Study.injuryParameters as recorded, show excluded "not recorded" counts, and list the remaining parameters as "not yet recorded in BIKObase"; add a column per active parameter filter
- [X] T056 [US2] Implement `bikobase/js/views/study.js`: the study panel with Study.iri, Study.inTextCitation, Study.citation, Study.pmid, Study.doi, Study.articleUrl, Study.modelCatalogId, Study.reportedModel, Study.species, Study.sex, Study.strain, Study.injuryParameters and Study.otherMetadata (data-model.md); each inferred value (Study.skullIntegrity, Study.damagePattern, Study.functionsMeasured) with its explanation from `explain.js`; PubMed/DOI links; the Model Catalog ID + link + RRID; opened by `study=` in the URL; focus moves into the panel and returns on close
- [X] T057 [US2] Add "differs from HermiT" markers from `known-differences.js` to result rows (`bikobase/js/views/results.js`) and study-panel values (`bikobase/js/views/study.js`), each linking to the reason on the About page (FR-022, research R16)
- [X] T058 [US2] Wire search submission, Refine (including `uc=uc2&refine=1`), CSV download and the study panel into `bikobase/js/app.js`; make T048, T049 and T050 pass

**Checkpoint**: User Stories 1 and 2 both work; any results view can be shared and reproduced.

---

## Phase 5: User Story 3 - Look up an ontology term (Priority: P2)

**Goal**: A page for every BIKO term with label, definition, IRI, synonyms, parents,
children, key axioms and study count; terms everywhere link to their pages.

**Independent Test**: Open term pages for a sample of classes and properties and compare each
field with Protégé (quickstart scenario 9).

### Tests for User Story 3 (write first; they must fail before implementation)

- [ ] T059 [P] [US3] Write term-page tests in `bikobase/_dev/tests/views.test.mjs` (US3 section): for sample terms, Term.label, Term.definition (both sources shown when both exist), Term.synonyms (typed), Term.iri, Term.parents and Term.children (told vs. inferred marked; inferred ones equal HermiT's in `expected-hermit.json` where listed), Term.keyAxioms and Term.studyCount match the data (data-model.md Term); missing definition or synonyms read `not recorded`; parent/child/axiom terms link to their pages; study count links to `?view=results&term=…`; terms shown in the study panel link to their term pages (FR-027)

### Implementation for User Story 3

- [ ] T060 [US3] Add term-page data to `bikobase/js/kb-index.js`: Term.definition from `IAO_0000115` and `skos:definition` (research R6), Term.synonyms from the three `oboInOwl` properties, Term.parents and Term.children (told and inferred), Term.keyAxioms rendered in Manchester-style text, Term.studyCount (data-model.md Term)
- [ ] T061 [US3] Implement `bikobase/js/views/term.js` for `?view=term&id=…`, showing Term.label, Term.iri and the fields from T060, with links between terms and to the studies; make T059 pass
- [ ] T062 [US3] Link every term name (models, species, strains, tests, functions, matched terms) in `bikobase/js/views/results.js`, `bikobase/js/views/cq.js` and `bikobase/js/views/study.js` to its term page, where its IRI is shown (FR-027)

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Cite, download and trust the resource (Priority: P2)

**Goal**: About, How to cite and Contact; versions, licence and data download on every page;
old addresses keep working; old files retired.

**Independent Test**: From any page reach About, How to cite, Contact, versions, licence and
the download; open `search.html?q=…` and `about.html` (quickstart scenarios 10–11).

### Tests for User Story 4 (write first; they must fail before implementation)

- [ ] T063 [P] [US4] Write header/footer and info-page tests in `bikobase/_dev/tests/views.test.mjs` (US4 section): every view shows About, How to cite, Contact, DataRelease.bikoVersion, DataRelease.bikobaseVersion (`not recorded` on the snapshot), the licence notice from DataRelease.licence and the MIT notice, and the download link listing DataRelease.files (data-model.md DataRelease); About includes the existing About text and lists every reasoner limit and every KnownDifference.reason; Contact links to `https://github.com/MCSZ/bikotbi.io/issues` and contains no email address
- [ ] T064 [P] [US4] Write redirect tests in `bikobase/_dev/tests/redirects.test.mjs`: `search.html?q=x` → `index.html?view=results&q=x`, `search.html` → `index.html`, `about.html` → `index.html?view=about` (contracts/url-state.md "Legacy addresses"), each with a no-JavaScript fallback link

### Implementation for User Story 4

- [ ] T065 [P] [US4] Implement header and footer in `bikobase/js/views/chrome.js`: navigation to About, How to cite, Contact; DataRelease.bikoVersion and DataRelease.bikobaseVersion; licence notice (DataRelease.licence for data and content, MIT for code, FR-026); data download link to DataRelease.files with sizes (FR-025), including `known-differences.json`
- [ ] T066 [P] [US4] Implement `bikobase/js/views/about.js`: the existing About text (from the current `bikobase/about.html`), data statistics from the index, the reasoner's unsupported constructs (from T018) and each KnownDifference.reason with an anchor that the "differs from HermiT" markers link to (FR-022, FR-029)
- [ ] T067 [P] [US4] Implement `bikobase/js/views/cite.js`: site name, BIKO/BIKObase versions, licence and Model Catalog citation (RRID:SCR_024626); paper reference shown only once supplied by the project lead (no invented text)
- [ ] T068 [P] [US4] Implement `bikobase/js/views/contact.js`: link to the repository's GitHub issues and a note that the corresponding author is listed in the BIKO-TBI paper (FR-006a)
- [ ] T069 [US4] Replace `bikobase/search.html` and `bikobase/about.html` with redirect pages per contracts/url-state.md; make T064 pass
- [ ] T070 [US4] Wire header, footer, About, How to cite and Contact into `bikobase/js/app.js`; make T063 pass
- [ ] T071 [US4] Retire old files (research R14): delete `bikobase/script.js`, `bikobase/papers.json` and `bikobase/styles.css`; confirm nothing references them

**Checkpoint**: Release 1 is feature-complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Accessibility gate, end-to-end guarantees (links, reproducible addresses, data
swap), performance confirmation, validation, merge gate

- [ ] T072 Complete the `a11y` job in `.github/workflows/bikobase-check.yml`: serve `bikobase/` locally, run axe-core (pinned npm versions, CI only) on home, results (with Refine open), study panel, term, About, How to cite and Contact at desktop and 375 px widths; fail on any WCAG 2.1 A/AA violation (SC-006)
- [ ] T073 [P] Write `bikobase/_dev/tests/links.test.mjs`: every internal link and asset referenced by `index.html`, the views and the redirect pages exists under `bikobase/` (SC-007), and no page loads anything from another origin
- [ ] T074 [P] Write `bikobase/_dev/tests/reproduce.test.mjs` (SC-005, FR-023): for each Release 1 view (search, filters including `p.<property>`, CQ, UC1/UC1b/UC2, term, study panel), build the state, serialise the address, rebuild state from the address alone on a fresh index, and assert the computed results are identical
- [ ] T075 [P] Write `bikobase/_dev/tests/data-swap.test.mjs` (SC-008, FR-032): run the site pipeline on `fixtures/release-a.ttl`, then on `fixtures/release-b.ttl` with no code change; for each release, study sets and UC/CQ answers equal HermiT's in `fixtures/expected-hermit/release-a.json` and `release-b.json`, and InjuryParameter statuses and DataRelease versions equal what the release file records (read from the file, not hand-written)
- [ ] T076 [P] Keyboard and screen-reader pass across all Release 1 views (focus order, visible focus, labelled controls including the parameter range inputs, live-region announcements); fix issues in `bikobase/js/views/` and `bikobase/css/bikobase.css`
- [ ] T077 Confirm the performance tests (T015, T050) pass on the CI runners; if the load check fails and the reasoner cannot be made fast enough, implement the IndexedDB fallback in `bikobase/js/worker.js` per research R2
- [ ] T078 Run every validation scenario in `specs/001-bikobase-interface/quickstart.md` (1–15) locally with `python3 -m http.server`, and record results in the pull request description
- [ ] T079 Remove the temporary `push` trigger (and its comments) from `.github/workflows/bikobase-snapshot.yml`, leaving `workflow_dispatch` as its only trigger per contracts/hermit-check.md "Snapshot workflow"; confirm the workflow file still parses and that no other workflow pushes to or opens pull requests against `bikobase-Interface` automatically (depends on T037)
- [ ] T080 Open the pull request from `bikobase-Interface` to `main`; confirm T079 is done (the snapshot workflow has no `push` trigger); confirm the `tests`, `hermit` and `a11y` jobs pass; confirm no file outside `bikobase/` changed except `.github/workflows/bikobase-check.yml` and `.github/workflows/bikobase-snapshot.yml` (Principle IX); the project lead sets `tests`, `hermit` and `a11y` as required status checks for `main` in the repository's branch protection settings before merging (constitution "Development Workflow")

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup; blocks all user stories. T037 needs the branch pushed to GitHub; it runs through a temporary `push` trigger that T079 removes before the pull request to `main` (T080).
- **US1 (Phase 3)** and **US2 (Phase 4)**: depend on Foundational; both P1
- **US3 (Phase 5)**: depends on Foundational; T062 also touches files from US1 and US2
- **US4 (Phase 6)**: depends on Foundational; T066 reads the reasoner limits (T018) and known differences (T022)
- **Polish (Phase 7)**: depends on all four stories

### User Story Dependencies

- **US1**: none beyond Foundational. Includes a basic study list (T043) so clicked answers can show studies.
- **US2**: extends `results.js` from T043; otherwise independent of US1.
- **US3**: independent; T062 adds links into US1/US2 views if those exist.
- **US4**: independent; T066 provides the anchors that US1/US2 markers link to.

### Within Each Phase

- Tests first, and they must fail before implementation
- Parser → reasoner → explain/config → index → worker → app
- `definitions.json` → queries → CI scripts → snapshot workflow → first expected results (T037) → … → remove the temporary trigger (T079) → pull request to `main` (T080)
- Site results + HermiT results before the comparison

### Parallel Opportunities

- Setup: T002–T007
- Foundational tests: T008, T009, T011–T015 (T010 after T009)
- Foundational implementation: T016, T019, T020, T022, T023, T027, T028; CI scripts T032, T033
- US1: T038 ‖ T039, then T041 ‖ T042
- US2: T046 ‖ T047 ‖ T048 ‖ T049 ‖ T050, then T051 ‖ T052
- US4: T063 ‖ T064, then T065–T068
- Polish: T073–T076
- US3 and US4 can proceed in parallel with US2 once Foundational is done

---

## Parallel Example: User Story 2

```bash
# Tests together:
Task: "Write search tests in bikobase/_dev/tests/search.test.mjs"
Task: "Write CSV tests in bikobase/_dev/tests/csv.test.mjs"
Task: "Write results and study-panel view tests in bikobase/_dev/tests/views.test.mjs"
Task: "Write provenance tests in bikobase/_dev/tests/provenance.test.mjs"

# Then the two independent modules together:
Task: "Implement bikobase/js/search.js"
Task: "Implement bikobase/js/csv.js"
```

---

## Implementation Strategy

### MVP first (User Story 1)

1. Phase 1 Setup → Phase 2 Foundational (both workflows working, first `expected-hermit.json` merged)
2. Phase 3 US1: the home page answers CQ1–CQ3 and the use cases, matching HermiT
3. **Stop and validate**: quickstart scenarios 1–4; the `tests` and `hermit` jobs are green

The MVP is not published on its own: the old pages are only replaced once Release 1 is
complete (spec FR-035), so it is validated on the branch and locally.

### Incremental delivery

1. Foundation + US1 → validate
2. + US2 (search, filters incl. UC2 parameters, CSV, explanations, difference markers) → validate
3. + US3 (term pages) → validate
4. + US4 (cite, licence, download, redirects, retire old files) → Polish → pull request → merge = Release 1 live

---

## Requirement Coverage

| Requirement | Tasks |
|---|---|
| FR-001 | T039, T041, T044 |
| FR-002 | T046, T051, T053 |
| FR-003 | T039, T041, T043 |
| FR-004 | T029, T038, T040, T042 |
| FR-005 | T039, T042, T044 |
| FR-006 | T063, T065, T070 |
| FR-006a | T063, T068 |
| FR-007 | T029, T038, T043 |
| FR-008 | T020, T021, T029, T030, T039, T041, T048, T055 |
| FR-009 | T041, T053 |
| FR-010 | T043 |
| FR-011 | T048, T054 |
| FR-012 | T042, T047, T052 |
| FR-013 | T048, T056 |
| FR-014 | T059, T060, T061 |
| FR-015 | T059, T061 |
| FR-016 – FR-019 | Release 2 (FR-035): no tasks |
| FR-020 | T012, T021, T049 |
| FR-021 | T012, T021, T047, T049 |
| FR-022 | T022, T034, T039, T042, T045, T048, T057, T063, T066 |
| FR-023 | T013, T023, T074 |
| FR-024 | T063, T065 |
| FR-025 | T063, T065 |
| FR-026 | T002, T063, T065 |
| FR-027 | T059, T061, T062 |
| FR-028 | T004, T028, T072 |
| FR-029 | T063, T066 |
| FR-030 | T064, T069 |
| FR-031 | T071 |
| FR-032 | T003, T075 |
| FR-033 | T028, T072, T076 |
| FR-034 | T005, T006, T008–T015, T031–T037, T038, T045, T079 |
| FR-035 | task structure; T013 (reserved views) |
| SC-001 | T038, T045 |
| SC-002 | T049 |
| SC-004 | T015, T050, T077 |
| SC-005 | T074 |
| SC-006 | T072, T076 |
| SC-007 | T064, T073 |
| SC-008 | T036, T037, T075 |
| SC-003, SC-009 | measured with users during validation (T078), not built |

---

## Notes

- [P] = different files, no dependency on unfinished tasks
- `views.test.mjs` is shared by T039, T048, T059 and T063; those tasks edit separate sections and should not run at the same time
- `performance.test.mjs` is shared by T015 and T050 (separate sections)
- Never edit `bikobase/_dev/tests/snapshot/` or `bikobase/_dev/tests/fixtures/expected-hermit/` by hand; only `bikobase-snapshot.yml` changes them, through a reviewed pull request. Adding or changing a fixture means re-running that workflow
- Commit after each task or logical group, on `bikobase-Interface`
- Never commit anything from `private/`
- Any new entry in `bikobase/data/known-differences.json` needs the project lead's review (Principle IV)
