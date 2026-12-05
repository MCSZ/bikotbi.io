// Run with JavaScriptCore (Safari's engine): jsc -m stack/jsc-run.mjs, from bikobase/_dev/tests.
// Uses the jsc shell's readFile and print. Not a test file itself.
import { runPipeline } from '../../../js/pipeline.js';
import { CONFIG } from '../../../js/config.js';
try {
  const text = readFile('snapshot/bikobase.ttl');
  const definitions = JSON.parse(readFile('../../queries/definitions.json'));
  const { index } = runPipeline({ sources: [{ path: 'snapshot', text }], definitions, config: CONFIG });
  print(`ok ${index.studies.length}`);
} catch (e) {
  print(`FAIL ${e}`);
}
