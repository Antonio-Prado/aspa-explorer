// Unit tests for the pure parts of site/asnames.js (no dependencies). Run with: node scripts/test-asnames.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { reservedKind } from './build-resources.mjs';

const { asnOf, asnAt, holderOf, nameIn, storedNames, nameText, specialUse, tooltipText, place, flagSrc, countryIn } = createRequire(import.meta.url)('../site/asnames.js');

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

test('the AS of a link: the lookup, the page of the AS, the home with a hash, an external page of the AS', () => {
  assert.equal(asnOf('#AS3333'), '3333');
  assert.equal(asnOf('/#AS3333'), '3333');
  assert.equal(asnOf('/as/AS41327'), '41327');
  assert.equal(asnOf('/as/AS41327/'), '41327');
  assert.equal(asnOf('https://stat.ripe.net/app/launchpad/AS3333'), '3333');
  assert.equal(asnOf('#as3333'), '3333');
});

test('the AS of a label or of data-asn, when the link says nothing', () => {
  assert.equal(asnOf(null, 'AS6939'), '6939');
  assert.equal(asnOf('#top', ' AS6939 '), '6939');
  assert.equal(asnOf(null, null, '174'), '174');
});

test('no AS: AS0, other links, other texts, numbers out of range', () => {
  assert.equal(asnOf('#AS0', 'AS0'), null);
  assert.equal(asnOf('/statistics.html', 'Statistics'), null);
  assert.equal(asnOf('#AS3333x', 'AS3333 and more'), null);
  assert.equal(asnOf('#AS12345678901'), null);
  assert.equal(asnOf(null, null, '0'), null);
});

test('the AS number under a place of a text: the word the offset is on, or touches', () => {
  const t = 'AS680 → AS1299 does not list AS680';
  assert.deepEqual(asnAt(t, 0), { asn: '680', start: 0, end: 5 });
  assert.deepEqual(asnAt(t, 5), { asn: '680', start: 0, end: 5 });
  assert.deepEqual(asnAt(t, 10), { asn: '1299', start: 8, end: 14 });
  assert.deepEqual(asnAt(t, 31), { asn: '680', start: 29, end: 34 });
  assert.equal(asnAt(t, 7), null);
  assert.equal(asnAt(t, 20), null);
  assert.deepEqual(asnAt('providers +AS3491, -as174.', 20), { asn: '174', start: 20, end: 25 });
  assert.deepEqual(asnAt('(AS1299,AS3356)', 9), { asn: '3356', start: 8, end: 14 });
});

test('no AS number in a text: AS0, a name that starts like one, a number too long, no text', () => {
  assert.equal(asnAt('AS0 · no transit providers', 1), null);
  assert.equal(asnAt('AS-FIBERTELECOM', 3), null);
  assert.equal(asnAt('ASN 3333', 2), null);
  assert.equal(asnAt('BAS3333 and AS3333x', 3), null);
  assert.equal(asnAt('BAS3333 and AS3333x', 14), null);
  assert.equal(asnAt('AS12345678901', 4), null);
  assert.equal(asnAt(null, 0), null);
});

test('the name in an answer of RIPEstat as-overview', () => {
  assert.equal(holderOf({ data: { holder: 'FIBERTELECOM-AS Fiber Telecom S.p.A.', resource: '41327' } }), 'FIBERTELECOM-AS Fiber Telecom S.p.A.');
  assert.equal(holderOf({ data: { holder: null } }), '');
  assert.equal(holderOf({ data: {} }), '');
  assert.equal(holderOf(null), '');
  assert.equal(holderOf({ data: { holder: 'x'.repeat(500) } }).length, 200);
});

test('a request that failed gives no name (null, asked again later), an answer without a holder gives an empty one', () => {
  const ok = { status: 'ok', data: { holder: 'AS6453 - TATA COMMUNICATIONS (AMERICA) INC', resource: '6453' } };
  assert.equal(nameIn(true, ok), 'AS6453 - TATA COMMUNICATIONS (AMERICA) INC');
  assert.equal(nameIn(true, { status: 'ok', data: { holder: null } }), '');
  assert.equal(nameIn(true, { data: { holder: '' } }), '');
  assert.equal(nameIn(false, ok), null);                                     // an HTTP error, even with a body
  assert.equal(nameIn(true, null), null);                                    // a body that is not JSON
  assert.equal(nameIn(true, { status: 'error', messages: [['error', 'rate limit']] }), null);
  assert.equal(nameIn(true, { status: 'error', data: { holder: 'x' } }), null);
  assert.equal(nameIn(true, { status: 'ok' }), null);
  assert.equal(nameIn(true, 'text'), null);
});

test('the names kept in the tab: the empty ones (requests that failed, before 1.118.1) and anything else odd are left out', () => {
  assert.deepEqual(storedNames('{"6453":"","3356":"LEVEL3","1299":"TWELVE99 Arelion Sweden AB"}'), [['1299', 'TWELVE99 Arelion Sweden AB'], ['3356', 'LEVEL3']]);   // numeric keys come in their order
  assert.deepEqual(storedNames('{"6453":"  ","x":"a","0":"zero","3356":null,"174":7}'), []);
  assert.deepEqual(storedNames(null), []);
  assert.deepEqual(storedNames(''), []);
  assert.deepEqual(storedNames('not json'), []);
  assert.deepEqual(storedNames('["3356"]'), []);
  assert.deepEqual(storedNames('null'), []);
});

test('the text of the tooltip, and none without a name', () => {
  assert.equal(tooltipText('41327', 'FIBERTELECOM-AS Fiber Telecom S.p.A.'), 'AS41327: FIBERTELECOM-AS Fiber Telecom S.p.A.');
  assert.equal(tooltipText('64496', ''), '');
});

test('the number is said once when the registry repeats it (ARIN), and only that number', () => {
  assert.equal(tooltipText('6453', 'AS6453 - TATA COMMUNICATIONS (AMERICA) INC'), 'AS6453: TATA COMMUNICATIONS (AMERICA) INC');
  assert.equal(tooltipText('6453', 'AS6453'), '');
  assert.equal(tooltipText('645', 'AS6453 - TATA'), 'AS645: AS6453 - TATA');
});

test('the name alone, for the tooltip of a chart that already says the number', () => {
  assert.equal(nameText('6453', 'AS6453 - TATA COMMUNICATIONS (AMERICA) INC'), 'TATA COMMUNICATIONS (AMERICA) INC');
  assert.equal(nameText('6939', 'HURRICANE - Hurricane Electric LLC'), 'HURRICANE - Hurricane Electric LLC');
  assert.equal(nameText('6939', ''), '');
});

test('a number that is assigned to no network: what it is, at the ends of each range, and nothing for the numbers around them', () => {
  const kinds = [[/^AS_TRANS/, 23456], [/documentation/, 64496, 64511, 65536, 65551], [/private use/, 64512, 65534, 4200000000, 4200000178, 4294967294],
    [/^reserved, the last/, 65535, 4294967295], [/^reserved by IANA$/, 65552, 131071]];
  for (const [re, ...asns] of kinds) for (const n of asns) assert.match(specialUse(String(n)), re, String(n));
  for (const n of [1, 112, 3333, 23455, 23457, 64495, 131072, 4199999999]) assert.equal(specialUse(String(n)), '', String(n));
  assert.equal(tooltipText('4200000178', specialUse('4200000178')), 'AS4200000178: reserved for private use (RFC 6996)');
});

test('the special numbers are those of the resources page', () => {
  for (const [from, to] of [[23450, 23460], [64490, 65560], [131060, 131080], [4199999990, 4200000010], [4294967290, 4294967295]]) {
    for (let n = from; n <= to; n++) assert.equal(specialUse(String(n)) !== '', reservedKind(n) !== null, String(n));
  }
});

test('the box goes under the element, aligned to its left edge', () => {
  assert.deepEqual(place({ left: 100, top: 200, bottom: 220 }, 180, 24, 1280, 800), { left: 100, top: 226 });
});

test('over the element when there is no room below, under it when there is no room above either', () => {
  assert.deepEqual(place({ left: 100, top: 760, bottom: 780 }, 180, 24, 1280, 800), { left: 100, top: 730 });
  assert.deepEqual(place({ left: 100, top: 10, bottom: 30 }, 180, 900, 1280, 800), { left: 100, top: 36 });
});

test('inside the window: 8 px from the right edge, and from the left one on a narrow screen', () => {
  assert.deepEqual(place({ left: 1200, top: 200, bottom: 220 }, 180, 24, 1280, 800), { left: 1092, top: 226 });
  assert.deepEqual(place({ left: -40, top: 200, bottom: 220 }, 180, 24, 1280, 800), { left: 8, top: 226 });
  assert.deepEqual(place({ left: 50, top: 200, bottom: 220 }, 400, 24, 360, 800), { left: 8, top: 226 });
});

test('the flag of a country: the file of its two-letter code, and none for a code that is no country', () => {
  assert.equal(flagSrc('IT'), '/img/flags/it.svg');
  assert.equal(flagSrc(' us '), '/img/flags/us.svg');
  assert.equal(flagSrc('EU'), '/img/flags/eu.svg');
  for (const cc of ['ZZ', 'AP', '', null, 'ITA', 'I', '../x', 'i1']) assert.equal(flagSrc(cc), null, String(cc));
});

test('the country of a value of the registry file', () => {
  assert.equal(countryIn('ITr'), 'IT');
  assert.equal(countryIn('US'), 'US');
  for (const v of ['ZZr', '', undefined, 'itr', 'ITALY']) assert.equal(countryIn(v), '', String(v));
});

console.log(`${passed} tests passed`);
