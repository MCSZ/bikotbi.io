// T013 — URL state tests (bikobase/js/state.js), per contracts/url-state.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importSite } from './helpers.mjs';

const { parseState, serializeState, termParam, termFromParam, findStale, FILTER_KEYS } = await importSite('state.js');

const B = 'https://www.bikotbi.org/ontology/';

const roundTrip = (search) => serializeState(parseState(search));

test('home is the empty address', () => {
  assert.deepEqual(parseState('').view, 'home');
  assert.equal(serializeState(parseState('')), '');
});

test('every Release 1 view round-trips', () => {
  const cases = [
    '?cq=2',
    '?view=results&q=controlled%20cortical%20impact',
    '?view=results&uc=uc1',
    '?view=results&uc=uc2&refine=1',
    '?view=results&term=BIKO_00783',
    '?view=results&term=BIKO_00783&skull=closed,nc&pattern=diffuse&species=' + encodeURIComponent('http://purl.obolibrary.org/obo/NCIT_C14238') + '&refine=1&study=BIKOkb_000001',
    '?view=results&q=cci&model=BIKO_000025&fn=BIKO_00543&test=BIKO_00799&strain=C76189&sex=BIKO_00750',
    '?view=results&uc=uc2&p.BIKO_00792=2..5&p.BIKO_00795=flat&refine=1',
    '?view=results&uc=uc2&p.BIKO_00792=..5',
    '?view=results&uc=uc2&p.BIKO_00792=2..',
    '?view=term&id=BIKO_00783',
    '?view=term&id=' + encodeURIComponent('http://purl.obolibrary.org/obo/NCIT_C14238'),
    '?view=about',
    '?view=cite',
    '?view=contact',
  ];
  for (const c of cases) {
    assert.equal(roundTrip(c), c, `round trip of ${c}`);
    assert.deepEqual(parseState(roundTrip(c)), parseState(c));
  }
});

test('parameters are written in a fixed order whatever order they were read in', () => {
  const a = roundTrip('?study=BIKOkb_000001&refine=1&skull=closed&view=results&q=x');
  assert.equal(a, '?view=results&q=x&skull=closed&refine=1&study=BIKOkb_000001');
  const b = roundTrip('?view=results&uc=uc2&p.BIKO_00795=flat&p.BIKO_00792=2..5');
  assert.equal(b, '?view=results&uc=uc2&p.BIKO_00792=2..5&p.BIKO_00795=flat');
});

test('unknown parameters are ignored', () => {
  assert.equal(roundTrip('?view=results&q=x&utm_source=mail&foo=bar'), '?view=results&q=x');
});

test('injury-parameter filters parse into ranges or values', () => {
  const s = parseState('?view=results&uc=uc2&p.BIKO_00792=2..5&p.BIKO_00795=flat&p.BIKO_00787=..3');
  assert.deepEqual(s.params[B + 'BIKO_00792'], { min: '2', max: '5' });
  assert.deepEqual(s.params[B + 'BIKO_00787'], { min: '', max: '3' });
  assert.deepEqual(s.params[B + 'BIKO_00795'], { value: 'flat' });
});

test('term ids: BIKO local names, other IRIs encoded in full', () => {
  assert.equal(termParam(B + 'BIKO_00783'), 'BIKO_00783');
  assert.equal(termFromParam('BIKO_00783'), B + 'BIKO_00783');
  const ncit = 'http://purl.obolibrary.org/obo/NCIT_C14238';
  assert.equal(termParam(ncit), ncit);
  assert.equal(termFromParam(ncit), ncit);
  assert.ok(FILTER_KEYS.includes('skull') && FILTER_KEYS.includes('sex'));
});

test('reserved Release 2 views and unknown views give the normal home view, with no message', () => {
  for (const c of ['?view=network&focus=BIKO_00783', '?view=dl&expr=x', '?view=nonsense']) {
    const s = parseState(c);
    assert.equal(s.view, 'home');
    assert.equal(s.message, undefined);
    assert.equal(serializeState(s), '');
  }
});

test('stale addresses: names of items not in the current data are reported', () => {
  const index = {
    studies: [{ iri: B + 'BIKOkb_000001', id: 'BIKOkb_000001' }],
    terms: { [B + 'BIKO_00783']: {} },
    useCases: ['uc1', 'uc1b', 'uc2'],
    injuryParameters: [{ iri: B + 'BIKO_00792' }],
  };
  assert.deepEqual(findStale(parseState('?view=results&term=BIKO_00783&study=BIKOkb_000001'), index), []);
  const stale = findStale(parseState('?view=results&uc=uc9&term=BIKO_99999&study=BIKOkb_999999&p.BIKO_00000=1..2'), index);
  assert.deepEqual(stale.sort(), ['BIKO_00000', 'BIKO_99999', 'BIKOkb_999999', 'uc9'].sort());
});
