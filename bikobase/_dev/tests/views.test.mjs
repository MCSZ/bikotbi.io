// View tests. Views are pure functions returning HTML strings, so they run in Node without a DOM.
// Expected answers are never written here: they come from the pipeline (already checked against
// HermiT in queries.test.mjs) or from snapshot/expected-hermit.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshotPipeline, loadExpectedHermit, importSite } from './helpers.mjs';

const { definitions, index, answers } = await buildSnapshotPipeline();
const hermit = await loadExpectedHermit();
const { parseState } = await importSite('state.js');
const { createKnownDifferences } = await importSite('known-differences.js');
const { localId, NOT_CLASSIFIED } = await importSite('kb-index.js');
const { renderHome } = await importSite('views/home.js');
const { renderAnswer, answerCsv } = await importSite('views/cq.js');
const { renderResults, studyList } = await importSite('views/results.js');
const { studiesForTerm } = await importSite('studies.js');
const { toCsv, csvFileName } = await importSite('csv.js');

const B = 'https://www.bikotbi.org/ontology/';
const dataWith = (entries = []) => ({ index, answers, definitions, differences: createKnownDifferences(entries) });
const data = dataWith();
const home = (search = '') => renderHome({ state: parseState(search), data });
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => unesc(m[1]));
const termLinks = (html) => hrefs(html).filter((h) => h.startsWith('?view=results&term=')).map((h) => decodeURIComponent(h.slice('?view=results&term='.length)));
const toIri = (id) => (/^[A-Za-z][A-Za-z0-9_]*$/.test(id) ? B + id : id);

// ---------------------------------------------------------------- US1: home (T039)

test('home shows only the search bar, the use-case cards and CQ1–CQ3 (FR-001)', () => {
  const html = home();
  const parts = [...html.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(parts, ['search', 'use-cases', 'questions']);
  assert.match(html, /<form[^>]*role="search"/);
  assert.match(html, /<input[^>]*name="q"/);
  assert.match(html, /<input type="hidden" name="view" value="results">/);
});

test('use-case cards: titles from definitions.json, counts from the results, links to the study list', () => {
  const html = home();
  for (const uc of definitions.useCases) {
    assert.ok(html.includes(uc.title), `${uc.id} title`);
    assert.ok(hrefs(html).includes(`?view=results&uc=${uc.id}`), `${uc.id} link`);
    assert.match(html, new RegExp(`data-uc="${uc.id}"[\\s\\S]*?<span class="count">${answers.useCases[uc.id].count}</span>`));
  }
});

test('the UC2 card opens the results with Refine open and shows recorded / defined parameters (FR-008)', () => {
  const html = home();
  const u2 = answers.useCases.uc2;
  assert.ok(hrefs(html).includes('?view=results&uc=uc2&refine=1'));
  assert.ok(html.includes(definitions.uc2.title));
  assert.match(html, new RegExp(`${u2.parametersRecorded} of ${u2.parametersDefined} injury parameters`));
});

test('CQs render collapsed as disclosure buttons; ?cq=n expands only that one', () => {
  const closed = home();
  for (const q of definitions.competencyQuestions) assert.ok(closed.includes(q.question), `${q.id} question text`);
  const buttons = (html) => [...html.matchAll(/<button[^>]*data-cq="(\d)"[^>]*aria-expanded="(true|false)"[^>]*aria-controls="([^"]+)"/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(buttons(closed).map(([n, e]) => [n, e]), [['1', 'false'], ['2', 'false'], ['3', 'false']]);
  assert.doesNotMatch(closed, /class="cq-answer/);
  for (const n of [1, 2, 3]) {
    const open = home(`?cq=${n}`);
    assert.deepEqual(buttons(open).map(([k, e]) => [k, e]), [1, 2, 3].map((k) => [String(k), String(k === n)]));
    const [, , controls] = buttons(open)[n - 1];
    assert.match(open, new RegExp(`id="${controls}"[^>]*class="cq-answer`));
  }
});

// ---------------------------------------------------------------- US1: CQ answers (T039)

test('every model, test or term in an answer links to its studies (FR-005)', () => {
  for (const q of definitions.competencyQuestions) {
    const html = renderAnswer(q.id, data);
    const links = termLinks(html);
    assert.ok(links.length > 0, `${q.id} has links`);
    for (const id of links) assert.ok(index.terms[toIri(id)], `${q.id}: ${id} is a term in the data`);
    if (q.kind !== 'assessment-lists') {
      for (const m of index.models) assert.ok(links.includes(localId(m.iri)), `${q.id} links model ${m.label}`);
    } else {
      for (const rows of Object.values(answers.cq[q.id].lists)) for (const r of rows) assert.ok(links.includes(localId(r.test)), `${q.id} links ${r.test}`);
    }
  }
});

test('CQ1 shows the "one dimension only" and "not classified" groups, never hiding them', () => {
  const html = renderAnswer('cq1', data);
  const { none, partial } = answers.cq.cq1;
  assert.ok(none.length > 0 && partial.length > 0, 'the snapshot has both groups');
  const section = (name) => html.split(`data-group="${name}"`)[1]?.split('data-group=')[0] ?? '';
  for (const m of none) assert.ok(termLinks(section('not-classified')).includes(localId(m)), `${m} under not classified`);
  for (const m of partial) assert.ok(termLinks(section('partial')).includes(localId(m)), `${m} under one dimension only`);
  assert.match(html, /Not classified/);
});

test('CQ3 table: one row per model, group header rows naming the combination, "not classified" cells', () => {
  const html = renderAnswer('cq3', data);
  for (const g of answers.cq.cq3.groups) assert.ok(unesc(html).includes(g.label), `group label ${g.label}`);
  const bodyRows = [...html.matchAll(/<tr data-model="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...bodyRows].sort(), index.models.map((m) => m.id).sort());
  assert.ok(html.includes(NOT_CLASSIFIED));
  assert.doesNotMatch(html, /score|rank|similarity/i);
});

test('CQ2 lists each assessment with the function it measures and a "why" explanation', () => {
  const html = renderAnswer('cq2', data);
  for (const [f, rows] of Object.entries(answers.cq.cq2.lists)) {
    assert.ok(html.includes(index.labels[f]), 'function heading');
    for (const r of rows) for (const s of r.explanation.steps) assert.ok(unesc(html).includes(s.text), `explanation step "${s.text}"`);
  }
});

test('known differences: listed values carry the "differs from HermiT" marker; nothing else does', () => {
  for (const q of definitions.competencyQuestions) assert.doesNotMatch(renderAnswer(q.id, data), /hermit-diff/, `${q.id} without entries`);
  assert.doesNotMatch(home(), /hermit-diff/);
  const m = index.models.find((x) => x.skullIntegrity.values.length);
  const fn = Object.keys(answers.cq.cq2.lists)[0];
  const marked = dataWith([
    { path: `models.${m.id}.skull`, site: [], hermit: [], reason: 'test entry' },
    { path: `queries.cq2.${localId(fn)}`, site: [], hermit: [], reason: 'test entry' },
    { path: 'queries.uc1', site: [], hermit: [], reason: 'test entry' },
  ]);
  const markers = (html) => [...html.matchAll(/<a class="hermit-diff" href="([^"]+)"[^>]*>/g)].map((x) => unesc(x[1]));
  assert.deepEqual(markers(renderAnswer('cq1', marked)).filter((h) => h === '?view=about#difference-1').length > 0, true, 'CQ1 marks the model');
  assert.ok(markers(renderAnswer('cq3', marked)).includes('?view=about#difference-1'), 'CQ3 marks the model');
  assert.ok(markers(renderAnswer('cq2', marked)).includes('?view=about#difference-2'), 'CQ2 marks the list');
  assert.ok(markers(renderHome({ state: parseState(''), data: marked })).includes('?view=about#difference-3'), 'UC1 card is marked');
});

test('each CQ answer has a CSV export with the same rows and wording as on screen', () => {
  for (const q of definitions.competencyQuestions) {
    const html = renderAnswer(q.id, data);
    assert.match(html, new RegExp(`<button[^>]*data-csv="${q.id}"`));
    const { header, rows } = answerCsv(q.id, data);
    assert.equal(header.at(-1), 'HermiT difference');
    const expectedRows = q.kind === 'assessment-lists'
      ? Object.values(answers.cq[q.id].lists).reduce((n, r) => n + r.length, 0)
      : q.kind === 'feature-table' ? index.models.length
        : Object.values(answers.cq.cq1.cells).reduce((n, c) => n + c.length, 0) + answers.cq.cq1.partial.length + answers.cq.cq1.none.length;
    assert.equal(rows.length, expectedRows, `${q.id} CSV rows`);
    for (const r of rows) assert.equal(r.length, header.length);
  }
  const cq3 = answerCsv('cq3', data);
  assert.ok(cq3.rows.some((r) => r.includes(NOT_CLASSIFIED)));
});

test('CSV format: BOM, CRLF, RFC 4180 quoting, "; " joins and the file-name pattern', () => {
  const text = toCsv(['A', 'B'], [['x, y', 'say "hi"'], [['p', 'q'], 'line\nbreak']]);
  assert.equal(text, '﻿A,B\r\n"x, y","say ""hi"""\r\np; q,"line\nbreak"\r\n');
  assert.equal(csvFileName('cq3', '1.5', new Date('2026-12-02T10:00:00Z')), 'bikobase_cq3_BIKO-1.5_2026-12-02.csv');
});

// ---------------------------------------------------------------- US1: basic study list (T043)

test('studies for a skull-integrity or damage-pattern term equal HermiT\'s classification', () => {
  for (const [field, terms] of [['skull', ['BIKO_00783', 'BIKO_01073']], ['pattern', ['BIKO_01101', 'BIKO_01102']]]) {
    for (const t of terms) {
      const expected = Object.entries(hermit.studies).filter(([, s]) => s[field].includes(t)).map(([id]) => id).sort();
      assert.deepEqual(studiesForTerm(index, B + t).map((r) => localId(r.iri)).sort(), expected, t);
    }
  }
});

test('studies for a function term equal HermiT\'s functions measured', () => {
  for (const fn of Object.keys(answers.cq.cq2.lists)) {
    const expected = Object.entries(hermit.studies).filter(([, s]) => s.functions.includes(localId(fn))).map(([id]) => id).sort();
    assert.deepEqual(studiesForTerm(index, fn).map((r) => localId(r.iri)).sort(), expected, fn);
  }
});

test('a model\'s study list holds every study whose injury is of that model; extras come only from recorded values', () => {
  for (const m of index.models) {
    const list = studiesForTerm(index, m.iri);
    assert.ok(list.length >= m.studyCount, `${m.label}: list ${list.length} < injury count ${m.studyCount}`);
    if (list.length > m.studyCount) {
      const extra = list.filter((r) => r.kinds.includes('asserted'));
      assert.ok(extra.length >= list.length - m.studyCount, `${m.label}: extra studies are asserted (recorded) ones`);
    }
  }
});

test('the study count shown next to each model and test in the answers equals its study list', () => {
  for (const q of definitions.competencyQuestions) {
    const html = renderAnswer(q.id, data);
    let checked = 0;
    for (const [, id, n] of html.matchAll(/href="\?view=results&amp;term=([^"]+)">[^<]*<\/a> <span class="count-note">\((\d+) stud/g)) {
      assert.equal(Number(n), studiesForTerm(index, toIri(decodeURIComponent(id))).length, `${q.id}: ${id}`);
      checked++;
    }
    assert.ok(checked > 0, `${q.id}: counts were found`);
  }
});

test('uc= and term= study lists: the six columns, and as many rows as the card or answer says (FR-010)', () => {
  const cols = ['Citation', 'Model', 'Skull integrity', 'Damage pattern', 'Species', 'Functions measured'];
  for (const uc of [...definitions.useCases.map((u) => u.id), 'uc2']) {
    const html = renderResults({ state: parseState(`?view=results&uc=${uc}`), data });
    const heads = [...html.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((x) => x[1]);
    assert.deepEqual(heads, cols, `${uc} columns`);
    const rows = [...html.matchAll(/<tr data-study=/g)].length;
    assert.equal(rows, answers.useCases[uc].count, `${uc} rows`);
    assert.match(html, new RegExp(`${answers.useCases[uc].count} stud(y|ies)`));
  }
  const m = index.models.find((x) => x.studyCount > 0);
  const html = renderResults({ state: parseState(`?view=results&term=${m.id}`), data });
  assert.equal([...html.matchAll(/<tr data-study=/g)].length, m.studyCount);
  assert.ok(html.includes(m.label));
});

test('study rows show "not recorded" / "not classified" instead of blanks, and inferred models are marked', () => {
  const { rows } = studyList(parseState('?view=results&uc=uc2'), data);
  const s = rows.find((r) => r.study.skullIntegrity.status === 'not classified');
  assert.ok(s, 'the snapshot has an unclassified study');
  const html = renderResults({ state: parseState('?view=results&uc=uc2'), data });
  const row = html.split(`data-study="${s.study.id}"`)[1].split('</tr>')[0];
  assert.ok(row.includes(NOT_CLASSIFIED));
  const inferred = rows.find((r) => r.study.models.some((m) => !r.study.reportedModel.terms.includes(m)));
  assert.ok(inferred, 'the snapshot has a study with an inferred model it does not record');
  const irow = html.split(`data-study="${inferred.study.id}"`)[1].split('</tr>')[0];
  assert.match(irow, /inferred/);
});
