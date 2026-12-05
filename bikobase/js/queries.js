/* BIKObase use cases and competency questions (ES module), per contracts/query-definitions.md.
 * The questions come from bikobase/queries/definitions.json; every answer is computed from the
 * data and the reasoner. Nothing here holds an answer. */
import { IND } from './reasoner.js';
import { explain, explainChain } from './explain.js';
import { NOT_CLASSIFIED, CONFLICTING } from './kb-index.js';

const B = 'https://www.bikotbi.org/ontology/';
const idToIri = (id) => (/^[A-Za-z][A-Za-z0-9_]*$/.test(id) ? B + id : id);

/** Name of the reasoner query class for a use case. */
export const queryClass = (id) => '#uc:' + id;

/**
 * Parse the term-id Manchester subset: `and`, `or`, `some`, `value`, parentheses.
 *   expr   := term ('or' term)*
 *   term   := factor ('and' factor)*
 *   factor := '(' expr ')' | ID 'some' factor | ID 'value' ID | ID
 * Returns the reasoner's AST ({k:'n'|'and'|'or'|'some'}).
 */
export function parseExpression(text) {
  const toks = text.match(/\(|\)|[^\s()]+/g) || [];
  let i = 0;
  const peek = () => toks[i];
  const fail = (msg) => { throw new Error(`Expression "${text}": ${msg} at token ${i + 1}`); };
  const expect = (t) => { if (toks[i] !== t) fail(`expected "${t}"`); i++; };
  const id = () => { const t = toks[i]; if (!t || ['(', ')', 'and', 'or', 'some', 'value'].includes(t)) fail('expected a term id'); i++; return idToIri(t); };
  function factor() {
    if (peek() === '(') { i++; const e = expr(); expect(')'); return e; }
    const name = id();
    if (peek() === 'some') { i++; return { k: 'some', r: name, f: factor() }; }
    if (peek() === 'value') { i++; return { k: 'some', r: name, f: { k: 'n', n: IND + id() } }; }
    return { k: 'n', n: name };
  }
  function term() { const xs = [factor()]; while (peek() === 'and') { i++; xs.push(factor()); } return xs.length === 1 ? xs[0] : { k: 'and', xs }; }
  function expr() { const xs = [term()]; while (peek() === 'or') { i++; xs.push(term()); } return xs.length === 1 ? xs[0] : { k: 'or', xs }; }
  const e = expr();
  if (i !== toks.length) fail('unexpected text');
  return e;
}

/** Every term id used in the definitions (for the "ids exist in the data" test). */
export function definitionTermIds(definitions) {
  const ids = new Set();
  for (const uc of definitions.useCases) for (const t of uc.expression.match(/[^\s()]+/g)) if (!['and', 'or', 'some', 'value'].includes(t)) ids.add(t);
  ids.add(definitions.uc2.injuryParametersUnder);
  for (const cq of definitions.competencyQuestions) {
    for (const axis of cq.axes || []) axis.forEach((x) => ids.add(x));
    for (const f of cq.functions || []) ids.add(f);
    if (cq.over && cq.over !== 'models') ids.add(cq.over);
    for (const col of cq.columns || []) { (col.values || []).forEach((x) => ids.add(x)); if (col.property) ids.add(col.property); if (col.under) ids.add(col.under); }
  }
  return [...ids].map(idToIri);
}

/** Register use-case query classes with the reasoner. Call before reasoner.saturate(). */
export function prepareQueries(reasoner, definitions) {
  for (const uc of definitions.useCases) reasoner.addQuery(queryClass(uc.id), parseExpression(uc.expression));
}

/** Compute every use case and competency question. Call after saturate() and buildIndex(). */
export function answerQueries({ reasoner, index, definitions, config }) {
  const label = (iri) => index.labels[iri] ?? iri;
  const mostSpecific = (xs) => xs.filter((x) => !xs.some((y) => y !== x && reasoner.isA(y, x)));

  const useCases = {};
  for (const uc of definitions.useCases) {
    const Q = queryClass(uc.id);
    const studies = index.studies.filter((s) => reasoner.isA(IND + s.iri, Q)).map((s) => s.iri);
    const explanations = {};
    for (const s of studies) explanations[s] = explain(reasoner, { sub: [IND + s, Q] }, label);
    useCases[uc.id] = { id: uc.id, title: uc.title, description: uc.description, expression: uc.expression, studies, count: studies.length, explanations };
  }
  const u2 = definitions.uc2;
  useCases[u2.id] = {
    id: u2.id, title: u2.title, description: u2.description, dimensions: u2.dimensions,
    studies: index.studies.map((s) => s.iri), count: index.studies.length,
    parametersRecorded: index.injuryParameters.filter((p) => p.status === 'recorded').length,
    parametersDefined: index.injuryParameters.length,
  };

  const cq = {};
  for (const q of definitions.competencyQuestions) {
    if (q.kind === 'classification-grid') {
      const [a, b] = q.axes.map((axis) => axis.map(idToIri));
      const cells = {}; const partial = []; const none = [];
      for (const x of a) for (const y of b) cells[`${x}|${y}`] = [];
      for (const m of index.models) {
        const va = m.skullIntegrity.values.filter((v) => a.includes(v));
        const vb = m.damagePattern.values.filter((v) => b.includes(v));
        if (va.length && vb.length) { for (const x of va) for (const y of vb) cells[`${x}|${y}`].push(m.iri); }
        else if (va.length || vb.length) partial.push(m.iri);
        else none.push(m.iri);
      }
      cq[q.id] = { id: q.id, kind: q.kind, question: q.question, axes: [a, b], cells, partial, none };
    } else if (q.kind === 'assessment-lists') {
      const over = idToIri(q.over);
      const fns = q.functions.map(idToIri);
      const tests = [...reasoner.classes].filter((c) => !c.startsWith('#') && c !== over && reasoner.isA(c, over)).sort();
      const lists = {};
      for (const f of fns) {
        lists[f] = [];
        for (const t of tests) {
          const links = [...reasoner.fillerLinks(t, config.iri.isMeasurementOf)];
          const hit = links.find(([, c]) => c === f);
          if (!hit) continue;
          const specific = mostSpecific([...new Set(links.map(([, c]) => c).filter((c) => reasoner.isA(c, f)))]).sort();
          const [bNode] = hit;
          const explanation = explainChain(reasoner,
            [{ link: [config.iri.isMeasurementOf, t, bNode] }, ...(bNode === f ? [] : [{ sub: [bNode, f] }])], [],
            `${label(t)} measures ${label(f)}`, label);
          lists[f].push({ test: t, specific, explanation });
        }
      }
      cq[q.id] = { id: q.id, kind: q.kind, question: q.question, functions: fns, lists };
    } else if (q.kind === 'feature-table') {
      // One row per model; rows with the same values in every column form a group, labelled with
      // that combination. Cells show the most specific inferred values; nothing is scored.
      const cell = (f, shown) => ({ status: f.status, values: f.values, shown });
      const rows = index.models.map((m) => {
        const skull = cell(m.skullIntegrity, m.skullIntegrity.values);
        const pattern = cell(m.damagePattern, m.damagePattern.values);
        const mechanism = cell(m.biomechanicalMechanism, m.biomechanicalMechanism.mostSpecific);
        return { model: m.iri, skull, pattern, mechanism, combination: [skull, pattern, mechanism].map((c) => [c.status, c.shown]) };
      });
      const text = (c) => (c.shown.length ? c.shown.map(label).join(' and ') + (c.status === 'conflicting' ? ` (${CONFLICTING})` : '') : NOT_CLASSIFIED);
      const columns = q.columns.map((c) => c.label);
      const groups = new Map();
      for (const r of rows) {
        const key = JSON.stringify(r.combination);
        if (!groups.has(key)) groups.set(key, { label: [r.skull, r.pattern, r.mechanism].map((c, k) => `${columns[k]}: ${text(c)}`).join(' · '), rows: [] });
        groups.get(key).rows.push(r);
      }
      const ordered = [...groups.values()].sort((x, y) => y.rows.length - x.rows.length || x.label.localeCompare(y.label));
      for (const g of ordered) g.rows.sort((x, y) => label(x.model).localeCompare(label(y.model)));
      cq[q.id] = { id: q.id, kind: q.kind, question: q.question, columns, groups: ordered };
    }
  }
  return { useCases, cq };
}
