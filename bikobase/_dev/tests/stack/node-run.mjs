// Child process for stack.test.mjs: run the site pipeline under a small stack (node --stack-size).
// Prints "ok" or the error. Not a test file itself.
import { readFileSync } from 'node:fs';
const site = (f) => import(new URL(`../../../js/${f}`, import.meta.url));
const { runPipeline, appendAll } = await site('pipeline.js');
const { parseTurtle } = await site('turtle.js');
const { CONFIG } = await site('config.js');
try {
  const text = readFileSync(new URL('../snapshot/bikobase.ttl', import.meta.url), 'utf8');
  const definitions = JSON.parse(readFileSync(new URL('../../../queries/definitions.json', import.meta.url), 'utf8'));
  const { index } = runPipeline({ sources: [{ path: 'snapshot', text }], definitions, config: CONFIG });
  structuredClone(index); // what postMessage does
  // large and deep structures
  const n = 100000;
  const big = '@prefix : <http://example.org/x#> .\n:a :p (' + Array.from({ length: n }, (_, k) => ` :i${k}`).join('') + ' ) .\n';
  const all = appendAll([], parseTurtle(big).triples);
  if (all.length !== 2 * n + 1) throw new Error(`collection: ${all.length} triples`);
  const depth = 300;
  const deep = '@prefix : <http://example.org/x#> .\n:a ' + ':p [ '.repeat(depth) + ':q :z ' + '] '.repeat(depth) + '.\n';
  if (parseTurtle(deep).triples.length !== depth + 1) throw new Error('nested blank nodes');
  console.log('ok');
} catch (e) {
  console.log(`FAIL ${e.message}`);
}
