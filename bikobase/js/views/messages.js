/* Status and message views (pure functions returning HTML strings). */

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STAGES = {
  'loading-data': 'Loading data',
  classifying: 'Classifying with the BIKO ontology',
};

/** Progress while the worker loads and classifies. */
export function loading(stage, file) {
  const what = STAGES[stage] ?? 'Starting';
  return `<div class="status" role="status"><span class="spinner" aria-hidden="true"></span>` +
    `<p>${esc(what)}${file ? ` <span class="file">${esc(file)}</span>` : ''}…</p></div>`;
}

/** Loading failed: name the file and the reason (spec edge case "Data fails to load"). */
export function loadError(file, reason) {
  return `<div class="message message--error" role="alert"><h2>BIKObase could not load its data</h2>` +
    `<p>${file ? `The file <code>${esc(file)}</code> ${esc(reason)}.` : esc(reason)}</p>` +
    `<p>Please try again later, or report the problem on the Contact page.</p></div>`;
}

/** No results for a search or filter combination. */
export function emptyResults(clearHref) {
  return `<div class="message" role="status"><p>No studies match this search and these filters.</p>` +
    (clearHref ? `<p><a href="${esc(clearHref)}">Clear all filters</a></p>` : '') + `</div>`;
}

/** Parts of a shared address that are no longer in the data. */
export function staleAddress(names) {
  if (!names.length) return '';
  return `<div class="message message--warning" role="status"><p>This link mentions ` +
    `${names.length === 1 ? 'an item' : 'items'} that ${names.length === 1 ? 'is' : 'are'} not in the current data: ` +
    names.map((n) => `<code>${esc(n)}</code>`).join(', ') + `. Everything else in the link has been applied.</p></div>`;
}
