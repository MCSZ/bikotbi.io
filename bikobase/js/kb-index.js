/* BIKObase knowledge index (ES module): builds Study, Model, InjuryParameter, Term and
 * DataRelease records (data-model.md) from the parsed graph and the reasoner's results.
 *
 * Rules (constitution Principle II, data-model.md "Display rules"):
 * - asserted values are copied exactly as recorded; missing ones are shown as "not recorded";
 * - inferred values carry an explanation; when none is entailed they are "not classified";
 *   when both alternatives are entailed both are kept and marked as conflicting;
 * - display names are rdfs:label values from the data only; anything else is shown by its IRI.
 * The result is plain data (no Maps or functions) so the Web Worker can post it to the page.
 */
import { RDF, RDFS, OWL, IND } from './reasoner.js';
import { explain, explainChain } from './explain.js';

export const NOT_RECORDED = 'not recorded';
export const NOT_CLASSIFIED = 'not classified';
export const CONFLICTING = 'conflicting classification';
export const NOT_YET_RECORDED = 'not yet recorded in BIKObase';

const B = 'https://www.bikotbi.org/ontology/';

/** Short id for addresses and tables: BIKO local name, otherwise the full IRI. */
export function localId(iri) {
  return iri.startsWith(B) && !iri.slice(B.length).includes('/') ? iri.slice(B.length) : iri;
}

/** Display name: the term's rdfs:label in the data, otherwise its IRI. */
export function labelOf(index, iri) {
  return index.labels[iri] ?? iri;
}

/** Asserted values, or "not recorded". */
export function showRecorded(values) {
  return values && values.length ? values.join('; ') : NOT_RECORDED;
}

/** Inferred field ({status, values}), or "not classified"; conflicts keep both and say so. */
export function showInferred(field, label) {
  if (!field || field.status === 'not classified' || !field.values.length) return NOT_CLASSIFIED;
  const text = field.values.map(label).join('; ');
  return field.status === 'conflicting' ? `${text} (${CONFLICTING})` : text;
}

const isNumeric = (v) => typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v));

export function buildIndex({ graph, reasoner, config, files = [] }) {
  const I = config.iri;
  const lit = (o) => (o && typeof o === 'object' ? o.v : null);
  const lits = (s, p) => graph.objs(s, p).filter((o) => typeof o === 'object').map((o) => o.v);
  const iris = (s, p) => graph.objs(s, p).filter((o) => typeof o === 'string');

  // ---- labels and terms ----
  const labels = {};
  for (const t of graph.byP(RDFS + 'label')) {
    if (typeof t.o === 'object' && !t.s.startsWith('_:') && !(t.s in labels)) labels[t.s] = t.o.v;
  }
  const label = (iri) => labels[iri] ?? iri;
  const termTypes = {
    [OWL + 'Class']: 'class', [OWL + 'ObjectProperty']: 'object property', [OWL + 'DatatypeProperty']: 'data property',
    [OWL + 'AnnotationProperty']: 'annotation property', [OWL + 'NamedIndividual']: 'individual',
  };
  const OIO = 'http://www.geneontology.org/formats/oboInOwl#';
  const SYNONYMS = [['hasExactSynonym', 'exact synonym'], ['hasRelatedSynonym', 'related synonym'], ['hasBroadSynonym', 'broad synonym'], ['hasNarrowSynonym', 'narrow synonym']];
  const terms = {};
  for (const t of graph.byP(RDF + 'type')) {
    const kind = termTypes[t.o];
    if (!kind || t.s.startsWith('_:')) continue;
    if (terms[t.s]) { if (kind === 'class') terms[t.s].kind = 'class'; continue; } // a class wins over a pun
    terms[t.s] = {
      iri: t.s, id: localId(t.s), label: label(t.s), kind,
      synonyms: SYNONYMS.flatMap(([p, type]) => lits(t.s, OIO + p).map((value) => ({ type, value }))),
    };
  }

  const isNamed = (c) => !c.startsWith('#') && !c.startsWith(IND) && !c.startsWith('_:') && c !== reasoner.THING;
  const mostSpecific = (xs) => xs.filter((x) => !xs.some((y) => y !== x && reasoner.isA(y, x)));
  const hidden = new Set(config.hideModelClasses);
  const dims = new Set([I.closedHead, I.openHead, I.focal, I.diffuse]);
  const isModelClass = (c) => isNamed(c) && !hidden.has(c) && !dims.has(c) && (reasoner.isA(c, I.model) || reasoner.isA(c, I.model2));

  /** Inferred two-way dimension for a subject (IND-prefixed individual or class). */
  const dimension = (subject, a, b) => {
    const values = [a, b].filter((x) => reasoner.isA(subject, x));
    const explanations = {};
    for (const v of values) explanations[v] = explain(reasoner, { sub: [subject, v] }, label);
    return { status: values.length === 0 ? 'not classified' : values.length === 1 ? 'classified' : 'conflicting', values, explanations };
  };
  /** Merge several dimension results (a study with several injuries). */
  const mergeDims = (parts) => {
    const values = [...new Set(parts.flatMap((p) => p.values))];
    const explanations = Object.assign({}, ...parts.map((p) => p.explanations));
    return { status: values.length === 0 ? 'not classified' : values.length === 1 ? 'classified' : 'conflicting', values, explanations };
  };

  // ---- injury parameters (hasTBIparameter sub-properties; research R15) ----
  const paramIris = new Set();
  const stack = [I.hasTBIparameter];
  while (stack.length) {
    const x = stack.pop();
    for (const t of graph.byP(RDFS + 'subPropertyOf')) if (t.o === x && !paramIris.has(t.s)) { paramIris.add(t.s); stack.push(t.s); }
  }

  // ---- studies ----
  const studyIris = [...new Set(graph.byP(RDF + 'type').filter((t) => t.o === I.study && !t.s.startsWith('_:')).map((t) => t.s))].sort();
  const usedForFields = new Set([I.pmid, I.doi, I.citation, I.inTextCitation, I.modelCatalogId, I.articleUrl, I.reportedModelText, I.strain, RDFS + 'label']);
  const paramValues = new Map([...paramIris].map((p) => [p, []]));

  const studies = studyIris.map((iri) => {
    const injury = iris(iri, I.isAboutModel);
    const assessmentIris = iris(iri, I.isAboutAssessment);
    const s = {
      iri,
      id: localId(iri),
      pmid: lits(iri, I.pmid),
      doi: lits(iri, I.doi),
      citation: lits(iri, I.citation),
      inTextCitation: lits(iri, I.inTextCitation),
      modelCatalogId: lits(iri, I.modelCatalogId),
      articleUrl: lits(iri, I.articleUrl),
      reportedModel: { terms: iris(iri, I.reportedModel), text: lits(iri, I.reportedModelText) },
      species: iris(iri, I.species),
      sex: iris(iri, I.sex),
      strain: lits(iri, I.strain).map((recorded) => {
        const m = /^biko:(\S+)$/.exec(recorded.trim());
        const term = m && labels[B + m[1]] !== undefined ? B + m[1] : null;
        return { recorded, term };
      }),
      injury,
      assessments: {
        tests: iris(iri, I.hasAssessment),
        individuals: assessmentIris.map((a) => ({ iri: a, types: iris(a, RDF + 'type').filter((c) => !c.startsWith(OWL)) })),
      },
      injuryParameters: {},
      otherMetadata: [],
    };

    // injury parameters, as recorded on the injury individual(s)
    for (const p of paramIris) {
      const vals = injury.flatMap((inj) => lits(inj, p));
      if (vals.length) { s.injuryParameters[p] = vals; const all = paramValues.get(p); for (const v of vals) all.push(v); }
    }
    // other literal metadata on the study and the injury, labelled by property label or IRI
    for (const [subject, on] of [[iri, 'study'], ...injury.map((x) => [x, 'injury'])]) {
      for (const [p, os] of (graph.sp.get(subject) || [])) {
        if (usedForFields.has(p) || paramIris.has(p)) continue;
        for (const o of os) if (typeof o === 'object') s.otherMetadata.push({ property: p, label: label(p), value: o.v, on, subject });
      }
    }

    // inferred: skull integrity and damage pattern from the injury's types
    s.skullIntegrity = mergeDims(injury.map((inj) => dimension(IND + inj, I.closedHead, I.openHead)));
    s.damagePattern = mergeDims(injury.map((inj) => dimension(IND + inj, I.focal, I.diffuse)));
    // inferred models: most specific model classes the injury is an instance of
    s.models = mostSpecific([...new Set(injury.flatMap((inj) => [...reasoner.typesOf(inj)].filter(isModelClass)))]).sort();
    s.modelExplanations = {};
    for (const m of s.models) {
      const inj = injury.find((x) => reasoner.typesOf(x).has(m));
      s.modelExplanations[m] = explain(reasoner, { sub: [IND + inj, m] }, label);
    }

    // inferred: functions measured, through isAboutAssessment individuals only. (hasAssessment
    // points at a class IRI used as an individual; OWL gives that individual none of the class's
    // axioms, so HermiT infers nothing from it.)
    const fnExpl = {};
    for (const a of assessmentIris) {
      for (const [b, f] of reasoner.fillerLinks(IND + a, I.isMeasurementOf)) {
        if (f === I.nervousSystemFunction || !reasoner.isA(f, I.nervousSystemFunction) || fnExpl[f]) continue;
        fnExpl[f] = explainChain(reasoner,
          [{ link: [I.isMeasurementOf, IND + a, b] }, ...(b === f ? [] : [{ sub: [b, f] }])],
          [{ s: iri, p: I.isAboutAssessment, o: a }],
          `${label(iri)} includes an assessment that measures ${label(f)}`, label);
      }
    }
    const fns = Object.keys(fnExpl).sort();
    s.functionsMeasured = { status: fns.length ? 'classified' : 'not classified', values: fns, mostSpecific: mostSpecific(fns).sort(), explanations: fnExpl };

    // Terms the study falls under (research R5), used for "studies for a term" lists and counts.
    // asserted: recorded values and the told types of its injury and assessment individuals;
    // inferred: everything else the reasoner entails for them (types, superclasses of recorded
    // classes, classifications and functions measured).
    const told = (x) => iris(x, RDF + 'type').filter((c) => !c.startsWith(OWL) && !c.startsWith('_:'));
    const asserted = new Set([
      ...injury.flatMap(told), ...assessmentIris.flatMap(told),
      ...s.species, ...s.sex, ...s.assessments.tests, ...s.reportedModel.terms,
    ]);
    const inferred = new Set();
    for (const x of [...injury, ...assessmentIris]) for (const c of reasoner.typesOf(x)) inferred.add(c);
    for (const v of asserted) for (const c of reasoner.supers(v)) inferred.add(c);
    for (const c of [...s.skullIntegrity.values, ...s.damagePattern.values, ...fns]) inferred.add(c);
    s.terms = {
      asserted: [...asserted].sort(),
      inferred: [...inferred].filter((c) => isNamed(c) && !asserted.has(c)).sort(),
    };
    return s;
  });

  // ---- models ----
  const modelIris = [...reasoner.classes].filter(isModelClass).sort();
  const studiesOfModel = new Map(modelIris.map((m) => [m, 0]));
  for (const s of studies) {
    const types = new Set(s.injury.flatMap((inj) => [...reasoner.typesOf(inj)]));
    for (const m of modelIris) if (types.has(m)) studiesOfModel.set(m, studiesOfModel.get(m) + 1);
  }
  const models = modelIris.map((m) => {
    const mechExpl = {};
    for (const [b, f] of reasoner.fillerLinks(m, I.specifiesBiomech)) {
      if (f === I.biomechFeature || !reasoner.isA(f, I.biomechFeature) || mechExpl[f]) continue;
      mechExpl[f] = explainChain(reasoner, [{ link: [I.specifiesBiomech, m, b] }, ...(b === f ? [] : [{ sub: [b, f] }])], [],
        `${label(m)} specifies the biomechanical feature ${label(f)}`, label);
    }
    const mech = Object.keys(mechExpl).sort();
    return {
      iri: m,
      id: localId(m),
      label: label(m),
      skullIntegrity: dimension(m, I.closedHead, I.openHead),
      damagePattern: dimension(m, I.focal, I.diffuse),
      biomechanicalMechanism: { status: mech.length ? 'classified' : 'not classified', values: mech, mostSpecific: mostSpecific(mech).sort(), explanations: mechExpl },
      studyCount: studiesOfModel.get(m),
    };
  });

  // ---- injury parameter records ----
  const injuries = studies.flatMap((s) => s.injury);
  const injuryParameters = [...paramIris].sort().map((p) => {
    const recordedCount = injuries.filter((inj) => lits(inj, p).length > 0).length;
    const values = paramValues.get(p);
    const valueKind = values.length && values.every(isNumeric) ? 'number' : 'string';
    const nums = valueKind === 'number' ? values.map(Number) : [];
    return {
      iri: p,
      id: localId(p),
      label: label(p),
      valueKind,
      values: valueKind === 'string' ? [...new Set(values)].sort() : [],
      min: nums.length ? nums.reduce((a, b) => Math.min(a, b)) : null,
      max: nums.length ? nums.reduce((a, b) => Math.max(a, b)) : null,
      recordedCount,
      status: recordedCount > 0 ? 'recorded' : NOT_YET_RECORDED,
    };
  });

  // ---- data release ----
  const headers = graph.byP(RDF + 'type').filter((t) => t.o === OWL + 'Ontology' && !t.s.startsWith('_:')).map((t) => t.s);
  const bikoHeader = headers.find((h) => h !== config.bikobaseOntology) ?? null;
  const first = (xs) => (xs.length ? xs[0] : NOT_RECORDED);
  const release = {
    bikoVersion: bikoHeader ? first(lits(bikoHeader, OWL + 'versionInfo')) : NOT_RECORDED,
    bikoVersionIri: bikoHeader ? first(iris(bikoHeader, OWL + 'versionIRI')) : NOT_RECORDED,
    bikobaseVersion: config.bikobaseOntology && headers.includes(config.bikobaseOntology)
      ? first(lits(config.bikobaseOntology, OWL + 'versionInfo')) : NOT_RECORDED,
    title: bikoHeader ? (lit(graph.one(bikoHeader, 'http://purl.org/dc/elements/1.1/title')) ?? labels[bikoHeader] ?? NOT_RECORDED) : NOT_RECORDED,
    files,
    licence: config.licence.data,
  };

  // ---- filter values for Refine (FR-008, contracts/url-state.md), all from the data ----
  const union = (f) => [...new Set(studies.flatMap(f))].sort();
  const facets = {
    model: models.map((m) => m.iri),
    // every assessment the data records (hasAssessment values and the types of assessment records)
    test: union((s) => [...s.assessments.tests, ...s.assessments.individuals.flatMap((a) => a.types)]).filter(isNamed),
    fn: union((s) => s.functionsMeasured.values).filter((f) => f !== I.nervousSystemFunction),
    species: union((s) => s.species),
    strain: union((s) => s.strain.map((x) => x.recorded)),
    sex: union((s) => s.sex),
  };

  return {
    release,
    labels,
    facets,
    terms,
    studies,
    models,
    injuryParameters,
    unsupported: reasoner.unsupportedFound().map(({ construct, note, count }) => ({ construct, note, count })),
    stats: { triples: graph.triples.length, studies: studies.length, models: models.length, reasoning: reasoner.stats },
  };
}
