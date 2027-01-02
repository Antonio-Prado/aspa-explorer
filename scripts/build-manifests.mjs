#!/usr/bin/env node
// The manifests of the RPKI as the validator of this site holds them: for how long each is valid, and how it is issued again. Every
// CA lists what it publishes, its ASPAs among them, in a manifest (RFC 9286) that it has to sign again before it expires. Written as
// one JSON file (served as /api/v1/manifests.json). It runs next to Routinator, whose store keeps the last manifest that it accepted
// of each publication point, and reads it where it is: nothing is fetched.
//
//   node scripts/build-manifests.mjs STORE_DIR OUT_FILE STATE_FILE
//
// STORE_DIR is the `stored` directory of Routinator. STATE_FILE keeps what the run before saw of each manifest, so that a new version
// is told from the old one, and the reissues of the last eight days by group. Environment: METRICS, the address of Routinator's
// /metrics (http://127.0.0.1:8323/metrics), for the numbers of its last run by state; empty to do without.
import { openSync, readSync, closeSync, fstatSync, readdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const HOUR = 3600;
export const KEEP_DAYS = 8;

// ---- the manifest in a file: a .mft as published, or a file of Routinator's store, which has it after a header of its own
const OID = Buffer.from('060b2a864886f70d010910011a', 'hex');      // id-ct-rpkiManifest, 1.2.840.113549.1.9.16.1.26
function tlv(b, i) {                                               // DER: [tag, start of the value, its end]
  if (i + 2 > b.length) throw new RangeError('short');
  const tag = b[i]; let len = b[i + 1]; i += 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 4) throw new Error('a length that is not DER');
    if (i + n > b.length) throw new RangeError('short');
    len = b.readUIntBE(i, n); i += n;
  }
  return [tag, i, i + len];
}
function time(tag, s) {                                            // in seconds; GeneralizedTime, or UTCTime
  const t = tag === 0x17 ? (Number(s.slice(0, 2)) < 50 ? '20' : '19') + s : s;
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/.exec(t);
  if (!m) throw new Error('a time that is not one');
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000;
}
// How many bytes of `b` the manifest needs (it may be more than there are), or null when there is none in it
export function manifestEnd(b) {
  const at = b.indexOf(OID);
  if (at < 0) return null;
  const [tag, start] = tlv(b, at + OID.length);
  if (tag !== 0xa0) throw new Error('no content');
  return tlv(b, start)[2];
}
// number: in hexadecimal; from, to: thisUpdate and nextUpdate, in seconds; roa, asa, cer: how many it lists; content: a hash of the list
// without the CRL, which is issued with every manifest, so that two manifests of the same objects have the same one
export function parseManifest(b) {
  const at = b.indexOf(OID);
  if (at < 0) return null;
  const [, wrap] = tlv(b, at + OID.length);
  const [kind, cs, ce] = tlv(b, wrap);
  let d = b.subarray(cs, ce);
  if (kind === 0x24) {                                             // an octet string in pieces
    const parts = [];
    for (let i = 0; i < d.length;) { const [, s, e] = tlv(d, i); parts.push(d.subarray(s, e)); i = e; }
    d = Buffer.concat(parts);
  } else if (kind !== 0x04) throw new Error('no content');
  const [, s0, end] = tlv(d, 0);
  const f = [];
  for (let i = s0; i < end;) { const x = tlv(d, i); if (x[2] > d.length) throw new RangeError('short'); f.push(x); i = x[2]; }
  if (f[0][0] === 0xa0) f.shift();                                 // the version, when it is written
  const [num, from, to, , list] = f;
  const text = (x) => d.toString('latin1', x[1], x[2]);
  const names = []; let roa = 0, asa = 0, cer = 0;
  for (let i = list[1]; i < list[2];) {
    const [, s, e] = tlv(d, i); const [, ns, ne] = tlv(d, s);
    const name = d.toString('latin1', ns, ne).toLowerCase();
    if (name.endsWith('.roa')) roa++; else if (name.endsWith('.asa')) asa++; else if (name.endsWith('.cer')) cer++;
    if (!name.endsWith('.crl')) names.push(d.toString('hex', s, e));
    i = e;
  }
  return {
    number: d.toString('hex', num[1], num[2]).replace(/^0+(?=.)/, ''), from: time(from[0], text(from)), to: time(to[0], text(to)), roa, asa, cer,
    content: createHash('sha256').update(names.sort().join('\n')).digest('hex').slice(0, 16),
  };
}
function readManifest(path) {                                      // the store keeps the objects after the manifest: only what is needed is read
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    const head = (n) => { const b = Buffer.alloc(Math.min(size, n)); return b.subarray(0, readSync(fd, b, 0, b.length, 0)); };
    let b = head(16384); const need = manifestEnd(b);
    if (need === null) return null;                                // a point of which no manifest was ever accepted
    if (need > b.length) b = head(need);
    return parseManifest(b);
  } finally { closeSync(fd); }
}

// ---- who signs. The registries run the CAs of most of their members ("hosted") and publish them under these names; the national
// registries of the APNIC and LACNIC regions do the same for theirs; under any other name the CA is of who holds the resources
// (delegated), also when the repository is one that a registry offers for that.
export const GROUPS = [
  { id: 'ripe', name: 'RIPE NCC', hosts: ['rpki.ripe.net'] },
  { id: 'arin', name: 'ARIN', hosts: ['rpki.arin.net'] },
  { id: 'apnic', name: 'APNIC', hosts: ['rpki.apnic.net'] },
  { id: 'lacnic', name: 'LACNIC', hosts: ['repository.lacnic.net'] },
  { id: 'afrinic', name: 'AFRINIC', hosts: ['rpki.afrinic.net'] },
  { id: 'national', name: 'National registries', hosts: ['rpki-repo.registro.br', 'rpki-rsync.idnic.net', 'rpki-repository.nic.ad.jp', 'rpki-rps.cnnic.cn', 'rpkica.twnic.tw'] },
  { id: 'delegated', name: 'CAs run by their holders', hosts: null },
];
const BY_HOST = new Map(GROUPS.flatMap((g) => (g.hosts || []).map((h) => [h, g.id])));
export const groupOf = (uri) => BY_HOST.get(uri.split('/')[0].toLowerCase()) || 'delegated';

// ---- numbers
export function quantile(sorted, p) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : null; }
const hours = (s) => (s === null || s === undefined ? null : Math.round(s / HOUR * 10) / 10);
const asc = (l) => [...l].sort((a, b) => a - b);
function fromBins(bins, p) {                                       // the quantile of {hour: how many}, in hours
  const e = Object.entries(bins).map(([k, n]) => [Number(k), n]).sort((a, b) => a[0] - b[0]);
  const total = e.reduce((s, x) => s + x[1], 0);
  if (!total) return null;
  const rank = Math.min(total - 1, Math.floor(p * total));
  for (let i = 0, seen = 0; i < e.length; i++) { seen += e[i][1]; if (seen > rank) return e[i][0]; }
  return null;
}

// What changed since the run before. rows: [{ uri, ...manifest }]; before: {key: [number, from, to, content]}. A reissue: a manifest
// with a later thisUpdate. `left` is the time that the old one had still to live, `gap` the time between the two.
export const keyOf = (uri) => createHash('sha256').update(uri).digest('hex').slice(0, 16);
export function reissues(rows, before) {
  const out = [];
  for (const r of rows) {
    const b = before[keyOf(r.uri)];
    if (b && r.from > b[1]) out.push({ group: groupOf(r.uri), left: b[2] - r.from, gap: r.from - b[1], same: r.content === b[3] });
  }
  return out;
}
// The reissues are kept by day and group as {n, same, lapsed, left: {hour: n}, gap: {hour: n}}; the days that are too old go
export function addReissues(days, events, now) {
  const day = new Date(now * 1000).toISOString().slice(0, 10), oldest = new Date((now - KEEP_DAYS * 86400) * 1000).toISOString().slice(0, 10);
  const out = Object.fromEntries(Object.entries(days).filter(([d]) => d > oldest));
  for (const e of events) {
    const g = ((out[day] ||= {})[e.group] ||= { n: 0, same: 0, lapsed: 0, left: {}, gap: {} });
    g.n++; if (e.same) g.same++; if (e.left < 0) g.lapsed++;
    const l = Math.max(0, Math.round(e.left / HOUR)), p = Math.round(e.gap / HOUR);
    g.left[l] = (g.left[l] || 0) + 1; g.gap[p] = (g.gap[p] || 0) + 1;
  }
  return out;
}
function merged(days, ids) {
  const o = { n: 0, same: 0, lapsed: 0, left: {}, gap: {} };
  for (const d of Object.values(days)) for (const id of ids) {
    const g = d[id]; if (!g) continue;
    o.n += g.n; o.same += g.same; o.lapsed += g.lapsed;
    for (const k of ['left', 'gap']) for (const [h, n] of Object.entries(g[k])) o[k][h] = (o[k][h] || 0) + n;
  }
  return o;
}

// What would be left of the ASPAs and of the ROAs after these hours, if the validator received nothing new from now on. An object counts
// while all the manifests above it are valid: `ends` is when the first of them expires (chain(), below)
export const AFTER = [12, 24, 48, 72, 168];

// The bands of the chart, in hours: up to a day, and so on
export const BANDS = [24.5, 48.5, 72.5, 168.5, Infinity];
export function summarise(rows, days, { now, since, top = [], counts = null }) {
  const live = rows.filter((r) => r.to > now && r.from <= now);
  const part = (list, ids) => {
    const w = asc(list.map((r) => r.to - r.from)), left = asc(list.map((r) => r.to - now)), re = merged(days, ids);
    const sum = (k) => list.reduce((s, r) => s + r[k], 0);
    return {
      manifests: list.length, aspas: sum('asa'), roas: sum('roa'), hosts: new Set(list.map((r) => r.uri.split('/')[0])).size,
      valid_hours: { p5: hours(quantile(w, 0.05)), median: hours(quantile(w, 0.5)), p95: hours(quantile(w, 0.95)) },
      left_hours: { p5: hours(quantile(left, 0.05)), median: hours(quantile(left, 0.5)) },
      reissued: { seen: re.n, same_objects: re.same, after_expiry: re.lapsed, left_hours: { p5: fromBins(re.left, 0.05), median: fromBins(re.left, 0.5) }, every_hours: fromBins(re.gap, 0.5) },
      nothing_new: AFTER.map((h) => { const l = list.filter((r) => (r.ends ?? r.to) > now + h * HOUR), of = (k) => l.reduce((s, r) => s + r[k], 0); return { after_hours: h, aspas: of('asa'), roas: of('roa') }; }),
    };
  };
  const bands = BANDS.map((b, i) => {
    const l = live.filter((r) => { const h = (r.to - r.from) / HOUR; return h < b && (i === 0 || h >= BANDS[i - 1]); });
    return { up_to_hours: b === Infinity ? null : Math.floor(b), manifests: l.length, aspas: l.reduce((s, r) => s + r.asa, 0), roas: l.reduce((s, r) => s + r.roa, 0) };
  });
  const byUri = new Map(rows.map((r) => [r.uri, r]));
  return {
    generated: new Date(now * 1000).toISOString().replace('.000', ''), reissues_since: since,
    counts, total: part(live, GROUPS.map((g) => g.id)),
    groups: GROUPS.map((g) => ({ id: g.id, name: g.name, ...part(live.filter((r) => groupOf(r.uri) === g.id), [g.id]) })),
    bands,
    trust_anchors: top.map(({ ta, uri }) => { const r = byUri.get(uri); return { ta, valid_days: r ? Math.round((r.to - r.from) / 86400) : null, left_days: r ? Math.floor((r.to - now) / 86400) : null }; }),
  };
}

// The manifests of Routinator's last run by state, from its /metrics
export function parseCounts(text) {
  const out = { valid: 0, invalid: 0, missing: 0, stale: 0, premature: 0 }; let seen = false;
  for (const m of text.matchAll(/^routinator_ta_objects_total\{name="[^"]*", type="manifest", state="(\w+)"\} (\d+)$/gm)) if (m[1] in out) { out[m[1]] += Number(m[2]); seen = true; }
  return seen ? out : null;
}

// ---- the store: every .mft under it, its address being what follows /rsync/ in the path, and the certificates of the trust anchors
const TA = { 'rpki.ripe.net': 'RIPE NCC', 'rrdp.arin.net': 'ARIN', 'rpki.apnic.net': 'APNIC', 'rrdp.lacnic.net': 'LACNIC', 'rpki.afrinic.net': 'AFRINIC' };
function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else if (e.isFile()) yield p;
  }
}
// When each manifest stops counting with nothing new: at its own nextUpdate, or at that of a manifest above it, when it comes first.
// A CA is below the one that published its certificate, which names its manifest; `below(row)` gives the manifests named in the files
// that the row lists. Adds `ends` to the rows.
export function chain(rows, below) {
  const by = new Map(rows.map((r) => [r.uri, r])), above = new Map();
  for (const r of rows) if (r.cer) for (const uri of below(r)) if (uri !== r.uri && by.has(uri)) { if (!above.has(uri)) above.set(uri, new Set()); above.get(uri).add(r); }
  const ends = (r, seen) => {
    if (r.ends !== undefined) return r.ends;
    if (seen.has(r)) return r.to;                                  // two CAs that name each other: never seen, but the files are of others
    seen.add(r);
    const up = [...(above.get(r.uri) || [])].map((p) => ends(p, seen));
    return (r.ends = up.length ? Math.min(r.to, Math.max(...up)) : r.to);
  };
  for (const r of rows) ends(r, new Set());
  return rows;
}
const named = (path) => new Set([...readFileSync(path).toString('latin1').matchAll(/rsync:\/\/((?:(?!rsync:\/\/)[\x21-\x7e])+?\.mft)/g)].map((m) => m[1]));
export function readStore(dir) {
  const best = new Map(), paths = new Map(), top = []; let failed = 0;
  for (const p of walk(dir)) {
    const rel = p.slice(dir.length).replace(/^\/+/, '');
    if (rel.startsWith('ta/') && rel.endsWith('.cer')) {
      const uri = /rsync:\/\/((?:(?!rsync:\/\/)[\x21-\x7e])+\.mft)/.exec(readFileSync(p, 'latin1')), host = rel.split('/')[2];
      if (uri) top.push({ ta: TA[host] || host, uri: uri[1] });
    }
    if (!rel.endsWith('.mft')) continue;
    const uri = rel.split(/(?:^|\/)rsync\//).slice(1).join('/rsync/');
    if (!uri) continue;
    try {
      const m = readManifest(p);
      if (m && (!best.has(uri) || m.from > best.get(uri).from)) { best.set(uri, { uri, ...m }); paths.set(uri, p); }
    } catch (err) { if (failed++ < 5) console.error(`${uri}: ${err.message}`); }
  }
  return { rows: chain([...best.values()], (r) => named(paths.get(r.uri))), top: top.sort((a, b) => a.ta.localeCompare(b.ta)), failed };
}

async function main([dir, out, stateFile]) {
  if (!stateFile) { console.error('usage: build-manifests.mjs STORE_DIR OUT_FILE STATE_FILE'); process.exit(2); }
  const now = Math.floor(Date.now() / 1000), iso = new Date(now * 1000).toISOString().replace('.000', '');
  let state = { since: iso, seen: {}, days: {} };
  try { state = JSON.parse(readFileSync(stateFile, 'utf8')); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  const { rows, top, failed } = readStore(dir);
  if (!rows.length) throw new Error('no manifest in the store');
  const url = process.env.METRICS === undefined ? 'http://127.0.0.1:8323/metrics' : process.env.METRICS;
  let counts = null;
  if (url) try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); counts = parseCounts(await r.text()); } catch (err) { console.error(`metrics: ${err.message}`); }
  const events = reissues(rows, state.seen), days = addReissues(state.days, events, now);
  const oldest = Object.keys(days).sort()[0];
  const since = oldest && `${oldest}T00:00:00Z` > state.since ? `${oldest}T00:00:00Z` : state.since;
  const save = (path, text) => { writeFileSync(`${path}.tmp`, text); renameSync(`${path}.tmp`, path); };
  save(out, JSON.stringify(summarise(rows, days, { now, since, top, counts })) + '\n');
  save(stateFile, JSON.stringify({ since: state.since, seen: Object.fromEntries(rows.map((r) => [keyOf(r.uri), [r.number, r.from, r.to, r.content]])), days }));
  console.log(`${iso}: ${rows.length} manifests, ${failed} not read, ${events.length} issued again since the run before`);
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main(process.argv.slice(2));
