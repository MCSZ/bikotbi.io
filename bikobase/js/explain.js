/* BIKObase explanations (ES module): turn the reasoner's derivations into ordered, readable
 * steps that end in told axioms (constitution Principle III; data-model.md Derivation).
 *
 * A fact is either a subsumption {sub: [a, b]} (a ⊑ b; individuals carry the IND prefix) or a
 * link {link: [r, a, b]} (a ⊑ ∃r.b). Labels come from the caller's label function only.
 */
import { RDF, RDFS, OWL, IND, THING } from './reasoner.js';

const XSD_NNI = 'http://www.w3.org/2001/XMLSchema#nonNegativeInteger';

/** Render an RDF node (IRI or blank-node class expression) in Manchester-style text. */
export function renderNode(graph, node, label, depth = 0) {
  if (node && typeof node === 'object') return JSON.stringify(node.v);
  if (typeof node !== 'string') return '?';
  if (!node.startsWith('_:')) return label(node);
  if (depth > 20) return '…';
  const r = (x) => {
    const s = renderNode(graph, x, label, depth + 1);
    return typeof x === 'string' && x.startsWith('_:') ? `(${s})` : s;
  };
  const one = (p) => graph.one(node, p);
  if (one(OWL + 'intersectionOf')) return graph.list(one(OWL + 'intersectionOf')).map(r).join(' and ');
  if (one(OWL + 'unionOf')) return graph.list(one(OWL + 'unionOf')).map(r).join(' or ');
  if (one(OWL + 'complementOf')) return 'not ' + r(one(OWL + 'complementOf'));
  if (one(OWL + 'oneOf')) return '{' + graph.list(one(OWL + 'oneOf')).map((x) => label(x)).join(', ') + '}';
  const p = one(OWL + 'onProperty');
  if (p) {
    const prop = label(p);
    if (one(OWL + 'someValuesFrom')) return `${prop} some ${r(one(OWL + 'someValuesFrom'))}`;
    if (one(OWL + 'allValuesFrom')) return `${prop} only ${r(one(OWL + 'allValuesFrom'))}`;
    if (one(OWL + 'hasValue')) return `${prop} value ${r(one(OWL + 'hasValue'))}`;
    for (const [k, word] of [['minQualifiedCardinality', 'min'], ['maxQualifiedCardinality', 'max'], ['qualifiedCardinality', 'exactly'],
      ['minCardinality', 'min'], ['maxCardinality', 'max'], ['cardinality', 'exactly']]) {
      const n = one(OWL + k);
      if (n) {
        const cls = one(OWL + 'onClass');
        return `${prop} ${word} ${n.v}${cls ? ' ' + r(cls) : ''}`;
      }
    }
  }
  return '[anonymous]';
}

/** Render a reasoner AST ({k:'n'|'and'|'or'|'some'}) in Manchester-style text. */
export function renderAst(reasoner, e, label, depth = 0) {
  if (!e) return '?';
  if (depth > 20) return '…';
  const r = (x) => { const s = renderAst(reasoner, x, label, depth + 1); return x.k === 'n' ? s : `(${s})`; };
  if (e.k === 'n') return renderName(reasoner, e.n, label, depth);
  if (e.k === 'and') return e.xs.map(r).join(' and ');
  if (e.k === 'or') return e.xs.map(r).join(' or ');
  if (e.k === 'some') {
    if (e.f.k === 'n' && e.f.n.startsWith(IND)) return `${label(e.r)} value ${label(e.f.n.slice(IND.length))}`;
    return `${label(e.r)} some ${r(e.f)}`;
  }
  return '?';
}

/** Render a concept name: named classes and individuals by label, fresh names by definition. */
export function renderName(reasoner, n, label, depth = 0) {
  if (n.startsWith(IND)) return label(n.slice(IND.length));
  if (n === THING) return 'Thing';
  if (n.startsWith('#')) {
    const def = reasoner.freshDefs.get(n);
    return def ? renderAst(reasoner, def, label, depth + 1) : n;
  }
  return label(n);
}

/** Text of a told axiom. */
export function renderTold(reasoner, ax, label) {
  const g = reasoner.g;
  const t = ax.triples[0];
  const n = (x) => renderNode(g, x, label);
  switch (ax.kind) {
    case 'subClassOf': return `${n(t.s)} SubClassOf ${n(t.o)}`;
    case 'equivalentClass': return `${n(t.s)} EquivalentTo ${n(t.o)}`;
    case 'type': return `${label(t.s)} Type ${n(t.o)}`;
    case 'objectAssertion': return `${label(t.s)} ${label(t.p)} ${label(t.o)}`;
    case 'subPropertyOf': return `${label(t.s)} SubPropertyOf ${label(t.o)}`;
    case 'inverseOf': return `${label(t.s)} InverseOf ${label(t.o)}`;
    default: return `${label(t.s)} ${label(t.p)} ${n(t.o)}`;
  }
}

const keyOf = (fact) => (fact.sub ? 'S\u0000' + fact.sub.join('\u0000') : 'R\u0000' + fact.link.join('\u0000'));
const premToFact = (p) => (p[0] === 'S' ? { sub: [p[1], p[2]] } : { link: [p[1], p[2], p[3]] });

function derivation(reasoner, fact) {
  return fact.sub ? reasoner.derivationOf(fact.sub[0], fact.sub[1]) : reasoner.linkDerivationOf(...fact.link);
}

/** All told axioms a fact's derivation rests on (deduplicated, in first-use order). */
export function collectToldAxioms(reasoner, fact) {
  const seen = new Set(); const ids = new Set(); const out = [];
  const visit = (f) => {
    const k = keyOf(f); if (seen.has(k)) return; seen.add(k);
    const d = derivation(reasoner, f); if (!d || !d.prem) return;
    for (const p of d.prem) {
      if (p[0] === 'T') { for (const id of p[1]) if (!ids.has(id)) { ids.add(id); out.push(reasoner.toldAxiom(id)); } }
      else visit(premToFact(p));
    }
  };
  visit(fact);
  return out;
}

function factText(reasoner, fact, label) {
  const name = (x) => renderName(reasoner, x, label);
  if (fact.sub) {
    const [a, b] = fact.sub;
    return a.startsWith(IND) ? `${name(a)} is a ${name(b)}` : `${name(a)} is a kind of ${name(b)}`;
  }
  const [r, a, b] = fact.link;
  return `${name(a)} → ${label(r)} some ${name(b)}`;
}

/**
 * Explain a fact: ordered steps (each after the steps it uses) ending with the fact itself, plus
 * the told axioms used. Steps for trivial facts (A ⊑ A, A ⊑ Thing) are omitted.
 * Returns { steps: [{id, text, rule, uses, axioms}], axioms: [{id, kind, text, triples}] }.
 */
export function explain(reasoner, fact, label) {
  const steps = []; const stepOf = new Map(); const axioms = new Map();
  const visiting = new Set();
  const visit = (f) => {
    const k = keyOf(f);
    if (stepOf.has(k)) return stepOf.get(k);
    if (visiting.has(k)) return [];
    visiting.add(k);
    const d = derivation(reasoner, f);
    if (!d || d.rule === 'init') { visiting.delete(k); stepOf.set(k, []); return []; }
    const uses = []; const axIds = [];
    for (const p of d.prem || []) {
      if (p[0] === 'T') {
        for (const id of p[1]) {
          if (!axioms.has(id)) { const ax = reasoner.toldAxiom(id); axioms.set(id, { ...ax, text: renderTold(reasoner, ax, label) }); }
          axIds.push(id);
        }
      } else {
        for (const u of visit(premToFact(p))) if (!uses.includes(u)) uses.push(u);
      }
    }
    visiting.delete(k);
    const id = steps.length;
    steps.push({ id, text: factText(reasoner, f, label), rule: d.rule, uses, axioms: axIds });
    stepOf.set(k, [id]);
    return [id];
  };
  visit(fact);
  return { steps, axioms: [...axioms.values()] };
}

/**
 * Explain a conclusion that rests on several facts plus told axioms read directly from the data
 * (for example "study S measures Memory" = S isAboutAssessment a (told) + a → isMeasurementOf
 * some B + B is a kind of Memory). The final step has `text` and uses every fact's last step.
 */
export function explainChain(reasoner, facts, toldTriples, text, label) {
  const steps = []; const axioms = new Map(); const finalUses = [];
  for (const fact of facts) {
    const e = explain(reasoner, fact, label);
    const offset = steps.length;
    for (const s of e.steps) steps.push({ ...s, id: s.id + offset, uses: s.uses.map((u) => u + offset) });
    for (const a of e.axioms) axioms.set(a.id, a);
    if (e.steps.length) finalUses.push(steps.length - 1);
  }
  const direct = toldTriples.map((t, k) => ({ id: `data:${k}`, kind: 'assertion', triples: [t],
    text: `${label(t.s)} ${label(t.p)} ${typeof t.o === 'string' ? label(t.o) : JSON.stringify(t.o.v)}` }));
  for (const d of direct) axioms.set(d.id, d);
  steps.push({ id: steps.length, text, rule: 'combination', uses: finalUses, axioms: direct.map((d) => d.id) });
  return { steps, axioms: [...axioms.values()] };
}
