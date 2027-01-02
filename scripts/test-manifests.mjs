// Unit tests for scripts/build-manifests.mjs (no dependencies). Run with: node scripts/test-manifests.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { parseManifest, manifestEnd, groupOf, quantile, reissues, addReissues, summarise, parseCounts, readStore, keyOf, chain, KEEP_DAYS } from './build-manifests.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

// a manifest in DER, as much of it as the script reads
const der = (tag, ...parts) => {
  const v = Buffer.concat(parts.map((p) => (Buffer.isBuffer(p) ? p : Buffer.from(p, 'latin1'))));
  const len = v.length < 128 ? [v.length] : v.length < 256 ? [0x81, v.length] : [0x82, v.length >> 8, v.length & 255];
  return Buffer.concat([Buffer.from([tag, ...len]), v]);
};
const stamp = (s) => new Date(s * 1000).toISOString().replace(/[-:T]|\.\d+/g, '');
const OID = Buffer.from('060b2a864886f70d010910011a', 'hex');
const hash = (n) => der(0x03, Buffer.from([0, ...Array(32).fill(n)]));
function mft({ number = [1], from, to, files = [['a.roa', 1], ['x.crl', 2]], pieces = false, version = false }) {
  const list = der(0x30, ...files.map(([n, h]) => der(0x30, der(0x16, n), hash(h))));
  const body = der(0x30, ...(version ? [der(0xa0, der(0x02, Buffer.from([0])))] : []), der(0x02, Buffer.from(number)), der(0x18, stamp(from)), der(0x18, stamp(to)), der(0x06, Buffer.from('608648016503040201', 'hex')), list);
  const octets = pieces ? der(0x24, der(0x04, body.subarray(0, 20)), der(0x04, body.subarray(20))) : der(0x04, body);
  return Buffer.concat([Buffer.from('3080020103', 'hex'), der(0x30, OID, der(0xa0, octets)), Buffer.from('the certificate and the signature')]);
}
const T = Date.parse('2027-01-02T12:00:00Z') / 1000, H = 3600;

test('the fields of a manifest: number, dates, and what it lists', () => {
  const m = parseManifest(mft({ number: [0, 0xff, 1], from: T, to: T + 24 * H, files: [['a.roa', 1], ['B.ASA', 2], ['c.asa', 3], ['d.cer', 4], ['x.crl', 5]] }));
  assert.deepEqual([m.number, m.from, m.to, m.roa, m.asa, m.cer], ['ff01', T, T + 24 * H, 1, 2, 1]);
  assert.deepEqual(parseManifest(mft({ from: T, to: T + H, version: true, pieces: true })).to, T + H);          // the version written, the content in pieces
  assert.equal(parseManifest(Buffer.from('a store file without a manifest')), null);
  assert.equal(manifestEnd(Buffer.from('nothing')), null);
});

test('the same objects have the same hash, whatever the order and the CRL; another object, or another version of one, does not', () => {
  const c = (files) => parseManifest(mft({ from: T, to: T + H, files })).content;
  const a = c([['a.roa', 1], ['b.asa', 2], ['x.crl', 3]]);
  assert.equal(c([['b.asa', 2], ['a.roa', 1], ['x.crl', 9]]), a);
  assert.notEqual(c([['a.roa', 1], ['b.asa', 7], ['x.crl', 3]]), a);
  assert.notEqual(c([['a.roa', 1], ['x.crl', 3]]), a);
});

test('a file that is cut, or that is not DER, is an error and not a wrong number', () => {
  const b = mft({ from: T, to: T + H, files: Array.from({ length: 50 }, (_, i) => [`${i}.roa`, i]) });
  assert.throws(() => parseManifest(b.subarray(0, 300)));
  assert.ok(manifestEnd(b.subarray(0, 300)) > 300);                // and how much more is needed is known
  assert.throws(() => parseManifest(Buffer.concat([OID, Buffer.from([0xa0, 0x80, 0x24, 0x80])])));
});

test('who runs the CA, by the name of the repository', () => {
  assert.equal(groupOf('rpki.ripe.net/repository/DEFAULT/a.mft'), 'ripe');
  assert.equal(groupOf('RPKI.arin.net/repository/a.mft'), 'arin');
  assert.equal(groupOf('rpki-repo.registro.br/repo/x/0/a.mft'), 'national');
  assert.equal(groupOf('rsync.paas.rpki.ripe.net/repository/a.mft'), 'delegated');      // the repository is of the registry, the CA is not
  assert.equal(groupOf('rpki.ripe.net.example.org/a.mft'), 'delegated');
});

const row = (uri, from, to, o = {}) => ({ uri, number: '1', from, to, roa: 0, asa: 0, content: 'same', ...o });
const seen = (rows) => Object.fromEntries(rows.map((r) => [keyOf(r.uri), [r.number, r.from, r.to, r.content]]));

test('a reissue: a later date; the time that the old one still had, and whether the objects are the same', () => {
  const a = row('rpki.ripe.net/a.mft', T, T + 24 * H), b = row('rpki.arin.net/b.mft', T, T + 48 * H), c = row('x.example/c.mft', T, T + 4 * H);
  const next = [{ ...a, from: T + 8 * H, to: T + 32 * H }, b, { ...c, from: T + 5 * H, to: T + 29 * H, content: 'other' }, row('new.example/d.mft', T, T + H)];
  assert.deepEqual(reissues(next, seen([a, b, c])), [
    { group: 'ripe', left: 16 * H, gap: 8 * H, same: true },
    { group: 'delegated', left: -1 * H, gap: 5 * H, same: false },                       // signed an hour after the old one had expired
  ]);
  assert.deepEqual(reissues([{ ...a, from: T - H }], seen([a])), []);                    // an older one is not a reissue
});

test('the reissues are kept by day for eight days, and summed for the table', () => {
  const e = (left, same = true) => ({ group: 'ripe', left: left * H, gap: 8 * H, same });
  let days = addReissues({}, [e(15.9), e(16.1), e(-2, false)], T);
  assert.deepEqual(days['2027-01-02'].ripe, { n: 3, same: 2, lapsed: 1, left: { 16: 2, 0: 1 }, gap: { 8: 3 } });
  days = addReissues(days, [e(17)], T + 86400);
  assert.deepEqual(Object.keys(days), ['2027-01-02', '2027-01-03']);
  const s = summarise([row('rpki.ripe.net/a.mft', T, T + 24 * H)], days, { now: T + H, since: 'x' });
  const g = s.groups.find((x) => x.id === 'ripe').reissued;
  assert.deepEqual([g.seen, g.same_objects, g.after_expiry, g.left_hours, g.every_hours], [4, 3, 1, { p5: 0, median: 16 }, 8]);
  assert.equal(s.total.reissued.seen, 4);
  assert.equal(s.groups.find((x) => x.id === 'arin').reissued.every_hours, null);
  assert.deepEqual(Object.keys(addReissues(days, [], T + KEEP_DAYS * 86400)), ['2027-01-03']);
});

test('the summary: only what is valid now, the bands, the trust anchors', () => {
  const rows = [row('rpki.ripe.net/a.mft', T - H, T + 23 * H, { asa: 2, roa: 1 }), row('rpki.apnic.net/b.mft', T, T + 168 * H, { asa: 1 }), row('rpki.arin.net/ta.mft', T, T + 243 * 24 * H),
    row('x.example/old.mft', T - 30 * H, T - H, { asa: 9 }), row('x.example/early.mft', T + H, T + 9 * H, { asa: 9 })];
  const s = summarise(rows, {}, { now: T, since: 'x', top: [{ ta: 'ARIN', uri: 'rpki.arin.net/ta.mft' }, { ta: 'LACNIC', uri: 'gone' }], counts: null });
  assert.deepEqual([s.total.manifests, s.total.aspas, s.total.roas, s.total.hosts], [3, 3, 1, 3]);
  assert.deepEqual(s.bands.map((b) => [b.up_to_hours, b.manifests, b.aspas]), [[24, 1, 2], [48, 0, 0], [72, 0, 0], [168, 1, 1], [null, 1, 0]]);
  assert.deepEqual(s.trust_anchors, [{ ta: 'ARIN', valid_days: 243, left_days: 243 }, { ta: 'LACNIC', valid_days: null, left_days: null }]);
  assert.equal(s.groups.find((g) => g.id === 'delegated').manifests, 0);
  assert.equal(s.groups.find((g) => g.id === 'delegated').valid_hours.median, null);
  assert.equal(quantile([1, 2, 3, 4], 0.5), 3);
});

test('with nothing new, an object lasts until the first manifest above it expires', () => {
  const ta = row('rpki.ripe.net/ta.mft', T, T + 900 * H, { cer: 1 }), mid = row('rpki.ripe.net/mid.mft', T, T + 20 * H, { cer: 2 });
  const own = row('x.example/own.mft', T, T + 100 * H, { asa: 3, roa: 1 }), short = row('rpki.ripe.net/short.mft', T, T + 13 * H, { asa: 2 }), alone = row('y.example/alone.mft', T, T + 50 * H, { asa: 1 });
  const below = { [ta.uri]: [ta.uri, mid.uri], [mid.uri]: [own.uri, short.uri, 'never.example/seen.mft'] };
  const rows = chain([own, short, alone, mid, ta], (r) => below[r.uri]);
  assert.deepEqual(rows.map((r) => (r.ends - T) / H), [20, 13, 50, 20, 900]);            // own.mft is valid for 100 hours, the CA above it for 20
  const s = summarise(rows, {}, { now: T, since: 'x' });
  assert.deepEqual(s.total.nothing_new.map((x) => [x.after_hours, x.aspas, x.roas]), [[12, 6, 1], [24, 1, 0], [48, 1, 0], [72, 0, 0], [168, 0, 0]]);
  assert.deepEqual(s.groups.find((g) => g.id === 'delegated').nothing_new.map((x) => x.aspas), [4, 1, 1, 0, 0]);
  const a = row('a.example/a.mft', T, T + 5 * H, { cer: 1 }), b = row('b.example/b.mft', T, T + 9 * H, { cer: 1 });
  assert.deepEqual(chain([a, b], (r) => [r === a ? b.uri : a.uri]).map((r) => (r.ends - T) / H), [5, 5]);      // two that name each other: it ends
});

test('the numbers of Routinator by state', () => {
  const line = (ta, type, state, n) => `routinator_ta_objects_total{name="${ta}", type="${type}", state="${state}"} ${n}`;
  assert.deepEqual(parseCounts([line('ripe', 'manifest', 'valid', 10), line('arin', 'manifest', 'valid', 5), line('arin', 'manifest', 'missing', 2), line('arin', 'roa', 'valid', 99)].join('\n')), { valid: 15, invalid: 0, missing: 2, stale: 0, premature: 0 });
  assert.equal(parseCounts('routinator_serial 4'), null);
});

test('the store on disk, twice: the best copy of each manifest, the failed points left out, the reissue counted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mft-'));
  try {
    const put = (p, b) => { mkdirSync(dirname(join(dir, 'stored', p)), { recursive: true }); writeFileSync(join(dir, 'stored', p), b); };
    const now = Math.floor(Date.now() / 1000), many = Array.from({ length: 900 }, (_, i) => [`${i}.roa`, i % 250]);
    const head = Buffer.from('\x02\0\0\0Wrsync://rpki.ripe.net/repository/a.mft', 'latin1');
    put('rrdp/rrdp.ripe.net/0a/rsync/rpki.ripe.net/repository/a.mft', Buffer.concat([head, mft({ from: now - 8 * H, to: now + 16 * H, files: many })]));   // longer than the first read
    put('rsync/rpki.ripe.net/repository/a.mft', mft({ from: now - 20 * H, to: now + 4 * H }));                     // an older copy
    put('rrdp/rrdp.ripe.net/0a/rsync/rpki.ripe.net/repository/up.mft', Buffer.concat([mft({ from: now - H, to: now + 5 * H, files: [['a.cer', 1], ['x.crl', 2]] }), Buffer.from('..rsync://rpki.ripe.net/repository/..rsync://rpki.ripe.net/repository/a.mft0..', 'latin1')]));   // the CA above, with its certificate
    put('rrdp/x.example/0b/rsync/x.example/repo/b.mft', Buffer.from('a point that never had a valid manifest'));
    put('ta/https/rrdp.arin.net/0c.cer', Buffer.from('..rsync://rpki.arin.net/repository/..rsync://rpki.arin.net/repository/ta.mft0..', 'latin1'));
    const s = readStore(join(dir, 'stored'));
    assert.deepEqual(s.rows.map((r) => [r.uri, r.roa, r.from, r.to, r.ends]).sort(), [['rpki.ripe.net/repository/a.mft', 900, now - 8 * H, now + 16 * H, now + 5 * H], ['rpki.ripe.net/repository/up.mft', 0, now - H, now + 5 * H, now + 5 * H]]);
    assert.deepEqual(s.top, [{ ta: 'ARIN', uri: 'rpki.arin.net/repository/ta.mft' }]);
    const run = () => execFileSync(process.execPath, [join(dirname(new URL(import.meta.url).pathname), 'build-manifests.mjs'), join(dir, 'stored'), join(dir, 'out.json'), join(dir, 'state.json')], { env: { ...process.env, METRICS: '' }, encoding: 'utf8' });
    assert.match(run(), /: 2 manifests, 0 not read, 0 issued again/);
    put('rrdp/rrdp.ripe.net/0a/rsync/rpki.ripe.net/repository/a.mft', mft({ from: now, to: now + 24 * H, files: many }));
    assert.match(run(), /, 1 issued again/);
    const out = JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'));
    assert.deepEqual([out.total.reissued.seen, out.total.reissued.same_objects, out.total.reissued.left_hours.median], [1, 1, 16]);
    assert.match(run(), /, 0 issued again/);
    assert.equal(JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8')).total.reissued.seen, 1);                     // kept from the run before
  } finally { rmSync(dir, { recursive: true }); }
});

console.log(`${passed} tests passed`);
