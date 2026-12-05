/* Search (ES module), spec FR-002 and research R5.
 * - Terms: the words match a class's label or one of its synonyms (as a whole phrase, ignoring
 *   case, extra spaces and hyphens), or equal its local id or full IRI.
 * - For each matched term, every study asserted or inferred to fall under it or its subterms
 *   (Study.terms, the same lists as "studies for a term").
 * - Text matches: the words appear in one of the study's recorded literal values.
 * Each study is listed once, with every way it matched: "asserted", "inferred", "text match".
 * Nothing is ranked or scored; rows keep the index order. */
import { studiesForTerm } from './studies.js';

export const normalize = (s) => String(s ?? '').toLowerCase().replace(/[-‐‑‒–—_]/g, ' ').replace(/\s+/g, ' ').trim();

const cache = new WeakMap();

/** Literal texts of a study (recorded values only), normalised, for text matching. */
function studyTexts(index) {
  let texts = cache.get(index);
  if (texts) return texts;
  texts = new Map(index.studies.map((s) => {
    const values = [
      ...s.pmid, ...s.doi, ...s.citation, ...s.inTextCitation, ...s.modelCatalogId, ...s.articleUrl,
      ...s.reportedModel.text, ...s.strain.map((x) => x.recorded),
      ...Object.values(s.injuryParameters).flat(), ...s.otherMetadata.map((m) => m.value),
    ];
    return [s.iri, values.map(normalize)];
  }));
  cache.set(index, texts);
  return texts;
}

export function search(index, query) {
  const q = normalize(query);
  const raw = String(query ?? '').trim();
  if (!q) return { query: raw, terms: [], rows: [] };
  const phrase = ` ${q} `;
  const has = (text) => (` ${normalize(text)} `).includes(phrase);

  // terms
  const terms = [];
  for (const t of Object.values(index.terms)) {
    if (t.kind !== 'class') continue;
    const matched = [];
    if (raw.toLowerCase() === t.id.toLowerCase() && t.id !== t.iri) matched.push({ on: 'id', text: t.id });
    if (raw === t.iri) matched.push({ on: 'IRI', text: t.iri });
    if (t.label !== t.iri && has(t.label)) matched.push({ on: 'label', text: t.label });
    for (const s of t.synonyms) if (has(s.value)) matched.push({ on: s.type, text: s.value });
    if (matched.length) terms.push({ iri: t.iri, label: t.label, matched });
  }
  terms.sort((a, b) => a.label.localeCompare(b.label));

  // studies
  const rows = new Map(); // iri -> { iri, kinds:Set, terms:[] }
  const row = (iri) => { let r = rows.get(iri); if (!r) rows.set(iri, r = { iri, kinds: new Set(), terms: [] }); return r; };
  for (const t of terms) {
    const list = studiesForTerm(index, t.iri);
    t.studyCount = list.length;
    for (const r of list) { const x = row(r.iri); for (const k of r.kinds) x.kinds.add(k); x.terms.push(t.iri); }
  }
  for (const [iri, texts] of studyTexts(index)) if (texts.some((x) => x.includes(q))) row(iri).kinds.add('text match');

  const ORDER = ['asserted', 'inferred', 'text match'];
  const out = index.studies.filter((s) => rows.has(s.iri)).map((s) => {
    const r = rows.get(s.iri);
    return { iri: s.iri, kinds: ORDER.filter((k) => r.kinds.has(k)), terms: r.terms };
  });
  return { query: raw, terms, rows: out };
}
