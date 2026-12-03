// Stack safety. Safari (WebKit) gives Web Workers a small stack (about 512 KB); spreading a large
// array into a call (push(...xs)) puts every element on the stack and failed there with
// "Maximum call stack size exceeded" on the ~56,000 triples of bikobase.ttl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const bikobase = path.resolve(here, '../..');

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return sourceFiles(p);
    return /\.(m?js)$/.test(d.name) ? [p] : [];
  });
}

test('no array is spread into a function call (push/unshift/splice/Math.max/min/fromCharCode/apply)', () => {
  // a spread in argument position: right after "(" or after "," inside the call (object spreads
  // such as push({ ...x }) are safe and not matched)
  const arg = String.raw`\((?:[^(){}\[\]]*,)?\s*\.\.\.`;
  const risky = [new RegExp(String.raw`\.(push|unshift|splice)` + arg), new RegExp(String.raw`Math\.(max|min)` + arg), new RegExp('fromCharCode' + arg), /\.apply\(/];
  const hits = [];
  for (const f of [...sourceFiles(path.join(bikobase, 'js')), ...sourceFiles(path.join(bikobase, '_dev/ci'))]) {
    readFileSync(f, 'utf8').split('\n').forEach((line, k) => {
      if (risky.some((r) => r.test(line))) hits.push(`${path.relative(bikobase, f)}:${k + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(hits, [], 'use a loop (appendAll in pipeline.js) instead');
});

test('the pipeline, a 100,000-item list and 300-deep nesting run with a 128 KB stack (Node)', () => {
  const out = execFileSync(process.execPath, ['--stack-size=128', path.join(here, 'stack/node-run.mjs')], { encoding: 'utf8' }).trim();
  assert.equal(out, 'ok');
});

const JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc';
test('the pipeline runs in JavaScriptCore (Safari\'s engine) with a 512 KB stack', { skip: !existsSync(JSC) && 'jsc not available (macOS only)' }, () => {
  const out = execFileSync(JSC, [`--maxPerThreadStackUsage=${512 * 1024}`, '-m', 'stack/jsc-run.mjs'], { cwd: here, encoding: 'utf8' }).trim();
  assert.match(out, /^ok \d+$/, out);
});
