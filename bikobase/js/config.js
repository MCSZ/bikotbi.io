/* BIKObase settings (ES module). Key IRIs are named here once and never looked up by label
 * (research R4). There are no display-name guesses: anything without an rdfs:label in the data
 * is shown by its IRI (constitution Principle II). */
const B = 'https://www.bikotbi.org/ontology/';

export const CONFIG = Object.freeze({
  // Data files, relative to bikobase/index.html. Replacing them is all a data update needs.
  dataFiles: ['data/bikobase.ttl'],
  knownDifferencesFile: 'data/known-differences.json',
  definitionsFile: 'queries/definitions.json',

  // IRI of a separate BIKObase ontology header, once the data has one (research R11).
  // While null, the BIKObase version is shown as "not recorded".
  bikobaseOntology: null,

  licence: Object.freeze({ data: 'CC BY 4.0', code: 'MIT' }),

  biko: B,

  iri: Object.freeze({
    // classes
    study: B + 'BIKO_01010',               // Preclinical TBI study
    model: B + 'BIKO_000028',              // Preclinical traumatic brain injury model
    model2: B + 'BIKO_001252',             // second model root used in BIKO
    closedHead: B + 'BIKO_00783',          // Closed head injury model
    openHead: B + 'BIKO_01073',            // Open head injury model
    focal: B + 'BIKO_01101',               // Focal brain injury model
    diffuse: B + 'BIKO_01102',             // Diffuse brain injury model
    behavioralTest: B + 'BIKO_00594',      // Behavioral test
    nervousSystemFunction: B + 'BIKO_01007',
    memory: B + 'BIKO_00543',
    motor: B + 'BIKO_00546',
    biomechFeature: B + 'BIKO_01066',      // Biomechanical feature
    // object properties
    isAboutModel: B + 'BIKO_01191',        // study -> injury
    injuryOf: B + 'BIKO_01193',            // injury -> study
    isAboutAssessment: B + 'BIKO_01192',   // study -> assessment individual
    hasAssessment: B + 'BIKO_00864',       // study -> test (a class IRI used as an individual)
    isMeasurementOf: B + 'BIKO_000019',
    specifiesBiomech: B + 'BIKO_001274',   // specifiesBiomechanicalFeature
    reportedModel: B + 'BIKO_00863',
    species: B + 'BIKO_00862',
    sex: B + 'BIKO_00861',
    // data properties
    hasTBIparameter: B + 'BIKO_00785',
    pmid: B + 'BIKO_00551',
    doi: B + 'BIKO_00552',
    strain: B + 'BIKO_00623',
    modelCatalogId: B + 'BIKO_00776',
    reportedModelText: B + 'BIKO_01147',
    citation: B + 'BIKO_Citations',
    inTextCitation: B + 'BIKO_InTextCitations',
    articleUrl: B + 'BIKO_URI',
  }),

  // Organisational model classes not offered as models (they are roots, not models).
  hideModelClasses: Object.freeze([B + 'BIKO_000028', B + 'BIKO_001252', B + 'BIKO_001253']),

  // Preclinical TBI Model Catalog (spec FR-013): the catalog has no per-record addresses.
  modelCatalog: Object.freeze({ url: 'https://scicrunch.org/precise-tbi/about/model-catalog', rrid: 'RRID:SCR_024626' }),
  contactUrl: 'https://github.com/MCSZ/bikotbi.io/issues',
});
