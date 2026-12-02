/* BIKObase Web Worker (module worker): fetch, parse, classify and index the data off the main
 * thread (research R2), posting progress as it goes (data-model.md "State transitions"):
 *   {type:'progress', stage:'loading-data'|'classifying', file?}
 *   {type:'ready', index, answers, knownDifferences, definitions}
 *   {type:'error', file, reason}
 * Start it with: worker.postMessage({ type: 'load', base: <page URL> }). */
import { parseTurtle } from './turtle.js';
import { Graph, Reasoner } from './reasoner.js';
import { buildIndex } from './kb-index.js';
import { prepareQueries, answerQueries } from './queries.js';
import { createKnownDifferences } from './known-differences.js';
import { CONFIG } from './config.js';

async function fetchFile(base, path, as) {
  const url = new URL(path, base);
  let res;
  try {
    res = await fetch(url);
  } catch (e) {
    throw Object.assign(new Error(`could not be downloaded (${e.message})`), { file: path });
  }
  if (!res.ok) throw Object.assign(new Error(`could not be loaded (HTTP ${res.status} ${res.statusText})`), { file: path });
  if (as === 'json') {
    try { return await res.json(); } catch (e) { throw Object.assign(new Error(`is not valid JSON (${e.message})`), { file: path }); }
  }
  const buf = await res.arrayBuffer();
  return { text: new TextDecoder('utf-8').decode(buf), bytes: buf.byteLength };
}

async function load(base) {
  const triples = [];
  const files = [];
  for (const [k, path] of CONFIG.dataFiles.entries()) {
    self.postMessage({ type: 'progress', stage: 'loading-data', file: path });
    const { text, bytes } = await fetchFile(base, path, 'text');
    files.push({ path, bytes });
    try {
      triples.push(...parseTurtle(text, { bnodePrefix: `f${k}b` }).triples);
    } catch (e) {
      throw Object.assign(new Error(`could not be read: ${e.message}`), { file: path });
    }
  }
  const definitions = await fetchFile(base, CONFIG.definitionsFile, 'json');
  const differences = await fetchFile(base, CONFIG.knownDifferencesFile, 'json');
  createKnownDifferences(differences); // validates the file
  files.push({ path: CONFIG.knownDifferencesFile, bytes: new TextEncoder().encode(JSON.stringify(differences)).length });

  self.postMessage({ type: 'progress', stage: 'classifying' });
  const graph = new Graph(triples);
  const reasoner = new Reasoner(graph);
  prepareQueries(reasoner, definitions);
  reasoner.saturate();
  const index = buildIndex({ graph, reasoner, config: CONFIG, files });
  const answers = answerQueries({ reasoner, index, definitions, config: CONFIG });
  index.useCases = Object.keys(answers.useCases);
  return { index, answers, knownDifferences: differences, definitions };
}

self.onmessage = async (event) => {
  if (event.data?.type !== 'load') return;
  try {
    const result = await load(event.data.base);
    self.postMessage({ type: 'ready', ...result });
  } catch (e) {
    self.postMessage({ type: 'error', file: e.file ?? null, reason: e.message });
  }
};
