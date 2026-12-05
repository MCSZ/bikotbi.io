#!/usr/bin/env node
// T031 — The site's own results in the comparison shape (contracts/hermit-check.md).
// Usage: node bikobase/_dev/ci/site-results.mjs [--data bikobase/data/bikobase.ttl] [--out site-results.json]
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = (f) => import(path.resolve(here, '../../js', f));
const sorted = (xs) => [...new Set(xs)].sort();

/** Comparison shape from an index and answers (also used by the data-swap test). */
export async function siteResults({ index, answers, sha256 }) {
  const { localId, NOT_RECORDED } = await site('kb-index.js');
  const ids = (xs) => sorted(xs.map(localId));
  const studies = {};
  for (const s of index.studies) {
    studies[s.id] = { skull: ids(s.skullIntegrity.values), pattern: ids(s.damagePattern.values), functions: ids(s.functionsMeasured.values) };
  }
  const models = {};
  for (const m of index.models) {
    models[m.id] = { skull: ids(m.skullIntegrity.values), pattern: ids(m.damagePattern.values), mechanism: ids(m.biomechanicalMechanism.values) };
  }
  const queries = {};
  for (const [id, uc] of Object.entries(answers.useCases)) if (uc.expression) queries[id] = ids(uc.studies);
  for (const [id, cq] of Object.entries(answers.cq)) {
    if (cq.kind === 'classification-grid') {
      const out = {};
      for (const axisValue of cq.axes.flat()) {
        out[localId(axisValue)] = ids(index.models.filter((m) => m.skullIntegrity.values.includes(axisValue) || m.damagePattern.values.includes(axisValue)).map((m) => m.iri));
      }
      queries[id] = out;
    } else if (cq.kind === 'assessment-lists') {
      queries[id] = Object.fromEntries(Object.entries(cq.lists).map(([f, rows]) => [localId(f), ids(rows.map((r) => r.test))]));
    }
    // feature-table (CQ3) is compared through `models` (skull, pattern, mechanism).
  }
  const versionIri = index.release.bikoVersionIri === NOT_RECORDED ? null : index.release.bikoVersionIri;
  return { data: { versionIri, sha256 }, studies, models, queries };
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
  const dataPath = args.data ?? path.resolve(here, '../../data/bikobase.ttl');
  const outPath = args.out ?? 'site-results.json';
  const bytes = await readFile(dataPath);
  const { buildPipeline } = await import(path.resolve(here, '../tests/helpers.mjs'));
  const { index, answers } = await buildPipeline(bytes.toString('utf8'));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const results = await siteResults({ index, answers, sha256 });
  await writeFile(outPath, JSON.stringify(results, null, 1) + '\n');
  console.log(`site-results: ${Object.keys(results.studies).length} studies, ${Object.keys(results.models).length} models → ${outPath}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
