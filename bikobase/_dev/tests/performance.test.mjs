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
