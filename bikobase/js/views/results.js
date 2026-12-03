/* Results view, basic study list (T043, FR-010) for ?view=results&uc=… and ?view=results&term=….
 * Search (q=), Refine filters, CSV and the study panel are added with User Story 2. */
import { esc, termLink, plural, inferredTags, NOT_RECORDED, NOT_CLASSIFIED } from './common.js';
import { labelOf, localId } from '../kb-index.js';
import { studiesForTerm } from '../studies.js';

export const STUDY_COLUMNS = Object.freeze(['Citation', 'Model', 'Skull integrity', 'Damage pattern', 'Species', 'Functions measured']);

/** Which studies the state asks for: { title, description, rows: [{ study, kinds? }], pending? }. */
export function studyList(state, data) {
  const { index, answers } = data;
  const byIri = new Map(index.studies.map((s) => [s.iri, s]));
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
  if (state.q !== undefined) {
    return { title: 'Search', description: '', pending: true, rows: [] };
  }
  if (state.uc || state.term) return { title: 'Studies', description: '', rows: [] }; // stale: message shown above
  return { title: 'All studies', description: 'Every study in BIKObase.', rows: index.studies.map((study) => ({ study })) };
}

function model(index, s) {
  const recorded = [...s.reportedModel.terms.map((t) => termLink(index, t)), ...s.reportedModel.text.map(esc)];
  const inferred = s.models.filter((m) => !s.reportedModel.terms.includes(m)).map((m) => termLink(index, m));
  if (!recorded.length && !inferred.length) return `<span class="none">${NOT_RECORDED}</span>`;
  return [
    recorded.length ? recorded.join('; ') : `<span class="none">${NOT_RECORDED}</span>`,
    inferred.length ? `<span class="inferred-values"><span class="kind">inferred:</span> ${inferred.join('; ')}</span>` : '',
  ].filter(Boolean).join('<br>');
}

function row(index, s) {
  const citation = s.inTextCitation.length ? esc(s.inTextCitation.join('; ')) : `<span class="none">${NOT_RECORDED}</span>`;
  const species = s.species.length ? s.species.map((x) => termLink(index, x)).join('; ') : `<span class="none">${NOT_RECORDED}</span>`;
  const fns = s.functionsMeasured.mostSpecific.length
    ? s.functionsMeasured.mostSpecific.map((f) => termLink(index, f)).join('; ')
    : `<span class="tag tag--none">${NOT_CLASSIFIED}</span>`;
  return `<tr data-study="${esc(s.id)}">` +
    `<td>${citation}<span class="study-id">${esc(s.id)}</span></td>` +
    `<td>${model(index, s)}</td>` +
    `<td>${inferredTags(index, s.skullIntegrity, { link: true })}</td>` +
    `<td>${inferredTags(index, s.damagePattern, { link: true })}</td>` +
    `<td>${species}</td>` +
    `<td>${fns}</td></tr>`;
}

export function renderResults({ state, data }) {
  const { index } = data;
  const list = studyList(state, data);
  let html = `<p class="back"><a href="./">← Home</a></p><h1>${esc(list.title)}</h1>`;
  if (list.description) html += `<p class="lead">${esc(list.description)}</p>`;
  if (list.term) html += `<p class="term-iri">Term: <code>${esc(list.term)}</code> (${esc(localId(list.term))})</p>`;
  if (list.pending) {
    return html + `<div class="message" role="status"><p>Search for <strong>${esc(state.q)}</strong>: search arrives with the next part of this release (User Story 2).</p></div>`;
  }
  html += `<p class="result-count" role="status"><strong>${plural(list.rows.length, 'study', 'studies')}</strong></p>`;
  if (!list.rows.length) return html;
  html += `<div class="table-wrap"><table class="studies"><caption class="visually-hidden">${esc(list.title)}</caption><thead><tr>` +
    STUDY_COLUMNS.map((c) => `<th scope="col">${c}</th>`).join('') + '</tr></thead><tbody>' +
    list.rows.map((r) => row(index, r.study)).join('') + '</tbody></table></div>';
  return html;
}
