// T047 — CSV export of the study table (bikobase/js/table.js + csv.js) per contracts/csv-export.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshotPipeline, importSite } from './helpers.mjs';

const { definitions, index, answers } = await buildSnapshotPipeline();
const { parseState } = await importSite('state.js');
const { createKnownDifferences } = await importSite('known-differences.js');
const { studyTable, tableCsv, cellText } = await importSite('table.js');
const { toCsv, csvFileName } = await importSite('csv.js');
const { NOT_RECORDED, NOT_CLASSIFIED, CONFLICTING } = await importSite('kb-index.js');
const { CONFIG } = await importSite('config.js');

const data = (entries = []) => ({ index, answers, definitions, differences: createKnownDifferences(entries) });
const table = (search, d = data()) => studyTable(parseState(search), d);
const csvOf = (search, d = data()) => { const t = table(search, d); return { t, ...tableCsv(t, d) }; };
const col = (header, name) => header.indexOf(name);

test('file format: BOM, CRLF line endings, one line per row plus the header', () => {
  const { header, rows } = csvOf('?view=results&uc=uc1');
  const text = toCsv(header, rows);
  assert.ok(text.startsWith('﻿'));
  assert.ok(!/[^\r]\n/.test(text.replace(/"[^"]*"/g, '')), 'every line ends with CRLF');
  assert.equal(rows.length, answers.useCases.uc1.count);
});

test('columns follow the contract and use the screen\'s wording', () => {
  const { t, header } = csvOf('?view=results&uc=uc1');
  assert.deepEqual(header, ['Study ID', 'Study IRI', 'Citation', 'PMID', 'DOI', 'Model', 'Skull integrity', 'Damage pattern', 'Species', 'Functions measured', 'HermiT difference']);
  const screen = t.columns.map((c) => c.header);
  for (const h of screen) assert.ok(header.includes(h), `screen column "${h}" is in the CSV`);
  assert.deepEqual(screen.filter((h) => header.includes(h)), header.filter((h) => screen.includes(h)), 'same order');
});

test('cells hold the same text as the screen', () => {
  const { t, header, rows } = csvOf('?view=results&uc=uc2');
  t.rows.forEach((r, k) => {
    for (const c of t.columns) assert.equal(rows[k][col(header, c.header)], r.cells[c.key], `${r.study.id} ${c.header}`);
  });
});

test('RFC 4180 quoting for values with commas or quotes', () => {
  const { header, rows } = csvOf('?view=results&uc=uc2');
  const k = rows.findIndex((r) => /[",]/.test(r[col(header, 'Citation')]));
  assert.ok(k >= 0, 'the snapshot has a citation with a comma');
  const line = toCsv(header, [rows[k]]).split('\r\n')[1];
  const cell = rows[k][col(header, 'Citation')];
  assert.ok(line.includes(`"${cell.replace(/"/g, '""')}"`));
});

test('multiple values are joined with "; "', () => {
  const { header, rows } = csvOf('?view=results&uc=uc2');
  assert.ok(rows.some((r) => r[col(header, 'Functions measured')].includes('; ')));
});

test('missing values read "not recorded" / "not classified"; no blank cells', () => {
  const { header, rows, t } = csvOf('?view=results&uc=uc2');
  const noDoi = t.rows.findIndex((r) => !r.study.doi.length);
  assert.ok(noDoi >= 0);
  assert.equal(rows[noDoi][col(header, 'DOI')], NOT_RECORDED);
  const nc = t.rows.findIndex((r) => r.study.skullIntegrity.status === 'not classified');
  assert.equal(rows[nc][col(header, 'Skull integrity')], NOT_CLASSIFIED);
  for (const r of rows) r.slice(0, -1).forEach((c, k) => assert.notEqual(String(c), '', `${r[0]} ${header[k]} is blank`));
});

test('conflicting classifications are shown with the conflicting-classification wording', () => {
  const s = structuredClone(index.studies[0]);
  s.skullIntegrity = { status: 'conflicting', values: [CONFIG.iri.closedHead, CONFIG.iri.openHead], explanations: {} };
  assert.equal(cellText('skull', { study: s }, index), `${index.labels[CONFIG.iri.closedHead]}; ${index.labels[CONFIG.iri.openHead]} (${CONFLICTING})`);
});

test('search results have a Match column with "asserted", "inferred" or "text match"', () => {
  const s = index.studies[0];
  const { header, rows, t } = csvOf(`?view=results&q=${encodeURIComponent(s.pmid[0])}`);
  assert.equal(header[col(header, 'Functions measured') + 1], 'Match');
  const k = t.rows.findIndex((r) => r.study.iri === s.iri);
  assert.match(rows[k][col(header, 'Match')], /text match/);
  for (const r of rows) for (const kind of r[col(header, 'Match')].split('; ')) assert.ok(['asserted', 'inferred', 'text match'].includes(kind));
});

test('one column per active injury-parameter filter, headed by the property label', () => {
  const p = index.injuryParameters.find((x) => x.status === 'recorded' && x.valueKind === 'number');
  const first = Number(index.studies.flatMap((s) => s.injuryParameters[p.iri] ?? [])[0]);
  const [min, max] = [first, first];
  const { header, rows } = csvOf(`?view=results&uc=uc2&p.${p.id}=${min}..${max}`);
  const k = col(header, p.label);
  assert.equal(k, header.length - 2, 'parameter column before "HermiT difference"');
  assert.ok(rows.length > 0);
  for (const r of rows) assert.ok(r[k].split('; ').some((v) => Number(v) >= min && Number(v) <= max), r[k]);
});

test('"HermiT difference" is "yes" for rows with a listed value, otherwise empty', () => {
  const s = index.studies.find((x) => x.skullIntegrity.values.length);
  const d = data([{ path: `studies.${s.id}.skull`, site: [], hermit: [], reason: 'test entry' }]);
  const { header, rows, t } = csvOf('?view=results&uc=uc2', d);
  const k = col(header, 'HermiT difference');
  t.rows.forEach((r, i) => assert.equal(rows[i][k], r.study.iri === s.iri ? 'yes' : ''));
});

test('file name: bikobase_<view>_BIKO-<version>_<date>.csv', () => {
  assert.equal(csvFileName('results', index.release.bikoVersion, new Date('2026-12-04T12:00:00Z')), `bikobase_results_BIKO-${index.release.bikoVersion}_2026-12-04.csv`);
});
