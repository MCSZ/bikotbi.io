/* Results view (T043, T053–T058): search results with matched terms and match kinds, use-case and
 * term study lists, Refine filters (hidden until Refine, FR-011) including UC2 injury parameters
 * (FR-008), CSV export of exactly what is shown (FR-012), the shareable address, and the study
 * panel (FR-013). The table's rows and cell text come from table.js. */
import { esc, termLink, termHref, plural, inferredTags, marker, NOT_RECORDED, NOT_CLASSIFIED, NOT_YET_RECORDED } from './common.js';
import { labelOf, localId } from '../kb-index.js';
import { serializeState, termParam, termFromParam, FILTER_KEYS } from '../state.js';
import { studyTable, baseList, tableCsv, passesDimension, DIMENSION_VALUES, NC } from '../table.js';
import { emptyResults } from './messages.js';
import { renderStudyPanel } from './study.js';
import { toCsv, csvFileName, downloadCsv } from '../csv.js';

export { baseList as studyList };
export const STUDY_COLUMNS = Object.freeze(['Citation', 'Model', 'Skull integrity', 'Damage pattern', 'Species', 'Functions measured']);

const PLAIN = new Set(['skull', 'pattern', 'strain']);
const LABELS = { skull: 'Skull integrity', pattern: 'Damage pattern', model: 'Model', test: 'Assessment', fn: 'Function measured', species: 'Species', strain: 'Strain', sex: 'Sex' };
const ORDER = ['skull', 'pattern', 'model', 'test', 'fn', 'species', 'strain', 'sex'];

const href = (state) => serializeState(state);
const withoutFilters = (state) => ({ ...state, filters: Object.fromEntries(FILTER_KEYS.map((k) => [k, []])), params: {}, study: undefined });
const hasFilters = (state) => FILTER_KEYS.some((k) => state.filters?.[k]?.length) || Object.keys(state.params || {}).length > 0;

// ---------------------------------------------------------------- cells (HTML, same text as table.js)

function modelCell(index, s) {
  const recorded = [...s.reportedModel.terms.map((t) => termLink(index, t)), ...s.reportedModel.text.map(esc)];
  const inferred = s.models.filter((m) => !s.reportedModel.terms.includes(m)).map((m) => `<span class="kind">inferred:</span> ${termLink(index, m)}`);
  const parts = [...recorded, ...inferred];
  return parts.length ? parts.join('; ') : `<span class="none">${NOT_RECORDED}</span>`;
}

function rowHtml(index, r, columns, state, differences) {
  const s = r.study;
  const open = href({ ...state, study: s.iri });
  const citation = s.inTextCitation.length ? esc(s.inTextCitation.join('; ')) : NOT_RECORDED;
  const cells = columns.map((c) => {
    switch (c.key) {
      case 'citation': return `<td><a class="open-study" href="${esc(open)}">${citation}</a><span class="study-id">${esc(s.id)}</span></td>`;
      case 'model': return `<td>${modelCell(index, s)}</td>`;
      case 'skull': return `<td>${inferredTags(index, s.skullIntegrity, { link: true })}${marker(differences, `studies.${s.id}.skull`)}</td>`;
      case 'pattern': return `<td>${inferredTags(index, s.damagePattern, { link: true })}${marker(differences, `studies.${s.id}.pattern`)}</td>`;
      case 'species': return `<td>${s.species.length ? s.species.map((x) => termLink(index, x)).join('; ') : `<span class="none">${NOT_RECORDED}</span>`}</td>`;
      case 'functions': return `<td>${s.functionsMeasured.mostSpecific.length ? s.functionsMeasured.mostSpecific.map((f) => termLink(index, f)).join('; ') : `<span class="tag tag--none">${NOT_CLASSIFIED}</span>`}${marker(differences, `studies.${s.id}.functions`)}</td>`;
      case 'match': return `<td>${(r.kinds ?? []).map((k) => `<span class="tag tag--match">${esc(k)}</span>`).join(' ')}</td>`;
      default: return `<td>${esc(r.cells[c.key])}</td>`;
    }
  });
  return `<tr data-study="${esc(s.id)}">${cells.join('')}</tr>`;
}

// ---------------------------------------------------------------- Refine panel

function optionLabel(index, key, v) {
  if (key === 'skull' || key === 'pattern') return v === NC ? NOT_CLASSIFIED : labelOf(index, DIMENSION_VALUES[key][v]);
  if (key === 'strain') return v;
  return labelOf(index, v);
}

function dimensionOptions(index, key, baseRows) {
  const values = key === 'skull' || key === 'pattern' ? [...Object.keys(DIMENSION_VALUES[key]), NC] : index.facets[key];
  return values.map((v) => ({ value: v, count: baseRows.filter((r) => passesDimension(index, r.study, key, [v])).length }));
}

function refinePanel(state, data, list) {
  const { index } = data;
  let html = `<div id="refine-panel" class="refine-panel"><form id="refine-form" class="refine-form" action="" method="get">`;
  html += `<p class="note">Values combine with "or" within a group and with "and" across groups. Counts are studies in this list.</p><div class="refine-groups">`;
  for (const key of ORDER) {
    const selected = state.filters?.[key] ?? [];
    const opts = dimensionOptions(index, key, list.rows).filter((o) => o.count > 0 || selected.includes(o.value));
    if (!opts.length) continue;
    html += `<fieldset class="refine-group"><legend>${LABELS[key]}</legend><div class="options">`;
    for (const o of opts) {
      const value = PLAIN.has(key) ? o.value : termParam(o.value);
      const id = `f-${key}-${value}`.replace(/[^A-Za-z0-9_-]/g, '_');
      html += `<div class="option"><input type="checkbox" name="${key}" value="${esc(value)}" id="${esc(id)}"${selected.includes(o.value) ? ' checked' : ''}>` +
        `<label for="${esc(id)}">${esc(optionLabel(index, key, o.value))} <span class="count-note">(${o.count})</span></label></div>`;
    }
    html += '</div></fieldset>';
  }
  html += '</div>';

  // injury parameters (UC2, research R15)
  const recorded = index.injuryParameters.filter((p) => p.status === 'recorded');
  const notYet = index.injuryParameters.filter((p) => p.status !== 'recorded');
  html += `<fieldset class="refine-group refine-params"><legend>Injury parameters</legend>` +
    `<p class="note">Compared with the values exactly as recorded (no unit conversion). Studies with no recorded value are excluded and counted as "${NOT_RECORDED}". Counts are injuries with a value.</p><div class="params">`;
  for (const p of recorded) {
    const f = state.params?.[p.iri] ?? {};
    const id = `p-${p.id}`.replace(/[^A-Za-z0-9_-]/g, '_');
    if (p.valueKind === 'number') {
      html += `<div class="param"><span class="param-label" id="${id}-label">${esc(p.label)} <span class="count-note">(${p.recordedCount})</span></span>` +
        `<label class="visually-hidden" for="${id}-min">${esc(p.label)} minimum</label><input type="number" step="any" inputmode="decimal" id="${id}-min" name="p.${esc(p.id)}.min" value="${esc(f.min ?? '')}" placeholder="min ${esc(p.min)}">` +
        `<span aria-hidden="true">–</span>` +
        `<label class="visually-hidden" for="${id}-max">${esc(p.label)} maximum</label><input type="number" step="any" inputmode="decimal" id="${id}-max" name="p.${esc(p.id)}.max" value="${esc(f.max ?? '')}" placeholder="max ${esc(p.max)}"></div>`;
    } else {
      html += `<div class="param"><label class="param-label" for="${id}">${esc(p.label)} <span class="count-note">(${p.recordedCount})</span></label>` +
        `<select id="${id}" name="p.${esc(p.id)}"><option value="">any</option>${p.values.map((v) => `<option value="${esc(v)}"${f.value === v ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></div>`;
    }
  }
  html += '</div>';
  if (notYet.length) {
    html += `<div class="not-yet" data-part="not-yet-recorded"><p>Defined in BIKO but ${NOT_YET_RECORDED}:</p><ul>${notYet.map((p) => `<li>${esc(p.label)}</li>`).join('')}</ul></div>`;
  }
  html += '</fieldset>';
  html += `<div class="refine-actions"><button type="submit">Apply</button> <a href="${esc(href(withoutFilters(state)))}">Clear all filters</a></div>`;
  return html + '</form></div>';
}

function activeSummary(state, data) {
  const { index } = data;
  const parts = [];
  for (const key of ORDER) {
    const vs = state.filters?.[key] ?? [];
    if (vs.length) parts.push(`${LABELS[key]}: ${vs.map((v) => optionLabel(index, key, v)).join(' or ')}`);
  }
  for (const p of index.injuryParameters) {
    const f = state.params?.[p.iri];
    if (!f) continue;
    parts.push('value' in f ? `${p.label} = ${f.value}` : `${p.label} ${f.min || '…'}–${f.max || '…'}`);
  }
  if (!parts.length) return '';
  return `<p class="active-filters"><strong>Filters:</strong> ${parts.map(esc).join('; ')} · <a href="${esc(href(withoutFilters(state)))}">Clear all filters</a></p>`;
}

// ---------------------------------------------------------------- page

function matchedTerms(index, result) {
  if (!result.terms.length) return `<p class="note" data-part="matched-terms">No ontology term matches these words; the studies below match them as text.</p>`;
  const withStudies = result.terms.filter((t) => t.studyCount > 0);
  const without = result.terms.filter((t) => !t.studyCount);
  const item = (t) => {
    const how = t.matched.map((m) => (m.on === 'label' ? 'label' : `${m.on} "${m.text}"`));
    return `<li>${termLink(index, t.iri)} <span class="count-note">(${plural(t.studyCount, 'study', 'studies')}; matched on ${esc([...new Set(how)].join(', '))})</span></li>`;
  };
  let html = `<section class="matched-terms" data-part="matched-terms" aria-labelledby="mt-heading"><h2 id="mt-heading">Matching ontology terms</h2>`;
  html += withStudies.length ? `<ul>${withStudies.map(item).join('')}</ul>` : '<p class="note">None of the matching terms has studies in BIKObase.</p>';
  if (without.length) html += `<details><summary>${plural(without.length, 'more matching term')} with no studies</summary><ul>${without.map(item).join('')}</ul></details>`;
  return html + '</section>';
}

export function renderResults({ state, data }) {
  const { index, differences } = data;
  const table = studyTable(state, data);
  const { list } = table;
  let html = `<p class="back"><a href="./">← Home</a></p>`;
  html += `<form class="search-form search-form--results" role="search" action="" method="get"><input type="hidden" name="view" value="results">` +
    `<label for="results-q" class="visually-hidden">Search ontology terms and studies</label>` +
    `<input id="results-q" name="q" type="search" required autocomplete="off" value="${esc(state.q ?? '')}" placeholder="Search terms, models, assessments, PMIDs…"><button type="submit">Search</button></form>`;
  html += `<h1>${esc(list.title)}</h1>`;
  if (list.description) html += `<p class="lead">${esc(list.description)}</p>`;
  if (list.term) html += `<p class="term-iri">Term: <code>${esc(list.term)}</code> (${esc(localId(list.term))})</p>`;
  if (list.search) html += matchedTerms(index, list.search);

  const refineOpen = Boolean(state.refine);
  html += `<div class="results-bar"><a class="button button--secondary refine-toggle" href="${esc(href({ ...state, refine: !refineOpen || undefined, study: undefined }))}" aria-expanded="${refineOpen}" aria-controls="refine-panel">${refineOpen ? 'Hide filters' : 'Refine'}</a>` +
    `<p class="result-count" role="status"><strong>${plural(table.rows.length, 'study', 'studies')}</strong>${list.rows.length !== table.rows.length ? ` of ${list.rows.length}` : ''}</p></div>`;
  html += activeSummary(state, data);
  if (refineOpen) html += refinePanel(state, data, list);
  for (const x of table.excluded) if (x.count) html += `<p class="excluded">${plural(x.count, 'study', 'studies')} excluded: ${esc(x.param.label)} ${NOT_RECORDED}</p>`;

  if (!table.rows.length) {
    html += hasFilters(state) ? emptyResults(href(withoutFilters(state))) : `<div class="message" role="status"><p>No studies match.</p></div>`;
  } else {
    html += `<div class="export"><button type="button" class="button--secondary" data-csv="results">Download CSV</button>` +
      `<label class="share"><span>Address of this view</span><input id="share-url" type="text" readonly value=""></label>` +
      `<button type="button" class="button--secondary" data-copy="share-url">Copy address</button></div>`;
    html += `<div class="table-wrap"><table class="studies"><caption class="visually-hidden">${esc(list.title)}</caption><thead><tr>` +
      table.columns.map((c) => `<th scope="col">${esc(c.header)}</th>`).join('') + '</tr></thead><tbody>' +
      table.rows.map((r) => rowHtml(index, r, table.columns, state, differences)).join('') + '</tbody></table></div>';
  }
  const study = state.study && index.studies.find((s) => s.iri === state.study);
  if (study) html += renderStudyPanel(study, data, href({ ...state, study: undefined }));
  return html;
}

// ---------------------------------------------------------------- behaviour (browser)

function readForm(form, state) {
  const fd = new FormData(form);
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, fd.getAll(k).map(String).map((v) => (PLAIN.has(k) ? v : termFromParam(v)))]));
  const params = {};
  const ranges = {};
  for (const [k, v] of fd) {
    const m = /^p\.(.+?)(?:\.(min|max))?$/.exec(k);
    if (!m || String(v).trim() === '') continue;
    const iri = termFromParam(m[1]);
    if (m[2]) (ranges[iri] ??= { min: '', max: '' })[m[2]] = String(v).trim();
    else params[iri] = { value: String(v) };
  }
  Object.assign(params, ranges);
  return { ...state, filters, params, study: undefined };
}

/** Wire search, Refine, CSV, the shareable address and the study panel. */
export function afterResults({ state, data, navigate, root }) {
  root.querySelector('.search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q')?.toString().trim();
    if (q) navigate({ view: 'results', q, filters: {}, params: {} });
  });
  const form = root.querySelector('#refine-form');
  if (form) {
    const apply = (focusName, focusValue) => {
      navigate(readForm(form, state), { replace: true });
      const sel = focusValue !== undefined ? `[name="${CSS.escape(focusName)}"][value="${CSS.escape(focusValue)}"]` : `[name="${CSS.escape(focusName)}"]`;
      document.querySelector(`#refine-form ${sel}`)?.focus();
    };
    form.addEventListener('change', (e) => { if (e.target.type !== 'number') apply(e.target.name, e.target.type === 'checkbox' ? e.target.value : undefined); });
    form.addEventListener('change', (e) => { if (e.target.type === 'number') apply(e.target.name); });
    form.addEventListener('submit', (e) => { e.preventDefault(); apply('refine-submit'); });
  }
  const share = root.querySelector('#share-url');
  if (share) share.value = location.href;
  root.querySelector('[data-copy]')?.addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.currentTarget.textContent = 'Copied'; } catch { share?.select(); }
  });
  root.querySelector('[data-csv="results"]')?.addEventListener('click', () => {
    const t = studyTable(state, data);
    const { header, rows } = tableCsv(t, data);
    downloadCsv(csvFileName('results', data.index.release.bikoVersion), toCsv(header, rows));
  });
  const panel = root.querySelector('.study-panel');
  if (panel) {
    const id = panel.dataset.studyPanel;
    const close = (e) => {
      e?.preventDefault();
      navigate({ ...state, study: undefined });
      document.querySelector(`tr[data-study="${CSS.escape(id)}"] .open-study`)?.focus();
    };
    panel.querySelector('.panel-close').addEventListener('click', close);
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(e); });
    panel.focus();
  }
}

export { termHref };
