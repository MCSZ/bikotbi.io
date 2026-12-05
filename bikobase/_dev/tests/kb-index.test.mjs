// T012 — Knowledge index tests (bikobase/js/kb-index.js), against the frozen snapshot.
// Asserted fields are compared with the raw triples of the snapshot; the study set is compared
// with HermiT's expected results. No expected value is hand-written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshotPipeline, buildPipeline, loadExpectedHermit, importSite } from './helpers.mjs';

const { CONFIG } = await importSite('config.js');
const { NOT_RECORDED, NOT_CLASSIFIED, CONFLICTING, showRecorded, showInferred, labelOf, localId } =
  await importSite('kb-index.js');

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const RDFS = 'http://www.w3.org/2000/01/rdf-schema#';
const OWL = 'http://www.w3.org/2002/07/owl#';
const P = CONFIG.iri;

const { graph, index } = await buildSnapshotPipeline();
const lits = (s, p) => graph.objs(s, p).filter((o) => typeof o === 'object').map((o) => o.v);
const iris = (s, p) => graph.objs(s, p).filter((o) => typeof o === 'string');
const studyIris = [...new Set(graph.byP(RDF + 'type').filter((t) => t.o === P.study).map((t) => t.s))].sort();

test('the set of studies equals HermiT\'s instances of Preclinical TBI study', async () => {
  const expected = await loadExpectedHermit();
  assert.deepEqual(index.studies.map((s) => s.id).sort(), Object.keys(expected.studies).sort());
});

test('every asserted study instance is in the index exactly once', () => {
  assert.deepEqual(index.studies.map((s) => s.iri).sort(), studyIris);
});

test('asserted Study fields are read from their source properties (data-model.md Study)', () => {
  for (const s of index.studies) {
    assert.equal(s.id, localId(s.iri));
    assert.deepEqual(s.pmid, lits(s.iri, P.pmid), 'Study.pmid');
    assert.deepEqual(s.doi, lits(s.iri, P.doi), 'Study.doi');
    assert.deepEqual(s.citation, lits(s.iri, P.citation), 'Study.citation');
    assert.deepEqual(s.inTextCitation, lits(s.iri, P.inTextCitation), 'Study.inTextCitation');
    assert.deepEqual(s.modelCatalogId, lits(s.iri, P.modelCatalogId), 'Study.modelCatalogId');
    assert.deepEqual(s.articleUrl, lits(s.iri, P.articleUrl), 'Study.articleUrl');
    assert.deepEqual(s.reportedModel.terms, iris(s.iri, P.reportedModel), 'Study.reportedModel (terms)');
    assert.deepEqual(s.reportedModel.text, lits(s.iri, P.reportedModelText), 'Study.reportedModel (text)');
    assert.deepEqual(s.species, iris(s.iri, P.species), 'Study.species');
    assert.deepEqual(s.sex, iris(s.iri, P.sex), 'Study.sex');
    assert.deepEqual(s.strain.map((x) => x.recorded), lits(s.iri, P.strain), 'Study.strain');
    assert.deepEqual(s.injury, iris(s.iri, P.isAboutModel), 'Study.injury');
    assert.deepEqual(s.assessments.tests, iris(s.iri, P.hasAssessment), 'Study.assessments (hasAssessment)');
    assert.deepEqual(s.assessments.individuals.map((a) => a.iri), iris(s.iri, P.isAboutAssessment), 'Study.assessments (isAboutAssessment)');
  }
});

test('Study.strain resolves only biko: codes that name a labelled term; others stay as recorded', () => {
  for (const s of index.studies) {
    for (const st of s.strain) {
      if (st.term) {
        assert.ok(st.recorded.trim().startsWith('biko:'), `resolved a non-biko code: ${st.recorded}`);
        assert.ok(lits(st.term, RDFS + 'label').length > 0, `resolved to an unlabelled term: ${st.term}`);
      }
    }
  }
});

test('Study.injuryParameters hold the injury\'s recorded values for each InjuryParameter', () => {
  for (const s of index.studies) {
    for (const p of index.injuryParameters) {
      const recorded = s.injury.flatMap((inj) => lits(inj, p.iri));
      assert.deepEqual(s.injuryParameters[p.iri] || [], recorded, `${s.id} ${p.iri}`);
    }
  }
});

test('InjuryParameter list and status come from hasTBIparameter and the recorded data', () => {
  const subs = new Set();
  const stack = [P.hasTBIparameter];
  while (stack.length) {
    const x = stack.pop();
    for (const t of graph.byP(RDFS + 'subPropertyOf')) if (t.o === x && !subs.has(t.s)) { subs.add(t.s); stack.push(t.s); }
  }
  assert.deepEqual(index.injuryParameters.map((p) => p.iri).sort(), [...subs].sort());
  const injuries = index.studies.flatMap((s) => s.injury);
  for (const p of index.injuryParameters) {
    const count = injuries.filter((inj) => lits(inj, p.iri).length > 0).length;
    assert.equal(p.recordedCount, count, p.iri);
    assert.equal(p.status, count > 0 ? 'recorded' : 'not yet recorded in BIKObase');
    assert.ok(['number', 'string'].includes(p.valueKind));
  }
});

test('several studies sharing one PMID each appear as their own record', () => {
  const byPmid = new Map();
  for (const s of index.studies) for (const p of s.pmid) byPmid.set(p, [...(byPmid.get(p) || []), s]);
  const shared = [...byPmid.values()].filter((xs) => xs.length > 1);
  for (const group of shared) {
    assert.equal(new Set(group.map((s) => s.iri)).size, group.length);
    for (const s of group) assert.deepEqual(s.citation, lits(s.iri, P.citation));
  }
});

test('display rules: missing → not recorded; unentailed → not classified; conflicting → both + note', async () => {
  assert.equal(NOT_RECORDED, 'not recorded');
  assert.equal(NOT_CLASSIFIED, 'not classified');
  assert.equal(showRecorded([]), NOT_RECORDED);
  assert.equal(showRecorded(['a', 'b']), 'a; b');
  const label = (iri) => iri;
  assert.equal(showInferred({ status: 'not classified', values: [] }, label), NOT_CLASSIFIED);
  assert.equal(showInferred({ status: 'conflicting', values: ['X', 'Y'] }, label), `X; Y (${CONFLICTING})`);
  // Every study's inferred fields use exactly these states.
  for (const s of index.studies) {
    for (const f of ['skullIntegrity', 'damagePattern', 'functionsMeasured']) {
      assert.ok(['classified', 'not classified', 'conflicting'].includes(s[f].status), `${s.id}.${f}`);
      assert.equal(s[f].status === 'not classified', s[f].values.length === 0);
      for (const v of s[f].values) assert.ok(s[f].explanations[v], `${s.id}.${f} ${v} has no explanation`);
    }
  }
  // A conflict asserted directly (no inference involved) is shown as conflicting, never resolved.
  const ttl = `@prefix : <https://www.bikotbi.org/ontology/> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:M a owl:Class ; rdfs:subClassOf :BIKO_000028 , :BIKO_00783 , :BIKO_01073 .
:BIKOkb_1 a owl:NamedIndividual , :BIKO_01010 ; :BIKO_01191 :BIKOkb_1_injury .
:BIKOkb_1_injury a owl:NamedIndividual , :M .`;
  const small = (await buildPipeline(ttl)).index;
  assert.equal(small.studies[0].skullIntegrity.status, 'conflicting');
  assert.deepEqual([...small.studies[0].skullIntegrity.values].sort(), [P.closedHead, P.openHead].sort());
});

test('labels: only rdfs:label values from the data; anything unlabelled is shown by its IRI', () => {
  for (const [iri, label] of Object.entries(index.labels)) {
    assert.ok(lits(iri, RDFS + 'label').includes(label), `${iri} has display name "${label}" that is not its rdfs:label`);
  }
  for (const s of index.studies) {
    for (const m of s.otherMetadata) {
      const own = lits(m.property, RDFS + 'label');
      assert.equal(m.label, own.length ? own[0] : m.property, `label for ${m.property}`);
    }
    for (const sp of s.species) assert.equal(labelOf(index, sp), lits(sp, RDFS + 'label')[0] ?? sp);
    for (const sx of s.sex) assert.equal(labelOf(index, sx), lits(sx, RDFS + 'label')[0] ?? sx);
  }
});

test('DataRelease is read from the ontology header (data-model.md DataRelease)', () => {
  const header = graph.byP(RDF + 'type').filter((t) => t.o === OWL + 'Ontology').map((t) => t.s);
  const versions = header.flatMap((h) => lits(h, OWL + 'versionInfo'));
  assert.deepEqual(index.release.bikoVersion, versions.length ? versions[0] : NOT_RECORDED);
  assert.equal(index.release.bikoVersionIri, header.flatMap((h) => iris(h, OWL + 'versionIRI'))[0] ?? NOT_RECORDED);
  assert.equal(index.release.bikobaseVersion, NOT_RECORDED, 'the snapshot has no separate BIKObase version');
  assert.equal(index.release.licence, 'CC BY 4.0');
});
