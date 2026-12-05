# Feature Specification: BIKObase Interface

**Feature Branch**: `bikobase-Interface`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Build the BIKObase interface: a single web interface for searching
both the BIKO-TBI ontology and the BIKObase knowledgebase. It replaces the current bikobase/
pages." (Full description: home view with search, use cases and competency questions; results
view; ontology term pages; network view; DL query; no invention; shareable links; licence,
citation and download; existing addresses kept; old files retired.)

## Background

BIKO-TBI is a standardized framework describing the methods and outcome measures used in
preclinical traumatic brain injury (TBI) research. It makes studies and models comparable and,
in future, connectable to clinical research. BIKObase contains studies curated from the
preclinical TBI literature. Every paper comes from PubMed, and the same studies appear in the
Preclinical TBI Model Catalog. BIKO reasons over each study's metadata to answer questions the
metadata alone does not answer, for example whether a study used a closed-head diffuse model.

The current `bikobase/` pages do not work: the search page shows an empty table, two home-page
links lead to missing pages, and the data file they use (`papers.json`) is an outdated,
duplicated export. This feature replaces them.

**Users**: preclinical TBI researchers; reviewers checking the BIKO-TBI paper; potential
collaborators.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Answer a competency question or use case from the home page (Priority: P1)

A reviewer of the BIKO-TBI paper opens BIKObase and sees, without searching, the use cases
(with study counts) and the three competency questions. They expand CQ1 and see preclinical
TBI models grouped by skull integrity (open/closed) and spatial damage pattern (focal/diffuse),
each derived from the ontology. They click one model and see the studies that use it.

**Why this priority**: the competency questions and use cases are the evidence that BIKO works.
Reviewers and new users judge the resource on them first.

**Independent Test**: open the home page with the fixed data snapshot; expand each of CQ1, CQ2
and CQ3 and open each use case; compare every answer and count with the reference results from
Protégé/HermiT on the same snapshot.

**Acceptance Scenarios**:

1. **Given** the home page, **When** it loads, **Then** it shows only the search bar, the use
   case cards (each with its study count) and the competency questions CQ1–CQ3, collapsed.
2. **Given** CQ1 is expanded, **When** the answer appears, **Then** every model is listed under
   its inferred skull integrity and damage pattern, and models BIKO cannot place appear under
   "not classified".
3. **Given** CQ2 is expanded, **When** the answer appears, **Then** it lists the behavioral
   assessments that BIKO infers measure motor function and those that measure memory function.
4. **Given** CQ3 is expanded, **When** the answer appears, **Then** it shows a table with one
   row per model and columns for skull integrity, damage pattern and biomechanical mechanism;
   each cell holds the inferred value or "not classified"; and rows are ordered so models
   with the same feature combination sit together under a group label naming that
   combination.
5. **Given** any answer, **When** the user clicks a model, test or term in it, **Then** the
   results view opens with the studies for that item, and its address reproduces the list.
6. **Given** the UC1 card "closed-head diffuse studies with memory assessments", **When** the
   user opens it, **Then** the results view lists exactly the studies BIKO infers to meet all
   three conditions.

---

### User Story 2 - Search, filter, inspect and export studies (Priority: P1)

A researcher types "controlled cortical impact" into the home search bar. The results view
opens with the query in the address. It lists matching studies and ontology terms. The
researcher clicks **Refine**, narrows to closed-head mouse studies, opens one study, reads why
BIKO classified it as diffuse, follows its PubMed link, and downloads the filtered table as CSV.
They copy the address and send it to a collaborator, who sees the same filtered results.

**Why this priority**: finding and checking individual studies is the everyday use of the
knowledgebase.

**Independent Test**: on the fixed snapshot, run a set of searches and filter combinations;
check the table, the CSV and the reloaded shared address against the expected results.

**Acceptance Scenarios**:

1. **Given** the home page, **When** the user submits a search, **Then** the results view opens
   and its address contains the query.
1a. **Given** a search for a synonym of a BIKO term (for example a synonym of "closed head
   injury model"), **When** the results load, **Then** they include every study asserted or
   inferred to fall under that term or its subterms, plus text matches, and each row shows
   whether it matched as "asserted", "inferred" or "text match".
2. **Given** a results view, **When** it loads, **Then** the study table shows citation, model,
   skull integrity, damage pattern, species and functions measured for each study, and the
   filters stay hidden until the user selects **Refine**.
3. **Given** a value that is not recorded or cannot be inferred, **When** it appears in the
   table, panel or CSV, **Then** it reads "not recorded" (missing asserted data) or "not
   classified" (no inference possible), never a blank or a guess.
4. **Given** a study row, **When** the user opens it, **Then** a study panel shows its recorded
   metadata, explains each inferred value by naming the assertions and BIKO axioms that
   produced it, links to PubMed and the DOI, and shows its Model Catalog ID with a link to
   the Preclinical TBI Model Catalog (RRID:SCR_024626).
5. **Given** filters are applied, **When** the user exports, **Then** the CSV contains exactly
   the rows and columns shown, with the same wording.
6. **Given** a results address, **When** anyone opens it in a new browser, **Then** they see the
   same query, filters and results.

---

### User Story 3 - Look up an ontology term (Priority: P2)

A potential collaborator searches for "Morris water maze" and opens its term page. It shows the
label, definition, IRI, synonyms, parent and child terms, the key axioms (for example, what it
measures), and how many studies use it, with a link to those studies.

**Why this priority**: collaborators need to understand BIKO's vocabulary before they can map
their own data to it; reviewers need to check definitions.

**Independent Test**: open term pages for a sample of classes and properties from the snapshot
and compare each field with the same term in Protégé.

**Acceptance Scenarios**:

1. **Given** any BIKO term, **When** its page opens, **Then** it shows label, definition, IRI,
   synonyms, parents, children, key axioms and the number of studies using it.
2. **Given** a term with no definition or synonyms in the data, **When** its page opens,
   **Then** those fields read "not recorded".
3. **Given** a term page, **When** the user clicks a parent, child or axiom term, **Then** that
   term's page opens; **When** they click the study count, **Then** the results view opens.
4. **Given** a term page, **When** its address is shared, **Then** it opens the same term.

---

### User Story 4 - Cite, download and trust the resource (Priority: P2)

A reviewer wants to know which version of BIKO and BIKObase they are looking at, how to cite
it, what licence applies, and where to download the data to check results in Protégé. Someone
following an old link to `bikobase/index.html` or `bikobase/search.html` still lands on a
working page.

**Why this priority**: required for publication, reproducibility and FAIR compliance, and old
links are already in circulation.

**Independent Test**: from any page, reach About, How to cite, Contact, the version numbers,
the licence and the data download; open both old addresses.

**Acceptance Scenarios**:

1. **Given** any page, **When** the user looks at the header or footer, **Then** About, How to
   cite and Contact are reachable, and the BIKO and BIKObase versions and the licence notice
   are visible.
2. **Given** the About page, **When** it opens, **Then** it includes the existing About text
   and lists known differences from Protégé/HermiT results.
3. **Given** the download link, **When** used, **Then** it delivers the exact data files the
   site is using.
4. **Given** the old addresses `bikobase/index.html` and `bikobase/search.html?q=<text>`,
   **When** opened, **Then** they show the new home view and the new results for that query.

---

### User Story 5 - Explore connections in a network view (Priority: P3, Release 2)

A researcher opens the network view for "closed head injury model" and sees an interactive
graph connecting it to models, assessments, functions and studies, with counts where available.
Clicking a node shows its details.

**Why this priority**: helps users see patterns across studies, but every fact in it is also
reachable through the table and term pages.

**Independent Test**: open the network for a sample of terms on the snapshot; check that every
node and edge, and every count, matches the data.

**Acceptance Scenarios**:

1. **Given** a term, model or result set, **When** the network view opens, **Then** it shows
   the connected terms, models, assessments, functions and studies, with counts where available.
2. **Given** a node, **When** clicked, **Then** its details appear with a link to its term page
   or study panel.
3. **Given** a keyboard or screen-reader user, **When** they use the network view, **Then** the
   same information is available to them as a list or table.
4. **Given** the network view, **When** it is shown, **Then** it offers an "Open in BIKOnet"
   link to the existing BIKOnet viewer; the BIKObase network view is BIKObase's own view and
   does not embed or change BIKOnet.

---

### User Story 6 - Run an advanced DL query (Priority: P3, Release 2)

An ontology expert types a Protégé-style class expression, such as
`'closed head injury model' and 'diffuse brain injury model'`, and sees the matching classes
and studies, as Protégé's DL Query tab would show them.

**Why this priority**: serves a small expert audience; all main questions are covered by P1.

**Independent Test**: run a fixed set of class expressions and compare each result with
Protégé's DL Query tab on the same snapshot.

**Acceptance Scenarios**:

1. **Given** the DL query tab, **When** the user enters a valid expression using `and`, `or`,
   `some` or `value`, **Then** it shows the matching subclasses, equivalent classes and
   instances (studies), matching Protégé/HermiT.
2. **Given** an invalid expression or an unknown term, **When** submitted, **Then** the page
   says what is wrong and where, and shows no results.
3. **Given** an expression using a construct the site cannot reason with (for example `only`,
   `not` or cardinality), **When** submitted, **Then** the page says the result may be
   incomplete compared with Protégé/HermiT.
4. **Given** a DL query result, **When** its address is shared, **Then** it reruns the same
   query.

---

### Edge Cases

- **No matches**: a search or filter combination with no results says so and offers to clear
  filters; it never shows an empty table without explanation.
- **Not classifiable**: a model BIKO cannot classify on a dimension appears as "not
  classified" on that dimension, in every view and in the CSV, and is counted separately.
- **UC2 with missing parameters**: an injury parameter that BIKObase does not yet record for
  any study is listed with "not yet recorded in BIKObase" instead of being hidden.
- **Unlabelled properties**: a data field whose property has no label in the data is shown by
  its IRI; the site never invents a display name for it. (The approved prototype guesses six
  such names; the new interface must not.)
- **Values as asserted**: values are shown exactly as recorded, under the label the ontology
  gives the property. Inconsistencies in the data are fixed in the source files, not hidden
  by the site. (Known example: in the current snapshot, in 331 of 342 studies recording both,
  `hasArticleWeight_min_gram` holds a larger value than `hasArticleWeight_max_gram` because the
  two property labels are swapped. The project lead will correct the labels in Protégé; the
  site applies no workaround.)
- **Search matches several terms**: if the search words match more than one BIKO term (by
  label or synonym), the results list the matching terms and include studies for all of them;
  the user can narrow to one term with **Refine**.
- **Same PMID, several studies**: several study records can share one paper; each is shown as
  its own row with the shared citation.
- **Broken or old shared link**: a link naming a term, filter or query that no longer exists
  in the current data opens the page with a clear message saying which part is no longer
  available.
- **Data fails to load**: if a data file is missing or cannot be read, the page says so and
  names the file instead of showing empty results.
- **Slow devices**: while the data loads and the reasoner runs, the page shows progress; it
  does not appear frozen or empty.
- **Missing links**: a study with no DOI or no Model Catalog ID shows "not recorded" for that
  item instead of a broken link.

## Clarifications

### Session 2026-12-02

- Q: Which licence applies? → A: CC BY 4.0 for data and content; MIT for site code.
- Q: How does the network view relate to BIKOnet? → A: BIKObase has its own network view,
  with an "Open in BIKOnet" link; BIKOnet is not embedded or changed.
- Q: How should the Model Catalog be linked? → A: Show each study's catalog ID as text, link
  to https://scicrunch.org/precise-tbi/about/model-catalog, and cite RRID:SCR_024626.
- Q: How are the swapped min/max weight labels handled? → A: The project lead fixes them in
  Protégé; the site keeps showing values exactly as recorded.
- Q: Should the first release include all six user stories? → A: No. Release 1 delivers
  User Stories 1–4; the network view (Story 5) and DL query (Story 6) follow in Release 2.
- Q: How are the expected HermiT results for the tests produced? → A: Automatically: on every
  pull request, an automated check classifies the data snapshot with HermiT and compares its
  results with the site's.
- Q: Which studies does a search for a term return? → A: Concept match plus text match. If the
  search words match a BIKO term's label or any of its synonyms, every study asserted or
  inferred to fall under that term or its subterms is listed, together with studies whose
  recorded metadata matches the words as text; each row shows how it matched.
- Q: What does the CQ3 answer look like? → A: A table with one row per model and columns for
  skull integrity, damage pattern and biomechanical mechanism (inferred value or "not
  classified"), ordered so models sharing the same feature combination sit together under a
  group label.
- Q: How do people reach the project from the Contact link? → A: Through the repository's
  GitHub issues (https://github.com/MCSZ/bikotbi.io/issues), plus a note that the
  corresponding author is listed in the BIKO-TBI paper; no personal email is published.

*Decisions from the consistency analysis (2026-12-02):*

- Offline tests use a frozen, committed snapshot with HermiT's expected results committed
  beside it, regenerated only by a manually started workflow that opens a pull request.
- The known-differences file lives in `bikobase/data/` and travels with the data.
- Reserved Release 2 addresses open the normal home view, with no message.
- Search match kinds are "asserted", "inferred" and "text match" everywhere.
- UC2's parameters are taken from BIKO's hasTBIparameter properties; parameters with no
  values in BIKObase are listed as not yet recorded.

## Requirements *(mandatory)*

### Functional Requirements

**Home view**

- **FR-001**: The home view MUST be served at `bikobase/` and show only a search bar, the use
  case cards and the competency questions CQ1–CQ3.
- **FR-002**: The search bar MUST search both ontology terms (labels, synonyms, local ids and
  IRIs) and studies (PMIDs and recorded metadata text). When the search words match a BIKO
  term's label or any of its synonyms, the results MUST list every study asserted or inferred
  to fall under that term or any of its subterms, plus every study whose recorded metadata
  contains the words as text. Each study row MUST show how it matched: "asserted", "inferred"
  (with its explanation available in the study panel) or "text match". A study matching in
  several ways is listed once, showing all the ways it matched.
- **FR-003**: Each use case card MUST show the number of studies that meet it, computed from
  the data.
- **FR-004**: Each competency question MUST expand on demand to show its answer, derived from
  the ontology and data:
  - CQ1: models classified by skull integrity (open/closed) and spatial damage pattern
    (focal/diffuse);
  - CQ2: behavioral assessments that measure motor function or memory function;
  - CQ3: a model-by-feature table with one row per model and columns for skull integrity,
    damage pattern and biomechanical mechanism (as BIKO defines them), each cell holding the
    inferred value or "not classified". Rows MUST be ordered so models with identical feature
    combinations sit together under a group label naming the combination. The table MUST NOT
    show similarity scores or rankings that BIKO does not assert, and MUST be exportable as
    CSV.
- **FR-005**: Every model, test or term in an answer MUST be clickable and open the studies
  for it.
- **FR-006**: About, How to cite and Contact MUST be reachable from the header or footer, not
  as home-page cards.
- **FR-006a**: Contact MUST direct people to the repository's GitHub issues
  (https://github.com/MCSZ/bikotbi.io/issues) for questions and data-error reports, and note
  that the corresponding author is listed in the BIKO-TBI paper. The site MUST NOT publish a
  personal email address or other personal contact details.

**Use cases**

- **FR-007**: UC1 MUST let users find studies by inferred injury attributes in combination,
  including at least "closed-head studies with memory assessments" and "closed-head diffuse
  studies with memory assessments".
- **FR-008**: UC2 MUST let users combine any study dimensions and injury parameters that
  BIKObase records: model, skull integrity, damage pattern, species, strain, sex, assessment
  and function, plus every injury parameter BIKO defines under hasTBIparameter
  (`BIKO_00785`; for example impact velocity, impact depth, impact duration, tip diameter,
  drop height). Parameter filters compare recorded values only (exact value, or a minimum and
  maximum for numbers); a study with no value for a filtered parameter is excluded and counted
  as "not recorded". The list of parameters MUST come from the data, and parameters BIKO
  defines but BIKObase has no values for MUST be listed as "not yet recorded in BIKObase".
  The home view MUST show a UC2 card that opens the results view with **Refine** open.

**Results view**

- **FR-009**: A search from the home view MUST open the results view with the query in its
  address.
- **FR-010**: The results view MUST show a study table with citation, model, skull integrity,
  damage pattern, species and functions measured, plus matching ontology terms.
- **FR-011**: Filters MUST be hidden until the user selects **Refine**.
- **FR-012**: The user MUST be able to export the current table as CSV, with the same rows,
  columns and wording as on screen.
- **FR-013**: Each study MUST open a study panel showing its recorded metadata, an explanation
  of every inferred value (the assertions and BIKO axioms that produced it), and links to
  PubMed and the DOI. For the Preclinical TBI Model Catalog, the panel MUST show the study's
  recorded catalog ID (`hasModelCatID`) as text, link to the catalog's page
  (https://scicrunch.org/precise-tbi/about/model-catalog), and cite the catalog as
  RRID:SCR_024626. Individual catalog records are not linked, because they have no stable
  per-record address.

**Ontology view**

- **FR-014**: Every BIKO term MUST have a page showing label, definition, IRI, synonyms,
  parent terms, child terms, key axioms and the number of studies using it.
- **FR-015**: Terms on a term page MUST link to their own pages, and the study count MUST open
  those studies.

**Network view** *(Release 2)*

- **FR-016**: The site MUST offer its own interactive network view of how terms, models,
  assessments, functions and studies connect, with counts where available, in which clicking
  a node shows its details. It MUST link to the existing BIKOnet viewer ("Open in BIKOnet")
  and MUST NOT embed, copy or modify BIKOnet.
- **FR-017**: Everything in the network view MUST also be available in a non-graphical form
  for keyboard and screen-reader users.

**Advanced** *(Release 2)*

- **FR-018**: A DL query tab MUST accept Protégé-style Manchester-syntax class expressions and
  show matching classes and studies.
- **FR-019**: The DL query MUST report syntax errors and unknown terms clearly, and warn when
  the expression uses constructs that may make results incomplete.

**Accuracy and transparency**

- **FR-020**: The site MUST show only what is asserted in BIKO/BIKObase or entailed by BIKO
  axioms; nothing may be guessed, estimated, defaulted or hard-coded.
- **FR-021**: Values that cannot be determined MUST read "not classified" (inference) or "not
  recorded" (asserted data), consistently in every view and in the CSV.
- **FR-022**: Results MUST match Protégé with HermiT on the same files; any known difference or
  reasoning limitation MUST be stated on the About page and next to the affected result
  (in result tables, CQ answers and the study panel), with a link to the stated reason. Known
  differences are kept in a reviewed file in `bikobase/data/`, so they travel with the data.

**Openness, citation and identity**

- **FR-023**: Every query result (search, filters, CQ answer, use case, term page, and in
  Release 2 the network view and DL query) MUST have an address that reproduces it when shared.
- **FR-024**: Every page MUST show the BIKO and BIKObase versions, read from the data files,
  and link to the How to cite note.
- **FR-025**: The site MUST offer a download of the exact data files it uses.
- **FR-026**: Every page MUST show a licence notice in place of "All rights reserved": data
  and content (ontology, knowledgebase, text) under CC BY 4.0; site code under the MIT
  licence. The download offer and How to cite note MUST state the CC BY 4.0 licence.
- **FR-027**: Term IRIs MUST be shown wherever a term is displayed in detail.
- **FR-028**: The site MUST keep the existing visual identity (blue #0056b3, Montserrat and
  Roboto) wherever it meets WCAG 2.1 AA contrast, and adjust it only where it does not.
- **FR-029**: The About page MUST reuse the existing About text.

**Compatibility, retirement and quality**

- **FR-030**: The addresses `bikobase/index.html` and `bikobase/search.html` (including
  `?q=<text>`) MUST keep working and lead to the new home and results views.
- **FR-031**: `bikobase/script.js`, `bikobase/papers.json` and the old `search.html` content
  MUST be removed or replaced.
- **FR-032**: Updating the data MUST require nothing more than replacing files in
  `bikobase/data/`; no site changes are needed for new studies or a new BIKO release with the
  same key terms.
- **FR-033**: All pages MUST meet WCAG 2.1 Level AA and be fully usable on mobile screens and
  by keyboard.
- **FR-034**: Every reasoning rule, use case and competency question MUST have automated tests.
  - **Fixed snapshot**: offline tests run against a frozen, committed copy of the data (with
    its version IRI and checksum), not the live data file, so replacing the live data never
    changes what the tests expect.
  - **Expected results from HermiT, never by hand**: HermiT's results for the snapshot are
    committed beside it. They are regenerated only by a manually started automated workflow
    that opens a pull request with the new file for review; ordinary pull-request checks read
    the file and never rewrite it. A snapshot whose checksum does not match the expected-results
    file fails the checks.
  - **Live data check**: on every pull request, an automated check also classifies the live
    data file with HermiT and compares, for every study and model, the inferred skull
    integrity, damage pattern and functions measured, and the answer and count of every use
    case and competency question, with the site's results. Any mismatch not listed as a known
    difference fails the check and blocks the merge (the constitution's "Protégé count check").
  - **Required checks**: these checks MUST be configured as required before merging into `main`.
- **FR-035**: Release 1 MUST deliver User Stories 1–4 (FR-001 to FR-015 and FR-020 to FR-034)
  and replace the old `bikobase/` pages. Release 2 adds the network view (FR-016, FR-017) and
  the DL query (FR-018, FR-019). Release 1 MUST NOT show links or placeholders for Release 2
  features.

### Key Entities

- **Study**: a curated preclinical TBI study from BIKObase. Has a PMID, DOI, citation,
  in-text citation, Model Catalog ID, reported model, species, strain, sex, age/weight, device
  details, assessments, and a linked injury record. One paper (PMID) may yield several studies.
- **Injury (model instance)**: the injury a study applied; carries the asserted model class
  and is the main subject of inference (skull integrity, damage pattern).
- **Model**: a preclinical TBI model class in BIKO (for example controlled cortical impact).
  Classified by inference into skull integrity and spatial damage pattern, or "not classified".
- **Assessment / behavioral test**: a test used in a study; linked by BIKO to the functions it
  measures.
- **Function**: a nervous-system function (for example motor, memory) that an assessment
  measures.
- **Ontology term**: any BIKO class or property: label, definition, IRI, synonyms, parents,
  children, axioms.
- **Inference explanation**: for one inferred value, the assertions and axioms that entail it.
- **Use case / competency question**: a fixed question with a computed answer and study count.
- **Data release**: the set of data files with their BIKO and BIKObase versions, offered for
  download.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of competency question answers, use case counts and study classifications
  match Protégé/HermiT on the fixed snapshot, apart from differences listed on the About page.
- **SC-002**: 0 displayed values lack a source in the data or an inference explanation (checked
  by automated tests over all studies).
- **SC-003**: A first-time user can go from the home page to the studies answering a
  competency question in 3 clicks or fewer.
- **SC-004**: On a typical laptop and broadband connection, the home view with use case counts
  is usable within 10 seconds of first opening, and later searches and filter changes update
  within 1 second.
- **SC-005**: 100% of shared addresses tested (search, filters, CQ, use case, term; network and
  DL query from Release 2) reproduce the same results in a fresh browser.
- **SC-006**: An automated accessibility check reports 0 WCAG 2.1 AA violations on every view,
  and every task in User Stories 1–4 can be completed by keyboard alone and on a 375-pixel-wide
  screen.
- **SC-007**: Both old addresses (`bikobase/index.html`, `bikobase/search.html?q=…`) lead to
  working pages; 0 links on the site lead to missing pages.
- **SC-008**: Replacing the files in `bikobase/data/` with a new release updates all counts,
  answers and versions on the site with no other change.
- **SC-009**: In a walkthrough, at least 4 of 5 target users (researchers, reviewers or
  collaborators) find the studies for a given UC1 question and explain one inferred
  classification from the study panel without help.

## Assumptions

- The data is the single Turtle file in `bikobase/data/` (BIKO v1.5 plus BIKObase, 501 study
  records); the ontology and knowledgebase may later be split into two files.
- The approved prototype in `private/prototype/` defines the expected look and behavior of the
  home and results views; it is a reference only and stays private.
- Skull integrity, damage pattern and functions measured are inferred from BIKO's existing
  class definitions (closed/open head, focal/diffuse, function measured), as in the prototype.
- "Key axioms" on a term page means its asserted superclasses, equivalent-class definitions
  and property restrictions.
- The How to cite text (paper reference and data citation) will be supplied by the project
  lead; until then the note shows only what is known (site name, versions, licence), without
  invented text.
- A study's PubMed link is built from its recorded PMID and its DOI link from its recorded DOI.
- The site is in English only, has no user accounts, and does not allow editing data
  (out of scope).
- Users have a current desktop or mobile browser; the full data loads into the browser.
- The automated HermiT check runs in the repository's continuous-integration workflows
  (`.github/workflows/`, permitted by Principle IX); it is development tooling and is not
  part of the published site.
