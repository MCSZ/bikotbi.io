// T015 (load section) — performance against the prototype baseline (research R2).
// Baseline: the prototype loaded, parsed and classified this data in about 1.5 s in headless
// Chromium. The check allows 2× that. The search/filter section is added by T050.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readSnapshot, buildPipeline } from './helpers.mjs';

const BASELINE_MS = 1500;
const LIMIT_MS = 2 * BASELINE_MS;

test(`load + parse + classify + index the snapshot in ≤ ${LIMIT_MS} ms`, async (t) => {
  const text = await readSnapshot();
  const start = performance.now();
  await buildPipeline(text);
  const ms = Math.round(performance.now() - start);
  t.diagnostic(`measured ${ms} ms (baseline ${BASELINE_MS} ms, limit ${LIMIT_MS} ms)`);
  assert.ok(ms <= LIMIT_MS, `took ${ms} ms, limit ${LIMIT_MS} ms`);
});

// T050 (search and filter section, SC-004): a search, and a three-filter combination, each
// update the result set in ≤ 1 s on the snapshot.
const SEARCH_LIMIT_MS = 1000;
const { index, answers, definitions } = await buildPipeline(await readSnapshot());
const { importSite } = await import('./helpers.mjs');
const { parseState } = await importSite('state.js');
const { createKnownDifferences } = await importSite('known-differences.js');
const { studyTable } = await importSite('table.js');
const data = { index, answers, definitions, differences: createKnownDifferences([]) };

for (const [what, address] of [
  ['a search', '?view=results&q=memory'],
  ['a three-filter combination', '?view=results&uc=uc2&skull=closed&pattern=diffuse&fn=BIKO_00543'],
  ['a search with three filters', '?view=results&q=weight%20drop&skull=closed&pattern=diffuse&sex=BIKO_00750'],
]) {
  test(`${what} updates the result set in ≤ ${SEARCH_LIMIT_MS} ms`, (t) => {
    const start = performance.now();
    const table = studyTable(parseState(address), data);
    const ms = Math.round(performance.now() - start);
    t.diagnostic(`${what}: ${table.rows.length} rows in ${ms} ms`);
    assert.ok(ms <= SEARCH_LIMIT_MS, `took ${ms} ms`);
  });
}
