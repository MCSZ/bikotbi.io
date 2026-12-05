// T011 — Derivation and explanation tests (bikobase/js/reasoner.js, bikobase/js/explain.js).
// These check the structure of the reasoner's own record (Principle III): every inferred fact has
// a derivation that ends in told axioms with their source triples. They assert nothing about
// which facts are entailed (that is HermiT's job in reasoner.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { PATHS, readFixture, importSite } from './helpers.mjs';

const { parseTurtle } = await importSite('turtle.js');
const { Graph, Reasoner, IND } = await importSite('reasoner.js');
const { explain, collectToldAxioms } = await importSite('explain.js');

const fixtures = readdirSync(PATHS.fixtures).filter((f) => f.endsWith('.ttl')).sort();

async function load(file) {
  const graph = new Graph(parseTurtle(await readFixture(file)).triples);
  const reasoner = new Reasoner(graph);
  reasoner.saturate();
  return { graph, reasoner };
}

/** Every (A, B) with B a named superclass/type of a named class or individual A, B ≠ A. */
function namedFacts(reasoner) {
  const out = [];
  for (const [a, sups] of reasoner.S) {
    const isNamed = (x) => !x.startsWith('#') && !x.startsWith('_:') && x !== reasoner.THING;
    const subj = a.startsWith(IND) ? a.slice(IND.length) : a;
    if (!isNamed(subj)) continue;
    for (const b of sups) if (b !== a && isNamed(b) && !b.startsWith(IND)) out.push([a, b]);
  }
  return out;
}

for (const file of fixtures) {
  test(`${file}: every inferred fact has a derivation ending in told axioms`, async () => {
    const { reasoner } = await load(file);
    const facts = namedFacts(reasoner);
    for (const [a, b] of facts) {
      const d = reasoner.derivationOf(a, b);
      assert.ok(d, `no derivation for ${a} ⊑ ${b}`);
      const told = collectToldAxioms(reasoner, { sub: [a, b] });
      if (d.rule !== 'init') assert.ok(told.length > 0, `derivation of ${a} ⊑ ${b} has no told axioms`);
      for (const ax of told) {
        assert.ok(ax.triples.length > 0, `told axiom ${ax.id} has no source triples`);
        for (const t of ax.triples) assert.ok(typeof t.s === 'string' && typeof t.p === 'string');
      }
    }
  });
}

for (const file of fixtures) {
  test(`${file}: explanations are ordered (each step after the steps it uses) and end in the conclusion`, async () => {
    const { reasoner } = await load(file);
    const label = (iri) => iri.replace(/^.*[#/]/, '');
    for (const [a, b] of namedFacts(reasoner)) {
      const e = explain(reasoner, { sub: [a, b] }, label);
      assert.ok(e.steps.length >= 1);
      const seen = new Set();
      for (const step of e.steps) {
        for (const used of step.uses) assert.ok(seen.has(used), `step ${step.id} uses ${used} before it is shown`);
        seen.add(step.id);
        assert.equal(typeof step.text, 'string');
      }
      const last = e.steps.at(-1).text;
      assert.ok(last.includes(label(a.startsWith(IND) ? a.slice(IND.length) : a)) && last.includes(label(b)), `last step "${last}" is not the conclusion`);
      for (const ax of e.axioms) assert.equal(typeof ax.text, 'string');
    }
  });
}
