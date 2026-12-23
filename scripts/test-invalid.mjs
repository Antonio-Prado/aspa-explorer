// Unit tests for scripts/watch-invalid.mjs (no dependencies, no network). Run with: node scripts/test-invalid.mjs
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { announcementsOf, blankDay, count, buildReport, dayOf, buildLast, breaksOf, collection, makeDays, MAX_DAY_PREFIXES, LAST_BREAKS } from './watch-invalid.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

test('the announcements of a message: origin first, prepending dropped, every AS kept (a route server too), AS_SETs skipped', () => {
  const m = { peer_asn: '3333', path: [3333, 100, 100, 5, 5, 9], announcements: [{ prefixes: ['192.0.2.0/24', '198.51.100.0/24'] }, { prefixes: ['203.0.113.0/24'] }] };
  const a = announcementsOf(m);
  assert.equal(a.length, 3);
  assert.deepEqual(a[0].path, [9, 5, 100, 3333]);
  assert.equal(a[2].prefix, '203.0.113.0/24');
  assert.deepEqual(announcementsOf({ path: [1, [2, 3], 4], announcements: [{ prefixes: ['10.0.0.0/8'] }] }), []);
  assert.deepEqual(announcementsOf({ path: [], announcements: [] }), []);
  assert.deepEqual(announcementsOf({ path: [1, 2], withdrawals: ['10.0.0.0/8'] }), []);
});

const at = (iso) => Date.parse(iso);

test('counting: by hour, by origin and, for the invalid ones, by prefix', () => {
  const d = blankDay('2026-10-18');
  count(d, at('2026-10-18T10:05:00Z'), 9, '192.0.2.0/24', 0);
  count(d, at('2026-10-18T10:06:00Z'), 9, '192.0.2.0/24', 2);
  count(d, at('2026-10-18T10:07:00Z'), 9, '192.0.2.0/24', 2);
  count(d, at('2026-10-18T11:00:00Z'), 7, '198.51.100.0/24', 1);
  assert.deepEqual([d.hours[10].announcements, d.hours[10].valid, d.hours[10].invalid, d.hours[11].unknown], [3, 1, 2, 1]);
  assert.deepEqual(d.origins[9], [3, 2]);
  assert.deepEqual(d.prefixes, { '192.0.2.0/24|9': 2 });
  assert.equal(dayOf(at('2026-10-18T23:59:59Z')), '2026-10-18');
});

test('the report sums the days and ranks the origins and the prefixes', () => {
  const d1 = blankDay('2026-10-17'), d2 = blankDay('2026-10-18');
  d1.hours[3].seconds = 3000; d1.hours[3].messages = 50; d1.hours[3].peak_ann = 40; d1.hours[3].peak_inv = 5;
  d2.hours[4].seconds = 600; d2.hours[4].peak_inv = 9;
  for (let i = 0; i < 200; i++) count(d1, at('2026-10-17T03:10:00Z'), 9, '192.0.2.0/24', i < 20 ? 2 : 0);   // AS9: 20 of 200 invalid
  for (let i = 0; i < 150; i++) count(d2, at('2026-10-18T04:10:00Z'), 5, `10.0.${i % 3}.0/24`, i < 30 ? 2 : 0);   // AS5: 30 of 150, three prefixes
  count(d2, at('2026-10-18T04:11:00Z'), 7, '203.0.113.0/24', 2);                                              // AS7: one announcement only
  const r = buildReport([d1, d2], at('2026-10-18T12:00:00Z'));
  assert.equal(r.profile.announcements, 351);
  assert.equal(r.profile.invalid, 51);
  assert.equal(r.profile.invalid_share, 14.5299);
  assert.equal(r.profile.seconds, 3600);
  assert.deepEqual(r.profile.peak_invalid_per_second, { v: 9, at: '2026-10-18T04:00:00Z' });
  assert.equal(r.profile.origins, 3); assert.equal(r.profile.origins_with_invalid, 3);
  assert.deepEqual(r.by_count.map((x) => x.asn), ['AS5', 'AS9', 'AS7']);
  assert.equal(r.by_count[0].prefixes, 3);
  assert.deepEqual(r.by_share.map((x) => x.asn), ['AS5', 'AS9']);          // AS7 has fewer than 100 announcements
  assert.equal(r.by_share[0].share, 20);
  assert.equal(r.prefixes[0].invalid, 20);
  assert.deepEqual(r.hours.map((h) => h.at), ['2026-10-17T03:00:00Z', '2026-10-18T04:00:00Z']);
  assert.equal(r.from, '2026-10-17'); assert.equal(r.to, '2026-10-18');
  assert.equal(r.ixp, 'kept');
  assert.equal(r.ixp_kept_from, undefined);                                   // no day says when: nothing to tell
});

test('the report says from when the ASes of the exchange points stay in the paths, while hours of before are in it', () => {
  const old = blankDay('2026-12-12'), mixed = blankDay('2026-12-13'), last = blankDay('2026-12-14');
  old.hours[5].announcements = 10;                                            // a day of before: no ixp_kept_from
  mixed.hours[6].announcements = 10; mixed.hours[9].announcements = 10; mixed.ixp_kept_from = '2026-12-13T09:12:00Z';
  last.hours[1].announcements = 10; last.ixp_kept_from = '2026-12-14T00:00:30Z';
  assert.equal(buildReport([old, mixed, last]).ixp_kept_from, '2026-12-13T09:12:00Z');
  assert.equal(buildReport([mixed, last]).ixp_kept_from, '2026-12-13T09:12:00Z');   // 06:00 of that day is of before
  mixed.hours[6].announcements = 0;
  assert.equal(buildReport([mixed, last]).ixp_kept_from, undefined);          // the hour of the change and those after it only
  assert.equal(buildReport([last]).ixp_kept_from, undefined);
});

test('no days gives an empty report', () => {
  const r = buildReport([]);
  assert.equal(r.profile.announcements, 0); assert.equal(r.profile.invalid_share, 0); assert.equal(r.from, null);
});

test('what one run saw: only the origins with enough invalid announcements, the busiest first, with their busiest prefixes', () => {
  const run = { origins: new Map([[100, [50, 12]], [200, [10, 4]], [300, [900, 30]], [400, [5, 5]]]), prefixes: new Map([['192.0.2.0/24|100', 7], ['198.51.100.0/24|100', 5], ['203.0.113.0/24|300', 30], ['10.0.0.0/8|200', 4]]) };
  const t = Date.UTC(2026, 9, 18, 12, 0, 0);
  const d = buildLast(run, t - 540000, t, t);
  assert.deepEqual(Object.keys(d.origins), ['AS300', 'AS100', 'AS400']);     // 200 has only 4 invalid; 5 is enough
  assert.deepEqual(d.origins.AS100, { invalid: 12, announcements: 50, prefixes: [{ prefix: '192.0.2.0/24', invalid: 7 }, { prefix: '198.51.100.0/24', invalid: 5 }] });
  assert.equal(d.origins.AS400.prefixes.length, 0);
  assert.equal(d.from, '2026-10-18T11:51:00Z');
  assert.equal(d.to, '2026-10-18T12:00:00Z');
  assert.equal(d.min, 5);
  assert.deepEqual(Object.keys(buildLast(run, t, t, t, 5, 1).origins), ['AS300']);   // only the busiest `top`
});

// the ASPAs of the paths below: AS100 is a customer of 10 and 20, AS30 of 40 only, AS50 of 30; the others have none
const aspas = new Map([[100, new Set([20, 10])], [30, new Set([40])], [50, new Set([30])]]);

test('the two hops where an invalid path breaks: the first from the origin, and the first from the side of the collector', () => {
  assert.deepEqual(breaksOf(aspas, [100, 60, 70, 80, 30]), [[100, 60], [30, 80]]);
  assert.deepEqual(breaksOf(aspas, [100, 60, 70, 80, 30, 50]), [[100, 60], [30, 80]]);     // 50 lists 30: that hop goes down
  assert.deepEqual(breaksOf(aspas, [100, 60, 30]), [[100, 60], [30, 60]]);                 // the two hops meet at AS60
  assert.equal(breaksOf(aspas, [100, 60, 70]), null);                                      // unknown
  assert.equal(breaksOf(aspas, [100, 10]), null);                                          // valid
  assert.equal(breaksOf(aspas, [100]), null);
});

test('what one run saw: the invalid paths of an origin are grouped by the two hops where they break, with the ASPAs that exclude them', () => {
  const run = { aspas, origins: new Map([[100, [40, 20]], [30, [9, 6]]]), prefixes: new Map([['192.0.2.0/24|100', 20]]), paths: new Map([['100 60 70 30 50', 12], ['100 60 70 30', 4], ['100 60 70 30 90', 3], ['100 61 30', 1]]) };
  const d = buildLast(run, 0, 0, 0);
  assert.deepEqual(d.origins.AS100.breaks, [
    { invalid: 19, paths: 3, hops: [{ customer: 'AS100', next: 'AS60', providers: ['AS10', 'AS20'] }, { customer: 'AS30', next: 'AS70', providers: ['AS40'] }], path: '50 30 70 60 100', path_invalid: 12 },
    { invalid: 1, paths: 1, hops: [{ customer: 'AS100', next: 'AS61', providers: ['AS10', 'AS20'] }, { customer: 'AS30', next: 'AS61', providers: ['AS40'] }], path: '30 61 100', path_invalid: 1 },
  ]);
  assert.equal('breaks' in d.origins.AS30, false);                                         // its paths are not in the run
  assert.equal('breaks' in buildLast(run, 0, 0, 0, 5, 300, null, 0).origins.AS100, false);   // beyond `detail` only the counts
  const many = { ...run, paths: new Map([61, 62, 63, 64, 65].map((n) => [`100 ${n} 30`, n])) };
  assert.deepEqual(buildLast(many, 0, 0, 0).origins.AS100.breaks.map((b) => b.invalid), [65, 64, 63]);
  assert.equal(LAST_BREAKS, 3);
});

test('a run that could not listen is told apart from a quiet one', () => {
  const t = 1000000;
  const quiet = collection({ connections: 1, messages: 5000, announcements: 90000, up: [[t, t + 540000]], error: null }, 540);
  assert.equal(quiet.ok, true);
  assert.equal(quiet.listened_seconds, 540);
  const down = collection({ connections: 0, messages: 0, announcements: 0, up: [], error: 'ECONNREFUSED' }, 540);
  assert.equal(down.ok, false);
  assert.equal(down.error, 'ECONNREFUSED');
  assert.equal(collection({ connections: 1, messages: 0, announcements: 0, up: [[t, t + 540000]], error: null }, 540).ok, false);     // connected, nothing received
  assert.equal(collection({ connections: 4, messages: 30, announcements: 100, up: [[t, t + 20000]], error: null }, 540).ok, false);   // a few seconds out of nine minutes
  const run = { origins: new Map(), prefixes: new Map() };
  assert.deepEqual(buildLast(run, t, t, t, 5, 300, down).collected, down);
  assert.equal('collected' in buildLast(run, t, t, t), false);
});

test('every origin that reached the threshold is in the file, also when they are many, and the file says when it had to cut', () => {
  const origins = new Map(); for (let i = 1; i <= 401; i++) origins.set(i, [100, i <= 400 ? 50 : 5]);      // 401 origins over the threshold; AS401 has exactly 5
  const run = { origins, prefixes: new Map([['192.0.2.0/24|1', 9]]) };
  const d = buildLast(run, 0, 0, 0);
  assert.equal(Object.keys(d.origins).length, 401);
  assert.ok(d.origins.AS401);
  assert.equal(d.omitted, 0);
  assert.equal(d.origins.AS1.prefixes.length, 1);                           // the busiest have their prefixes
  assert.equal(d.origins.AS401.prefixes.length, 0);                         // the others only the counts
  assert.equal(buildLast(run, 0, 0, 0, 5, 100).omitted, 301);
});

test('RIS Live: a run is partial when a subscription is refused or not confirmed, or a collector that was asked for never spoke', () => {
  const base = { connections: 1, messages: 100, announcements: 900, up: [[0, 540000]], error: null, requested: 2, acked: 2, errors: 0, collectors: new Set(['rrc00', 'rrc01']) };
  assert.equal(collection(base, 540, ['rrc00', 'rrc01']).ok, true);
  assert.equal(collection({ ...base, errors: 1 }, 540).ok, false);
  assert.equal(collection({ ...base, acked: 1 }, 540).ok, false);
  assert.equal(collection(base, 540, ['rrc00', 'rrc01', 'rrc99']).ok, false);
  assert.equal(collection(base, 540, ['rrc00', 'rrc01', 'rrc99']).collectors, 2);
});

test('a run that crosses midnight UTC puts each announcement in the day it arrived', () => {
  const { days, at } = makeDays(mkdtempSync(join(tmpdir(), 'days-')));
  const before = at(Date.UTC(2026, 9, 20, 23, 55)), after = at(Date.UTC(2026, 9, 21, 0, 1));
  assert.notEqual(before, after);
  assert.equal(before.date, '2026-10-20');
  assert.equal(after.date, '2026-10-21');
  assert.equal(days.size, 2);
  assert.equal(before.ixp_kept_from, '2026-10-20T23:55:00Z');                 // the first run that keeps the ASes of the exchange points
  assert.equal(after.ixp_kept_from, '2026-10-21T00:01:00Z');
});

test('a day keeps a bounded number of (prefix, origin) pairs, and only prefixes', () => {
  const d = blankDay('2026-10-18');
  const at = Date.parse('2026-10-18T10:00:00Z');
  count(d, at, 9, 'not a prefix', 2);
  count(d, at, 9, '192.0.2.0/24|x', 2);
  assert.deepEqual(d.prefixes, {});
  assert.equal(d.origins[9][1], 2);                                             // still counted for the origin
  d.prefixes_kept = MAX_DAY_PREFIXES - 1;
  count(d, at, 9, '192.0.2.0/24', 2);
  count(d, at, 9, '198.51.100.0/24', 2);                                        // one pair too many: only counted
  count(d, at, 9, '192.0.2.0/24', 2);                                           // a pair that is there goes on counting
  assert.deepEqual(d.prefixes, { '192.0.2.0/24|9': 2 });
  assert.equal(d.prefixes_omitted, 1);
});

console.log(`${passed} tests passed`);
