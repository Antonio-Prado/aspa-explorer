// Unit tests for scripts/mrt.mjs and scripts/build-leaks.mjs (no dependencies). Run with: node scripts/test-leaks.mjs
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { readRib, readAsPath, dumpTime, prefixText, v6Text } from './mrt.mjs';
import { createRequire as cr } from 'node:module';
import { PLACE_PREFIXES, Leaks, classify, spanOf, aspaMap, relations, byAs, addHistory, withRetry, intact, dumpUrl, dayDumpUrls, previousDay, pickLatestRib, rvListing, isRis, COLLECTORS, MAX_PLACES, MAX_DUMP_AGE, tooOld, ribTime, latestDumpUrl, IXP_KEPT } from './build-leaks.mjs';

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('ok  ', name); };

// ---- a small MRT dump, built by hand
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const rec = (type, subtype, body) => Buffer.concat([u32(1792200000), u16(type), u16(subtype), u32(body.length), body]);
const peerIndex = (ases) => rec(13, 1, Buffer.concat([u32(0), u16(0), u16(ases.length), ...ases.map((a) => Buffer.concat([Buffer.from([2]), u32(0), u32(0), u32(a)]))]));
const attrs = (segments) => {
  const origin = Buffer.from([0x40, 1, 1, 0]);
  const body = Buffer.concat(segments.map(([t, list]) => Buffer.concat([Buffer.from([t, list.length]), ...list.map(u32)])));
  return Buffer.concat([origin, Buffer.from([0x50, 2]), u16(body.length), body]);
};
const rib = (subtype, entries) => rec(13, subtype, Buffer.concat([u32(0), Buffer.from([24, 193, 0, 0]), u16(entries.length),
  ...entries.map(([peer, segs]) => { const a = attrs(segs); return Buffer.concat([u16(peer), u32(1792100000), u16(a.length), a]); })]));
const dump = Buffer.concat([
  peerIndex([100, 200]),
  rib(2, [[0, [[2, [100, 30, 10]]]], [1, [[2, [200, 20, 10]]]], [1, [[1, [7, 8]]]]]),   // the last has an AS_SET
  rec(12, 1, Buffer.alloc(8)),                                                           // not a TABLE_DUMP_V2 record
  rib(4, [[0, [[2, [100, 10]], [2, [10]]]]]),
]);

await test('an MRT dump: peers, AS paths, AS_SETs skipped, other records ignored', async () => {
  const got = [];
  // the stream is cut in awkward places on purpose
  const stream = Readable.from([dump.subarray(0, 5), dump.subarray(5, 70), dump.subarray(70, 71), dump.subarray(71)]);
  const stats = await readRib(stream, (peerAs, path, n) => got.push([peerAs, Array.from(path.subarray(0, n))]));
  assert.deepEqual(got, [[100, [100, 30, 10]], [200, [200, 20, 10]], [100, [100, 10, 10]]]);
  assert.equal(stats.entries, 3);
  assert.equal(stats.skipped, 1);
});

await test('the prefix of each route, as text, made only when it is asked for', async () => {
  const got = [];
  await readRib(Readable.from([dump]), (peerAs, path, n, plen, v6, prefixOf) => got.push([plen, v6, prefixOf(), prefixOf()]));
  assert.deepEqual(got, [[24, false, '193.0.0.0/24', '193.0.0.0/24'], [24, false, '193.0.0.0/24', '193.0.0.0/24'], [24, true, 'c100::/24', 'c100::/24']]);
});

await test('IPv6 prefixes are written as RIPEstat writes them (RFC 5952), and bits past the length are dropped', () => {
  assert.equal(v6Text([0x2001, 0xdb8, 0, 0, 0, 0, 0, 1]), '2001:db8::1');
  assert.equal(v6Text([0x2001, 0xdb8, 0, 1, 1, 1, 1, 1]), '2001:db8:0:1:1:1:1:1');             // one zero group stays
  assert.equal(v6Text([0, 0, 0, 0, 0, 0, 0, 0]), '::');
  assert.equal(v6Text([0x2001, 0, 0, 1, 0, 0, 0, 1]), '2001:0:0:1::1');                         // the longest run
  assert.equal(v6Text([1, 0, 0, 2, 0, 0, 3, 4]), '1::2:0:0:3:4');                                 // the first of two as long
  assert.equal(v6Text([0x2a05, 0x3e04, 0, 0, 0, 0, 0, 0]), '2a05:3e04::');
  assert.equal(prefixText(Buffer.from([0x2a, 0x05, 0x3e, 0x04]), 0, 32, true), '2a05:3e04::/32');
  assert.equal(prefixText(Buffer.from([0x26, 0x02, 0xff, 0x03, 0x00, 0x1b]), 0, 48, true), '2602:ff03:1b::/48');
  assert.equal(prefixText(Buffer.from([10, 1, 3]), 0, 23, false), '10.1.2.0/23');
  assert.equal(prefixText(Buffer.from([]), 0, 0, false), '0.0.0.0/0');
  assert.equal(prefixText(Buffer.from([]), 0, 0, true), '::/0');
});

await test('an AS_PATH with a segment that is not a sequence is refused', () => {
  const out = new Uint32Array(8);
  const b = Buffer.concat([Buffer.from([2, 2]), u32(5), u32(6)]);
  assert.equal(readAsPath(b, 0, b.length, out), 2);
  assert.deepEqual(Array.from(out.subarray(0, 2)), [5, 6]);
  assert.equal(readAsPath(Buffer.concat([Buffer.from([1, 1]), u32(5)]), 0, 6, out), -1);
});

// ---- the leaks
const aspas = aspaMap([
  { customer: 'AS10', providers: ['AS20'] }, { customer: 'AS20', providers: ['AS99'] }, { customer: 'AS40', providers: ['AS99'] },
]);

await test('a path with a valley is invalid and is grouped by its place', () => {
  const l = new Leaks(aspas);
  l.add(500, 'rrc00', [50, 40, 30, 20, 10]);                // origin 10 -> 20 (provider) -> 30 -> 40 -> 50: a valley
  l.add(501, 'rrc00', [50, 40, 30, 20, 10]);
  l.add(502, 'rrc01', [20, 10]);                             // valid
  l.add(503, 'rrc00', [60, 70, 80]);                         // no ASPA at all
  const r = l.result();
  assert.equal(r.total.routes, 4);
  assert.equal(r.total.invalid, 2);
  assert.equal(r.places, 1);
  const g = r.groups[0];
  assert.deepEqual([g.from, g.to, g.between], ['AS20', 'AS40', ['AS30']]);
  assert.deepEqual([g.routes, g.feeders, g.origins, g.kind, g.caida], [2, 2, 1, 'unclear', 'unknown']);
  assert.deepEqual(g.example, ['AS50', 'AS40', 'AS30', 'AS20', 'AS10']);
});

await test('a place keeps the first prefixes that RIS saw with it, no more than PLACE_PREFIXES and none of RouteViews', () => {
  const l = new Leaks(aspas);
  const pf = (t) => () => t;
  l.add(1, 'route-views2', [50, 40, 30, 20, 10], 24, false, pf('10.9.0.0/24'));             // RouteViews: the place, no prefix
  for (let i = 0; i < PLACE_PREFIXES + 3; i++) l.add(2, 'rrc00', [50, 40, 30, 20, 10], 24, false, pf(`10.0.${i % (PLACE_PREFIXES + 2)}.0/24`));
  l.add(3, 'rrc01', [20, 10], 24, false, () => { throw new Error('asked for the prefix of a valid route'); });
  l.add(4, 'route-views3', [50, 40, 31, 20, 10], 24, false, pf('10.8.0.0/24'));             // a place that only RouteViews sees
  const r = l.result();
  const one = r.groups.find((g) => g.between[0] === 'AS30'), two = r.groups.find((g) => g.between[0] === 'AS31');
  assert.deepEqual(one.prefixes, Array.from({ length: PLACE_PREFIXES }, (_, i) => `10.0.${i}.0/24`));
  assert.deepEqual(two.prefixes, []);
  const none = new Leaks(aspas);
  none.add(1, 'rrc00', [50, 40, 30, 20, 10]);                                                    // no prefixOf: an empty list
  assert.deepEqual(none.result().groups[0].prefixes, []);
});

await test('prepending, a route server and a path of one AS are handled', () => {
  const l = new Leaks(aspas);
  l.add(1, 'rrc00', [50, 40, 30, 20, 20, 10]);              // AS30, a route server that puts its AS in the paths, stays, as in a router
  l.add(2, 'rrc00', [10]);
  assert.equal(l.total.routes, 2);
  assert.equal(l.total.valid, 1);
  assert.equal(l.total.invalid, 1);
  assert.deepEqual(l.result().groups[0].between, ['AS30']);                  // the valley is at the route server itself
  assert.deepEqual(l.result().groups[0].example, ['AS50', 'AS40', 'AS30', 'AS20', 'AS10']);
});

await test('CAIDA relations: provider, customer, peer or unknown', () => {
  const rel = relations('# comment\n1|2|-1|bgp\n3|4|0|bgp\n');
  assert.equal(rel(2, 1), 'provider');      // 1 is a provider of 2
  assert.equal(rel(1, 2), 'customer');
  assert.equal(rel(3, 4), 'peer');
  assert.equal(rel(4, 3), 'peer');
  assert.equal(rel(1, 9), 'unknown');
});

await test('the kind of a place: a gap in an ASPA, a leak, or unclear, by what CAIDA says of the first AS after the ramp', () => {
  const rels = { 20: 'provider', 21: 'peer', 22: 'customer' };
  const asp = aspaMap([{ customer: 'AS10', providers: ['AS99'] }, { customer: 'AS40', providers: ['AS99'] }]);
  const l = new Leaks(asp, (c, n) => rels[n] || 'unknown');
  l.add(1, 'rrc00', [50, 40, 30, 20, 10]);        // valley after AS10, first AS after the ramp is AS20: a provider of AS10 per CAIDA
  l.add(2, 'rrc00', [50, 40, 30, 21, 10]);        // AS21 is a peer: a leak by AS21
  l.add(3, 'rrc00', [50, 40, 30, 22, 10]);        // AS22 is a customer: a leak by AS22
  l.add(4, 'rrc00', [50, 40, 30, 23, 10]);        // nothing known about AS23
  const r = l.result();
  assert.deepEqual(r.kinds, { gap: 1, leak: 2, unclear: 1 });
  assert.deepEqual(r.leakers.map((x) => x.asn).sort(), ['AS21', 'AS22']);
  assert.deepEqual(r.gaps.map((x) => [x.customer, x.missing]), [['AS10', 'AS20']]);
  assert.equal(new Leaks(asp).result().places, 0);
});

await test('the by-AS index: valley members, the customer of a gap, few feeders and unclear places left out', () => {
  const g = (kind, from, between, feeders, routes = 1) => ({ kind, from, to: 'AS9', between, feeders, routes });
  const idx = byAs([g('leak', 'AS1', ['AS2', 'AS3'], 5, 10), g('gap', 'AS1', ['AS4'], 4), g('gap', 'AS7', ['AS2'], 2), g('unclear', 'AS8', ['AS5'], 9)]);
  assert.deepEqual(Object.keys(idx).sort(), ['AS1', 'AS2', 'AS3', 'AS4']);
  assert.deepEqual(idx.AS1.map((x) => [x.role, x.kind]), [['gap', 'gap']]);
  assert.deepEqual(idx.AS2.map((x) => x.role), ['valley']);
  assert.equal(byAs([g('leak', 'AS1', ['AS2'], 5), g('leak', 'AS1', ['AS2', 'AS6'], 6)], 3, 1).AS2.length, 1);
});

await test('the history keeps one row a day, in order, and a rerun replaces the day', () => {
  const doc = (invalid) => ({ total: { routes: 100, invalid, unknown: 40 }, places: 5, kinds: { leak: 2, gap: 3, unclear: 0 } });
  let rows = addHistory([], '2026-10-17', doc(7));
  rows = addHistory(rows, '2026-10-16', doc(6));
  rows = addHistory(rows, '2026-10-17', doc(8));
  assert.deepEqual(rows.map((r) => [r.date, r.invalid]), [['2026-10-16', 6], ['2026-10-17', 8]]);
  assert.equal(rows[1].leak, 2);
});

await test('the table dump of a collector: the latest, or the one of a day', () => {
  assert.equal(dumpUrl('rrc10'), 'https://data.ris.ripe.net/rrc10/latest-bview.gz');
  assert.equal(dumpUrl('rrc10', '20261010'), 'https://data.ris.ripe.net/rrc10/2026.10/bview.20261010.0000.gz');
  assert.equal(COLLECTORS.split(',').filter(isRis).length, 21);
  assert.equal(COLLECTORS.split(',').filter((c) => !isRis(c)).length, 29);
  assert.equal(new Set(COLLECTORS.split(',')).size, 50);
  assert.equal(dumpUrl('route-views2', '20261010'), 'https://archive.routeviews.org/bgpdata/2026.10/RIBS/rib.20261010.0000.bz2');
  assert.equal(dumpUrl('route-views.sg', '20261010'), 'https://archive.routeviews.org/route-views.sg/bgpdata/2026.10/RIBS/rib.20261010.0000.bz2');
  assert.equal(rvListing('route-views3', '2026.10'), 'https://archive.routeviews.org/route-views3/bgpdata/2026.10/RIBS/');
  assert.throws(() => dumpUrl('route-views2'));
});

await test('the dumps of 00:00 UTC of a day: RouteViews also named after the minute before', () => {
  assert.equal(previousDay('20261001'), '20260930');
  assert.equal(previousDay('20260301'), '20260228');
  assert.equal(previousDay('20260101'), '20251231');
  assert.deepEqual(dayDumpUrls('rrc00', '20260906'), ['https://data.ris.ripe.net/rrc00/2026.09/bview.20260906.0000.gz']);
  assert.deepEqual(dayDumpUrls('route-views.eqix', '20260906'), [
    'https://archive.routeviews.org/route-views.eqix/bgpdata/2026.09/RIBS/rib.20260906.0000.bz2',
    'https://archive.routeviews.org/route-views.eqix/bgpdata/2026.09/RIBS/rib.20260905.2359.bz2',
  ]);
  assert.equal(dayDumpUrls('route-views2', '20261001')[1], 'https://archive.routeviews.org/bgpdata/2026.09/RIBS/rib.20260930.2359.bz2');
});

await test('the newest RouteViews RIB of a listing', () => {
  const html = '<a href="rib.20261016.2200.bz2">x</a><a href="rib.20261017.0000.bz2">y</a><a href="rib.20261017.1400.bz2">z</a><a href="updates.20261017.1400.bz2">u</a>';
  assert.equal(pickLatestRib(html), 'rib.20261017.1400.bz2');
  assert.equal(pickLatestRib('<html>empty</html>'), null);
});

await test('the networks that feed the collectors are counted once, whichever collector they feed', () => {
  const l = new Leaks(new Map());
  l.add(500, 'rrc00', [50, 40]); l.add(500, 'route-views2', [50, 41]); l.add(501, 'rrc00', [51, 40]);
  const r = l.result();
  assert.equal(r.total.feeders, 2);
  assert.equal(r.total.routes, 3);
  assert.equal(addHistory([], '2026-10-17', { total: r.total, places: 0, kinds: { leak: 0, gap: 0, unclear: 0 } })[0].feeders, 2);
});

await test('each collector, and the same places seen by RIS, by RouteViews or by both', () => {
  const asp = aspaMap([{ customer: 'AS10', providers: ['AS99'] }, { customer: 'AS40', providers: ['AS99'] }]);
  const rel = (c, n) => (n === 21 ? 'peer' : 'unknown');
  const l = new Leaks(asp, rel);
  const leak = (peer, collector, mid) => l.add(peer, collector, [50, 40, 30, mid, 10]);   // 10 -> mid -> 30 -> 40 -> 50: a valley
  leak(1, 'rrc00', 21); leak(2, 'rrc01', 21); leak(3, 'rrc00', 21);                       // the place of AS21: RIS
  leak(1, 'route-views2', 21); leak(4, 'route-views2', 21);                               // the same place: RouteViews too
  leak(5, 'route-views.sg', 23);                                                          // another place, RouteViews alone (unknown relation)
  l.add(6, 'rrc01', [99, 10]);                                                            // a valid route
  const r = l.result();
  const pc = r.per_collector;
  assert.deepEqual([pc.rrc00.source, pc['route-views2'].source], ['RIS', 'RouteViews']);
  assert.deepEqual([pc.rrc00.routes, pc.rrc00.invalid, pc.rrc00.feeders, pc.rrc00.places, pc.rrc00.only], [2, 2, 2, 1, 0]);
  assert.deepEqual([pc['route-views.sg'].places, pc['route-views.sg'].only], [1, 1]);
  assert.equal(pc.rrc01.routes, 2);
  assert.deepEqual([r.comparison.all.both, r.comparison.all.ris, r.comparison.all.rv], [1, 0, 1]);
  assert.deepEqual(r.comparison.all.kinds.leak, { both: 1, ris: 0, rv: 0 });
  assert.deepEqual(r.comparison.all.kinds.unclear, { both: 0, ris: 0, rv: 1 });
  assert.deepEqual(r.comparison.strong.both, 1);                                          // four feeders see the place of AS21
  assert.equal(r.comparison.strong.rv, 0);                                                // one feeder only: not strong
  assert.deepEqual(r.comparison.feeders, { ris: 4, rv: 3, both: 1 });                     // peers 1,2,3,6 at RIS, 1,4,5 at RouteViews: 1 is in both
});

await test('a download that is cut is tried again, up to the limit, and the last error is thrown', async () => {
  let calls = 0; const said = [];
  assert.equal(await withRetry(async () => { if (++calls < 3) throw new Error('terminated'); return 'ok'; }, 4, 1, (m) => said.push(m)), 'ok');
  assert.equal(calls, 3);
  assert.equal(said.length, 2);
  calls = 0;
  await assert.rejects(withRetry(async () => { calls++; throw new Error('HTTP 503'); }, 3, 1, () => {}), /HTTP 503/);
  assert.equal(calls, 3);
});

const verifyOf = cr(import.meta.url)('../site/verify.js').verify;

await test('classify gives the verdict of verify() for any path, with or without ASPAs', () => {
  let seed = 12345;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let round = 0; round < 300; round++) {
    const aspas = new Map();
    for (let a = 1; a <= 8; a++) if (rnd(3)) aspas.set(a, new Set(Array.from({ length: rnd(4) }, () => 1 + rnd(8)).concat(rnd(6) === 0 ? [0] : [])));
    const len = 1 + rnd(7);
    const p = [];
    while (p.length < len) { const a = 1 + rnd(8); if (p[p.length - 1] !== a) p.push(a); }
    const str = new Map([...aspas].map(([c, s]) => [`AS${c}`, new Set([...s].map((x) => `AS${x}`))]));
    const want = { Valid: 0, Unknown: 1, Invalid: 2 }[verifyOf(str, p.map((a) => `AS${a}`), 'down').result];
    assert.equal(classify(aspas, p), want, JSON.stringify({ p, aspas: [...aspas].map(([c, s]) => [c, [...s]]) }));
  }
});

await test('a path with no ASPA at all is unknown, and only a path whose hops are all attested is valid', () => {
  const none = new Map();
  assert.equal(classify(none, [1, 2, 3]), 1);
  assert.equal(classify(none, [1, 2]), 0);                    // two ASes: the collector side is only the feeder
  assert.equal(classify(new Map([[1, new Set([2])], [2, new Set([3])]]), [1, 2, 3]), 0);
  assert.equal(classify(new Map([[1, new Set([2])], [2, new Set([9])], [4, new Set([5])]]), [1, 2, 3, 4]), 2);   // a valley between 2 and 3
});

await test('the routes are counted by verdict, family and length of the path, with the address span', () => {
  const l = new Leaks(new Map([[1, new Set([2])], [2, new Set([9])], [4, new Set([5])]]));
  l.add(10, 'rrc00', [2, 1], 24, false);                      // valid, a /24: 256 addresses
  l.add(10, 'rrc00', [9, 8, 7], 22, false);                   // unknown (no ASPA for 7, 8, 9), a /22: 1024 addresses
  l.add(11, 'rrc00', [4, 3, 2, 1], 48, true);                 // invalid: a valley between 2 and 3, an IPv6 /48
  const r = l.result();
  assert.equal(r.total.valid, 1); assert.equal(r.total.unknown, 1); assert.equal(r.total.invalid, 1);
  assert.deepEqual([r.families.v4.valid, r.families.v4.unknown, r.families.v4.invalid], [1, 1, 0]);
  assert.deepEqual([r.families.v6.valid, r.families.v6.unknown, r.families.v6.invalid], [0, 0, 1]);
  assert.deepEqual(r.families.v4.span, { valid: 256, unknown: 1024, invalid: 0 });
  assert.equal(r.families.v6.span.invalid, 1);
  assert.equal(r.families.v4.avg_path, 2.5);
  assert.equal(r.families.v4.by_length[1].routes, 1);         // one path of two ASes
  assert.equal(r.families.v4.by_length[2].unknown, 1);        // and one of three
  assert.equal(r.families.v4.origins, 2);
  l.add(10, 'rrc00', [], 24, false);                           // nothing left after the exchange points are dropped: counted, no failure
  assert.equal(l.result().families.v4.by_length[0].routes, 1);
  l.add(10, 'rrc00', [2, 1], 0, false);                        // a default route: counted as a route, its 2^32 addresses are not
  const r2 = l.result().families.v4;
  assert.equal(r2.short_prefixes, 1); assert.equal(r2.span.valid, 512);   // the /24 twice: the path of the second one is empty
  assert.equal(spanOf(24, false), 256); assert.equal(spanOf(32, true), 65536); assert.equal(spanOf(48, true), 1);
});

await test('the places of valley kept in memory are bounded; the routes past the limit are only counted', () => {
  const l = new Leaks(aspas);
  l.maxGroups = 1;
  l.add(500, 'rrc00', [50, 40, 30, 20, 10]);
  l.add(501, 'rrc00', [50, 40, 31, 20, 10]);                 // another place (31 in the valley): past the limit
  l.add(502, 'rrc00', [50, 40, 30, 20, 10]);                 // the place that is kept goes on counting
  assert.equal(l.groups.size, 1);
  assert.equal(l.omitted, 1);
  assert.equal([...l.groups.values()][0].routes, 2);
  assert.ok(MAX_PLACES >= 100000);
});

await test('a dump that is cut is not whole', async () => {
  const { gzipSync } = await import('node:zlib');
  const { writeFile, mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'dump-'));
  const gz = gzipSync(Buffer.alloc(200000, 7));
  await writeFile(join(dir, 'whole.tmp'), gz);
  await writeFile(join(dir, 'cut.tmp'), gz.subarray(0, gz.length - 40));
  await intact(join(dir, 'whole.tmp'), 'dump-rrc00.gz');
  await assert.rejects(intact(join(dir, 'cut.tmp'), 'dump-rrc00.gz'));
  await rm(dir, { recursive: true });
});

await test('the time of a dump is the one of its first record, and a dump of more than a day ago is too old for today', async () => {
  const { gzipSync } = await import('node:zlib');
  const { writeFile, mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const dir = await mkdtemp(join(tmpdir(), 'dump-'));
  await writeFile(join(dir, 'a.gz'), gzipSync(dump));
  assert.equal(await dumpTime(join(dir, 'a.gz')), 1792200000);
  // a file far longer than the part that is read, cut in the middle: the time is at its start
  const long = gzipSync(Buffer.concat([dump, Buffer.alloc(3000000, 5)]));
  await writeFile(join(dir, 'long.gz'), long.subarray(0, Math.floor(long.length / 2)));
  assert.equal(await dumpTime(join(dir, 'long.gz')), 1792200000);
  await writeFile(join(dir, 'not.gz'), Buffer.from('<html>not found</html>'));
  assert.equal(await dumpTime(join(dir, 'not.gz')), null);
  await writeFile(join(dir, 'empty.gz'), gzipSync(Buffer.alloc(0)));
  assert.equal(await dumpTime(join(dir, 'empty.gz')), null);
  await writeFile(join(dir, 'b'), dump);
  execFileSync('bzip2', [join(dir, 'b')]);                         // writes b.bz2
  assert.equal(await dumpTime(join(dir, 'b.bz2')), 1792200000);
  await writeFile(join(dir, 'bad.bz2'), Buffer.from('not bzip2'));
  assert.equal(await dumpTime(join(dir, 'bad.bz2')), null);
  await rm(dir, { recursive: true });
  // the name of a RouteViews file says its time; the RIS address of the latest dump does not
  assert.equal(ribTime('https://archive.routeviews.org/route-views.sg/bgpdata/2026.11/RIBS/rib.20261107.0000.bz2'), Date.UTC(2026, 10, 7) / 1000);
  assert.equal(ribTime('https://archive.routeviews.org/route-views.eqix/bgpdata/2026.09/RIBS/rib.20260905.2359.bz2'), Date.UTC(2026, 8, 5, 23, 59) / 1000);
  assert.equal(ribTime(dumpUrl('rrc00')), null);
  const now = Date.UTC(2026, 10, 26, 5, 10) / 1000;
  assert.equal(tooOld(Date.UTC(2026, 10, 26, 4) / 1000, now), false);              // the dump of an hour ago
  assert.equal(tooOld(Date.UTC(2026, 10, 25, 16) / 1000, now), false);             // a RIS dump missed: the one of eight hours before
  assert.equal(tooOld(now - MAX_DUMP_AGE, now), false);
  assert.equal(tooOld(Date.UTC(2026, 10, 7) / 1000, now), true);                   // route-views.sg, stopped on 7 November 2026
});

await test('the newest dump of a RouteViews collector: this month, the last one, none (not the same as an archive that does not answer)', async () => {
  const page = (names) => ({ ok: true, status: 200, text: async () => names.map((n) => `<a href="${n}">${n}</a>`).join('') });
  const none = { ok: false, status: 404, text: async () => '' };
  const archive = (months) => async (url) => { const m = /\/(\d{4}\.\d{2})\/RIBS\/$/.exec(url); return months[m[1]] || none; };
  const jan = new Date(Date.UTC(2027, 0, 1, 5, 10));
  // the month has just begun and has no file yet: the newest of the last one
  assert.equal(await latestDumpUrl('route-views.sg', jan, archive({ '2026.12': page(['rib.20261231.2200.bz2', 'rib.20261231.0000.bz2']) })), `${rvListing('route-views.sg', '2026.12')}rib.20261231.2200.bz2`);
  assert.equal(await latestDumpUrl('route-views.sg', jan, archive({ '2027.01': page(['rib.20270101.0400.bz2']), '2026.12': page(['rib.20261231.2200.bz2']) })), `${rvListing('route-views.sg', '2027.01')}rib.20270101.0400.bz2`);
  // a collector that stopped in November: no folder in December, none in January
  await assert.rejects(latestDumpUrl('route-views.sg', jan, archive({ '2026.11': page(['rib.20261107.0000.bz2']) })), (err) => err.code === 'NO_RIB');
  await assert.rejects(latestDumpUrl('route-views.sg', jan, archive({ '2027.01': page([]), '2026.12': page([]) })), (err) => err.code === 'NO_RIB');
  // the archive answers with an error: not known, and not taken for "none"
  await assert.rejects(latestDumpUrl('route-views.sg', jan, async () => ({ ok: false, status: 503, text: async () => '' })), (err) => err.code !== 'NO_RIB' && /HTTP 503/.test(err.message));
  assert.equal(await latestDumpUrl('rrc00', jan, async () => { throw new Error('not asked'); }), dumpUrl('rrc00'));
});

await test('the row of a day says how many collectors were read', () => {
  const doc = { total: { routes: 100, invalid: 7, unknown: 40 }, places: 5, kinds: { leak: 2, gap: 3, unclear: 0 }, collectors: [{ collector: 'rrc00' }, { collector: 'rrc01' }] };
  assert.equal(addHistory([], '2026-11-26', doc)[0].collectors, 2);
  assert.equal('collectors' in addHistory([], '2026-11-26', { ...doc, collectors: undefined })[0], false);
});

await test('the row of a day says that the ASes of the exchange points stayed in the paths (from 1.120.0)', () => {
  const doc = { total: { routes: 100, invalid: 7, unknown: 40 }, places: 5, kinds: { leak: 2, gap: 3, unclear: 0 } };
  assert.equal(addHistory([], '2026-12-13', { ...doc, ixp: IXP_KEPT })[0].ixp, 'kept');
  assert.equal('ixp' in addHistory([], '2026-12-12', doc)[0], false);           // a day built before: the field is not there
});

console.log(`${passed} tests passed`);
