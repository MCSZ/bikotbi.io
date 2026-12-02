// Shared helpers for the BIKObase Node tests (tasks.md T006).
//
// Tests read the frozen snapshot in ./snapshot/ or the fixtures in ./fixtures/, never the live
// data in bikobase/data/ (constitution Principle VIII, research R7). Expected reasoning results
// come only from the HermiT files written by .github/workflows/bikobase-snapshot.yml; nothing
// here supplies hand-written expected values.

import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

export const PATHS = Object.freeze({
  bikobase: path.resolve(here, '../..'),
  siteJs: path.resolve(here, '../../js'),
  liveData: path.resolve(here, '../../data'),
  snapshotTtl: path.join(here, 'snapshot', 'bikobase.ttl'),
  expectedHermit: path.join(here, 'snapshot', 'expected-hermit.json'),
  fixtures: path.join(here, 'fixtures'),
  fixtureExpected: path.join(here, 'fixtures', 'expected-hermit'),
  definitions: path.resolve(here, '../../queries/definitions.json'),
});

const SNAPSHOT_HINT =
  'Generate it by running the bikobase-snapshot workflow in GitHub Actions ' +
  '(tasks.md T037); it is never written by hand.';

/** Refuse to read the live data folder from a test. */
function assertNotLiveData(file) {
  const rel = path.relative(PATHS.liveData, path.resolve(file));
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) {
    throw new Error(`Tests must not read live data (${file}); use the snapshot or a fixture.`);
  }
}

async function readText(file) {
  assertNotLiveData(file);
  return readFile(file, 'utf8');
}

async function readJson(file, hint) {
  assertNotLiveData(file);
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error(`Missing ${path.relative(PATHS.bikobase, file)}. ${hint}`);
    throw err;
  }
  return JSON.parse(text);
}

/** SHA-256 (hex) of a string or Buffer, as recorded in expected-hermit.json. */
export function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

/** Text of the frozen snapshot. */
export function readSnapshot() {
  return readText(PATHS.snapshotTtl);
}

/** Raw bytes of the frozen snapshot (for checksum tests). */
export async function readSnapshotBytes() {
  return readFile(PATHS.snapshotTtl);
}

/** HermiT's expected results for the snapshot. */
export function loadExpectedHermit() {
  return readJson(PATHS.expectedHermit, SNAPSHOT_HINT);
}

/** Text of a fixture ontology, e.g. readFixture('subclass.ttl'). */
export function readFixture(name) {
  return readText(path.join(PATHS.fixtures, name));
}

/** HermiT's expected results for a fixture, e.g. loadFixtureExpected('subclass'). */
export function loadFixtureExpected(name) {
  const base = name.replace(/\.ttl$/, '');
  return readJson(path.join(PATHS.fixtureExpected, `${base}.json`), SNAPSHOT_HINT);
}

/** Import a site module from bikobase/js/ (the same file the browser loads). */
export function importSite(relPath) {
  return import(pathToFileURL(path.join(PATHS.siteJs, relPath)).href);
}

/**
 * Parse, classify and index Turtle text with the site's own modules, exactly as the Web Worker
 * does (bikobase/js/worker.js): use-case query classes are registered before classification.
 *   turtle.js   exports parseTurtle(text, opts) -> { triples, prefixes, base }
 *   reasoner.js exports Graph, Reasoner
 *   kb-index.js exports buildIndex({ graph, reasoner, config, files }) -> index
 *   queries.js  exports prepareQueries, answerQueries
 * Pass { definitions } to use other query definitions (default: bikobase/queries/definitions.json).
 */
export async function buildPipeline(ttlText, { definitions } = {}) {
  const [{ parseTurtle }, { Graph, Reasoner }, { buildIndex }, { CONFIG }, queries] = await Promise.all([
    importSite('turtle.js'),
    importSite('reasoner.js'),
    importSite('kb-index.js'),
    importSite('config.js'),
    importSite('queries.js'),
  ]);
  const defs = definitions ?? JSON.parse(await readFile(PATHS.definitions, 'utf8'));
  const { triples } = parseTurtle(ttlText);
  const graph = new Graph(triples);
  const reasoner = new Reasoner(graph);
  queries.prepareQueries(reasoner, defs);
  reasoner.saturate();
  const index = buildIndex({ graph, reasoner, config: CONFIG });
  const answers = queries.answerQueries({ reasoner, index, definitions: defs, config: CONFIG });
  index.useCases = Object.keys(answers.useCases);
  return { triples, graph, reasoner, index, answers, definitions: defs };
}

/** buildPipeline on the frozen snapshot. */
export async function buildSnapshotPipeline() {
  return buildPipeline(await readSnapshot());
}
