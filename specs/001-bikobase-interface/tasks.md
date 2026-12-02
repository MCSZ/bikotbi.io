---

description: "Task list for the BIKObase Interface, Release 1 (User Stories 1–4)"
---

# Tasks: BIKObase Interface (Release 1)

**Input**: Design documents from `specs/001-bikobase-interface/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. Constitution Principle VIII and spec FR-034 require automated tests for
every reasoning rule, use case and competency question, with expected results from HermiT.
Tests use `node --test` (Node 22 or newer, no npm packages, offline).

**Scope**: Release 1 = User Stories 1–4 (spec FR-035). User Stories 5–6 (network view, DL
query) are Release 2 and have no tasks here.

**Organization**: Tasks are grouped by user story so each can be built and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: User story from spec.md (US1–US4)

## Path Conventions

Everything is under `bikobase/` (Principle IX). Site modules in `bikobase/js/`, views in
`bikobase/js/views/`, tests in `bikobase/_dev/tests/`, CI scripts in `bikobase/_dev/ci/`.
The only file outside `bikobase/` is `.github/workflows/bikobase-check.yml`.
`private/prototype/` is read-only source material and is never committed.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Folder structure, licences, fonts, and the test harness

- [ ] T001 Create the folder structure from plan.md: `bikobase/css/`, `bikobase/fonts/`, `bikobase/js/views/`, `bikobase/queries/`, `bikobase/vendor/` (with a `.gitkeep`), `bikobase/_dev/tests/fixtures/`, `bikobase/_dev/ci/queries/`
- [ ] T002 [P] Add `bikobase/LICENSE` (MIT, site code) and `bikobase/data/LICENSE` (CC BY 4.0, data and content) per research R13
- [ ] T003 [P] Write `bikobase/data/README.md`: what `bikobase.ttl` contains, its licence, and how to replace it (Principle I)
- [ ] T004 [P] Add self-hosted Montserrat 700 and Roboto 400/700 WOFF2 files and their licence files (SIL OFL 1.1, Apache 2.0) to `bikobase/fonts/` per research R10
- [ ] T005 [P] Create `bikobase/_dev/tests/helpers.mjs` with shared helpers: load a fixture or the snapshot `bikobase/data/bikobase.ttl` from disk, and build graph + reasoner + index in Node using the site's own modules
- [ ] T006 [P] Add `bikobase/_dev/README.md` explaining that `_dev/` is unpublished (Jekyll skips `_` folders), how to run `node --test bikobase/_dev/tests/`, and the Node 22+ requirement

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Data loading, reasoning with derivations, the knowledge index, URL state, the
app shell and the CI gate. Every user story depends on this phase.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests for the foundation (write first; they must fail before implementation)

- [ ] T007 [P] Write parser tests in `bikobase/_dev/tests/turtle.test.mjs`: every syntax form listed in the parser header (prefixes, base, IRIs, prefixed names, all literal forms with lang/datatype, numbers, booleans, blank nodes, collections, `a`, `;` and `,`), parse errors report a line number, and the snapshot parses without error
- [ ] T008 [P] Create one tiny fixture ontology per reasoning rule in `bikobase/_dev/tests/fixtures/` (subClassOf, equivalentClass, intersectionOf, someValuesFrom, hasValue, unionOf on the left, subPropertyOf, inverseOf, class and object-property assertions, min-cardinality ≥ 1 on the right)
- [ ] T009 Write reasoner tests in `bikobase/_dev/tests/reasoner.test.mjs`: one test per fixture from T008 asserting the expected entailments, plus tests that unsupported constructs (disjointWith, allValuesFrom, complementOf, right-hand unionOf) produce no unsound conclusions (research R4)
- [ ] T010 [P] Write derivation tests in `bikobase/_dev/tests/explain.test.mjs`: every inferred subsumption and link in the fixtures has a derivation whose leaves are told axioms with their source triples (data-model.md Derivation.premises), and explanations render as ordered steps
- [ ] T011 [P] Write index tests in `bikobase/_dev/tests/kb-index.test.mjs` against the snapshot: 501 studies; each study field is read from the source IRI in data-model.md (Study.pmid, Study.doi, Study.citation, Study.inTextCitation, Study.modelCatalogId, Study.articleUrl, Study.reportedModel, Study.species, Study.sex, Study.strain, Study.injury, Study.assessments); display rules from data-model.md "Display rules" (missing → `not recorded`, unentailed → `not classified`, conflicting → both values + note, unlabelled property → IRI); no display name exists that is not an `rdfs:label` in the data
- [ ] T012 [P] Write URL state tests in `bikobase/_dev/tests/state.test.mjs` per contracts/url-state.md: parse ⇄ serialise round trip for every Release 1 view, fixed parameter order, unknown parameters ignored, term ids as local names or encoded IRIs
- [ ] T013 [P] Write the performance test in `bikobase/_dev/tests/performance.test.mjs`: load + parse + classify the snapshot in ≤ 3 s (2× the 1.5 s prototype baseline, research R2), reporting the measured time

### Implementation for the foundation

- [ ] T014 [P] Copy `private/prototype/js/biko-turtle.js` to `bikobase/js/turtle.js` as an ES module usable in browser and Node; fix anything T007 exposes
- [ ] T015 Copy `private/prototype/js/biko-reasoner.js` to `bikobase/js/reasoner.js` as an ES module, keep each told axiom's source triples, and add derivation recording for every subsumption and link (rule + premises) per research R4 and data-model.md Derivation (depends on T014)
- [ ] T016 Expose the reasoner's unsupported-construct list from `bikobase/js/reasoner.js` (for the About page and CI) and make T009 pass
- [ ] T017 [P] Implement `bikobase/js/explain.js`: turn a derivation tree into ordered, readable steps with term labels and IRIs (data-model.md Derivation); make T010 pass
- [ ] T018 [P] Create `bikobase/js/config.js` with the key IRIs from data-model.md (study `BIKO_01010`, model `BIKO_000028`/`BIKO_001252`, closed `BIKO_00783`, open `BIKO_01073`, focal `BIKO_01101`, diffuse `BIKO_01102`, behavioral test `BIKO_00594`, Nervous System Function `BIKO_01007`, Memory `BIKO_00543`, Motor function `BIKO_00546`, Biomechanical feature `BIKO_01066`, specifiesBiomechanicalFeature `BIKO_001274`, isMeasurementOf `BIKO_000019`, and the study/injury properties) and the hidden organisational model classes; no `fieldNames` or other display-name guesses (research R4)
- [ ] T019 Implement `bikobase/js/kb-index.js`: build Study (all fields in data-model.md Study, including Study.skullIntegrity, Study.damagePattern and Study.functionsMeasured as inferred fields with derivations), Injury, Model (Model.skullIntegrity, Model.damagePattern, Model.biomechanicalMechanism, Model.studyCount), Assessment, Function, Term and DataRelease (DataRelease.bikoVersion, DataRelease.bikoVersionIri, DataRelease.bikobaseVersion = `not recorded` when absent, research R11) from the graph and reasoner; apply the display rules; make T011 pass (depends on T015, T017, T018)
- [ ] T020 [P] Implement `bikobase/js/state.js` per contracts/url-state.md, including stale-parameter detection that returns the names of missing items; make T012 pass
- [ ] T021 Implement `bikobase/js/worker.js`: fetch the data files listed in config, parse, classify, build the index, and post progress messages (`loading-data`, `classifying`, `ready`, `error` naming the file and reason) per data-model.md "State transitions" (depends on T019)
- [ ] T022 Create the application shell `bikobase/index.html`: semantic landmarks (header, main, footer), skip link, `<noscript>` message, live region for status messages, loading/progress and error areas; loads `bikobase/js/app.js` as a module
- [ ] T023 Implement `bikobase/js/app.js`: start the worker, show progress and errors, route between views from `state.js`, update the address with `history.pushState`, handle back/forward, and show stale-address messages (depends on T020, T021, T022)
- [ ] T024 [P] Implement `bikobase/js/views/messages.js` (pure functions): loading, classifying, error (naming the file), empty results with "clear filters", stale-address message
- [ ] T025 [P] Create `bikobase/css/bikobase.css`: `@font-face` for the self-hosted fonts, `#0056b3` primary colour, the category colours (closed, open, focal, diffuse, warning) checked to ≥ 4.5:1 on their backgrounds, visible focus styles, and a single-column layout at ≤ 375 px (FR-028, FR-033)
- [ ] T026 Implement `bikobase/js/queries.js`: load `bikobase/queries/definitions.json`, parse the term-id Manchester subset (`and`, `or`, `some`, `value`, parentheses), evaluate use-case expressions to study sets, and compute the three CQ kinds per contracts/query-definitions.md (depends on T019)
- [ ] T027 Create `bikobase/_dev/ci/site-results.mjs`: run the site modules on the snapshot and write `site-results.json` in the shape in contracts/hermit-check.md (sorted IRI lists, data SHA-256 and version IRI)
- [ ] T028 [P] Create `bikobase/_dev/ci/query-ontology.mjs`: turn `definitions.json` into OWL query classes (`Q_<id>`, `Q_<cq>_<fn>`, `Q_mech_<F>`, `Q_fn_<F>`) per research R7, with the two-pass function list taken from HermiT's own classification
- [ ] T029 [P] Create `bikobase/_dev/ci/hermit.sh` and the SPARQL files in `bikobase/_dev/ci/queries/`: download the pinned ROBOT jar and verify its SHA-256, merge data + query ontology, `reason --reasoner hermit` with subclass and class-assertion generators including indirect ones, run the queries, and write `hermit-results.json`; exit non-zero if HermiT reports the ontology inconsistent
- [ ] T030 Create `bikobase/_dev/ci/compare.mjs` and an empty `bikobase/known-differences.json` (`[]`): compare site and HermiT results per study, model, use case and CQ; honour listed differences; fail on stale entries; write `diff.md` (depends on T027, T029)
- [ ] T031 Create `.github/workflows/bikobase-check.yml` per contracts/hermit-check.md: on every pull request and manual run; `tests` job on a Node 22 + current-release matrix; `hermit` job (Java 17, cached pinned ROBOT, T027 → T028 → T029 → T030, artifacts uploaded); `a11y` job placeholder wired in Phase 7 (depends on T030)

**Checkpoint**: Foundation ready. `node --test bikobase/_dev/tests/` passes and the HermiT job runs on a pull request.

---

## Phase 3: User Story 1 - Answer a competency question or use case from the home page (Priority: P1) 🎯 MVP

**Goal**: The home view shows search, use-case cards with counts and CQ1–CQ3; answers are
derived from the ontology; clicking a model, test or term lists its studies.

**Independent Test**: Open `/bikobase/` on the snapshot; expand CQ1–CQ3 and open each use
case; every answer and count matches HermiT (CI `hermit` job green) and quickstart scenarios
1–4 pass.

### Tests for User Story 1 (write first; they must fail before implementation)

- [ ] T032 [P] [US1] Write `bikobase/_dev/tests/queries.test.mjs`: every id in `definitions.json` exists in the snapshot; UC1 ("closed-head studies with memory assessments") and UC1b ("closed-head diffuse studies with memory assessments") return the same study sets as the reasoner evaluated directly; CQ1 places every model in a cell or "not classified"; CQ2 lists motor and memory assessments including subfunctions; CQ3 has one row per model with three columns and rows grouped by identical combinations, with no scores
- [ ] T033 [P] [US1] Write home and CQ view tests in `bikobase/_dev/tests/views.test.mjs` (US1 section): home renders only search, UC cards and CQ1–CQ3 (FR-001); CQs render collapsed with `aria-expanded`; every model, test or term in an answer is a link to `?view=results&term=…` (FR-005); "not classified" groups are shown, never hidden

### Implementation for User Story 1

- [ ] T034 [US1] Write `bikobase/queries/definitions.json` per contracts/query-definitions.md: UC1 and UC1b expressions, the UC2 parameter list, and CQ1 (classification grid), CQ2 (assessment lists for `BIKO_00546`, `BIKO_00543`), CQ3 (feature table with skull integrity, damage pattern, biomechanical mechanism); titles and descriptions only, no answers
- [ ] T035 [US1] Make T032 pass in `bikobase/js/queries.js`, including CQ3's grouping by identical feature combination with a group label, using Model.skullIntegrity, Model.damagePattern and Model.biomechanicalMechanism (data-model.md) and showing conflicting classifications per the display rules
- [ ] T036 [P] [US1] Implement `bikobase/js/views/home.js`: search form (submits to `?view=results&q=…`), UC cards with titles from `definitions.json` and counts from results, and the three CQs as disclosure buttons with answers rendered on expand
- [ ] T037 [P] [US1] Implement `bikobase/js/views/cq.js`: CQ1 grid with "classified on one dimension only" and "not classified" groups; CQ2 two lists with the specific function each test measures; CQ3 grouped table; each answer has a CSV export button (contracts/csv-export.md) and every item links to its studies
- [ ] T038 [US1] Implement the basic study list in `bikobase/js/views/results.js` for `?view=results&uc=…` and `?view=results&term=…`: table columns citation, model, skull integrity, damage pattern, species, functions measured (FR-010), using Study fields from data-model.md; row count shown and equal to the UC card count
- [ ] T039 [US1] Wire home, CQ expansion (`?cq=n`) and the UC/term study lists into `bikobase/js/app.js` routing; make T033 pass
- [ ] T040 [US1] Add the per-study and per-model classification and UC/CQ comparisons to the CI compare (ensure `site-results.json` and `hermit-results.json` include all `definitions.json` entries) in `bikobase/_dev/ci/compare.mjs`, and confirm the `hermit` job is green on a pull request

**Checkpoint**: User Story 1 works on its own: the home page answers CQ1–CQ3 and the use cases, matching HermiT.

---

## Phase 4: User Story 2 - Search, filter, inspect and export studies (Priority: P1)

**Goal**: Search from the home page; results with match kinds, Refine filters, CSV export,
a study panel that explains each inference, and shareable addresses.

**Independent Test**: Run searches and filter combinations on the snapshot; table, CSV and a
reopened shared address all match the expected results (quickstart scenarios 5–8).

### Tests for User Story 2 (write first; they must fail before implementation)

- [ ] T041 [P] [US2] Write `bikobase/_dev/tests/search.test.mjs` per FR-002/FR-002a and research R5: matches on label, each synonym type, local id, IRI and PMID; a synonym of "closed head injury model" returns asserted, inferred and text matches with correct match kinds; each study listed once with all its match kinds; a search matching several terms lists all of them
- [ ] T042 [P] [US2] Write `bikobase/_dev/tests/csv.test.mjs` per contracts/csv-export.md: BOM, CRLF, RFC 4180 quoting, header wording equals the screen, `; ` joins, `not recorded`/`not classified`, conflicting-classification wording, file-name pattern
- [ ] T043 [P] [US2] Write results and study-panel view tests in `bikobase/_dev/tests/views.test.mjs` (US2 section): filters hidden until Refine (FR-011); every filter round-trips through the URL; study panel shows each inferred value with its explanation, PubMed and DOI links, catalog ID as text plus the catalog link and `RRID:SCR_024626` (FR-013); missing DOI or catalog ID shows `not recorded`, not a broken link

### Implementation for User Story 2

- [ ] T044 [P] [US2] Implement `bikobase/js/search.js` per FR-002a and research R5 (normalised matching on Term.label and Term.synonyms from data-model.md, local ids, IRIs, PMIDs; term subsumption; text matches on Study literals; match kinds); make T041 pass
- [ ] T045 [P] [US2] Implement `bikobase/js/csv.js` per contracts/csv-export.md; make T042 pass
- [ ] T046 [US2] Extend `bikobase/js/views/results.js`: `q=` search results with matched terms listed and a match-kind column, empty-results message with "clear filters", and the shareable address shown next to the export button (depends on T044)
- [ ] T047 [US2] Implement the Refine panel in `bikobase/js/views/results.js`: filters for skull integrity, damage pattern (including "not classified"), model, function, test, species, strain, sex, each stored in the URL per contracts/url-state.md; filter values listed from the data, with no hard-coded values
- [ ] T048 [US2] Implement `bikobase/js/views/study.js`: the study panel with all Study fields from data-model.md (Study.pmid, Study.doi, Study.citation, Study.modelCatalogId, Study.reportedModel, Study.species, Study.sex, Study.strain, Study.otherMetadata), each inferred value (Study.skullIntegrity, Study.damagePattern, Study.functionsMeasured) with its explanation from `explain.js`, PubMed/DOI links, and the Model Catalog ID + link + RRID; opened by `study=` in the URL; focus moves into the panel and returns on close
- [ ] T049 [US2] Wire search submission, Refine, CSV download and the study panel into `bikobase/js/app.js`; make T043 pass

**Checkpoint**: User Stories 1 and 2 both work; any results view can be shared and reproduced.

---

## Phase 5: User Story 3 - Look up an ontology term (Priority: P2)

**Goal**: A page for every BIKO term with label, definition, IRI, synonyms, parents,
children, key axioms and study count.

**Independent Test**: Open term pages for a sample of classes and properties and compare each
field with Protégé (quickstart scenario 9).

### Tests for User Story 3 (write first; they must fail before implementation)

- [ ] T050 [P] [US3] Write term-page tests in `bikobase/_dev/tests/views.test.mjs` (US3 section): for sample terms, Term.label, Term.definition (both sources shown when both exist), Term.synonyms (typed), Term.iri, Term.parents and Term.children (told vs. inferred marked), Term.keyAxioms and Term.studyCount match the data (data-model.md Term); missing definition or synonyms read `not recorded`; parent/child/axiom terms link to their pages; study count links to `?view=results&term=…`

### Implementation for User Story 3

- [ ] T051 [US3] Add term-page data to `bikobase/js/kb-index.js`: Term.definition from `IAO_0000115` and `skos:definition` (research R6), Term.synonyms from the three `oboInOwl` properties, Term.parents/Term.children (told and inferred), Term.keyAxioms rendered in Manchester-style text, Term.studyCount (data-model.md Term)
- [ ] T052 [US3] Implement `bikobase/js/views/term.js` for `?view=term&id=…`, with links between terms and to the studies; make T050 pass
- [ ] T053 [US3] Link term names in search results, CQ answers and the study panel to their term pages in `bikobase/js/views/results.js`, `bikobase/js/views/cq.js` and `bikobase/js/views/study.js`

**Checkpoint**: User Stories 1–3 work independently.

---

## Phase 6: User Story 4 - Cite, download and trust the resource (Priority: P2)

**Goal**: About, How to cite and Contact; versions, licence and data download on every page;
old addresses keep working; old files retired.

**Independent Test**: From any page reach About, How to cite, Contact, versions, licence and
the download; open `search.html?q=…` and `about.html` (quickstart scenarios 10–11).

### Tests for User Story 4 (write first; they must fail before implementation)

- [ ] T054 [P] [US4] Write header/footer and info-page tests in `bikobase/_dev/tests/views.test.mjs` (US4 section): every view shows About, How to cite, Contact, DataRelease.bikoVersion, DataRelease.bikobaseVersion (`not recorded` on the snapshot), the CC BY 4.0 / MIT notice and the download link (data-model.md DataRelease); About includes the existing About text and lists every reasoner limit and every `known-differences.json` reason; Contact links to `https://github.com/MCSZ/bikotbi.io/issues` and contains no email address
- [ ] T055 [P] [US4] Write redirect tests in `bikobase/_dev/tests/redirects.test.mjs`: `search.html?q=x` → `index.html?view=results&q=x`, `search.html` → `index.html`, `about.html` → `index.html?view=about` (contracts/url-state.md "Legacy addresses"), each with a no-JavaScript fallback link

### Implementation for User Story 4

- [ ] T056 [P] [US4] Implement header and footer in `bikobase/js/views/chrome.js`: navigation to About, How to cite, Contact; BIKO and BIKObase versions from DataRelease; licence notice (CC BY 4.0 data and content, MIT code, FR-026); data download link to the files in `bikobase/data/` with sizes (FR-025)
- [ ] T057 [P] [US4] Implement `bikobase/js/views/about.js`: the existing About text (from the current `bikobase/about.html`), data statistics from the index, the reasoner's unsupported constructs (from T016) and the reasons in `bikobase/known-differences.json` (FR-022, FR-029)
- [ ] T058 [P] [US4] Implement `bikobase/js/views/cite.js`: site name, BIKO/BIKObase versions, licence and Model Catalog citation (RRID:SCR_024626); paper reference shown only once supplied by the project lead (no invented text)
- [ ] T059 [P] [US4] Implement `bikobase/js/views/contact.js`: link to the repository's GitHub issues and a note that the corresponding author is listed in the BIKO-TBI paper (FR-006a)
- [ ] T060 [US4] Replace `bikobase/search.html` and `bikobase/about.html` with redirect pages per contracts/url-state.md; make T055 pass
- [ ] T061 [US4] Wire header, footer, About, How to cite and Contact into `bikobase/js/app.js`; make T054 pass
- [ ] T062 [US4] Retire old files (research R14): delete `bikobase/script.js`, `bikobase/papers.json` and `bikobase/styles.css`; confirm nothing references them

**Checkpoint**: Release 1 is feature-complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Accessibility gate, link checks, performance confirmation, end-to-end validation

- [ ] T063 Complete the `a11y` job in `.github/workflows/bikobase-check.yml`: serve `bikobase/` locally, run axe-core (pinned npm versions, CI only) on home, results, study panel, term, About, How to cite and Contact at desktop and 375 px widths; fail on any WCAG 2.1 A/AA violation (SC-006)
- [ ] T064 [P] Write `bikobase/_dev/tests/links.test.mjs`: every internal link and asset referenced by `index.html`, the views and the redirect pages exists under `bikobase/` (SC-007), and no page loads anything from another origin
- [ ] T065 [P] Keyboard and screen-reader pass across all Release 1 views (focus order, visible focus, labelled controls, live-region announcements); fix issues in `bikobase/js/views/` and `bikobase/css/bikobase.css`
- [ ] T066 Confirm the performance test (T013) passes on the CI runners; if it fails and the reasoner cannot be made fast enough, implement the IndexedDB fallback in `bikobase/js/worker.js` per research R2
- [ ] T067 Run every validation scenario in `specs/001-bikobase-interface/quickstart.md` locally with `python3 -m http.server`, and record results in the pull request description
- [ ] T068 Open the pull request from `bikobase-Interface` to `main`; confirm the `tests`, `hermit` and `a11y` jobs pass and that no file outside `bikobase/` changed except `.github/workflows/bikobase-check.yml` (Principle IX)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup; blocks all user stories
- **US1 (Phase 3)** and **US2 (Phase 4)**: depend on Foundational; both P1
- **US3 (Phase 5)**: depends on Foundational; T053 also touches files from US1 and US2
- **US4 (Phase 6)**: depends on Foundational; T057 reads the reasoner limits (T016)
- **Polish (Phase 7)**: depends on all four stories

### User Story Dependencies

- **US1**: none beyond Foundational. Includes a basic study list (T038) so clicked answers can show studies.
- **US2**: extends `results.js` from T038; otherwise independent of US1.
- **US3**: independent; T053 adds links into US1/US2 views if those exist.
- **US4**: independent.

### Within Each Phase

- Tests first, and they must fail before implementation
- Parser → reasoner → explain/config → index → worker → app
- `definitions.json` before query evaluation
- Site results + HermiT results before the comparison

### Parallel Opportunities

- Setup: T002–T006
- Foundational tests: T007, T008, T010–T013 (T009 after T008)
- Foundational implementation: T014, T017, T018, T020, T024, T025; CI scripts T028, T029
- US1: T032 ‖ T033, then T036 ‖ T037
- US2: T041 ‖ T042 ‖ T043, then T044 ‖ T045
- US4: T054 ‖ T055, then T056–T059
- US3 and US4 can proceed in parallel with US2 once Foundational is done

---

## Parallel Example: User Story 2

```bash
# Tests together:
Task: "Write search tests in bikobase/_dev/tests/search.test.mjs"
Task: "Write CSV tests in bikobase/_dev/tests/csv.test.mjs"
Task: "Write results and study-panel view tests in bikobase/_dev/tests/views.test.mjs"

# Then the two independent modules together:
Task: "Implement bikobase/js/search.js"
Task: "Implement bikobase/js/csv.js"
```

---

## Implementation Strategy

### MVP first (User Story 1)

1. Phase 1 Setup → Phase 2 Foundational (CI HermiT gate working)
2. Phase 3 US1: the home page answers CQ1–CQ3 and the use cases, matching HermiT
3. **Stop and validate**: quickstart scenarios 1–4; the `hermit` job is green

The MVP is not published on its own: the old pages are only replaced once Release 1 is
complete (spec FR-035), so it is validated on the branch and locally.

### Incremental delivery

1. Foundation + US1 → validate
2. + US2 (search, filters, CSV, explanations) → validate
3. + US3 (term pages) → validate
4. + US4 (cite, licence, download, redirects, retire old files) → Polish → pull request → merge = Release 1 live

---

## Notes

- [P] = different files, no dependency on unfinished tasks
- `views.test.mjs` is shared by T033, T043, T050 and T054; those tasks edit separate sections and should not run at the same time
- Commit after each task or logical group, on `bikobase-Interface`
- Never commit anything from `private/`
- Any new entry in `bikobase/known-differences.json` needs the project lead's review (Principle IV)
