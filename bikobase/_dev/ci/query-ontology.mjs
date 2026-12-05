#!/usr/bin/env node
// T032 — Turn bikobase/queries/definitions.json into OWL query classes for HermiT (research R7).
// HermiT does not materialise existential conclusions, so each question becomes a defined class
// whose instances / subclasses HermiT does report:
//   Q_uc_<id>            ≡ the use case's expression
//   Q_cq2_<F>            ≡ isMeasurementOf some F          (for each CQ2 function F)
//   Q_fn_<F>             ≡ isAboutAssessment some (isMeasurementOf some F)   (F from functions.tsv)
//   Q_mech_<F>           ≡ specifiesBiomechanicalFeature some F              (F from mechanisms.tsv)
// functions.tsv / mechanisms.tsv list HermiT's own subclasses of Nervous System Function and of
// Biomechanical feature (first reasoning pass), so the check does not inherit the site's view.
//
// Usage: node query-ontology.mjs --functions functions.tsv --mechanisms mechanisms.tsv \
//          --out queries.ttl --map queries-map.json [--definitions bikobase/queries/definitions.json]
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const { CONFIG } = await import(path.resolve(here, '../../js/config.js'));
const { parseExpression } = await import(path.resolve(here, '../../js/queries.js'));
const { IND } = await import(path.resolve(here, '../../js/reasoner.js'));

export const QNS = 'http://example.org/bikobase-query#';

/** IRIs in a ROBOT query TSV (first column), without the header and angle brackets. */
export function tsvIris(text, column = 0) {
  return text.split('\n').slice(1).map((l) => l.split('\t')[column]?.trim()).filter(Boolean)
    .map((x) => x.replace(/^<|>$/g, '')).filter((x) => /^[a-z][a-z0-9+.-]*:/i.test(x));
}

const local = (iri) => iri.replace(/^.*[#/]/, '').replace(/[^A-Za-z0-9_]/g, '_');

function astToTurtle(e) {
  if (e.k === 'n') return `<${e.n}>`;
  if (e.k === 'and') return `[ a owl:Class ; owl:intersectionOf ( ${e.xs.map(astToTurtle).join(' ')} ) ]`;
  if (e.k === 'or') return `[ a owl:Class ; owl:unionOf ( ${e.xs.map(astToTurtle).join(' ')} ) ]`;
  if (e.k === 'some') {
    if (e.f.k === 'n' && e.f.n.startsWith(IND)) return `[ a owl:Restriction ; owl:onProperty <${e.r}> ; owl:hasValue <${e.f.n.slice(IND.length)}> ]`;
    return `[ a owl:Restriction ; owl:onProperty <${e.r}> ; owl:someValuesFrom ${astToTurtle(e.f)} ]`;
  }
  throw new Error('unknown expression node ' + JSON.stringify(e));
}
const some = (r, f) => ({ k: 'some', r, f: { k: 'n', n: f } });

export function buildQueryOntology(definitions, functions, mechanisms) {
  const I = CONFIG.iri;
  const lines = [
    '@prefix owl: <http://www.w3.org/2002/07/owl#> .',
    '@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .',
    `<${QNS}> rdf:type owl:Ontology .`,
  ];
  const map = {};
  const define = (name, ast, info) => {
    const iri = QNS + name;
    map[iri] = info;
    lines.push(`<${iri}> rdf:type owl:Class ; owl:equivalentClass ${astToTurtle(ast)} .`);
  };
  for (const uc of definitions.useCases) define(`Q_uc_${uc.id}`, parseExpression(uc.expression), { kind: 'uc', id: uc.id });
  for (const cq of definitions.competencyQuestions) {
    if (cq.kind !== 'assessment-lists') continue;
    for (const f of cq.functions.map((x) => CONFIG.biko + x)) define(`Q_${cq.id}_${local(f)}`, some(I.isMeasurementOf, f), { kind: 'cq-function', id: cq.id, function: f });
  }
  for (const f of functions) define(`Q_fn_${local(f)}`, { k: 'some', r: I.isAboutAssessment, f: some(I.isMeasurementOf, f) }, { kind: 'study-function', function: f });
  for (const f of mechanisms) define(`Q_mech_${local(f)}`, some(I.specifiesBiomech, f), { kind: 'mechanism', feature: f });
  return { turtle: lines.join('\n') + '\n', map };
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
  const definitions = JSON.parse(await readFile(args.definitions ?? path.resolve(here, '../../queries/definitions.json'), 'utf8'));
  const I = CONFIG.iri;
  const functions = tsvIris(await readFile(args.functions, 'utf8')).filter((f) => f !== I.nervousSystemFunction);
  const mechanisms = tsvIris(await readFile(args.mechanisms, 'utf8')).filter((f) => f !== I.biomechFeature);
  const { turtle, map } = buildQueryOntology(definitions, [...new Set(functions)].sort(), [...new Set(mechanisms)].sort());
  await writeFile(args.out, turtle);
  await writeFile(args.map, JSON.stringify(map, null, 1) + '\n');
  console.log(`query-ontology: ${Object.keys(map).length} query classes → ${args.out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
