#!/usr/bin/env node
// T034 — Compare the site's results with HermiT's (contracts/hermit-check.md).
// Fails (exit 1) on any difference not listed in bikobase/data/known-differences.json, on a
// listed difference that no longer matches (stale entry), or if the two files describe
// different data. Writes a Markdown report.
//
// Usage: node compare.mjs --site site-results.json --hermit hermit-results.json \
//          [--known bikobase/data/known-differences.json] [--out diff.md]
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const ABSENT = '(absent)';

/** Flatten results into { path: value } for studies.*, models.* and queries.*. */
export function flatten(results) {
  const out = {};
  for (const [id, fields] of Object.entries(results.studies || {})) for (const [f, v] of Object.entries(fields)) out[`studies.${id}.${f}`] = v;
  for (const [id, fields] of Object.entries(results.models || {})) for (const [f, v] of Object.entries(fields)) out[`models.${id}.${f}`] = v;
  for (const [id, v] of Object.entries(results.queries || {})) {
    if (Array.isArray(v)) out[`queries.${id}`] = v;
    else for (const [k, w] of Object.entries(v)) out[`queries.${id}.${k}`] = w;
  }
  return out;
}

export function compareResults(site, hermit, known = []) {
  const problems = [];
  if (site.data?.sha256 !== hermit.data?.sha256) {
    problems.push({ kind: 'data', path: 'data.sha256', site: site.data?.sha256, hermit: hermit.data?.sha256 });
  }
  const a = flatten(site); const b = flatten(hermit);
  const diffs = [];
  for (const p of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const sv = p in a ? a[p] : ABSENT; const hv = p in b ? b[p] : ABSENT;
    if (!isDeepStrictEqual(sv, hv)) diffs.push({ path: p, site: sv, hermit: hv });
  }
  const byPath = new Map(known.map((k) => [k.path, k]));
  const accepted = []; const used = new Set();
  for (const d of diffs) {
    const k = byPath.get(d.path);
    if (k && isDeepStrictEqual(k.site, d.site) && isDeepStrictEqual(k.hermit, d.hermit)) { accepted.push({ ...d, reason: k.reason }); used.add(d.path); }
    else problems.push({ kind: k ? 'changed' : 'difference', ...d });
  }
  for (const k of known) if (!used.has(k.path)) problems.push({ kind: 'stale', path: k.path, site: k.site, hermit: k.hermit, reason: k.reason });
  return { problems, accepted, compared: Object.keys(a).length };
}

const show = (v) => '`' + (Array.isArray(v) ? `[${v.join(', ')}]` : String(v)) + '`';

export function report({ problems, accepted, compared }) {
  const lines = ['## BIKObase: site vs HermiT', ''];
  lines.push(problems.length ? `**${problems.length} problem(s)** in ${compared} compared values.` : `No differences in ${compared} compared values.`);
  if (accepted.length) lines.push('', `${accepted.length} known difference(s) accepted (listed in \`bikobase/data/known-differences.json\`).`);
  const labels = {
    data: 'The two result files were computed on different data',
    difference: 'Not listed in known-differences.json',
    changed: 'Listed in known-differences.json, but the values have changed',
    stale: 'Listed in known-differences.json, but no longer differs (remove or update the entry)',
  };
  if (problems.length) {
    lines.push('', '| Problem | Path | Site | HermiT |', '|---|---|---|---|');
    for (const p of problems) lines.push(`| ${labels[p.kind]} | \`${p.path}\` | ${show(p.site)} | ${show(p.hermit)} |`);
  }
  return lines.join('\n') + '\n';
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, all) => (x.startsWith('--') ? [...acc, [x.slice(2), all[i + 1]]] : acc), []));
  const site = JSON.parse(await readFile(args.site, 'utf8'));
  const hermit = JSON.parse(await readFile(args.hermit, 'utf8'));
  const known = JSON.parse(await readFile(args.known ?? path.resolve(here, '../../data/known-differences.json'), 'utf8'));
  const result = compareResults(site, hermit, known);
  const md = report(result);
  if (args.out) await writeFile(args.out, md);
  process.stdout.write(md);
  process.exit(result.problems.length ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
