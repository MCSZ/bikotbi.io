#!/usr/bin/env node
// T033 — Turn ROBOT/HermiT query output (TSV) into the comparison shape (contracts/hermit-check.md).
// The same configuration (model roots, hidden classes, dimension classes) is applied as on the site,
// so the two result files describe the same things.
//
// Usage (called by hermit.sh):
//   node hermit-results.mjs --data <ttl> --sha256 <hex> --map <queries-map.json> \
//        --subclasses <tsv> --equivalents <tsv> --types <tsv> --out <json> [--definitions <json>]
//   node hermit-results.mjs --all-entailments --data <ttl> --sha256 <hex> \
//        --subclasses <tsv> --equivalents <tsv> --types <tsv> --out <json>
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const js = (f) => import(path.resolve(here, '../../js', f));
const { CONFIG } = await js('config.js');
const { parseTurtle } = await js('turtle.js');
const { Graph, OWL } = await js('reasoner.js');
const { localId } = await js('kb-index.js');
const { hermitEntailments, declaredEntities } = await import(path.resolve(here, 'entailments.mjs'));

/** Pairs from a two-column ROBOT TSV, without header and angle brackets. */
export function tsvPairs(text) {
  return text.split('\n').slice(1).map((l) => l.split('\t').map((x) => x.trim().replace(/^<|>$/g, '')))
    .filter((r) => r.length >= 2 && r[0] && r[1]);
}

const ids = (xs) => [...new Set(xs.map(localId))].sort();

export function hermitResults({ graph, sha256, map, definitions, subclassPairs, equivalentPairs, typePairs }) {
  const I = CONFIG.iri;
  const B = CONFIG.biko;
  const declared = [...declaredEntities(graph).classes].filter((c) => !(c in map));

  // superclasses closed over equivalence and transitivity; types closed over superclasses
  const sup = new Map();
  const addSup = (a, b) => { if (!sup.has(a)) sup.set(a, new Set()); sup.get(a).add(b); };
  for (const [a, b] of subclassPairs) addSup(a, b);
  for (const [a, b] of equivalentPairs) { addSup(a, b); addSup(b, a); }
  for (let changed = true; changed;) {
    changed = false;
    for (const [, s] of sup) for (const b of [...s]) for (const c of (sup.get(b) || [])) if (!s.has(c)) { s.add(c); changed = true; }
  }
  const isA = (c, d) => c === d || (sup.get(c)?.has(d) ?? false);
  const types = new Map();
  for (const [i, c] of typePairs) { if (!types.has(i)) types.set(i, new Set()); types.get(i).add(c); }
  for (const [, s] of types) for (const c of [...s]) for (const d of (sup.get(c) || [])) s.add(d);
  const typesOf = (i) => types.get(i) || new Set();
  const queriesOf = (kind) => Object.entries(map).filter(([, v]) => v.kind === kind);

  // studies: HermiT's instances of Preclinical TBI study
  const studyIris = [...types.keys()].filter((i) => typesOf(i).has(I.study)).sort();
  const studies = {};
  for (const s of studyIris) {
    const injTypes = new Set(graph.objs(s, I.isAboutModel).filter((o) => typeof o === 'string').flatMap((inj) => [...typesOf(inj)]));
    studies[localId(s)] = {
      skull: ids([I.closedHead, I.openHead].filter((x) => injTypes.has(x))),
      pattern: ids([I.focal, I.diffuse].filter((x) => injTypes.has(x))),
      functions: ids(queriesOf('study-function').filter(([q]) => typesOf(s).has(q)).map(([, v]) => v.function)),
    };
  }

  // models: declared classes under a model root, minus hidden and dimension classes
  const hidden = new Set(CONFIG.hideModelClasses);
  const dims = new Set([I.closedHead, I.openHead, I.focal, I.diffuse]);
  const modelIris = declared.filter((c) => !hidden.has(c) && !dims.has(c) && (isA(c, I.model) || isA(c, I.model2))).sort();
  const models = {};
  for (const m of modelIris) {
    models[localId(m)] = {
      skull: ids([I.closedHead, I.openHead].filter((x) => isA(m, x))),
      pattern: ids([I.focal, I.diffuse].filter((x) => isA(m, x))),
      mechanism: ids(queriesOf('mechanism').filter(([q]) => isA(m, q)).map(([, v]) => v.feature)),
    };
  }

  // use cases and competency questions
  const queries = {};
  for (const [q, v] of queriesOf('uc')) queries[v.id] = ids(studyIris.filter((s) => typesOf(s).has(q)));
  for (const cq of definitions.competencyQuestions) {
    if (cq.kind === 'classification-grid') {
      queries[cq.id] = Object.fromEntries(cq.axes.flat().map((v) => [v, ids(modelIris.filter((m) => isA(m, B + v)))]));
    } else if (cq.kind === 'assessment-lists') {
      const over = B + cq.over;
      const tests = declared.filter((c) => c !== over && isA(c, over));
      queries[cq.id] = Object.fromEntries(queriesOf('cq-function').filter(([, v]) => v.id === cq.id)
        .map(([q, v]) => [localId(v.function), ids(tests.filter((t) => isA(t, q)))]));
    }
  }

  const versionIri = graph.byP(OWL + 'versionIRI').map((t) => t.o).find((o) => typeof o === 'string') ?? null;
  return { data: { versionIri, sha256 }, studies, models, queries };
}

async function main() {
  const args = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const k = argv[i].slice(2);
    args[k] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
  }
  const graph = new Graph(parseTurtle(await readFile(args.data, 'utf8')).triples);
  const subclassPairs = tsvPairs(await readFile(args.subclasses, 'utf8'));
  const equivalentPairs = tsvPairs(await readFile(args.equivalents, 'utf8'));
  const typePairs = tsvPairs(await readFile(args.types, 'utf8'));
  let out;
  if (args['all-entailments']) {
    out = { data: { sha256: args.sha256 }, ...hermitEntailments(graph, { subclassPairs, equivalentPairs, typePairs }) };
  } else {
    const map = JSON.parse(await readFile(args.map, 'utf8'));
    const definitions = JSON.parse(await readFile(args.definitions ?? path.resolve(here, '../../queries/definitions.json'), 'utf8'));
    out = hermitResults({ graph, sha256: args.sha256, map, definitions, subclassPairs, equivalentPairs, typePairs });
  }
  await writeFile(args.out, JSON.stringify(out, null, 1) + '\n');
  console.log(`hermit-results → ${args.out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
