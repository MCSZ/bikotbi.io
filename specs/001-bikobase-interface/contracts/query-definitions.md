# Contract: Query definitions (use cases and competency questions)

File: `bikobase/queries/definitions.json`. It is the single source of truth for what each use
case and competency question asks. The site evaluates it with its own reasoner; CI turns it
into OWL query classes for HermiT. Changing a question means editing this file only.

## Shape

```json
{
  "version": 1,
  "useCases": [
    {
      "id": "uc1",
      "title": "Closed-head studies with memory assessments",
      "description": "Studies whose model BIKO infers to be closed-head and that include an assessment measuring memory.",
      "expression": "BIKO_01010 and BIKO_01191 some BIKO_00783 and BIKO_01192 some (BIKO_000019 some BIKO_00543)"
    },
    {
      "id": "uc1b",
      "title": "Closed-head diffuse studies with memory assessments",
      "description": "…",
      "expression": "BIKO_01010 and BIKO_01191 some (BIKO_00783 and BIKO_01102) and BIKO_01192 some (BIKO_000019 some BIKO_00543)"
    }
  ],
  "uc2": {
    "id": "uc2",
    "title": "Combine study dimensions and injury parameters",
    "description": "…",
    "dimensions": ["model", "skull", "pattern", "species", "strain", "sex", "test", "fn"],
    "injuryParametersUnder": "BIKO_00785"
  },
  "competencyQuestions": [
    { "id": "cq1", "kind": "classification-grid",
      "axes": [["BIKO_00783", "BIKO_01073"], ["BIKO_01101", "BIKO_01102"]],
      "over": "models" },
    { "id": "cq2", "kind": "assessment-lists",
      "functions": ["BIKO_00546", "BIKO_00543"], "over": "BIKO_00594" },
    { "id": "cq3", "kind": "feature-table",
      "columns": [
        { "label": "Skull integrity", "values": ["BIKO_00783", "BIKO_01073"] },
        { "label": "Damage pattern", "values": ["BIKO_01101", "BIKO_01102"] },
        { "label": "Biomechanical mechanism", "property": "BIKO_001274", "under": "BIKO_01066" }
      ],
      "over": "models", "groupBy": "all-columns" }
  ]
}
```

Titles and descriptions shown on the site come from this file; term labels inside answers
come from the data.

## Expression language

A subset of Manchester syntax using term ids: `and`, `or`, `some`, `value`, parentheses.
The same grammar will serve the Release 2 DL query tab (where labels in quotes are also
accepted).

## Results

| Kind | Result | Compared with HermiT as |
|---|---|---|
| use case (`expression`) | set of study IRIs | instances of `Q_<id>` |
| `classification-grid` | each model → cell(s) or "not classified" | subclasses of each axis class |
| `assessment-lists` | per function: assessment classes measuring it (incl. subfunctions) | subclasses of `Q_<cq>_<fn> ≡ isMeasurementOf some fn` |
| `feature-table` | each model → value per column, grouped by identical rows | as grid, plus subclasses of `Q_mech_<F> ≡ specifiesBiomechanicalFeature some F` |

Use-case cards show `|result|` as the study count. The UC2 card shows the number of studies and
the number of injury parameters recorded / defined (both computed from the data); its parameter
list is every data property under `injuryParametersUnder` (via the property hierarchy), split
into recorded (≥ 1 value on an injury) and "not yet recorded in BIKObase" (research R15). UC2 has
no fixed answer and no HermiT comparison of its own; its filters reuse fields that are compared.

## Rules

- No hard-coded answers: the file holds questions, never results.
- Every id in the file must exist in the data; the test suite fails otherwise.
- Every entry must have a Node test and a HermiT comparison (Principle VIII).
