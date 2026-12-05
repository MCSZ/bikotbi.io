/* BIKObase in-browser reasoner (ES module, browser and Node).
 *
 * An OWL 2 EL completion-based classifier (in the style of CEL/ELK), adapted from the approved
 * prototype (private/prototype/js/biko-reasoner.js). It supports the constructs BIKO uses for
 * its defined classes: subClassOf, equivalentClass, intersectionOf, someValuesFrom, hasValue,
 * unionOf on the subclass side, subPropertyOf, inverseOf, qualified min-cardinality ≥ 1 on the
 * superclass side (read as "some"), and class and object-property assertions on individuals
 * (treated as nominals).
 *
 * Additions for Principle III (transparent inference): every derived fact records the rule
 * that produced it and its premises (earlier facts and told axioms), and every told axiom keeps
 * its source triple. Constructs outside this fragment are listed in Reasoner.UNSUPPORTED; the
 * results are sound but can be incomplete compared with HermiT (research R4).
 */
export const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
export const RDFS = 'http://www.w3.org/2000/01/rdf-schema#';
export const OWL = 'http://www.w3.org/2002/07/owl#';
export const THING = OWL + 'Thing';
export const IND = 'i:'; // prefix for individuals-as-nominals

export class Graph {
  constructor(triples) {
    this.triples = triples;
    this.sp = new Map(); // s -> Map(p -> [o])
    this.po = new Map(); // p -> [triple]
    for (const t of triples) {
      let m = this.sp.get(t.s); if (!m) this.sp.set(t.s, m = new Map());
      let a = m.get(t.p); if (!a) m.set(t.p, a = []); a.push(t.o);
      let b = this.po.get(t.p); if (!b) this.po.set(t.p, b = []); b.push(t);
    }
  }
  objs(s, p) { const m = this.sp.get(s); return (m && m.get(p)) || []; }
  one(s, p) { return this.objs(s, p)[0]; }
  byP(p) { return this.po.get(p) || []; }
  list(h) {
    const r = []; let g = 0;
    while (h && h !== RDF + 'nil' && g++ < 10000) { r.push(this.one(h, RDF + 'first')); h = this.one(h, RDF + 'rest'); }
    return r;
  }
}

const CARDINALITY = ['minCardinality', 'maxCardinality', 'cardinality', 'minQualifiedCardinality',
  'maxQualifiedCardinality', 'qualifiedCardinality'].map((x) => OWL + x);

export class Reasoner {
  /** Constructs the reasoner does not (fully) support; shown on the About page. */
  static UNSUPPORTED = Object.freeze([
    { construct: 'disjointWith', note: 'Disjointness is not checked, so the site cannot detect inconsistent data or unsatisfiable classes.' },
    { construct: 'AllDisjointClasses', note: 'As for disjointWith.' },
    { construct: 'allValuesFrom', note: 'Universal ("only") restrictions are ignored; conclusions that depend on them are missed.' },
    { construct: 'complementOf', note: 'Negation ("not") is ignored; conclusions that depend on it are missed.' },
    { construct: 'unionOf on the superclass side', note: '"or" is used only on the subclass side; conclusions that need case analysis are missed.' },
    { construct: 'cardinality', note: 'A qualified minimum of 1 or more on the superclass side is read as "some"; all other cardinality restrictions are ignored.' },
    { construct: 'property chains and transitive properties', note: 'Ignored; conclusions that depend on them are missed.' },
    { construct: 'data property reasoning', note: 'Data values are shown as recorded but not reasoned over.' },
  ]);

  constructor(graph) {
    this.g = graph;
    this.THING = THING;
    this.fresh = 0;
    // normalised axioms; every entry carries `src`, an array of told-axiom ids (empty = structural)
    this.sub = new Map();      // A -> [[B, src]]                A ⊑ B
    this.conj = new Map();     // A -> [[B, C, src]]             A ⊓ B ⊑ C (indexed on both)
    this.exR = new Map();      // A -> [[r, B, src]]             A ⊑ ∃r.B
    this.exL = new Map();      // r -> Map(B -> [[C, src]])      ∃r.B ⊑ C
    this.exLByFiller = new Map(); // B -> [[r, [[C, src]]]]
    this.roleSub = new Map();  // r -> [[s, src]]                r ⊑ s
    this.objProps = new Set();
    this.classes = new Set();
    this.individuals = new Set();
    this.exprCache = new Map();
    this.freshDefs = new Map(); // fresh name -> AST it stands for (for explanations)
    this.told = [];             // [{id, kind, triples:[{s,p,o}]}]
    this._unsupported = new Map();
    this._load();
  }

  // ---------- told axioms ----------
  _tell(kind, ...triples) { const id = this.told.length; this.told.push({ id, kind, triples }); return [id]; }
  toldAxiom(id) { return this.told[id]; }
  _note(construct, n = 1) { this._unsupported.set(construct, (this._unsupported.get(construct) || 0) + n); }

  /** Unsupported constructs present in this graph, with counts. */
  unsupportedFound() {
    const g = this.g;
    const counts = new Map(this._unsupported);
    const add = (c, n) => { if (n) counts.set(c, (counts.get(c) || 0) + n); };
    add('disjointWith', g.byP(OWL + 'disjointWith').length);
    add('AllDisjointClasses', g.byP(RDF + 'type').filter((t) => t.o === OWL + 'AllDisjointClasses').length);
    add('allValuesFrom', g.byP(OWL + 'allValuesFrom').length);
    add('complementOf', g.byP(OWL + 'complementOf').length);
    // A qualified minimum of 1 or more is supported (read as "some") unless it is on the subclass
    // side; that case is noted while loading (_gci). Every other cardinality restriction is counted.
    const readAsSome = (t) => t.p === OWL + 'minQualifiedCardinality' && Number(t.o?.v) >= 1 && g.one(t.s, OWL + 'onClass');
    add('cardinality', CARDINALITY.reduce((n, p) => n + g.byP(p).filter((t) => !readAsSome(t)).length, 0));
    add('property chains and transitive properties', g.byP(OWL + 'propertyChainAxiom').length +
      g.byP(RDF + 'type').filter((t) => t.o === OWL + 'TransitiveProperty').length);
    return Reasoner.UNSUPPORTED.filter((u) => counts.get(u.construct)).map((u) => ({ ...u, count: counts.get(u.construct) }));
  }

  // ---------- loading ----------
  _load() {
    const g = this.g;
    for (const t of g.byP(RDF + 'type')) {
      if (t.o === OWL + 'ObjectProperty' || t.o === OWL + 'TransitiveProperty') this.objProps.add(t.s);
      if (t.o === OWL + 'Class' && !t.s.startsWith('_:')) this.classes.add(t.s);
      if (t.o === OWL + 'NamedIndividual') this.individuals.add(t.s);
    }
    for (const t of g.byP(RDFS + 'subPropertyOf')) {
      if (!t.s.startsWith('_:') && typeof t.o === 'string') this._addN(this.roleSub, t.s, [t.o, this._tell('subPropertyOf', t)]);
    }
    this.inverse = new Map(); // p -> [q, src]
    for (const t of g.byP(OWL + 'inverseOf')) {
      if (typeof t.o !== 'string') continue;
      const src = this._tell('inverseOf', t);
      this.inverse.set(t.s, [t.o, src]); this.inverse.set(t.o, [t.s, src]);
    }
    for (const t of g.byP(RDFS + 'subClassOf')) {
      if (typeof t.o !== 'string') continue;
      const lhs = this.expr(t.s); const rhs = this.expr(t.o);
      if (lhs && rhs) this._gci(lhs, rhs, this._tell('subClassOf', t));
    }
    for (const t of g.byP(OWL + 'equivalentClass')) {
      if (typeof t.o !== 'string') continue;
      const a = this.expr(t.s), b = this.expr(t.o);
      if (a && b) { const src = this._tell('equivalentClass', t); this._gci(a, b, src); this._gci(b, a, src); }
    }
    // ABox
    for (const t of g.byP(RDF + 'type')) {
      if (!this.individuals.has(t.s) || typeof t.o !== 'string' || t.o.startsWith(OWL)) continue;
      const c = this.expr(t.o); if (c) this._gci({ k: 'n', n: IND + t.s }, c, this._tell('type', t));
    }
    for (const p of this.objProps) {
      for (const t of g.byP(p)) {
        if (typeof t.o !== 'string' || t.s.startsWith('_:') || t.o.startsWith('_:')) continue;
        const src = this._tell('objectAssertion', t);
        this._assert(t.s, p, t.o, src);
        const inv = this.inverse.get(p);
        if (inv) this._assert(t.o, inv[0], t.s, [...src, ...inv[1]]);
      }
    }
  }
  _assert(a, p, b, src) {
    this.individuals.add(a); this.individuals.add(b);
    this._addN(this.exR, IND + a, [p, IND + b, src]);
  }
  _addN(map, k, v) { let a = map.get(k); if (!a) map.set(k, a = []); a.push(v); }

  // Parse an RDF class expression into a small AST:
  // {k:'n',n} | {k:'and',xs} | {k:'or',xs} | {k:'some',r,f,weak?}
  expr(node) {
    if (typeof node !== 'string') return null;
    if (!node.startsWith('_:')) return { k: 'n', n: node };
    if (this.exprCache.has(node)) return this.exprCache.get(node);
    const g = this.g; let e = null;
    const io = g.one(node, OWL + 'intersectionOf');
    const uo = g.one(node, OWL + 'unionOf');
    const p = g.one(node, OWL + 'onProperty');
    if (io) { const xs = g.list(io).map((x) => this.expr(x)).filter(Boolean); e = { k: 'and', xs }; }
    else if (uo) { const xs = g.list(uo).map((x) => this.expr(x)); e = xs.every(Boolean) ? { k: 'or', xs } : null; }
    else if (p && typeof p === 'string' && !p.startsWith('_:')) {
      const sv = g.one(node, OWL + 'someValuesFrom');
      const hv = g.one(node, OWL + 'hasValue');
      const mq = g.one(node, OWL + 'minQualifiedCardinality') || g.one(node, OWL + 'qualifiedCardinality');
      const oc = g.one(node, OWL + 'onClass');
      if (sv && typeof sv === 'string') { const f = this.expr(sv); if (f) e = { k: 'some', r: p, f }; }
      else if (hv && typeof hv === 'string') e = { k: 'some', r: p, f: { k: 'n', n: IND + hv } };
      else if (mq && oc && Number(mq.v) >= 1) { const f = this.expr(oc); if (f) e = { k: 'some', r: p, f, weak: true }; }
    }
    this.exprCache.set(node, e);
    return e;
  }
  _freshName(prefix, def) { const nm = prefix + (this.fresh++); this.freshDefs.set(nm, def); return nm; }
  _name(e) { // an atomic concept name for expression e, adding definitions as needed
    if (e.k === 'n') return e.n;
    if (!e._nm) {
      e._nm = this._freshName('#x', e);
      this._gci({ k: 'n', n: e._nm }, e, []);
      this._gci(e, { k: 'n', n: e._nm }, []);
    }
    return e._nm;
  }
  // general concept inclusion L ⊑ R, from told axioms src
  _gci(L, R, src) {
    if (!L || !R) return;
    if (R.k === 'and') { for (const x of R.xs) this._gci(L, x, src); return; }
    if (L.k === 'or') { for (const x of L.xs) this._gci(x, R, src); return; }
    if (R.k === 'or') { if (src.length) this._note('unionOf on the superclass side'); return; }
    if (L.weak) { if (src.length) this._note('cardinality'); return; }
    const r = R.k === 'n' ? R.n : this._name(R);
    if (R.k === 'some') {
      const l = this._lhs(L); if (l === null) return;
      this._addN(this.exR, l, [R.r, this._name(R.f), src]);
      return;
    }
    if (L.k === 'n') { this._addN(this.sub, L.n, [r, src]); return; }
    if (L.k === 'some') {
      const f = this._name(L.f);
      let m = this.exL.get(L.r); if (!m) this.exL.set(L.r, m = new Map());
      let a = m.get(f);
      if (!a) { m.set(f, a = []); this._addN(this.exLByFiller, f, [L.r, a]); }
      a.push([r, src]);
      return;
    }
    if (L.k === 'and') {
      const names = L.xs.map((x) => this._lhs(x));
      if (names.some((x) => x === null)) return;
      if (names.length === 0) { this._addN(this.sub, THING, [r, src]); return; }
      if (names.length === 1) { this._addN(this.sub, names[0], [r, src]); return; }
      let acc = names[0];
      for (let k = 1; k < names.length; k++) {
        const target = k === names.length - 1 ? r : this._freshName('#c', { k: 'and', xs: [{ k: 'n', n: acc }, { k: 'n', n: names[k] }] });
        this._addN(this.conj, acc, [names[k], target, src]);
        this._addN(this.conj, names[k], [acc, target, src]);
        acc = target;
      }
    }
  }
  _lhs(e) { // atomic name usable on the left
    if (e.k === 'n') return e.n;
    if (e.k === 'or') return null;
    if (e.k === 'some' || e.k === 'and') {
      const nm = this._freshName('#l', e);
      this._gci(e, { k: 'n', n: nm }, []);
      return nm;
    }
    return null;
  }

  _closeRoles() {
    // roleSup: r -> Map(super role -> src chain of told subPropertyOf axioms)
    this.roleSup = new Map();
    const roles = new Set([...this.objProps, ...this.roleSub.keys()]);
    for (const r of roles) {
      const seen = new Map([[r, []]]); const st = [r];
      while (st.length) {
        const x = st.pop();
        for (const [y, src] of (this.roleSub.get(x) || [])) {
          if (!seen.has(y)) { seen.set(y, [...seen.get(x), ...src]); st.push(y); }
        }
      }
      this.roleSup.set(r, seen);
    }
  }
  sups(r) { return this.roleSup.get(r) || new Map([[r, []]]); }

  // ---------- saturation ----------
  saturate() {
    const t0 = Date.now();
    this._closeRoles();
    this.S = new Map();       // concept -> Set(subsumers)
    this.D = new Map();       // concept -> Map(subsumer -> derivation)
    this.R = new Map();       // role -> Map(A -> Set(B))   (A ⊑ ∃role.B)
    this.Rinv = new Map();    // role -> Map(B -> Set(A))
    this.DR = new Map();      // role -> Map(A -> Map(B -> derivation))
    const queue = [];
    const linkQueue = [];
    const S = this.S, D = this.D;
    const init = (A) => {
      if (S.has(A)) return;
      S.set(A, new Set()); D.set(A, new Map());
      queue.push([A, A, 'init', null]); queue.push([A, THING, 'init', null]);
    };
    this._init = init;
    const addLink = (r, A, B, d) => {
      let m = this.R.get(r); if (!m) this.R.set(r, m = new Map());
      let s = m.get(A); if (!s) m.set(A, s = new Set());
      if (s.has(B)) return false; s.add(B);
      let mi = this.Rinv.get(r); if (!mi) this.Rinv.set(r, mi = new Map());
      let si = mi.get(B); if (!si) mi.set(B, si = new Set()); si.add(A);
      let md = this.DR.get(r); if (!md) this.DR.set(r, md = new Map());
      let sd = md.get(A); if (!sd) md.set(A, sd = new Map()); sd.set(B, d);
      return true;
    };
    const seeds = new Set([THING, ...this.classes, ...[...this.individuals].map((i) => IND + i),
      ...this.sub.keys(), ...this.exR.keys(), ...this.conj.keys()]);
    for (const A of seeds) init(A);

    let steps = 0;
    while (queue.length || linkQueue.length) {
      while (queue.length) {
        const [A, B, rule, prem] = queue.pop();
        const SA = S.get(A);
        if (SA.has(B)) continue;
        SA.add(B); D.get(A).set(B, { rule, prem }); steps++;
        for (const [C, src] of (this.sub.get(B) || [])) queue.push([A, C, 'subClassOf', [['S', A, B], ['T', src]]]);
        for (const [B2, C, src] of (this.conj.get(B) || [])) {
          if (SA.has(B2)) queue.push([A, C, 'intersection', [['S', A, B], ['S', A, B2], ['T', src]]]);
        }
        for (const [r, C, src] of (this.exR.get(B) || [])) linkQueue.push([A, r, C, 'existential', [['S', A, B], ['T', src]]]);
        // B is new in S(A): for links X --r--> A, apply ∃r.B ⊑ E
        for (const [r, Es] of (this.exLByFiller.get(B) || [])) {
          const preds = this.Rinv.get(r)?.get(A); if (!preds) continue;
          for (const X of preds) for (const [E, src] of Es) queue.push([X, E, 'existential', [['R', r, X, A], ['S', A, B], ['T', src]]]);
        }
      }
      while (linkQueue.length && !queue.length) {
        const [A, r0, C, rule, prem] = linkQueue.pop();
        init(C);
        for (const [r, roleSrc] of this.sups(r0)) {
          const d = r === r0 ? { rule, prem } : { rule: 'subPropertyOf', prem: [['R', r0, A, C], ['T', roleSrc]] };
          if (!addLink(r, A, C, d)) continue;
          const ex = this.exL.get(r); if (!ex) continue;
          for (const B of S.get(C)) {
            const Es = ex.get(B);
            if (Es) for (const [E, src] of Es) queue.push([A, E, 'existential', [['R', r, A, C], ['S', C, B], ['T', src]]]);
          }
        }
      }
    }
    this.stats = { ms: Date.now() - t0, steps, concepts: S.size };
    return this.stats;
  }

  // ---------- query helpers ----------
  typesOf(ind) { return this.S.get(IND + ind) || new Set(); }
  supers(cls) { return this.S.get(cls) || new Set([cls]); }
  isA(cls, sup) { const s = this.S.get(cls); return !!s && s.has(sup); }
  /** Derivation of the subsumption a ⊑ b ({rule, prem}), or undefined. */
  derivationOf(a, b) { return this.D.get(a)?.get(b); }
  /** Derivation of the link a → ∃r.b, or undefined. */
  linkDerivationOf(r, a, b) { return this.DR.get(r)?.get(a)?.get(b); }
  /** Named concepts C such that A ⊑ ∃role.C (via the completion graph, including fillers' subsumers). */
  fillers(A, role) {
    const out = new Set();
    for (const [, C] of this.fillerLinks(A, role)) out.add(C);
    return out;
  }
  /** Pairs [B, C]: A ⊑ ∃role.B was derived and B ⊑ C, C named. For explanations of fillers. */
  *fillerLinks(A, role) {
    const s = this.R.get(role)?.get(A); if (!s) return;
    for (const B of s) for (const C of (this.S.get(B) || [])) if (!C.startsWith('#') && !C.startsWith(IND) && C !== THING) yield [B, C];
  }

  /** Register a query class `name` ≡ ast before saturate() (used for use cases). */
  addQuery(name, ast) {
    this.freshDefs.set(name, ast);
    this._gci(ast, { k: 'n', n: name }, []);
    this.classes.add(name);
  }
  /** Evaluate a class expression after saturation (re-saturates; Release 2 DL query). */
  query(ast) {
    const Q = this._freshName('#query', ast);
    this._gci(ast, { k: 'n', n: Q }, []);
    this.saturate();
    const out = [];
    for (const i of this.individuals) { const s = this.S.get(IND + i); if (s && s.has(Q)) out.push(i); }
    return out;
  }
}
