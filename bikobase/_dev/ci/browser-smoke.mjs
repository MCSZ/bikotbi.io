#!/usr/bin/env node
// Browser smoke test (CI only): load BIKObase in Chromium, Firefox and WebKit and check that the
// data loads and the home page, a CQ answer and a study list render, with no script errors.
// Playwright is installed on the CI runner only (pinned in bikobase-check.yml); the site and the
// Node tests use no npm packages.
//
// Usage: node browser-smoke.mjs --playwright <path to playwright/index.mjs> --base http://127.0.0.1:8000/bikobase/
//        [--browsers chromium,firefox,webkit] [--out report.md]
import { writeFile } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
const pw = await import(args.playwright);
const base = args.base;
const names = (args.browsers ?? 'chromium,firefox,webkit').split(',');
const TIMEOUT = 60_000;

async function check(name) {
  const browser = await pw[name].launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon\.ico/.test(m.location().url ?? '')) errors.push(`console: ${m.text()}`); });
  const ready = async (url) => {
    const t0 = Date.now();
    await page.goto(base + url);
    await page.waitForFunction(() => /BIKObase is ready|could not load/.test(document.body.textContent), null, { timeout: TIMEOUT });
    const status = (await page.textContent('#status')).trim();
    if (status) throw new Error(`${url || 'home'}: ${status}`);
    return Date.now() - t0;
  };
  const result = { browser: `${name} ${browser.version()}`, steps: [] };
  try {
    const ms = await ready('');
    const counts = await page.$$eval('.uc-card .count', (xs) => xs.map((x) => x.textContent));
    if (counts.length < 3) throw new Error('home: use-case counts missing');
    result.steps.push(`home ready in ${ms} ms, use-case counts ${counts.join(', ')}`);
    await ready('?cq=1');
    if (!(await page.$('.cq-answer table'))) throw new Error('?cq=1: CQ1 answer not shown');
    result.steps.push('CQ1 answer shown');
    await ready('?view=results&uc=uc1');
    const rows = await page.$$eval('tr[data-study]', (xs) => xs.length);
    if (!rows) throw new Error('?view=results&uc=uc1: no study rows');
    result.steps.push(`UC1 list: ${rows} studies`);
    if (errors.length) throw new Error(errors.join('; '));
    result.ok = true;
  } catch (e) {
    result.ok = false;
    result.error = e.message;
  } finally {
    await browser.close();
  }
  return result;
}

const results = [];
for (const n of names) results.push(await check(n));
const lines = ['## BIKObase in the browser', '', '| Browser | Result |', '|---|---|',
  ...results.map((r) => `| ${r.browser} | ${r.ok ? '✅ ' + r.steps.join('; ') : '❌ ' + r.error.replace(/\|/g, '\\|')} |`)];
const md = lines.join('\n') + '\n';
if (args.out) await writeFile(args.out, md);
process.stdout.write(md);
process.exit(results.every((r) => r.ok) ? 0 : 1);
