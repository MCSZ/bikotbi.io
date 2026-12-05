// T038 — Use cases and competency questions (bikobase/js/queries.js) against HermiT's results for
// the frozen snapshot (snapshot/expected-hermit.json). No expected answer is written here: every
// comparison reads HermiT's file (constitution Principle VIII).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshotPipeline, loadExpectedHermit, importSite } from './helpers.mjs';

const { definitions, index, answers } = await buildSnapshotPipeline();
const hermit = await loadExpectedHermit();
const { localId, NOT_CLASSIFIED } = await importSite('kb-index.js');
const { definitionTermIds } = await importSite('queries.js');

const ids = (xs) => [...new Set(xs.map(localId))].sort();
const B = 'https://www.bikotbi.org/ontology/';

test('every term id in definitions.json exists in the snapshot', () => {
  const missing = definitionTermIds(definitions).filter((iri) => !index.terms[iri]);
  assert.deepEqual(missing, []);
});

test('UC1 and UC1b study sets equal HermiT; card counts are the set sizes', () => {
  for (const uc of definitions.useCases) {
    const a = answers.useCases[uc.id];
    assert.deepEqual(ids(a.studies), hermit.queries[uc.id], `${uc.id} studies differ from HermiT`);
    assert.equal(a.count, hermit.queries[uc.id].length);
  }
});

test('UC2 counts studies and recorded / defined injury parameters from the data', () => {
  const a = answers.useCases[definitions.uc2.id];
  assert.equal(a.count, Object.keys(hermit.studies).length);
  assert.equal(a.parametersDefined, index.injuryParameters.length);
  assert.equal(a.parametersRecorded, index.injuryParameters.filter((p) => p.status === 'recorded').length);
});

test('CQ1: each axis value lists exactly HermiT\'s models; partial and "not classified" groups match', () => {
  const cq = answers.cq.cq1;
  const listed = {};
  for (const [key, models] of Object.entries(cq.cells)) {
    for (const v of key.split('|')) (listed[v] ??= []).push(...models);
  }
  for (const m of cq.partial) for (const v of [...index.models.find((x) => x.iri === m).skullIntegrity.values, ...index.models.find((x) => x.iri === m).damagePattern.values]) (listed[v] ??= []).push(m);
  for (const axisValue of Object.keys(hermit.queries.cq1)) {
    assert.deepEqual(ids(listed[B + axisValue] || []), hermit.queries.cq1[axisValue], `CQ1 ${axisValue}`);
  }
  const hm = Object.entries(hermit.models);
  assert.deepEqual(ids(cq.none), hm.filter(([, m]) => !m.skull.length && !m.pattern.length).map(([id]) => id).sort(), 'not classified');
  assert.deepEqual(ids(cq.partial), hm.filter(([, m]) => !m.skull.length !== !m.pattern.length).map(([id]) => id).sort(), 'one dimension only');
});

test('CQ2: assessment lists per function equal HermiT', () => {
  const cq = answers.cq.cq2;
  for (const [fn, tests] of Object.entries(hermit.queries.cq2)) {
    assert.deepEqual(ids(cq.lists[B + fn].map((r) => r.test)), tests, `CQ2 ${fn}`);
  }
});

test('CQ3: one row per model with three columns equal to HermiT\'s classification', () => {
  const cq = answers.cq.cq3;
  assert.deepEqual(cq.columns, definitions.competencyQuestions.find((q) => q.id === 'cq3').columns.map((c) => c.label));
  const rows = cq.groups.flatMap((g) => g.rows);
  assert.deepEqual(ids(rows.map((r) => r.model)), Object.keys(hermit.models).sort(), 'one row per model');
  for (const r of rows) {
    const h = hermit.models[localId(r.model)];
    assert.deepEqual(ids(r.skull.values), h.skull, `${r.model} skull`);
    assert.deepEqual(ids(r.pattern.values), h.pattern, `${r.model} pattern`);
    assert.deepEqual(ids(r.mechanism.values), h.mechanism, `${r.model} mechanism`);
    for (const v of r.mechanism.shown) assert.ok(r.mechanism.values.includes(v), 'shown mechanism is one of the inferred values');
  }
});

test('CQ3: rows are grouped by identical combination under a label naming it, with no scores', () => {
  const cq = answers.cq.cq3;
  const label = (iri) => index.labels[iri] ?? iri;
  const seen = new Set();
  for (const g of cq.groups) {
    assert.ok(g.rows.length > 0);
    const key = JSON.stringify(g.rows[0].combination);
    assert.ok(!seen.has(key), 'each combination forms one group');
    seen.add(key);
    for (const r of g.rows) assert.equal(JSON.stringify(r.combination), key, 'rows in a group share the combination');
    // the label names every column's value(s), or "not classified"
    for (const [k, field] of [['Skull integrity', g.rows[0].skull], ['Damage pattern', g.rows[0].pattern], ['Biomechanical mechanism', g.rows[0].mechanism]]) {
      assert.ok(g.label.includes(k), `group label names "${k}"`);
      const words = field.shown.length ? field.shown.map(label) : [NOT_CLASSIFIED];
      for (const w of words) assert.ok(g.label.includes(w), `group label "${g.label}" includes "${w}"`);
    }
    // no similarity scores or rankings: only these fields
    assert.deepEqual(Object.keys(g).sort(), ['label', 'rows']);
    for (const r of g.rows) assert.deepEqual(Object.keys(r).sort(), ['combination', 'mechanism', 'model', 'pattern', 'skull']);
  }
});

// T045 — the CI comparison (site-results.mjs + compare.mjs) covers every definitions.json entry
// and every study and model classification, and finds no difference on the snapshot.
test('the CI comparison covers every question and classification, with no difference on the snapshot', async () => {
  const { sha256, readSnapshotBytes } = await import('./helpers.mjs');
  const { siteResults } = await import('../ci/site-results.mjs');
  const { compareResults, flatten } = await import('../ci/compare.mjs');
  const site = await siteResults({ index, answers, sha256: sha256(await readSnapshotBytes()) });
  const paths = Object.keys(flatten(site));
  for (const uc of definitions.useCases) assert.ok(paths.includes(`queries.${uc.id}`), `${uc.id} is compared`);
  for (const q of definitions.competencyQuestions) {
    if (q.kind === 'feature-table') continue; // compared through models.*.{skull,pattern,mechanism}
    assert.ok(paths.some((p) => p.startsWith(`queries.${q.id}.`)), `${q.id} is compared`);
  }
  for (const m of index.models) for (const f of ['skull', 'pattern', 'mechanism']) assert.ok(paths.includes(`models.${m.id}.${f}`), `models.${m.id}.${f}`);
  for (const s of index.studies) for (const f of ['skull', 'pattern', 'functions']) assert.ok(paths.includes(`studies.${s.id}.${f}`), `studies.${s.id}.${f}`);
  const { problems } = compareResults(site, hermit, []);
  assert.deepEqual(problems, []);
});
