/* Home view (T041, FR-001): only the search bar, the use-case cards (with counts) and CQ1–CQ3 as
 * disclosure buttons. ?cq=n expands question n (contracts/url-state.md). */
import { esc, plural, marker } from './common.js';
import { renderAnswer, answerCsv } from './cq.js';
import { toCsv, csvFileName, downloadCsv } from '../csv.js';

function search() {
  return `<section class="home-search" data-part="search" aria-label="Search">
  <form class="search-form" role="search" action="" method="get">
    <input type="hidden" name="view" value="results">
    <label for="home-q" class="visually-hidden">Search ontology terms and studies</label>
    <input id="home-q" name="q" type="search" required autocomplete="off" placeholder="Search terms, models, assessments, PMIDs…">
    <button type="submit">Search</button>
  </form>
</section>`;
}

function useCases({ definitions, answers, differences }) {
  const card = (id, title, description, body) => `<li class="card uc-card" data-uc="${esc(id)}">
    <a class="card-link" href="${esc(id === definitions.uc2.id ? `?view=results&uc=${id}&refine=1` : `?view=results&uc=${id}`)}">
      <h3>${esc(title)}</h3><p>${esc(description)}</p>${body}
    </a>${marker(differences, `queries.${id}`)}
  </li>`;
  const cards = definitions.useCases.map((uc) => {
    const n = answers.useCases[uc.id].count;
    return card(uc.id, uc.title, uc.description, `<p class="uc-count"><span class="count">${n}</span> ${n === 1 ? 'study' : 'studies'}</p>`);
  });
  const u2 = answers.useCases[definitions.uc2.id];
  cards.push(card(definitions.uc2.id, definitions.uc2.title, definitions.uc2.description,
    `<p class="uc-count"><span class="count">${u2.count}</span> ${u2.count === 1 ? 'study' : 'studies'} · ` +
    `${u2.parametersRecorded} of ${u2.parametersDefined} injury parameters recorded</p>`));
  return `<section class="home-uc" data-part="use-cases" aria-labelledby="uc-heading">
  <h2 id="uc-heading">Use cases</h2>
  <ul class="cards">${cards.join('')}</ul>
</section>`;
}

function questions(state, data) {
  const items = data.definitions.competencyQuestions.map((q, k) => {
    const n = k + 1;
    const open = state.cq === n;
    const panel = `${q.id}-answer`;
    return `<li class="cq">
    <h3><button type="button" class="cq-toggle" data-cq="${n}" aria-expanded="${open}" aria-controls="${panel}"><span class="cq-id">CQ${n}</span> ${esc(q.question)}</button></h3>
    <div id="${panel}" class="${open ? 'cq-answer ' : ''}cq-panel"${open ? '' : ' hidden'}>${open ? renderAnswer(q.id, data) : ''}</div>
  </li>`;
  });
  return `<section class="home-cq" data-part="questions" aria-labelledby="cq-heading">
  <h2 id="cq-heading">Competency questions</h2>
  <p class="note">Each answer is derived by reasoning over the BIKO-TBI ontology in your browser. Select a model, test or term to see its studies.</p>
  <ol class="cq-list">${items.join('')}</ol>
</section>`;
}

export function renderHome({ state, data }) {
  return `<h1 class="visually-hidden">BIKObase</h1>${search()}${useCases(data)}${questions(state, data)}`;
}

/** Wire the search form, CQ toggles and CSV buttons after the home view is in the page. */
export function afterHome({ state, data, navigate, root }) {
  root.querySelector('.search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q')?.toString().trim();
    if (q) navigate({ view: 'results', q, filters: {}, params: {} });
  });
  for (const b of root.querySelectorAll('.cq-toggle')) {
    b.addEventListener('click', () => {
      const n = Number(b.dataset.cq);
      navigate({ view: 'home', cq: state.cq === n ? undefined : n });
      document.querySelector(`.cq-toggle[data-cq="${n}"]`)?.focus();
    });
  }
  for (const b of root.querySelectorAll('[data-csv]')) {
    b.addEventListener('click', () => {
      const { header, rows } = answerCsv(b.dataset.csv, data);
      downloadCsv(csvFileName(b.dataset.csv, data.index.release.bikoVersion), toCsv(header, rows));
    });
  }
}
