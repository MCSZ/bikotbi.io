/* Studies for a term (ES module). A study is listed under a term when the term is asserted for it
 * or entailed for it (Study.terms, built in kb-index.js), so a term's list also includes studies
 * under any of its subterms. The same lists give the counts shown next to models and tests, so a
 * count and the list it links to always agree. */

const cache = new WeakMap();

function termMap(index) {
  let map = cache.get(index);
  if (map) return map;
  map = new Map();
  const add = (term, study, kind) => {
    let rows = map.get(term);
    if (!rows) map.set(term, rows = new Map());
    let row = rows.get(study.iri);
    if (!row) rows.set(study.iri, row = { iri: study.iri, kinds: [] });
    if (!row.kinds.includes(kind)) row.kinds.push(kind);
  };
  for (const s of index.studies) {
    for (const t of s.terms.asserted) add(t, s, 'asserted');
    for (const t of s.terms.inferred) add(t, s, 'inferred');
  }
  cache.set(index, map);
  return map;
}

/** Studies under a term, in index order: [{ iri, kinds: ['asserted'|'inferred', …] }]. */
export function studiesForTerm(index, iri) {
  const rows = termMap(index).get(iri);
  if (!rows) return [];
  return index.studies.filter((s) => rows.has(s.iri)).map((s) => rows.get(s.iri));
}

/** Number of studies under a term. */
export function studyCountForTerm(index, iri) {
  return termMap(index).get(iri)?.size ?? 0;
}

/** True if the study is listed under the term (asserted or inferred). */
export function studyHasTerm(index, studyIri, termIri) {
  return termMap(index).get(termIri)?.has(studyIri) ?? false;
}
