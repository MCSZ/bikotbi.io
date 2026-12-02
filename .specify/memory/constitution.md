<!--
- Version change: 1.0.0 → 1.0.1 (PATCH)
- Modified principles:
  IX. Contained (NON-NEGOTIABLE): title unchanged. Clarifies that website code and data stay in
  bikobase/. Exempts development tooling (.specify/, .claude/, specs/, .github/workflows/,
  .gitignore), and names the folders and root-level site files that stay untouched.
- Added sections: none
- Removed sections: none
- Dependent templates: not modified by this command (they read the constitution at runtime).
- Deferred TODOs: none
-->
# BIKObase Constitution

BIKObase is the public interface to the BIKO-TBI ontology and the BIKObase knowledgebase of
curated preclinical traumatic brain injury (TBI) studies.

## Core Principles

### I. Static Only

The site MUST run on GitHub Pages with no server, no database and no build step required to
deploy. All querying and reasoning MUST happen in the browser from files served statically.
Updating the data MUST require nothing more than replacing files in `bikobase/data/`.

*Rationale*: the project must stay free to host, easy to maintain and still running when nobody
is actively looking after it.

### II. No Invention (NON-NEGOTIABLE)

The site MUST show only what is asserted in BIKO/BIKObase or what follows logically from BIKO
axioms. Nothing may be guessed, estimated, defaulted or hard-coded into results. Any value that
cannot be determined MUST be shown as "not classified" (for inferred classifications) or
"not recorded" (for missing asserted data), never left blank or filled in.

*Rationale*: a scientific resource loses its value once readers cannot tell curated fact from
filler.

### III. Transparent Inference

Every inferred value MUST be traceable to the axioms that produced it. The interface MUST let a
user see, on demand, which assertions and which BIKO axioms led to each inferred classification.

### IV. Scientific Accuracy

Results MUST match those produced by Protégé with the HermiT reasoner on the same ontology and
data files. Any known difference or limitation (for example, unsupported OWL constructs) MUST be
disclosed on the site where it can affect results.

### V. FAIR and Open

- The ontology and data files the site uses MUST be downloadable from the site.
- Term IRIs MUST be shown wherever a term is displayed in detail.
- Every result table MUST be exportable as CSV.
- Every query result MUST have a shareable link that reproduces it (state encoded in the URL).

### VI. Simplicity First

The home page MUST show only search, the use cases and the competency questions. Further detail
(term definitions, provenance, inference traces, study records) MUST appear on demand rather
than up front. New features MUST NOT add clutter to the home page.

### VII. Accessible and Mobile-Usable

The site MUST meet WCAG 2.1 Level AA and MUST be fully usable on mobile screen sizes, including
keyboard navigation, sufficient contrast and screen-reader labels for interactive controls.

### VIII. Tested Against a Fixed Snapshot

Every reasoning rule and every use case/competency question MUST have automated tests that run
against a fixed, versioned snapshot of the data. Expected results in these tests MUST come from
the data and Protégé/HermiT (Principle IV), not from hand-written guesses.

### IX. Contained (NON-NEGOTIABLE)

All website code and data MUST stay inside `bikobase/`.

Development tooling is exempt: `.specify/`, `.claude/`, `specs/`, `.github/workflows/` and
`.gitignore` MAY be created or modified.

All other folders in the repository (for example `ontology/`, `bikoNet/`, `src/`, `subpage/`,
`assets/`) and all root-level site files (for example `README.md`, `_config.yml`,
`biko_ontology.md`, `modules-local.ttl`, `slims.ttl`) MUST NOT be modified.

*Rationale*: the rest of the repository belongs to the wider BIKO-TBI project, and BIKObase
work must not change it. Spec Kit and CI need their own folders at the repository root.

## Data and Privacy

- Only files intended for publication may be committed.
- Anything in `private/` MUST NOT be committed or published.
- The repository MUST NOT contain personal data, credentials or unpublished material.

## Development Workflow

- All work MUST happen on a branch; nothing is committed directly to `main`.
- Changes MUST reach `main` only through a reviewed pull request.
- The automated tests (Principle VIII) and the Protégé count check (Principle IV) MUST pass
  before a pull request is merged.
- Reviewers MUST confirm the change complies with this constitution.

## Governance

This constitution takes precedence over other project practices. The project lead (repository
owner) MUST approve every amendment. Each amendment MUST be recorded with a new version number
and its date.

Versioning follows semantic versioning:
- MAJOR: a principle or governance rule is removed or redefined in an incompatible way.
- MINOR: a principle or section is added or materially expanded.
- PATCH: clarifications and wording fixes that do not change meaning.

Compliance is checked at every pull request review and at the "Constitution Check" step of each
feature plan. Any deviation MUST be justified in the plan and approved by the project lead.

**Version**: 1.0.1 | **Ratified**: 2026-11-30 | **Last Amended**: 2026-11-30
