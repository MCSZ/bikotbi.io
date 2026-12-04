/* The study table (ES module): which studies a results address asks for, the Refine filters, and
 * the text of every cell. The screen and the CSV export both read from here, so they show the
 * same rows, columns and wording (FR-012, contracts/csv-export.md). */
import { CONFIG } from './config.js';
import { NOT_RECORDED, NOT_CLASSIFIED, CONFLICTING, labelOf } from './kb-index.js';
import { studiesForTerm, studyHasTerm } from './studies.js';
import { search } from './search.js';

export const DIMENSION_VALUES = Object.freeze({
  skull: Object.freeze({ closed: CONFIG.iri.closedHead, open: CONFIG.iri.openHead }),
  pattern: Object.freeze({ focal: CONFIG.iri.focal, diffuse: CONFIG.iri.diffuse }),
});
export const NC = 'nc';

export const COLUMNS = Object.freeze([
  { key: 'citation', header: 'Citation' },
  { key: 'model', header: 'Model' },
  { key: 'skull', header: 'Skull integrity' },
  { key: 'pattern', header: 'Damage pattern' },
  { key: 'species', header: 'Species' },
  { key: 'functions', header: 'Functions measured' },
]);
export const MATCH_COLUMN = Object.freeze({ key: 'match', header: 'Match' });

/** Which studies the address asks for, before filters: { title, description, rows, term?, search? }. */
export function baseList(state, data) {
  const { index, answers } = data;
  const byIri = new Map(index.studies.map((s) => [s.iri, s]));
  if (state.q !== undefined) {
    const result = search(index, state.q);
    return {
      title: `Search: ${state.q}`, description: '', search: result,
      rows: result.rows.map((r) => ({ study: byIri.get(r.iri), kinds: r.kinds })),
    };
  }
  if (state.uc && answers.useCases[state.uc]) {
    const uc = answers.useCases[state.uc];
    return { title: uc.title, description: uc.description, rows: uc.studies.map((iri) => ({ study: byIri.get(iri) })) };
  }
  if (state.term && index.terms[state.term]) {
    const label = labelOf(index, state.term);
    return {
      title: `Studies for ${label}`,
      description: `Studies for which BIKObase records ${label}, or the BIKO reasoner infers it (including its subterms).`,
      term: state.term,
      rows: studiesForTerm(index, state.term).map((r) => ({ study: byIri.get(r.iri), kinds: r.kinds })),
    };
  }
  if (state.uc || state.term) return { title: 'Studies', description: '', rows: [] }; // stale: message shown above
  return { title: 'All studies', description: 'Every study in BIKObase.', rows: index.studies.map((study) => ({ study })) };
}

/** Does a study pass one dimension filter (values combine with "or")? */
export function passesDimension(index, study, key, values) {
  if (!values?.length) return true;
  if (key === 'skull' || key === 'pattern') {
    const field = key === 'skull' ? study.skullIntegrity : study.damagePattern;
    return values.some((v) => (v === NC ? field.status === 'not classified' : field.values.includes(DIMENSION_VALUES[key][v])));
  }
  if (key === 'strain') return values.some((v) => study.strain.some((x) => x.recorded === v));
  return values.some((iri) => studyHasTerm(index, study.iri, iri));
}

/** Does a recorded value satisfy a parameter filter ({min,max} or {value})? Values compared as recorded. */
export function passesParameter(values, f) {
  if (!values?.length) return false;
  if ('value' in f) return values.includes(f.value);
  const min = f.min === '' || f.min === undefined ? -Infinity : Number(f.min);
  const max = f.max === '' || f.max === undefined ? Infinity : Number(f.max);
  return values.some((v) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max; });
}

/** Active parameter filters on known injury parameters: [{ param, filter }]. */
export function activeParameters(state, index) {
  const byIri = new Map(index.injuryParameters.map((p) => [p.iri, p]));
  return Object.entries(state.params || {}).filter(([iri]) => byIri.has(iri)).map(([iri, filter]) => ({ param: byIri.get(iri), filter }));
}

/** Apply dimension filters ("and" across dimensions) and parameter filters. */
export function applyFilters(rows, state, index) {
  const dims = Object.entries(state.filters || {}).filter(([, v]) => v?.length);
  const passDims = rows.filter((r) => dims.every(([k, v]) => passesDimension(index, r.study, k, v)));
  const params = activeParameters(state, index);
  const excluded = params.map(({ param }) => ({ param, count: passDims.filter((r) => !(r.study.injuryParameters[param.iri] ?? []).length).length }));
  const out = passDims.filter((r) => params.every(({ param, filter }) => passesParameter(r.study.injuryParameters[param.iri], filter)));
  return { rows: out, excluded };
}

const join = (xs, empty) => (xs.length ? xs.join('; ') : empty);

/** Text of one cell, exactly as on screen and in the CSV. row = { study, kinds? }. */
export function cellText(key, row, index) {
  const s = row.study;
  const L = (iri) => labelOf(index, iri);
  const inferred = (field, values = field.values) => {
    if (!field || field.status === 'not classified' || !values.length) return NOT_CLASSIFIED;
    const text = values.map(L).join('; ');
    return field.status === 'conflicting' ? `${text} (${CONFLICTING})` : text;
  };
  switch (key) {
    case 'citation': return join(s.inTextCitation, NOT_RECORDED);
    case 'model': {
      const recorded = [...s.reportedModel.terms.map(L), ...s.reportedModel.text];
      const extra = s.models.filter((m) => !s.reportedModel.terms.includes(m)).map((m) => `inferred: ${L(m)}`);
      return join([...recorded, ...extra], NOT_RECORDED);
    }
    case 'skull': return inferred(s.skullIntegrity);
    case 'pattern': return inferred(s.damagePattern);
    case 'species': return join(s.species.map(L), NOT_RECORDED);
    case 'functions': return inferred(s.functionsMeasured, s.functionsMeasured.mostSpecific);
    case 'match': return join(row.kinds ?? [], '');
    default:
      if (key.startsWith('p:')) return join(s.injuryParameters[key.slice(2)] ?? [], NOT_RECORDED);
      throw new Error(`unknown column ${key}`);
  }
}

/** The table for a results address: { list, columns, rows: [{ study, kinds, cells }], excluded }. */
export function studyTable(state, data) {
  const { index } = data;
  const list = baseList(state, data);
  const { rows, excluded } = applyFilters(list.rows, state, index);
  const columns = [...COLUMNS, ...(list.search ? [MATCH_COLUMN] : []),
    ...activeParameters(state, index).map(({ param }) => ({ key: 'p:' + param.iri, header: param.label, param }))];
  return {
    list,
    columns,
    rows: rows.map((r) => ({ ...r, cells: Object.fromEntries(columns.map((c) => [c.key, cellText(c.key, r, index)])) })),
    excluded,
  };
}

/** CSV header and rows for a table (contracts/csv-export.md). */
export function tableCsv(table, data) {
  const { differences } = data;
  const before = ['Study ID', 'Study IRI'];
  const ids = ['PMID', 'DOI'];
  const shown = table.columns.map((c) => c.header);
  const header = [...before, shown[0], ...ids, ...shown.slice(1), 'HermiT difference'];
  const rows = table.rows.map((r) => {
    const s = r.study;
    const cells = table.columns.map((c) => r.cells[c.key]);
    const diff = differences?.affects(`studies.${s.id}`) ? 'yes' : '';
    return [s.id, s.iri, cells[0], join(s.pmid, NOT_RECORDED), join(s.doi, NOT_RECORDED), ...cells.slice(1), diff];
  });
  return { header, rows };
}
