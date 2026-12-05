/* The BIKObase pipeline (ES module): parse → classify → index → answer. Used by the Web Worker
 * and by the Node tests, so the tests run exactly the code the browser runs.
 *
 * Large arrays are appended with loops, never by spreading them into a call (push(...xs)): each
 * spread element is a call argument on the stack, and WebKit gives Web Workers a small stack,
 * so Safari fails on the ~56,000 triples of bikobase.ttl ("Maximum call stack size exceeded"). */
import { parseTurtle } from './turtle.js';
import { Graph, Reasoner } from './reasoner.js';
import { buildIndex } from './kb-index.js';
import { prepareQueries, answerQueries } from './queries.js';

/** Append xs to out without spreading (safe for any length). */
export function appendAll(out, xs) {
  for (let k = 0; k < xs.length; k++) out.push(xs[k]);
  return out;
}

/**
 * sources: [{ path, text, bytes }]; definitions: definitions.json; config: CONFIG.
 * onStage(stage) is called with 'classifying' before reasoning. A file that cannot be parsed
 * throws an Error with .file set to its path.
 * Returns { triples, graph, reasoner, index, answers }.
 */
export function runPipeline({ sources, definitions, config, files = [], onStage = () => {} }) {
  const triples = [];
  sources.forEach(({ path, text }, k) => {
    let parsed;
    try {
      parsed = parseTurtle(text, { bnodePrefix: `f${k}b` }).triples;
    } catch (e) {
      throw Object.assign(new Error(`could not be read: ${e.message}`), { file: path });
    }
    appendAll(triples, parsed);
  });
  onStage('classifying');
  const graph = new Graph(triples);
  const reasoner = new Reasoner(graph);
  prepareQueries(reasoner, definitions);
  reasoner.saturate();
  const index = buildIndex({ graph, reasoner, config, files });
  const answers = answerQueries({ reasoner, index, definitions, config });
  index.useCases = Object.keys(answers.useCases);
  return { triples, graph, reasoner, index, answers };
}
