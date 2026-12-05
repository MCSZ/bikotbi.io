// T014 — The frozen snapshot must match the data that HermiT's expected results were computed on.
// If this fails, the snapshot was changed without re-running the bikobase-snapshot workflow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readSnapshotBytes, loadExpectedHermit, sha256, importSite } from './helpers.mjs';

const { parseTurtle } = await importSite('turtle.js');

test('snapshot SHA-256 and version IRI match expected-hermit.json', async () => {
  const expected = await loadExpectedHermit();
  const bytes = await readSnapshotBytes();
  assert.equal(sha256(bytes), expected.data.sha256, 'snapshot changed: run the bikobase-snapshot workflow');
  const { triples } = parseTurtle(bytes.toString('utf8'));
  const versionIri = triples.find((t) => t.p === 'http://www.w3.org/2002/07/owl#versionIRI')?.o ?? null;
  assert.equal(versionIri, expected.data.versionIri);
});
