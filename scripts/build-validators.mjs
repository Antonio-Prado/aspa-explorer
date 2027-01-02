// The ASPAs of several validators side by side: the two of this site, Routinator and Fort, a second Routinator when the
// site has one (another operator's, also the spare source of the site), rpki-client (the console of the project) and the
// one that Cloudflare runs (also rpki-client). The exports of rpki-client are about 100 MB each,
// but the ASPAs are in the last few kilobytes, so only the head and the tail of each file are fetched. Written as one
// JSON file (served as /api/v1/validators.json); the ASPAs of Fort, which has no web interface of its own, are also
// copied as they are next to it (fort-aspa.json, served as /api/v1/fort-aspa.json).
//
//   node scripts/build-validators.mjs OUT_FILE
//
// Environment: ASPA_DATA, the URL or file of Routinator's jsonext (default http://127.0.0.1:8080/data/aspas.json);
// FORT_ASPA, the URL or file of Fort's output.aspa (default https://rpki.ping6.it:8324/fort/aspa.json, open to this host only);
// SECOND_ROUTINATOR, the address of a second Routinator (https://rpki.example.net: its /jsonext and /api/v1/status are read,
// once each for a run), and SECOND_ROUTINATOR_NAME, how the page calls it; ASPA_STATUS, the URL of the status of the first
// (default: status.json next to ASPA_DATA), read for its version; MANIFESTS, the address of the file that scripts/build-manifests.mjs
// writes next to the validator, copied as it is next to OUT_FILE (manifests.json, served as /api/v1/manifests.json).
import { readFile, writeFile, rename } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import net from 'node:net';

if (net.setDefaultAutoSelectFamilyAttemptTimeout) net.setDefaultAutoSelectFamilyAttemptTimeout(3000);
const UA = 'aspa-explorer (https://aspa.ping6.it; antonio.prado@dei.unipd.it)';

export const SOURCES = [
  { id: 'routinator', name: 'Routinator (this site)', url: 'https://rpki.ping6.it/' },
  { id: 'fort', name: 'Fort (this site)', url: 'https://aspa.ping6.it/api/v1/fort-aspa.json' },
  { id: 'rpki-client', name: 'rpki-client (console.rpki-client.org)', url: 'https://console.rpki-client.org/rpki.json' },
  { id: 'cloudflare', name: 'rpki-client (Cloudflare)', url: 'https://rpki.cloudflare.com/rpki.json' },
];

// The array that follows `"aspas":` in a piece of rpki-client's JSON, or null when it is not all in the text.
export function extractArray(text, key) {
  const k = text.indexOf(`"${key}"`);
  if (k < 0) return null;
  const start = text.indexOf('[', k);
  if (start < 0) return null;
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === '[') depth++;
    else if (c === ']' && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  return null;
}

// Map customer AS number -> sorted provider numbers, from rpki-client's {customer_asid, providers} objects or from
// Routinator's {customer: "AS1", providers: ["AS2"]}; several objects of one customer are merged.
export function normalise(list) {
  const m = new Map();
  for (const a of list) {
    const c = a.customer_asid !== undefined ? Number(a.customer_asid) : Number(String(a.customer).slice(2));
    const ps = (a.providers || []).map((p) => (typeof p === 'number' ? p : Number(String(p).slice(2))));
    m.set(c, [...new Set([...(m.get(c) || []), ...ps])].sort((x, y) => x - y));
  }
  return m;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// sets: {id: Map}. Returns the totals, the agreement of each pair and the ASPAs on which the validators differ.
export function compare(sets) {
  const ids = Object.keys(sets);
  const all = new Set(ids.flatMap((id) => [...sets[id].keys()]));
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = sets[ids[i]], b = sets[ids[j]];
    let both = 0, onlyA = 0, onlyB = 0, differ = 0;
    for (const c of all) {
      const x = a.get(c), y = b.get(c);
      if (x && y) { both++; if (!same(x, y)) differ++; } else if (x) onlyA++; else if (y) onlyB++;
    }
    pairs.push({ a: ids[i], b: ids[j], both, only_a: onlyA, only_b: onlyB, differ });
  }
  const differences = [];
  let identical = 0;
  for (const c of [...all].sort((x, y) => x - y)) {
    const row = ids.map((id) => sets[id].get(c) || null);
    if (row.every((r) => r && same(r, row[0]))) { identical++; continue; }
    // an ASPA with AS0 next to other providers breaks the profile: some validators reject or trim it
    const as0 = row.some((r) => r && r.includes(0) && r.length > 1);
    differences.push({ customer: 'AS' + c, as0, providers: Object.fromEntries(ids.map((id, i) => [id, row[i] && row[i].map((p) => 'AS' + p)])) });
  }
  return { customers: all.size, identical, differences, pairs };
}

async function get(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(120000) });
  if (!(r.ok || r.status === 206)) throw new Error(`${url}: HTTP ${r.status}`);
  return r;
}

// A part of a file: a server that ignores the range and answers the whole file (about 100 MB) is refused instead of read.
async function getRange(url, range) {
  const r = await get(url, { Range: range });
  if (r.status !== 206) { try { await r.body?.cancel(); } catch { /* already closed */ } throw new Error(`${url}: the byte range was not honoured (HTTP ${r.status})`); }
  return r;
}

// One rpki-client export: its build time and counts from the head, the ASPAs from the tail.
async function fetchRpkiClient(url) {
  const head = await (await getRange(url, 'bytes=0-3999')).text();
  const meta = (key) => { const m = new RegExp(`"${key}":\\s*"?([^",\\n]+)"?`).exec(head); return m ? m[1] : null; };
  const size = Number((await getRange(url, 'bytes=0-0')).headers.get('content-range')?.split('/')[1]);
  if (!Number.isFinite(size) || size <= 0) throw new Error(`${url}: no size in the answer`);
  for (const tail of [2e6, 8e6, 32e6]) {
    const text = await (await getRange(url, `bytes=${Math.max(0, size - tail)}-${size - 1}`)).text();
    const list = extractArray(text, 'aspas');
    if (list) return { built: meta('buildtime'), count: Number(meta('aspas')), failed: Number(meta('failedaspas')), list };
  }
  throw new Error(`${url}: the ASPAs were not found in the file`);
}

// Fort's output.aspa: {"aspa": {"<customer>": [providers]}}, as a list of rpki-client's objects. Its time is the one of the file.
export function fortList(doc) {
  const m = doc && doc.aspa && typeof doc.aspa === 'object' ? doc.aspa : null;
  if (!m) throw new Error('no "aspa" object in the file');
  return Object.entries(m).filter(([c, ps]) => /^\d+$/.test(c) && Array.isArray(ps)).map(([c, ps]) => ({ customer_asid: Number(c), providers: ps.map(Number).filter(Number.isFinite) }));
}

async function fetchFort(src) {
  if (!/^https?:/.test(src)) return { text: await readFile(src, 'utf8'), built: null };
  const r = await get(src);
  const lm = Date.parse(r.headers.get('last-modified') || '');
  return { text: await r.text(), built: Number.isFinite(lm) ? new Date(lm).toISOString().replace(/\.\d+Z$/, 'Z') : null };
}

// The release of a Routinator, from its /api/v1/status ("routinator/0.16.0" -> "0.16.0"); null when it cannot be read.
export const versionText = (status) => (status && typeof status.version === 'string' ? status.version.replace(/^routinator\//i, '') : null);
async function versionOf(url) {
  try { return versionText(await (await get(url)).json()); } catch { return null; }
}

async function main() {
  const out = process.argv[2];
  if (!out) { console.error('usage: build-validators.mjs OUT_FILE'); process.exit(2); }
  const dataUrl = process.env.ASPA_DATA || 'http://127.0.0.1:8080/data/aspas.json';
  const ours = /^https?:/.test(dataUrl) ? await (await get(dataUrl)).json() : JSON.parse(await readFile(dataUrl, 'utf8'));
  const sets = { routinator: normalise(ours.aspas || []) };
  const statusUrl = process.env.ASPA_STATUS || (/^https?:.*\/aspas\.json$/.test(dataUrl) ? dataUrl.replace(/aspas\.json$/, 'status.json') : null);
  const sources = [{ id: 'routinator', name: SOURCES[0].name, built: (ours.metadata && ours.metadata.generatedTime) || null, count: sets.routinator.size, failed: null, version: statusUrl ? await versionOf(statusUrl) : null }];
  // a second Routinator, run by somebody else: another release and another moment, so a few ASPAs may differ, which is what the table is for
  const second = (process.env.SECOND_ROUTINATOR || '').replace(/\/+$/, '');
  if (second) {
    const name = process.env.SECOND_ROUTINATOR_NAME || 'Routinator (second validator)';
    try {
      const d = await (await get(`${second}/jsonext?exclude=routeOrigins,routerKeys`)).json();
      sets.routinator2 = normalise(d.aspas || []);
      sources.push({ id: 'routinator2', name, built: (d.metadata && d.metadata.generatedTime) || null, count: sets.routinator2.size, failed: null, version: await versionOf(`${second}/api/v1/status`) });
    } catch (err) { console.error(`routinator2: ${err.message}`); sources.push({ id: 'routinator2', name, built: null, count: null, failed: null, error: err.message }); }
  }
  const fortSrc = process.env.FORT_ASPA || 'https://rpki.ping6.it:8324/fort/aspa.json';
  try {
    const f = await fetchFort(fortSrc);
    sets.fort = normalise(fortList(JSON.parse(f.text)));
    sources.push({ id: 'fort', name: SOURCES[1].name, built: f.built, count: sets.fort.size, failed: null });
    const copy = join(dirname(out), 'fort-aspa.json');
    await writeFile(`${copy}.tmp`, f.text);
    await rename(`${copy}.tmp`, copy);
  } catch (err) { console.error(`fort: ${err.message}`); sources.push({ id: 'fort', name: SOURCES[1].name, built: null, count: null, failed: null, error: err.message }); }
  if (process.env.MANIFESTS) {
    try {
      const text = await (await get(process.env.MANIFESTS)).text(), copy = join(dirname(out), 'manifests.json');
      if (!(JSON.parse(text).total || {}).manifests) throw new Error('no manifests in the file');
      await writeFile(`${copy}.tmp`, text);
      await rename(`${copy}.tmp`, copy);
    } catch (err) { console.error(`manifests: ${err.message}`); }                    // the copy of before stays, with its time
  }
  for (const s of SOURCES.slice(2)) {
    try {
      // the console of rpki-client is slow at times and drops a connection now and then: up to three tries, a pause between them
      let x, last;
      for (let i = 0; i < 3 && !x; i++) {
        try { x = await fetchRpkiClient(s.url); } catch (err) { last = err; if (i < 2) await new Promise((r) => setTimeout(r, 20000)); }
      }
      if (!x) throw last;
      sets[s.id] = normalise(x.list);
      sources.push({ id: s.id, name: s.name, built: x.built, count: sets[s.id].size, failed: x.failed });
    } catch (err) { console.error(`${s.id}: ${err.message}`); sources.push({ id: s.id, name: s.name, built: null, count: null, failed: null, error: err.message }); }
  }
  const c = compare(sets);
  const doc = { generated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), sources, ...c, differences: c.differences.slice(0, 200), differences_total: c.differences.length };
  const tmp = `${out}.tmp`;
  await writeFile(tmp, JSON.stringify(doc) + '\n');
  await rename(tmp, out);
  console.log(`${doc.generated}: ${sources.map((s) => `${s.id} ${s.count}`).join(', ')}; ${doc.customers} ASPAs, ${doc.identical} identical, ${doc.differences_total} differ`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err.message); process.exit(1); });
