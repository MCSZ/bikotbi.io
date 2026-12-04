# Data Model: BIKObase Interface

**Source**: `bikobase/data/bikobase.ttl` (BIKO v1.5 + BIKObase). All IRIs below are in the
`https://www.bikotbi.org/ontology/` namespace unless a prefix is shown. IRIs are configured in
`bikobase/js/config.js`, never looked up by label.

The site holds no data of its own: every entity is built in the browser from the graph and
the reasoner's results. "Asserted" means read from a triple; "inferred" means entailed by the
reasoner, with a Derivation.

## Display rules (apply to every field)

| Situation | Shown as |
|---|---|
| Asserted value missing | `not recorded` |
| Inferred classification not entailed | `not classified` |
| Both alternatives entailed (e.g. closed and open) | both values + `conflicting classification` note, each with its explanation |
| Property has no `rdfs:label` | the property's full IRI |
| Value | exactly as recorded (no unit conversion, no correction, no trimming of content) |

## Study

A curated preclinical TBI study. Instance of **Preclinical TBI study** (`BIKO_01010`).
Identity: the individual's IRI (e.g. `BIKOkb_000001`). Several studies may share one PMID.

| Field | Source | Kind |
|---|---|---|
| iri, id | individual IRI; local name | asserted |
| pmid | `BIKO_00551` hasPMID (e.g. `PMID:22575994`) | asserted |
| doi | `BIKO_00552` hasDOI | asserted |
| citation | `BIKO_Citations` | asserted |
| inTextCitation | `BIKO_InTextCitations` | asserted |
| modelCatalogId | `BIKO_00776` hasModelCatID | asserted |
| articleUrl | `BIKO_URI` | asserted |
| reportedModel | `BIKO_00863` (object) and `BIKO_01147` (text as reported) | asserted |
| species | `BIKO_00862` | asserted |
| sex | `BIKO_00861` | asserted |
| strain | `BIKO_00623` hasStrain (literal codes such as `biko:BIKO_00763`, resolved to term labels when the code names a term, otherwise shown as recorded) | asserted |
| injury | `BIKO_01191` isAboutModel → Injury | asserted |
| models | most specific model classes the Injury is an instance of, each with its explanation (`modelExplanations`) | inferred |
| terms | `{asserted, inferred}`: terms the study falls under (research R5). Asserted: recorded species, sex, assessments, reported model and the told types of its injury and assessment individuals. Inferred: every other entailed type of those individuals, superclasses of recorded classes, skull integrity, damage pattern and functions measured. "Studies for a term" lists and the counts beside models and tests are read from this field, so a count always equals the list it links to |
| assessments | `BIKO_00864` hasAssessment and `BIKO_01192` isAboutAssessment → Assessment | asserted |
| skullIntegrity | from Injury types: `BIKO_00783` closed / `BIKO_01073` open | inferred |
| damagePattern | from Injury types: `BIKO_01101` focal / `BIKO_01102` diffuse | inferred |
| functionsMeasured | Functions F such that an `isAboutAssessment` individual ⊑ `BIKO_000019` isMeasurementOf some F, F ⊑ Nervous System Function (`BIKO_01007`) | inferred |
| injuryParameters | values on the Injury for each InjuryParameter (below), as recorded | asserted |
| otherMetadata | every other literal on the study or injury, labelled by its property label (or IRI) | asserted |

Links: PubMed from `pmid` digits; DOI as recorded (prefix `https://doi.org/` only when the
value is a bare DOI); Model Catalog: catalog ID as text + link to
`https://scicrunch.org/precise-tbi/about/model-catalog` + `RRID:SCR_024626`.

## Injury

The injury a study applied (e.g. `BIKOkb_000001_injury`). Linked back by `BIKO_01193`.
Asserted types include the model class (e.g. `BIKO_000025`) and possibly restrictions. Its
inferred types give the study's skull integrity and damage pattern.

## Model

A class subsumed by Preclinical traumatic brain injury model (`BIKO_000028`) or
`BIKO_001252`, excluding the organisational classes listed in config.

| Field | Source |
|---|---|
| skullIntegrity, damagePattern | subsumption under the four classification classes (inferred) |
| biomechanicalMechanism | most specific F with Model ⊑ `BIKO_001274` specifiesBiomechanicalFeature some F, F ⊑ Biomechanical feature `BIKO_01066` (inferred) |
| studyCount | studies whose Injury is an instance of the model (asserted or inferred) |

## InjuryParameter

A data property under hasTBIparameter (`BIKO_00785`), found through the property hierarchy
(22 in the current file). Used by UC2 (spec FR-008, research R15).

| Field | Source |
|---|---|
| iri, label | property IRI; `rdfs:label` (else the IRI) |
| valueKind | `number` if every recorded value is numeric, else `string` |
| recordedCount | number of Injury individuals with ≥ 1 value |
| status | `recorded` if recordedCount ≥ 1, else `not yet recorded in BIKObase` |

## KnownDifference

An entry in `bikobase/data/known-differences.json` (contracts/hermit-check.md): `path`
(`studies.<id>.<field>`, `models.<id>.<field>` or `queries.<id>`), `site`, `hermit`, `reason`.
Any displayed value whose path is listed carries a "differs from HermiT" marker linking to the
reason on the About page (research R16).

## Assessment and Function

- **Assessment**: a class under Behavioral test (`BIKO_00594`) or an assessment individual
  of a study. Field: functions it measures (via `BIKO_000019`), with derivation.
- **Function**: a class under Nervous System Function (`BIKO_01007`). Memory is `BIKO_00543`,
  Motor function `BIKO_00546`.

## Term

Any named class or property in the file.

| Field | Source |
|---|---|
| label | `rdfs:label` (else the IRI) |
| definition | `obo:IAO_0000115` and `skos:definition`; both shown if both present |
| synonyms | `oboInOwl:hasExactSynonym`, `hasRelatedSynonym`, `hasBroadSynonym` (typed) |
| iri | the term IRI |
| parents, children | told `rdfs:subClassOf` (named) plus inferred direct sub/superclasses, marked |
| keyAxioms | asserted superclasses, equivalent-class definitions, property restrictions, rendered in Manchester-style text |
| studyCount | studies linked to the term (as model, assessment, function, species…), asserted or inferred |

## Derivation

One recorded reasoning step: `{ conclusion, rule, premises[] }`, where each premise is either
another Derivation or a told axiom carrying its source triples. An Explanation is the tree
from a conclusion down to told axioms, rendered as an ordered list of steps
("*Controlled cortical impact model* ⊑ specifiesSkullPreparation some *craniotomy* … ⇒
*Open head injury model*").

## Query (use case / competency question)

Defined in `bikobase/queries/definitions.json` (see
[contracts/query-definitions.md](contracts/query-definitions.md)). Fields: id, kind (uc/cq),
title, description, expression or table spec, and result (study set, model table, or
assessment lists), computed at load time.

## DataRelease

| Field | Source |
|---|---|
| bikoVersion | `owl:versionInfo` on the ontology header ("1.5") |
| bikoVersionIri | `owl:versionIRI` |
| bikobaseVersion | not present in the current file → `not recorded` |
| files | the data files loaded (for download), with size |
| licence | CC BY 4.0 (from `bikobase/data/LICENSE`) |

## State transitions

Only the page's load state has transitions:
`loading-data → classifying → ready`, or `→ error` (names the file and the reason). Views
render only in `ready`; the loading and error states are described in the spec's edge cases.
