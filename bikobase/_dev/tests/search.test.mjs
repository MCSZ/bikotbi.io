// T046 — Search (bikobase/js/search.js) per spec FR-002 and research R5. Terms and synonyms used
// here are picked from the data; HermiT's results come from snapshot/expected-hermit.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshotPipeline, loadExpectedHermit, importSite } from './helpers.mjs';

const { index, graph } = await buildSnapshotPipeline();
const hermit = await loadExpectedHermit();
const { search, normalize } = await importSite('search.js');
const { studiesForTerm } = await importSite('studies.js');
const { localId } = await importSite('kb-index.js');
const { CONFIG } = await importSite('config.js');

const OIO = 'http://www.geneontology.org/formats/oboInOwl#';
const SYN = { hasExactSynonym: 'exact synonym', hasRelatedSynonym: 'related synonym', hasBroadSynonym: 'broad synonym', hasNarrowSynonym: 'narrow synonym' };
const classes = Object.values(index.terms).filter((t) => t.kind === 'class');

test('normalisation ignores case, extra whitespace and hyphens', () => {
  assert.equal(normalize('  Closed-Head   INJURY '), 'closed head injury');
  assert.equal(normalize('closed–head'), 'closed head');
});

test('terms carry their synonyms, typed, from the data', () => {
  for (const t of graph.triples) {
    if (!t.p.startsWith(OIO) || !SYN[t.p.slice(OIO.length)] || !index.terms[t.s]) continue;
    assert.ok(index.terms[t.s].synonyms.some((s) => s.type === SYN[t.p.slice(OIO.length)] && s.value === t.o.v), `${t.s} ${t.o.v}`);
  }
});

test('a label match lists every study asserted or inferred under the term, equal to HermiT', () => {
  const chi = CONFIG.iri.closedHead;
  const r = search(index, index.labels[chi]);
  const t = r.terms.find((x) => x.iri === chi);
  assert.ok(t && t.matched.some((m) => m.on === 'label'));
  const viaTerm = r.rows.filter((row) => row.terms.includes(chi)).map((row) => localId(row.iri)).sort();
  const expected = Object.entries(hermit.studies).filter(([, s]) => s.skull.includes(localId(chi))).map(([id]) => id).sort();
  assert.deepEqual(viaTerm, expected);
  for (const row of r.rows.filter((x) => x.terms.includes(chi))) assert.ok(row.kinds.some((k) => k === 'asserted' || k === 'inferred'));
});

test('each synonym type matches its term', () => {
  for (const [, type] of Object.entries(SYN)) {
    const term = classes.find((c) => c.synonyms.some((s) => s.type === type));
    if (!term) continue; // that synonym type is not used in the data
    const syn = term.synonyms.find((s) => s.type === type).value;
    const r = search(index, syn);
    const hit = r.terms.find((x) => x.iri === term.iri);
    assert.ok(hit, `${type} "${syn}" finds ${term.label}`);
    assert.ok(hit.matched.some((m) => m.on === type && m.text === syn));
  }
});

test('local ids and full IRIs match terms exactly', () => {
  const chi = CONFIG.iri.closedHead;
  assert.ok(search(index, localId(chi)).terms.find((x) => x.iri === chi)?.matched.some((m) => m.on === 'id'));
  assert.ok(search(index, chi).terms.find((x) => x.iri === chi)?.matched.some((m) => m.on === 'IRI'));
});

test('a PMID (with or without the prefix) finds its study as a text match', () => {
  const s = index.studies[0];
  const digits = s.pmid[0].replace(/\D/g, '');
  for (const q of [s.pmid[0], digits]) {
    const row = search(index, q).rows.find((x) => x.iri === s.iri);
    assert.ok(row && row.kinds.includes('text match'), q);
  }
});

test('a synonym search returns "asserted", "inferred" and "text match" rows; term rows equal the term\'s studies', () => {
  let found = null;
  for (const term of classes) {
    for (const syn of term.synonyms) {
      const list = studiesForTerm(index, term.iri);
      if (!list.some((x) => x.kinds.includes('asserted')) || !list.some((x) => x.kinds.includes('inferred'))) break;
      const r = search(index, syn.value);
      if (r.rows.some((x) => x.kinds.includes('text match'))) { found = { term, syn, r, list }; break; }
    }
    if (found) break;
  }
  assert.ok(found, 'the data has a synonym whose search gives all three match kinds');
  const { term, r, list } = found;
  const kinds = new Set(r.rows.flatMap((x) => x.kinds));
  for (const k of ['asserted', 'inferred', 'text match']) assert.ok(kinds.has(k), k);
  assert.deepEqual(r.rows.filter((x) => x.terms.includes(term.iri)).map((x) => x.iri).sort(), list.map((x) => x.iri).sort());
});

test('each study is listed once, with all the ways it matched', () => {
  const r = search(index, 'memory');
  const iris = r.rows.map((x) => x.iri);
  assert.equal(new Set(iris).size, iris.length);
  assert.ok(r.rows.some((x) => x.kinds.length > 1), 'some study matches in several ways');
  for (const x of r.rows) assert.equal(new Set(x.kinds).size, x.kinds.length);
});

test('a search matching several terms lists all of them', () => {
  const word = 'memory';
  const expected = classes.filter((c) => (` ${normalize(c.label)} `).includes(` ${word} `)).map((c) => c.iri).sort();
  assert.ok(expected.length > 1);
  const got = search(index, word).terms.map((t) => t.iri);
  for (const e of expected) assert.ok(got.includes(e), e);
});

test('text matches come from the study\'s recorded literal values', () => {
  const s = index.studies.find((x) => x.reportedModel.text.length);
  const words = s.reportedModel.text[0];
  const row = search(index, words).rows.find((x) => x.iri === s.iri);
  assert.ok(row?.kinds.includes('text match'));
  assert.deepEqual(search(index, 'zzqx-not-in-the-data').rows, []);
});
