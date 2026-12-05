/* BIKObase application: starts the worker, shows progress and errors, and routes between views.
 * Views register themselves with registerView(name, render); render(ctx) returns HTML.
 * Every view's state is in the address (contracts/url-state.md). */
import { parseState, serializeState, findStale } from './state.js';
import { createKnownDifferences } from './known-differences.js';
import * as msg from './views/messages.js';
import { renderHome, afterHome } from './views/home.js';
import { renderResults, afterResults } from './views/results.js';

const views = new Map();
/** Register a view renderer: render({ state, data, navigate }) -> HTML string. */
export function registerView(name, render, afterRender) { views.set(name, { render, afterRender }); }

const $ = (sel) => document.querySelector(sel);
let data = null; // { index, answers, knownDifferences, definitions }

export function announce(text) { const el = $('#announce'); if (el) { el.textContent = ''; el.textContent = text; } }

/** Go to a state: update the address and render. */
export function navigate(state, { replace = false } = {}) {
  const url = location.pathname + serializeState(state);
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  render();
}

function render() {
  if (!data) return;
  const state = parseState(location.search);
  const stale = findStale(state, data.index);
  $('#status').innerHTML = msg.staleAddress(stale);
  const view = views.get(state.view);
  const target = $('#view');
  target.innerHTML = view ? view.render({ state, data, navigate }) : '';
  if (view?.afterRender) view.afterRender({ state, data, navigate, root: target });
  const h1 = target.querySelector('h1');
  document.title = state.view === 'home' || !h1 ? 'BIKObase: Brain Injury Knowledge Ontology knowledgebase' : `${h1.textContent} · BIKObase`;
}

registerView('home', renderHome, afterHome);
registerView('results', renderResults, afterResults);

// Same-page links (?…) are handled without reloading the data.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  const url = new URL(a.getAttribute('href'), location.href);
  if (url.origin !== location.origin || url.pathname.replace(/index\.html$/, '') !== location.pathname.replace(/index\.html$/, '')) return;
  e.preventDefault();
  history.pushState(null, '', location.pathname + url.search);
  render();
  $('#main')?.focus();
});
window.addEventListener('popstate', render);

function start() {
  $('#status').innerHTML = msg.loading('loading-data');
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') { $('#status').innerHTML = msg.loading(m.stage, m.file); return; }
    if (m.type === 'error') { $('#status').innerHTML = msg.loadError(m.file, m.reason); announce('BIKObase could not load its data.'); worker.terminate(); return; }
    if (m.type === 'ready') {
      data = { ...m, differences: createKnownDifferences(m.knownDifferences) };
      worker.terminate();
      $('#status').innerHTML = '';
      announce(`BIKObase is ready: ${m.index.studies.length} studies.`);
      render();
    }
  };
  worker.onerror = (e) => { $('#status').innerHTML = msg.loadError(null, e.message || 'The data could not be processed.'); };
  worker.postMessage({ type: 'load', base: location.href });
}

if (typeof document !== 'undefined') start();
