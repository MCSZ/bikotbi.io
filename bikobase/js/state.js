/* BIKObase view state ⇄ address (ES module), per contracts/url-state.md.
 * Every view is fully described by the query string, so any address can be shared. */

const B = 'https://www.bikotbi.org/ontology/';

export const VIEWS = Object.freeze(['home', 'results', 'term', 'about', 'cite', 'contact']);
export const FILTER_KEYS = Object.freeze(['skull', 'pattern', 'model', 'fn', 'test', 'species', 'strain', 'sex']);
const PLAIN_FILTERS = new Set(['skull', 'pattern', 'strain']); // values are not term ids

/** Term id for an address: BIKO local name, otherwise the full IRI. */
export function termParam(iri) {
  return iri.startsWith(B) && /^[A-Za-z0-9_]+$/.test(iri.slice(B.length)) ? iri.slice(B.length) : iri;
}
export function termFromParam(p) {
  return /^[A-Za-z][A-Za-z0-9_]*$/.test(p) ? B + p : p;
}

const emptyFilters = () => Object.fromEntries(FILTER_KEYS.map((k) => [k, []]));

/** Parse a query string (with or without "?") into a normalised state. */
export function parseState(search) {
  const qs = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const state = { view: 'home', filters: emptyFilters(), params: {} };
  const view = qs.get('view');
  if (view === null) {
    const cq = Number(qs.get('cq'));
    if (Number.isInteger(cq) && cq >= 1) state.cq = cq;
    return state;
  }
  if (!VIEWS.includes(view) || view === 'home') return state; // unknown and reserved views → home
  state.view = view;
  if (view === 'term') {
    if (qs.get('id')) state.id = termFromParam(qs.get('id'));
    return state;
  }
  if (view !== 'results') return state;
  if (qs.has('q')) state.q = qs.get('q');
  if (qs.get('uc')) state.uc = qs.get('uc');
  if (qs.get('term')) state.term = termFromParam(qs.get('term'));
  for (const k of FILTER_KEYS) {
    const v = qs.get(k);
    if (!v) continue;
    const parts = v.split(',').map((x) => x.trim()).filter(Boolean);
    state.filters[k] = PLAIN_FILTERS.has(k) ? parts : parts.map(termFromParam);
  }
  for (const [k, v] of qs) {
    if (!k.startsWith('p.') || k.length < 3) continue;
    const prop = termFromParam(k.slice(2));
    const m = /^(.*)\.\.(.*)$/.exec(v);
    state.params[prop] = m ? { min: m[1], max: m[2] } : { value: v };
  }
  if (qs.get('refine') === '1') state.refine = true;
  if (qs.get('study')) state.study = termFromParam(qs.get('study'));
  return state;
}

// Encode a value for the address, keeping "," "." ":" "/" readable where URLSearchParams would not.
const enc = (s) => encodeURIComponent(s);

/** Serialise a state into a query string ("" for home), parameters in a fixed order. */
export function serializeState(state) {
  const out = [];
  const push = (k, v) => out.push(`${k}=${v}`);
  if (state.view === 'home' || !VIEWS.includes(state.view)) {
    if (state.cq) push('cq', String(state.cq));
    return out.length ? '?' + out.join('&') : '';
  }
  push('view', state.view);
  if (state.view === 'term') {
    if (state.id) push('id', enc(termParam(state.id)));
  } else if (state.view === 'results') {
    if (state.q !== undefined) push('q', enc(state.q));
    if (state.uc) push('uc', enc(state.uc));
    if (state.term) push('term', enc(termParam(state.term)));
    for (const k of FILTER_KEYS) {
      const vs = state.filters?.[k] || [];
      if (vs.length) push(k, vs.map((v) => enc(PLAIN_FILTERS.has(k) ? v : termParam(v))).join(','));
    }
    for (const prop of Object.keys(state.params || {}).sort((a, b) => termParam(a).localeCompare(termParam(b)))) {
      const f = state.params[prop];
      push('p.' + enc(termParam(prop)), 'value' in f ? enc(f.value) : `${enc(f.min ?? '')}..${enc(f.max ?? '')}`);
    }
    if (state.refine) push('refine', '1');
    if (state.study) push('study', enc(termParam(state.study)));
  }
  return '?' + out.join('&');
}

/**
 * Items named in the state that are not in the current data (contracts/url-state.md "Stale or
 * invalid addresses"). Returns their ids as written in the address.
 */
export function findStale(state, index) {
  const stale = [];
  const studies = new Set(index.studies.map((s) => s.iri));
  const params = new Set(index.injuryParameters.map((p) => p.iri));
  const isTerm = (iri) => Boolean(index.terms[iri]);
  if (state.uc && !index.useCases?.includes(state.uc)) stale.push(state.uc);
  if (state.term && !isTerm(state.term)) stale.push(termParam(state.term));
  if (state.view === 'term' && state.id && !isTerm(state.id)) stale.push(termParam(state.id));
  if (state.study && !studies.has(state.study)) stale.push(termParam(state.study));
  for (const k of ['model', 'fn', 'test', 'species', 'sex']) {
    for (const v of state.filters?.[k] || []) if (!isTerm(v)) stale.push(termParam(v));
  }
  for (const p of Object.keys(state.params || {})) if (!params.has(p)) stale.push(termParam(p));
  return stale;
}
