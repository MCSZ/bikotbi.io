// T010 — Reasoner tests (bikobase/js/reasoner.js).
// Expected entailments come only from HermiT (fixtures/expected-hermit/<name>.json, written by
// the bikobase-snapshot workflow). Nothing here is a hand-written expected result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { PATHS, readFixture, loadFixtureExpected, importSite } from './helpers.mjs';
import { siteEntailments } from '../ci/entailments.mjs';

const { parseTurtle } = await importSite('turtle.js');
const { Graph, Reasoner } = await importSite('reasoner.js');

const fixtures = readdirSync(PATHS.fixtures).filter((f) => f.endsWith('.ttl') && !f.startsWith('release-')).sort();

async function site(name) {
  const graph = new Graph(parseTurtle(await readFixture(name)).triples);
  const reasoner = new Reasoner(graph);
  reasoner.saturate();
  return { entailments: siteEntailments(graph, reasoner), unsupported: reasoner.unsupportedFound() };
}

for (const file of fixtures) {
  const name = file.replace(/\.ttl$/, '');
  const unsupported = name.startsWith('unsupported-');
  test(`${name}: site entailments ${unsupported ? '⊆' : '='} HermiT`, async () => {
    const { entailments: actual, unsupported: found } = await site(file);
    if (!unsupported) {
      // A rule fixture must use only supported constructs; otherwise an exact match with HermiT
      // is not expected and the fixture itself is wrong (checked before reading HermiT's file).
      assert.deepEqual(found.map((u) => u.construct), [],
        `fixture ${file} uses constructs the reasoner does not support; remove them or rename it unsupported-*`);
    }
    const expected = await loadFixtureExpected(name);
    if (!unsupported) {
      assert.deepEqual(actual.subClassOf, expected.subClassOf, 'inferred subclasses differ from HermiT');
      assert.deepEqual(actual.types, expected.types, 'inferred types differ from HermiT');
      return;
    }
    // Unsupported constructs: sound (nothing HermiT does not entail), possibly incomplete.
    for (const kind of ['subClassOf', 'types']) {
      for (const [x, ys] of Object.entries(actual[kind])) {
        const allowed = new Set(expected[kind][x] || []);
        for (const y of ys) assert.ok(allowed.has(y), `unsound ${kind}: ${x} → ${y} (HermiT does not entail it)`);
      }
    }
  });
}

test('reasoner reports the OWL constructs it does not support', async () => {
  const graph = new Graph(parseTurtle(await readFixture('unsupported-allvalues.ttl')).triples);
  const reasoner = new Reasoner(graph);
  assert.ok(Array.isArray(Reasoner.UNSUPPORTED) && Reasoner.UNSUPPORTED.length >= 4);
  for (const c of Reasoner.UNSUPPORTED) assert.equal(typeof c.construct, 'string');
  assert.ok(reasoner.unsupportedFound().some((u) => u.construct === 'allValuesFrom' && u.count === 1));
});
