// T008 — Turtle parser tests (bikobase/js/turtle.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { importSite, readSnapshot } from './helpers.mjs';

const { parseTurtle } = await importSite('turtle.js');

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const EX = 'http://example.org/';

const parse = (text) => parseTurtle(text).triples;
const one = (triples, p) => triples.find((t) => t.p === p);

test('@prefix and prefixed names', () => {
  const t = parse('@prefix ex: <http://example.org/> .\nex:a ex:p ex:b .');
  assert.deepEqual(t, [{ s: EX + 'a', p: EX + 'p', o: EX + 'b' }]);
});

test('SPARQL-style PREFIX and BASE', () => {
  const t = parse('BASE <http://example.org/>\nPREFIX ex: <http://example.org/>\n<a> ex:p <b> .');
  assert.deepEqual(t, [{ s: EX + 'a', p: EX + 'p', o: EX + 'b' }]);
});

test('@base resolves relative IRIs', () => {
  const t = parse('@base <http://example.org/dir/> .\n<a> <p> <#frag> .');
  assert.equal(t[0].s, 'http://example.org/dir/a');
  assert.equal(t[0].o, 'http://example.org/dir/#frag');
});

test('the "a" keyword means rdf:type', () => {
  const t = parse('@prefix ex: <http://example.org/> .\nex:a a ex:C .');
  assert.equal(t[0].p, RDF + 'type');
});

test('";" and "," lists', () => {
  const t = parse('@prefix ex: <http://example.org/> .\nex:a ex:p ex:b , ex:c ; ex:q ex:d .');
  assert.deepEqual(t.map((x) => [x.p, x.o]), [[EX + 'p', EX + 'b'], [EX + 'p', EX + 'c'], [EX + 'q', EX + 'd']]);
});

test('comments are ignored', () => {
  const t = parse('# heading\n@prefix ex: <http://example.org/> . # trailing\nex:a ex:p ex:b . # end');
  assert.equal(t.length, 1);
});

test('string literal forms, escapes, language tags and datatypes', () => {
  const t = parse([
    '@prefix ex: <http://example.org/> .',
    '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .',
    'ex:s ex:dq "say \\"hi\\"\\n" ;',
    '  ex:sq \'single\' ;',
    '  ex:ldq """multi\nline "quoted" text""" ;',
    "  ex:lsq '''long single''' ;",
    '  ex:lang "Ratte"@DE ;',
    '  ex:typed "5"^^xsd:int ;',
    '  ex:typedIri "x"^^<http://example.org/dt> ;',
    '  ex:uni "caf\\u00e9" .',
  ].join('\n'));
  assert.deepEqual(one(t, EX + 'dq').o, { v: 'say "hi"\n' });
  assert.deepEqual(one(t, EX + 'sq').o, { v: 'single' });
  assert.deepEqual(one(t, EX + 'ldq').o, { v: 'multi\nline "quoted" text' });
  assert.deepEqual(one(t, EX + 'lsq').o, { v: 'long single' });
  assert.deepEqual(one(t, EX + 'lang').o, { v: 'Ratte', lang: 'de' });
  assert.deepEqual(one(t, EX + 'typed').o, { v: '5', dt: XSD + 'int' });
  assert.deepEqual(one(t, EX + 'typedIri').o, { v: 'x', dt: EX + 'dt' });
  assert.deepEqual(one(t, EX + 'uni').o, { v: 'café' });
});

test('numbers and booleans', () => {
  const t = parse('@prefix ex: <http://example.org/> .\nex:s ex:i 42 ; ex:n -7 ; ex:d 4.0 ; ex:e 1.5e3 ; ex:t true ; ex:f false .');
  assert.deepEqual(one(t, EX + 'i').o, { v: '42', dt: XSD + 'integer' });
  assert.deepEqual(one(t, EX + 'n').o, { v: '-7', dt: XSD + 'integer' });
  assert.deepEqual(one(t, EX + 'd').o, { v: '4.0', dt: XSD + 'decimal' });
  assert.deepEqual(one(t, EX + 'e').o, { v: '1.5e3', dt: XSD + 'double' });
  assert.deepEqual(one(t, EX + 't').o, { v: 'true', dt: XSD + 'boolean' });
  assert.deepEqual(one(t, EX + 'f').o, { v: 'false', dt: XSD + 'boolean' });
});

test('labelled blank nodes keep their identity within a document', () => {
  const t = parse('@prefix ex: <http://example.org/> .\n_:b1 ex:p _:b2 .\n_:b2 ex:p _:b1 .');
  assert.equal(t[0].s, t[1].o);
  assert.equal(t[0].o, t[1].s);
  assert.ok(t[0].s.startsWith('_:'));
});

test('anonymous blank nodes, nested, as object and as subject', () => {
  const t = parse('@prefix ex: <http://example.org/> .\nex:a ex:p [ ex:q [ ex:r ex:b ] ] .\n[ ex:s ex:c ] ex:t ex:d .');
  const p = one(t, EX + 'p');
  const q = t.find((x) => x.s === p.o && x.p === EX + 'q');
  assert.ok(q && q.o.startsWith('_:'));
  assert.ok(t.find((x) => x.s === q.o && x.p === EX + 'r' && x.o === EX + 'b'));
  const s = one(t, EX + 's');
  assert.ok(t.find((x) => x.s === s.s && x.p === EX + 't' && x.o === EX + 'd'));
});

test('collections become rdf:first / rdf:rest lists; () is rdf:nil', () => {
  const t = parse('@prefix ex: <http://example.org/> .\nex:a ex:list ( ex:x ex:y ) ; ex:empty () .');
  assert.equal(one(t, EX + 'empty').o, RDF + 'nil');
  let node = one(t, EX + 'list').o;
  const items = [];
  while (node !== RDF + 'nil') {
    items.push(t.find((x) => x.s === node && x.p === RDF + 'first').o);
    node = t.find((x) => x.s === node && x.p === RDF + 'rest').o;
  }
  assert.deepEqual(items, [EX + 'x', EX + 'y']);
});

test('parse errors report the line number', () => {
  assert.throws(() => parse('@prefix ex: <http://example.org/> .\n\nex:a nope:p ex:b .'), /line 3/);
  assert.throws(() => parse('@prefix ex: <http://example.org/> .\nex:a ex:p ex:b'), /line 2/);
});

test('returns prefixes and base', () => {
  const r = parseTurtle('@base <http://example.org/> .\n@prefix ex: <http://example.org/ns#> .\n<a> ex:p <b> .');
  assert.equal(r.prefixes.ex, 'http://example.org/ns#');
  assert.equal(r.base, 'http://example.org/');
});

test('the frozen snapshot parses without error', async () => {
  const { triples } = parseTurtle(await readSnapshot());
  assert.ok(triples.length > 10000, `only ${triples.length} triples`);
  for (const t of triples) {
    assert.equal(typeof t.s, 'string');
    assert.equal(typeof t.p, 'string');
    assert.ok(typeof t.o === 'string' || typeof t.o?.v === 'string');
  }
});
