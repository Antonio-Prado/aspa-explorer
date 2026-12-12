// Unit tests for site/valley.js (no dependencies). Run with: node scripts/test-valley.mjs
// The cases are the valleys that AS41327 showed on 2026-10-20, with the ASPAs and the registry objects as they were that day (shortened).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { verify, parsePath } = require('../site/verify.js');
const { roles } = require('../site/irr.js');
const { breakers, dominantUpstream, explain, words, hops, neighbourReading, squeeze, squeezeWords } = require('../site/valley.js');
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };
const attrs = (...lines) => lines.map((l) => { const i = l.indexOf(': '); return { name: l.slice(0, i), value: l.slice(i + 2) }; });
const aspas = (obj) => new Map(Object.entries(obj).map(([k, v]) => [k, new Set(v)]));
const run = (text, a, ctx, ixp) => { const v = verify(a, parsePath(text).path, 'down'); return { v, r: explain(v, a, ctx, ixp) }; };
const ctxOf = (irr, caida, observed) => ({ irr: new Map(irr), caida: caida || null, observed: new Map(observed || []) });

const FT = ['AS1299', 'AS2914', 'AS3223', 'AS3257', 'AS3356', 'AS3491', 'AS6453', 'AS6762'];

test('Connesi and Zayo: its own IRR says transit, adding it clears the path', () => {
  const a = aspas({ AS41327: FT, AS15605: ['AS3356', 'AS6762', 'AS12637', 'AS41327', 'AS56911'] });
  const connesi = roles(attrs('remarks: TRANSITS', 'remarks: -- Zayo --', 'mp-import: from AS6461 accept ANY', 'mp-export: to AS6461 announce AS15605:AS-CONNESI'));
  const { v, r } = run('15605 6461 41327', a, ctxOf([[15605, connesi]]));
  assert.equal(v.result, 'Invalid');
  assert.deepEqual(breakers(v).map((b) => [b.side, b.customer, b.provider]), [['up', 'AS41327', 'AS6461'], ['down', 'AS15605', 'AS6461']]);
  assert.equal(r.kind, 'gap');
  const w = words(r);
  assert.match(w.lead, /Probably a gap/);
  assert.deepEqual(w.ask, [{ as: 'AS15605', add: 'AS6461', clears: 'Valid' }]);
  assert.match(w.body, /With AS6461 in the ASPA of AS15605 this path would be Valid/);
});

test('with Zayo in the ASPA of Connesi the path is no longer a valley', () => {
  const a = aspas({ AS41327: FT, AS15605: ['AS3356', 'AS6461', 'AS6762', 'AS12637', 'AS41327', 'AS56911'] });
  assert.equal(verify(a, parsePath('15605 6461 41327').path, 'down').result, 'Valid');
});

test('RASCOM and Rostelecom: the provider says that RASCOM is its customer, CAIDA agrees', () => {
  const a = aspas({ AS41327: FT, AS3257: ['AS0'], AS20764: ['AS3356'] });
  const rascom = roles(attrs('import: from AS12389 accept ANY', 'export: to AS12389 announce AS20764:AS-RASCOM'));
  const rostelecom = roles(attrs('remarks: Transit', 'import: from AS3257 accept ANY', 'export: to AS20764 announce ANY'));
  const { v, r } = run('20764 12389 3257 41327', a, ctxOf([[20764, rascom], [12389, rostelecom]], { 20764: [12389] }));
  assert.equal(v.result, 'Invalid');
  assert.equal(r.kind, 'gap');
  const ask = words(r).ask;
  assert.deepEqual(ask.map((x) => [x.as, x.add]), [['AS20764', 'AS12389']]);
  // GTT to Rostelecom is the other breaker: Rostelecom declares GTT as its own provider, so it counts against, not for
  const up = r.breakers.find((b) => b.side === 'up');
  assert.equal(up.kind, 'none');
  assert.match(up.against[0].text, /the other way round/);
});

test('FNXTEC and Hurricane Electric: only the paths that RIPEstat sees say that it is its upstream', () => {
  const a = aspas({ AS41327: FT, AS60503: ['AS1031', 'AS3257', 'AS9002'] });
  const ft = roles(attrs('import: from AS6939 accept AS-HURRICANE', 'export: to AS6939 announce AS41327:AS-CUSTOMERS'));
  const left = [{ asn: 6939, type: 'left', power: 51449 }, { asn: 3257, type: 'left', power: 1928 }, { asn: 9498, type: 'uncertain', power: 5622 }];
  const { r } = run('60503 6939 41327', a, ctxOf([[41327, ft], [60503, null]], { 60503: [3257, 9002] }, [[60503, left]]));
  assert.equal(r.kind, 'maybe');
  const down = r.breakers.find((b) => b.side === 'down');
  assert.equal(down.kind, 'maybe');
  assert.match(down.forIt[0].text, /RIPEstat sees AS6939 right before AS60503 in 96% of the paths/);
  // the peer that FT declares is the reason why its ASPA is right to leave HE out: it counts against
  const up = r.breakers.find((b) => b.side === 'up');
  assert.equal(up.kind, 'none');
  assert.match(up.against[0].text, /sets of prefixes only/);
  assert.equal(words(r).ask[0].clears, 'Valid');
});

test('NetIX: an exchange-point AS in the valley and nothing else that explains it', () => {
  const a = aspas({ AS41327: FT, AS40994: ['AS174', 'AS1299'] });
  const ft = roles(attrs('remarks: IXP', 'import-via: AS57463 from AS-ANY accept ANY'));
  const { r } = run('40994 57463 41327', a, ctxOf([[41327, ft], [40994, null]], { 41327: [1299], 40994: [174] }), new Set([57463]));
  assert.equal(r.kind, 'ixp');
  assert.deepEqual(r.ixps, ['AS57463']);
  assert.match(words(r).body, /RFC 7947/);
  // if AS57463 is the route server of an exchange where both ASes next to it are clients, each has to list it: who to ask, and what it
  // would clear (here either listing clears the path)
  assert.deepEqual(r.members.map((m) => [m.as, m.rs]), [['AS41327', 'AS57463'], ['AS40994', 'AS57463']]);
  assert.match(words(r).body, /where AS41327 and AS40994 are clients, each has to list AS57463 in its ASPA/);
  assert.deepEqual(words(r).ask.map((x) => [x.as, x.add]), [['AS41327', 'AS57463'], ['AS40994', 'AS57463']]);
});

test('an exchange-point AS in the valley: only the clients whose listing would clear the path are named', () => {
  // AS10 lists AS20, AS20 and AS30 list AS99 only, AS600 is in the list: AS20 or AS30 listing AS600 would each clear the path
  const a = aspas({ AS10: ['AS20'], AS20: ['AS99'], AS30: ['AS99'] });
  const { r } = run('50 30 600 20 10', a, ctxOf([], {}), new Set([600]));
  assert.equal(r.kind, 'ixp');
  assert.deepEqual(r.members.map((m) => m.as), ['AS20', 'AS30']);
  // a client without an ASPA is not the cause, and is not named: with AS30 out of the ASPAs only AS20 is left
  const b = aspas({ AS10: ['AS20'], AS20: ['AS99'], AS40: ['AS99'] });
  const two = run('50 40 30 600 20 10', b, ctxOf([], {}), new Set([600])).r;
  assert.equal(two.members.every((m) => m.as !== 'AS30'), true);
  // when no listing clears the path, no client is named and the reading stays neutral
  const c = aspas({ AS10: ['AS20'], AS20: ['AS99'], AS30: ['AS99'], AS50: ['AS99'], AS60: ['AS99'] });
  const none = run('70 60 50 30 600 20 10', c, ctxOf([], {}), new Set([600])).r;       // the valley goes on above AS30: AS600, AS30, AS50
  assert.equal(none.kind, 'ixp');
  assert.equal(none.members.length, 0);
  assert.doesNotMatch(words(none).body, /has to list/);
  assert.deepEqual(words(none).ask, []);
});

test('a route server right above the origin: the routes and an import-via in the IRR object agree that it belongs in the ASPA', () => {
  const ft = roles(attrs('remarks: IXP', 'import-via: AS57463 from AS-ANY accept ANY'));
  const out = neighbourReading(false, 57463, ft, null, 'route server');
  assert.equal(out.kind, 'probably-missing');
  assert.deepEqual(out.against, []);
  assert.match(out.sources.join('; '), /intermediary/);
  assert.equal(neighbourReading(true, 57463, ft, null, 'route server').kind, 'agrees');   // listed, as the examples ask
  assert.equal(neighbourReading(true, 57463, ft, null, null).kind, 'aspa-only');          // without the routes, as before
  // without an import-via for it in the object, the list alone is only a lead: maybe missing
  assert.equal(neighbourReading(false, 57463, null, null, 'route server').kind, 'maybe-missing');
});

test('Hopus: CAIDA says provider, the IRR object calls it an intermediary: possibly, with the objection said', () => {
  const a = aspas({ AS41327: FT, AS6830: ['AS1299'] });
  const ft = roles(attrs('remarks: IXP', 'import-via: AS44530 from AS-ANY accept ANY'));
  const { r } = run('6830 44530 41327', a, ctxOf([[41327, ft], [6830, null]], { 41327: [1299, 44530] }));
  assert.equal(r.kind, 'maybe');
  const w = words(r);
  assert.match(w.body, /CAIDA infers AS44530 as a provider of AS41327/);
  assert.match(w.body, /Against it: the IRR object of AS41327 describes AS44530 as an intermediary/);
});

test('nothing explains it: the words do not accuse and do not absolve', () => {
  const a = aspas({ AS10: ['AS11'], AS11: ['AS12'], AS14: ['AS15'] });
  const { v, r } = run('14 13 11 10', a, ctxOf([[11, roles(attrs('import: from AS99 accept ANY'))], [13, null], [14, null]], { 11: [12], 14: [15] }));
  assert.equal(v.result, 'Invalid');
  assert.equal(r.kind, 'none');
  const w = words(r);
  assert.match(w.lead, /Nothing read here explains/);
  assert.match(w.body, /a leak or a forged path/);
  assert.deepEqual(w.ask, []);
});

test('no registry answer and no CAIDA: not enough data', () => {
  const a = aspas({ AS41327: FT, AS60503: ['AS1031'] });
  const { r } = run('60503 6939 41327', a, ctxOf([]));
  assert.equal(r.kind, 'nodata');
  assert.match(words(r).lead, /Not enough data/);
});

test('dominantUpstream wants the first of the left neighbours with a quarter of them', () => {
  assert.equal(dominantUpstream([{ asn: 1, type: 'left', power: 10 }, { asn: 2, type: 'left', power: 90 }], 1), null);
  assert.equal(dominantUpstream([{ asn: 1, type: 'left', power: 30 }, { asn: 2, type: 'left', power: 10 }], 1).share, 0.75);
  assert.equal(dominantUpstream([{ asn: 1, type: 'right', power: 99 }], 1), null);
  assert.equal(dominantUpstream(null, 1), null);
});

test('hops: what each source says about each hop, in the order of the path from the origin', () => {
  const a = aspas({ AS41327: FT, AS15605: ['AS3356'] });
  const connesi = roles(attrs('remarks: Transit', 'import: from AS6461 accept ANY'));
  const v = verify(a, parsePath('15605 6461 41327').path, 'down');
  const h = hops(v, a, ctxOf([[15605, connesi]], { 15605: [6461] }));
  assert.equal(h.length, 2);
  assert.deepEqual([h[0].a, h[0].b], ['AS41327', 'AS6461']);
  assert.deepEqual(h[0].aspa, ['AS41327 does not list AS6461', 'AS6461 publishes no ASPA']);
  assert.equal(h[0].caida, 'no relation');
  assert.equal(h[1].caida, 'AS6461 is a provider of AS15605');
  assert.deepEqual(h[1].irr, ['IRR of AS15605 on AS6461: a transit provider']);
});

test('neighbours: an unlisted transit of the IRR object is probably a missing provider, a peer is not', () => {
  const ft = roles(attrs('remarks: Transit', 'import: from AS44530 accept ANY', 'remarks: Peering', 'import: from AS6939 accept AS-HE', 'export: to AS6939 announce AS41327:AS-CUSTOMERS'));
  const a = neighbourReading(false, 44530, ft, [44530], 'weak');
  assert.equal(a.kind, 'probably-missing');
  assert.deepEqual(a.sources, ['a transit provider in its IRR object', 'a provider for CAIDA']);
  const b = neighbourReading(false, 6939, ft, [1299], null);
  assert.equal(b.kind, 'other');
  assert.match(b.against[0], /sets of prefixes only/);
});

test('neighbours: only CAIDA or only the routes is "maybe", and an unlisted neighbour that nothing mentions says nothing', () => {
  assert.equal(neighbourReading(false, 7, undefined, [7], null).kind, 'maybe-missing');
  assert.equal(neighbourReading(false, 7, null, [1], 'provider').kind, 'maybe-missing');
  assert.equal(neighbourReading(false, 7, null, [1], 'weak').kind, 'none');
  assert.equal(neighbourReading(false, 7, undefined, null, null).kind, 'none');
});

test('neighbours: a listed one is confirmed by any source, and "only the ASPA" when the sources were asked and say nothing', () => {
  const r = roles(attrs('remarks: Transit', 'import: from AS3356 accept ANY'));
  assert.equal(neighbourReading(true, 3356, r, [], null).kind, 'agrees');
  assert.equal(neighbourReading(true, 3491, r, [], null).kind, 'aspa-only');
  assert.equal(neighbourReading(true, 3491, undefined, null, null).kind, 'none');
});

// the path of 15 November 2026: AS6762 declares no provider, AS12735 does not list AS6939
const SQ = aspas({ AS59715: ['AS6762', 'AS12874'], AS6762: ['AS0'], AS12735: ['AS3257', 'AS6762'], AS206271: ['AS60707'] });
test('an AS between two that both refuse it as a provider: named, with the two readings, in either direction', () => {
  for (const dir of ['up', 'down']) {
    const v = verify(SQ, parsePath('206271 60707 12735 6939 6762 59715').path, dir);
    assert.equal(v.result, 'Invalid');
    const s = squeeze(v, SQ);
    assert.deepEqual(s, { between: ['AS6939'], left: 'AS6762', right: 'AS12735', leftZero: true, rightZero: false, ifLeft: null, ifRight: 'Unknown' });
    const [what, readings] = squeezeWords(s);
    assert.equal(what, 'AS6939 is between two ASes that both say it is not their provider: AS6762 declares no provider (AS0), and the ASPA of AS12735 does not list AS6939.');
    assert.match(readings, /a route leak, where AS6939 passed on to AS12735 a route that it learned from AS6762/);
    assert.match(readings, /with AS6939 in the ASPA of AS12735 the path would be Unknown/);
    assert.doesNotMatch(readings, /in the ASPA of AS6762/, 'an AS that declares no provider cannot be missing one');
  }
});

test('the ramps that meet leave nothing between them; two networks without providers leave only the leak', () => {
  assert.equal(squeeze(verify(SQ, parsePath('6939 6762 59715').path, 'down'), SQ), null, 'one lateral hop at the top');
  assert.equal(squeeze(verify(SQ, parsePath('6762 59715').path, 'up'), SQ), null);
  const two = aspas({ AS1: ['AS0'], AS3: ['AS0'] });
  const s = squeeze(verify(two, parsePath('3 2 1').path, 'down'), two);
  assert.deepEqual([s.between, s.ifLeft, s.ifRight], [['AS2'], null, null]);
  assert.match(squeezeWords(s)[1], /both ASes declare that they have no provider/);
  const wide = aspas({ AS1: ['AS9'], AS4: ['AS9'] });
  const w = squeeze(verify(wide, parsePath('4 3 2 1').path, 'down'), wide);
  assert.deepEqual(w.between, ['AS2', 'AS3']);
  assert.match(squeezeWords(w)[0], /^AS2, AS3 are in neither ramp: the ASPA of AS1 does not list AS2, and the ASPA of AS4 does not list AS3\.$/);
  assert.equal(w.ifLeft, 'Unknown', 'with AS2 in the ASPA of AS1 the up-ramp can go on: AS2 and AS3 publish nothing');
});

console.log(`${passed} tests passed`);
