// Unit tests for the pure parts of site/live.js (no dependencies). Run with: node scripts/test-live.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { subscription, parseUpdate, ageText, snapshotOrigins, lookingGlassOrigins, compare, withdrawn, lookingGlassPaths, recheckPlace, recheckWords, recheckPick, RECHECK_MAX } = require('../site/live.js');
const { verify } = require('../site/verify.js');

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

test('the subscription: updates with announcements, for the origin or for any place in the path', () => {
  assert.deepEqual(subscription(3333, 'origin'), { type: 'ris_subscribe', data: { path: '3333$', type: 'UPDATE', require: 'announcements' } });
  assert.equal(subscription(3333, 'through').data.path, '3333');
});

test('the announcements of an update: one per prefix, with the path and the peer', () => {
  const a = parseUpdate({ peer_asn: 6939, host: 'rrc10.ripe.net', path: [6939, 3333, 12654], announcements: [{ next_hop: 'x', prefixes: ['193.0.0.0/21', '2001:67c:2e8::/48'] }, { next_hop: 'y', prefixes: ['10.0.0.0/8'] }] });
  assert.equal(a.length, 3);
  assert.deepEqual(a[0], { prefix: '193.0.0.0/21', path: [6939, 3333, 12654], peer: 6939, host: 'rrc10.ripe.net' });
});

test('a path with an AS_SET, an update without announcements and garbage give nothing', () => {
  assert.deepEqual(parseUpdate({ path: [1, [2, 3], 4], announcements: [{ prefixes: ['10.0.0.0/8'] }] }), []);
  assert.deepEqual(parseUpdate({ path: [1, 2], withdrawals: ['10.0.0.0/8'] }), []);
  assert.deepEqual(parseUpdate(null), []);
  assert.deepEqual(parseUpdate({ path: [], announcements: [{ prefixes: ['10.0.0.0/8'] }] }), []);
});

test('the age of a snapshot in words', () => {
  assert.equal(ageText(20000), 'less than a minute');
  assert.equal(ageText(12 * 60000), '12 min');
  assert.equal(ageText((3 * 60 + 39) * 60000), '3 h 39 min');
  assert.equal(ageText(60 * 3600000), '2 days');
  assert.equal(ageText(-5), 'less than a minute');
});

test('origins of the snapshot by prefix; a path with an AS_SET has none', () => {
  const s = snapshotOrigins([
    { target_prefix: '0.0.0.0/0', path: [57111, 41327] },
    { target_prefix: '193.0.0.0/21', path: [1, 3333] }, { target_prefix: '193.0.0.0/21', path: [2, 3333] }, { target_prefix: '193.0.0.0/21', path: [2, 9] },
    { target_prefix: '10.0.0.0/8', path: [1, [2, 3]] },
  ]);
  assert.deepEqual([...s.get('193.0.0.0/21')], [[3333, 2], [9, 1]]);
  assert.equal(s.has('10.0.0.0/8'), false);
});

test('origins of the looking glass: peers per origin, only the prefix asked', () => {
  const lg = { rrcs: [{ peers: [{ asn_origin: '3333', prefix: '193.0.0.0/21' }, { asn_origin: '3333', prefix: '193.0.0.0/21' }, { asn_origin: '9', prefix: '193.0.0.0/20' }] }, { peers: [{ asn_origin: '12', prefix: '193.0.0.0/21' }] }] };
  assert.deepEqual([...lookingGlassOrigins(lg, '193.0.0.0/21')], [[3333, 2], [12, 1]]);
  assert.equal(lookingGlassOrigins(null, 'x').size, 0);
});

test('the comparison: gone, added, kept, and a prefix that could not be read is skipped', () => {
  const snap = new Map([['0.0.0.0/0', new Map([[41327, 1]])], ['193.0.0.0/21', new Map([[3333, 5]])], ['10.0.0.0/8', new Map([[1, 1]])], ['11.0.0.0/8', new Map([[1, 1]])]]);
  const now = new Map([['0.0.0.0/0', new Map([[7, 3]])], ['193.0.0.0/21', new Map([[3333, 9]])], ['10.0.0.0/8', new Map()]]);
  const rows = compare(snap, now);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].gone, [41327]);
  assert.deepEqual(rows[0].added, [7]);
  assert.equal(rows[1].changed, false);
  assert.deepEqual(rows[1].kept, [3333]);
  assert.deepEqual(rows[2].gone, [1]);
  assert.equal(rows[2].changed, true);
});

test('withdrawn: the routes of the snapshot whose origin the looking glass no longer holds', () => {
  const snap = new Map([['0.0.0.0/0', new Map([[41327, 1]])], ['193.0.0.0/21', new Map([[3333, 5]])], ['10.0.0.0/8', new Map([[1, 2], [2, 3]])]]);
  const now = new Map([['0.0.0.0/0', new Map([[7, 3]])], ['193.0.0.0/21', new Map([[3333, 9]])], ['10.0.0.0/8', new Map([[2, 1]])]]);
  const w = withdrawn(compare(snap, now));
  assert.equal(w.routes, 3);
  assert.deepEqual(w.items.map((i) => [i.prefix, i.origins, i.routes]), [['0.0.0.0/0', [41327], 1], ['10.0.0.0/8', [1], 2]]);
  assert.equal(withdrawn([]).routes, 0);
});

// ---- check again: a place of valley with the routes of now
// AS10 -> AS20 (its provider) -> AS30 -> AS40 -> AS50: a valley between AS20 and AS40, with AS30 right after the climb
const aspas = new Map([['AS10', new Set(['AS20'])], ['AS20', new Set(['AS99'])], ['AS40', new Set(['AS99'])]]);
const place = { from: 'AS20', to: 'AS40', first: 'AS30' };
const lgOf = (prefix, ...paths) => ({ rrcs: [{ rrc: 'RRC00', peers: paths.map((p, i) => ({ prefix, as_path: p, peer: `192.0.2.${i}` })) }] });

test('the routes of the looking glass: only the prefix asked, paths as numbers, AS_SETs and empty paths left out', () => {
  const d = lgOf('10.0.0.0/24', '50 40 30 20 10', '50 {1,2} 10', '');
  d.rrcs.push({ rrc: 'RRC21', peers: [{ prefix: '10.0.0.0/23', as_path: '1 2', peer: 'x' }, { prefix: '10.0.0.0/24', as_path: ' 60  20 10 ', peer: 'y' }] });
  assert.deepEqual(lookingGlassPaths(d, '10.0.0.0/24'), [{ rrc: 'RRC00', peer: '192.0.2.0', path: [50, 40, 30, 20, 10] }, { rrc: 'RRC21', peer: 'y', path: [60, 20, 10] }]);
  assert.deepEqual(lookingGlassPaths(null, '10.0.0.0/24'), []);
});

test('check again: the valley still there, in another place, or not there, prefix by prefix', () => {
  const now = new Map([
    ['10.0.0.0/24', lookingGlassPaths(lgOf('10.0.0.0/24', '50 40 30 20 10', '50 40 31 20 10', '99 20 10'), '10.0.0.0/24')],
    ['10.0.1.0/24', lookingGlassPaths(lgOf('10.0.1.0/24', '99 20 10'), '10.0.1.0/24')],
  ]);
  const r = recheckPlace(place, now, aspas, verify);
  assert.equal(r.state, 'still');
  assert.deepEqual(r.rows, [{ prefix: '10.0.0.0/24', routes: 3, same: 1, other: 1, fine: 1 }, { prefix: '10.0.1.0/24', routes: 1, same: 0, other: 0, fine: 1 }]);
  assert.deepEqual([r.routes, r.same, r.other, r.withValley], [4, 1, 1, 1]);
  assert.deepEqual(recheckWords(r), { lead: 'Still there.', text: '1 of the 4 routes that the collectors of RIPE RIS hold now for 1 of the two prefixes has this valley. 1 route has a valley in another place.' });
  // without `first` (the page of an AS tells places apart by their two ends only) the path through AS31 is the same place
  const loose = recheckPlace({ from: 'AS20', to: 'AS40' }, now, aspas, verify);
  assert.deepEqual([loose.same, loose.other], [2, 0]);
  assert.equal(recheckWords(loose, 1).text, '2 of the 4 routes that the collectors of RIPE RIS hold now for 1 of the two prefixes have this valley. 1 prefix could not be read.');
});

test('check again: gone, withdrawn and not read', () => {
  const gone = recheckPlace(place, new Map([['10.0.0.0/24', lookingGlassPaths(lgOf('10.0.0.0/24', '99 20 10', '50 40 31 20 10'), '10.0.0.0/24')]]), aspas, verify);
  assert.equal(gone.state, 'gone');
  assert.deepEqual(recheckWords(gone), { lead: 'Gone.', text: 'None of the 2 routes that the collectors of RIPE RIS hold now for this prefix have this valley. 1 route has a valley in another place.' });
  const none = recheckPlace(place, new Map([['10.0.0.0/24', []], ['10.0.1.0/24', []]]), aspas, verify);
  assert.equal(none.state, 'withdrawn');
  assert.equal(recheckWords(none).text, 'The collectors of RIPE RIS hold no route for both prefixes now: they are withdrawn, or announced only where the collectors do not listen.');
  assert.equal(recheckWords(none, 2).text, 'The collectors of RIPE RIS hold no route for both prefixes now: they are withdrawn, or announced only where the collectors do not listen. Not every prefix of the place was read (2 prefixes could not be read): the valley may still be on the others.');
  const unread = recheckPlace(place, new Map(), aspas, verify);
  assert.equal(unread.state, 'unread');
  assert.equal(recheckWords(unread, 3).lead, 'Not read.');
  const many = { state: 'still', rows: [{}, {}, {}], routes: 2648, same: 1012, other: 1043, withValley: 3 };
  assert.equal(recheckWords(many).text, '1,012 of the 2,648 routes that the collectors of RIPE RIS hold now for all 3 prefixes have this valley. 1,043 routes have a valley in another place.');
  assert.equal(recheckWords(recheckPlace(place, new Map([['10.0.0.0/24', lookingGlassPaths(lgOf('10.0.0.0/24', '50 40 30 20 10'), '10.0.0.0/24')]]), aspas, verify)).text,
    'The one route that the collectors of RIPE RIS hold now for this prefix has this valley.');
});

test('check again: a valley not on the prefixes read is gone only when they are all the prefixes of the place', () => {
  const gone = recheckPlace(place, new Map([['10.0.0.0/24', lookingGlassPaths(lgOf('10.0.0.0/24', '99 20 10'), '10.0.0.0/24')]]), aspas, verify);
  assert.equal(recheckWords(gone).lead, 'Gone.');
  const failed = recheckWords(gone, 2);
  assert.deepEqual(failed, { lead: 'Not on the prefixes read.', text: 'None of the 1 route that the collectors of RIPE RIS hold now for this prefix has this valley. Not every prefix of the place was read (2 prefixes could not be read): the valley may still be on the others.' });
  assert.equal(recheckWords(gone, 0, 57).text, 'None of the 1 route that the collectors of RIPE RIS hold now for this prefix has this valley. Not every prefix of the place was read (57 more prefixes were not asked): the valley may still be on the others.');
  assert.equal(recheckWords(gone, 0, 0, true).lead, 'Not on the prefixes read.');
  assert.match(recheckWords(gone, 1, 1, true).text, /\(1 prefix could not be read; 1 more prefix was not asked; the place may have more prefixes than the ones the daily build keeps\)/);
  const none = recheckPlace(place, new Map([['10.0.0.0/24', []]]), aspas, verify);
  assert.equal(recheckWords(none).lead, 'No routes.');
  assert.equal(recheckWords(none, 0, 3).lead, 'No routes for the prefixes read.');
  // a valley still there needs no such warning
  const still = recheckPlace(place, new Map([['10.0.0.0/24', lookingGlassPaths(lgOf('10.0.0.0/24', '50 40 30 20 10'), '10.0.0.0/24')]]), aspas, verify);
  assert.equal(recheckWords(still, 0, 5, true).lead, 'Still there.');
});

test('check again: the paths as they are, a route server in them too; a list of ASes to leave out only for a place of a build of before', () => {
  const now = new Map([['10.0.0.0/24', lookingGlassPaths(lgOf('10.0.0.0/24', '50 40 30 6695 20 10'), '10.0.0.0/24')]]);
  const asIs = recheckPlace(place, now, aspas, verify);
  assert.equal(asIs.same, 0);                                                   // AS6695 is in the path: the valley is another place
  assert.equal(asIs.other, 1);
  assert.equal(recheckPlace(place, now, aspas, verify, new Set([6695])).same, 1);   // as a build of before 1.120.0 found it
});

test('check again: the prefixes asked, once each, the shortest first, at most RECHECK_MAX', () => {
  assert.deepEqual(recheckPick(['2001:db8::/32', '10.0.1.0/24', '10.0.0.0/16', '10.0.1.0/24']), ['10.0.0.0/16', '10.0.1.0/24', '2001:db8::/32']);
  assert.equal(recheckPick(Array.from({ length: 40 }, (_, i) => `10.${i}.0.0/16`)).length, RECHECK_MAX);
});

console.log(`${passed} tests passed`);
