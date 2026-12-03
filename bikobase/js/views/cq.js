/* Competency-question answers (T042): CQ1 grid, CQ2 lists, CQ3 grouped table, each with a CSV
 * export (contracts/csv-export.md) and "differs from HermiT" markers (FR-022). Every model, test
 * and term links to its studies (FR-005). Answers come from answerQueries (queries.js). */
import { esc, termLink, plural, inferredTags, inferredText, marker, differenceFor, NOT_CLASSIFIED } from './common.js';
import { localId, labelOf } from '../kb-index.js';
import { studyCountForTerm } from '../studies.js';

const modelById = (index) => new Map(index.models.map((m) => [m.iri, m]));
const studiesNote = (index, iri) => ` <span class="count-note">(${plural(studyCountForTerm(index, iri), 'study', 'studies')})</span>`;
const modelMarker = (differences, m, ...fields) => marker(differences, ...fields.map((f) => `models.${m.id}.${f}`));

function modelItem(data, iri, fields) {
  const { index, differences } = data;
  const m = modelById(index).get(iri);
  return `<li>${termLink(index, iri)}${studiesNote(index, iri)}${m ? modelMarker(differences, m, ...fields) : ''}</li>`;
}

function cq1(data) {
  const { index, answers, differences } = data;
  const a = answers.cq.cq1;
  const [rowsAxis, colsAxis] = a.axes;
  const head = (iri) => termLink(index, iri) + marker(differences, `queries.cq1.${localId(iri)}`);
  let html = `<div class="table-wrap"><table class="cq1-grid"><caption class="visually-hidden">Models by skull integrity (rows) and damage pattern (columns)</caption>`;
  html += `<thead><tr><td></td>${colsAxis.map((c) => `<th scope="col">${head(c)}</th>`).join('')}</tr></thead><tbody>`;
  for (const r of rowsAxis) {
    html += `<tr><th scope="row">${head(r)}</th>`;
    for (const c of colsAxis) {
      const models = a.cells[`${r}|${c}`];
      html += `<td>${models.length ? `<ul>${models.map((m) => modelItem(data, m, ['skull', 'pattern'])).join('')}</ul>` : '<span class="empty">none</span>'}</td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table></div>';
  const byIri = modelById(index);
  html += `<div class="cq-group" data-group="partial"><h4>Classified on one dimension only</h4>`;
  html += a.partial.length ? `<ul>${a.partial.map((iri) => {
    const m = byIri.get(iri);
    return `<li>${termLink(index, iri)}${studiesNote(index, iri)}: ${inferredTags(index, m.skullIntegrity, { link: true })} ${inferredTags(index, m.damagePattern, { link: true })}${modelMarker(differences, m, 'skull', 'pattern')}</li>`;
  }).join('')}</ul>` : '<p class="empty">none</p>';
  html += `</div><div class="cq-group" data-group="not-classified"><h4>Not classified</h4>`;
  html += `<p class="note">BIKO does not entail a skull integrity or a damage pattern for these models.</p>`;
  html += a.none.length ? `<ul>${a.none.map((iri) => modelItem(data, iri, ['skull', 'pattern'])).join('')}</ul>` : '<p class="empty">none</p>';
  return html + '</div>';
}

function steps(explanation) {
  return `<details class="why"><summary>Why</summary><ol>${explanation.steps.map((s) => `<li>${esc(s.text)}</li>`).join('')}</ol></details>`;
}

function cq2(data) {
  const { index, answers, differences } = data;
  const a = answers.cq.cq2;
  let html = '<div class="cq2-lists">';
  for (const f of a.functions) {
    const rows = a.lists[f];
    html += `<div class="cq-group"><h4>${termLink(index, f)} <span class="count-note">(${plural(rows.length, 'assessment')})</span>${marker(differences, `queries.cq2.${localId(f)}`)}</h4>`;
    html += rows.length ? `<ul class="assessments">${rows.map((r) => {
      const specific = r.specific.filter((x) => x !== f);
      return `<li>${termLink(index, r.test)}${studiesNote(index, r.test)}` +
        (specific.length ? `<span class="measures">measures ${specific.map((x) => termLink(index, x)).join(' and ')}</span>` : '') +
        steps(r.explanation) + '</li>';
    }).join('')}</ul>` : '<p class="empty">none</p>';
    html += '</div>';
  }
  return html + '</div>';
}

function cq3(data) {
  const { index, answers, differences } = data;
  const a = answers.cq.cq3;
  const byIri = modelById(index);
  let html = `<div class="table-wrap"><table class="cq3-table"><caption class="visually-hidden">Models by ${esc(a.columns.join(', '))}, grouped by identical combination</caption>`;
  html += `<thead><tr><th scope="col">Model</th>${a.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>`;
  const fields = ['skull', 'pattern', 'mechanism'];
  for (const g of a.groups) {
    html += `<tbody><tr class="group-row"><th scope="rowgroup" colspan="${a.columns.length + 1}">${esc(g.label)} <span class="count-note">(${plural(g.rows.length, 'model')})</span></th></tr>`;
    for (const r of g.rows) {
      const m = byIri.get(r.model);
      html += `<tr data-model="${esc(m.id)}"><th scope="row">${termLink(index, r.model)}${studiesNote(index, r.model)}</th>`;
      html += fields.map((f) => `<td>${inferredTags(index, r[f], { values: r[f].shown, link: true })}${marker(differences, `models.${m.id}.${f}`)}</td>`).join('');
      html += '</tr>';
    }
    html += '</tbody>';
  }
  return html + '</table></div>';
}

const RENDER = { cq1, cq2, cq3 };

/** The answer to one competency question, with its CSV button. */
export function renderAnswer(id, data) {
  return RENDER[id](data) +
    `<p class="answer-actions"><button type="button" class="button--secondary" data-csv="${esc(id)}">Download CSV</button></p>`;
}

/** Header and rows of a CQ answer for CSV, matching the screen (contracts/csv-export.md). */
export function answerCsv(id, data) {
  const { index, answers, differences } = data;
  const L = (iri) => labelOf(index, iri);
  const diff = (...paths) => (differenceFor(differences, ...paths) ? 'yes' : '');
  const a = answers.cq[id];
  const byIri = modelById(index);
  if (id === 'cq1') {
    const header = ['Skull integrity', 'Damage pattern', 'Model', 'Model IRI', 'Studies', 'HermiT difference'];
    const rows = [];
    const row = (skull, pattern, iri) => {
      const m = byIri.get(iri);
      rows.push([skull, pattern, L(iri), iri, studyCountForTerm(index, iri), diff(`models.${m.id}.skull`, `models.${m.id}.pattern`, 'queries.cq1')]);
    };
    for (const r of a.axes[0]) for (const c of a.axes[1]) for (const iri of a.cells[`${r}|${c}`]) row(L(r), L(c), iri);
    for (const iri of a.partial) { const m = byIri.get(iri); row(inferredText(index, m.skullIntegrity), inferredText(index, m.damagePattern), iri); }
    for (const iri of a.none) row(NOT_CLASSIFIED, NOT_CLASSIFIED, iri);
    return { header, rows };
  }
  if (id === 'cq2') {
    const header = ['Function', 'Assessment', 'Assessment IRI', 'Measures', 'Studies', 'HermiT difference'];
    const rows = [];
    for (const f of a.functions) {
      for (const r of a.lists[f]) {
        const specific = r.specific.filter((x) => x !== f);
        rows.push([L(f), L(r.test), r.test, (specific.length ? specific : [f]).map(L), studyCountForTerm(index, r.test), diff(`queries.cq2.${localId(f)}`)]);
      }
    }
    return { header, rows };
  }
  const header = ['Group', 'Model', 'Model IRI', ...a.columns, 'HermiT difference'];
  const rows = [];
  for (const g of a.groups) {
    for (const r of g.rows) {
      const m = byIri.get(r.model);
      rows.push([g.label, L(r.model), r.model, ...['skull', 'pattern', 'mechanism'].map((f) => inferredText(index, r[f], r[f].shown)),
        diff(...['skull', 'pattern', 'mechanism'].map((f) => `models.${m.id}.${f}`))]);
    }
  }
  return { header, rows };
}
