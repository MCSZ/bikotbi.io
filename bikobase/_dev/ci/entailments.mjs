// Named entailments in a common shape, so the site's reasoner and HermiT can be compared on any
// ontology (used by reasoner.test.mjs and by hermit-results.mjs --all-entailments).
//
// Shape: { subClassOf: { <class>: [<named superclasses>] }, types: { <individual>: [<named classes>] } }
// - every named class / individual declared in the ontology has an entry (possibly []);
// - lists are sorted and include indirect results; owl:Thing, owl:Nothing and the entity itself
//   are left out; equivalent classes appear as mutual superclasses.
import { RDF, OWL, IND, THING } from '../../js/reasoner.js';

const NOTHING = OWL + 'Nothing';

export function declaredEntities(graph) {
  const classes = new Set(); const individuals = new Set();
  for (const t of graph.byP(RDF + 'type')) {
    if (t.s.startsWith('_:')) continue;
    if (t.o === OWL + 'Class') classes.add(t.s);
    if (t.o === OWL + 'NamedIndividual') individuals.add(t.s);
  }
  return { classes, individuals };
}

export function siteEntailments(graph, reasoner) {
  const { classes, individuals } = declaredEntities(graph);
  const keep = (x, self) => x !== self && x !== THING && x !== NOTHING && !x.startsWith('#') && !x.startsWith(IND) && classes.has(x);
  const subClassOf = {}; const types = {};
  for (const c of [...classes].sort()) subClassOf[c] = [...reasoner.supers(c)].filter((x) => keep(x, c)).sort();
  for (const i of [...individuals].sort()) types[i] = [...reasoner.typesOf(i)].filter((x) => keep(x, null)).sort();
  return { subClassOf, types };
}

/** Build the same shape from HermiT's (subclass, type, equivalence) pairs. */
export function hermitEntailments(graph, { subclassPairs, typePairs, equivalentPairs }) {
  const { classes, individuals } = declaredEntities(graph);
  const keep = (x, self) => x !== self && x !== THING && x !== NOTHING && classes.has(x);
  const sup = new Map([...classes].map((c) => [c, new Set()]));
  const add = (a, b) => { if (sup.has(a) && keep(b, a)) sup.get(a).add(b); };
  for (const [a, b] of subclassPairs) add(a, b);
  for (const [a, b] of equivalentPairs) { add(a, b); add(b, a); }
  // close transitively (ROBOT's indirect output is already closed; this guards equivalences)
  let changed = true;
  while (changed) {
    changed = false;
    for (const [a, s] of sup) for (const b of [...s]) for (const c of (sup.get(b) || [])) if (keep(c, a) && !s.has(c)) { s.add(c); changed = true; }
  }
  const subClassOf = {}; const types = {};
  for (const c of [...classes].sort()) subClassOf[c] = [...sup.get(c)].sort();
  const ty = new Map([...individuals].map((i) => [i, new Set()]));
  for (const [i, c] of typePairs) if (ty.has(i) && keep(c, null)) ty.get(i).add(c);
  for (const [i, s] of ty) for (const c of [...s]) for (const d of (sup.get(c) || [])) s.add(d);
  for (const i of [...individuals].sort()) types[i] = [...ty.get(i)].sort();
  return { subClassOf, types };
}
