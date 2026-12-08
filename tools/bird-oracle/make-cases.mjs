// The cases for the fixture of scripts/test-bird-verdicts.mjs, and the configuration that makes BIRD judge them.
// Two groups, each with its own ASPAs, so that the ASPAs of one cannot change a verdict of the other:
//   ris         paths of a table dump of RIPE RIS (plain AS_SEQUENCE, as received, prepending kept), with at least one AS
//               that has an ASPA. Picked deterministically: the paths with the lowest SHA-256 in each pair of verdicts
//               (downstream x upstream, as this site gives them) and in a few shapes (prepending, a path of one or two ASes,
//               eight ASes or more, an AS whose ASPA names no provider). Only the ASPAs of the ASes in the picked paths are kept.
//   exhaustive  every path of one to five ASes without an AS repeated next to itself over five documentation AS numbers
//               (RFC 5398): 64496 lists 64497, 64497 lists 64498, 64498 has no provider (AS0), 64499 lists 64498, 64500 has no ASPA.
//
//   node make-cases.mjs RIB_FILE ASPAS_JSON OUT_DIR
//
// RIB_FILE is a table dump (bview.YYYYMMDD.HHMM.gz), ASPAS_JSON the /api/v1/aspas.json of the site. Writes OUT_DIR/cases.json
// (the groups with their ASPAs, and each path with the network it is given in BIRD) and OUT_DIR/bird.conf.
// PER_PAIR (default 300) and PER_SHAPE (default 150) set how many paths are picked; RIB_LABEL names the dump in the fixture
// (default: the name of the file, e.g. "rrc00 bview.20261208.0000.gz" when given RIB_LABEL=rrc00).
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { readRib, openDump } from '../../scripts/mrt.mjs';
import { aspaMap, classify } from '../../scripts/build-leaks.mjs';

const require = createRequire(import.meta.url);
const { verify, compress } = require('../../site/verify.js');
const PER_PAIR = Number(process.env.PER_PAIR || 300);
const PER_SHAPE = Number(process.env.PER_SHAPE || 150);
const V = ['v', 'u', 'i'];

const [ribFile, aspasFile, out] = process.argv.slice(2);
if (!ribFile || !aspasFile || !out) { console.error('usage: make-cases.mjs RIB_FILE ASPAS_JSON OUT_DIR'); process.exit(2); }
await mkdir(out, { recursive: true });

const records = JSON.parse(await readFile(aspasFile, 'utf8')).map((r) => ({ customer: r.customer, providers: [...r.providers] }));
const num = aspaMap(records);
const str = new Map(records.map((r) => [r.customer, new Set(r.providers)]));
const zero = new Set(records.filter((r) => r.providers.length === 1 && r.providers[0] === 'AS0').map((r) => Number(r.customer.slice(2))));

// the verdicts of this site for a path as received (neighbour first): [downstream, upstream] as letters
function verdicts(numMap, strMap, received) {
  const origin = compress([...received].reverse());
  return [V[classify(numMap, origin)], verify(strMap, origin.map((a) => `AS${a}`), 'up').result[0].toLowerCase()];
}

// every distinct path with at least one AS that has an ASPA
const seen = new Map();
const stats = await readRib(openDump(ribFile), (peer, path, n) => {
  let any = false;
  for (let i = 0; i < n; i++) if (num.has(path[i])) { any = true; break; }
  if (!any) return;
  const key = Array.prototype.join.call(path.subarray(0, n), ' ');
  if (!seen.has(key)) seen.set(key, null);
});
console.error(`${basename(ribFile)}: ${stats.entries} routes, ${seen.size} distinct paths with an ASPA`);

const sha = (s) => createHash('sha256').update(s).digest('hex');
const bins = new Map();
const put = (bin, key) => { let b = bins.get(bin); if (!b) bins.set(bin, b = []); b.push(key); };
for (const key of seen.keys()) {
  const raw = key.split(' ').map(Number);
  const [d, u] = verdicts(num, str, raw);
  put(`pair ${d}${u}`, key);
  const c = compress(raw);
  if (c.length < raw.length) put('prepending', key);
  if (c.length <= 2) put('one or two ASes', key);
  if (c.length >= 8) put('eight ASes or more', key);
  if (c.some((a) => zero.has(a))) put('an AS0 ASPA', key);
}
const picked = new Set();
for (const [bin, keys] of [...bins].sort()) {
  const want = bin.startsWith('pair') ? PER_PAIR : PER_SHAPE;
  const chosen = keys.map((k) => [sha(k), k]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, want);
  chosen.forEach(([, k]) => picked.add(k));
  console.error(`${bin}: ${keys.length} paths, ${chosen.length} picked`);
}
const risPaths = [...picked].sort((a, b) => (sha(a) < sha(b) ? -1 : 1));
const used = new Set(risPaths.flatMap((k) => k.split(' ')).map((a) => `AS${a}`));
const risAspas = records.filter((r) => used.has(r.customer)).sort((a, b) => Number(a.customer.slice(2)) - Number(b.customer.slice(2)));

// the exhaustive group
const D = [64496, 64497, 64498, 64499, 64500];
const synAspas = [
  { customer: 'AS64496', providers: ['AS64497'] },
  { customer: 'AS64497', providers: ['AS64498'] },
  { customer: 'AS64498', providers: ['AS0'] },
  { customer: 'AS64499', providers: ['AS64498'] },
];
const synPaths = [];
const grow = (p) => {
  if (p.length) synPaths.push(p.join(' '));
  if (p.length === 5) return;
  for (const a of D) if (p[p.length - 1] !== a) grow([...p, a]);
};
grow([]);

// BIRD: one ASPA table and one route table for each group; each path is the AS_PATH of a static route on a /24 of its own,
// in 10.0.0.0/8 for the paths of the dump and in 100.64.0.0/10 for the exhaustive ones
const groups = [
  { name: 'ris', aspas: risAspas, paths: risPaths, net: (i) => `10.${i >> 8}.${i & 255}.0/24`, max: 65536 },
  { name: 'exhaustive', aspas: synAspas, paths: synPaths, net: (i) => `100.${64 + (i >> 8)}.${i & 255}.0/24`, max: 16384 },
];
const conf = ['log stderr all;', 'router id 192.0.2.1;'];
for (const g of groups) conf.push(`aspa table at_${g.name};`, `ipv4 table t_${g.name};`);
for (const g of groups) {
  conf.push(`protocol static aspa_${g.name} {`, `  aspa { table at_${g.name}; };`);
  for (const r of g.aspas) {
    const provs = r.providers.map((p) => Number(p.slice(2))).filter((p) => p !== 0);
    conf.push(provs.length ? `  route aspa ${r.customer.slice(2)} providers ${provs.join(', ')};` : `  route aspa ${r.customer.slice(2)} transit;`);
  }
  conf.push('}', `protocol static paths_${g.name} {`, `  ipv4 { table t_${g.name}; import all; };`);
  if (g.paths.length > g.max) throw new Error(`${g.name}: too many paths for its address block`);
  g.cases = g.paths.map((p, i) => {
    const n = g.net(i);
    const prepends = p.split(' ').reverse().map((a) => `bgp_path.prepend(${a});`).join(' ');
    conf.push(`  route ${n} blackhole { ${prepends} };`);
    return { path: p, net: n };
  });
  conf.push('}');
}
await writeFile(join(out, 'bird.conf'), conf.join('\n') + '\n');
await writeFile(join(out, 'cases.json'), JSON.stringify({
  made: new Date().toISOString(),
  rib: [process.env.RIB_LABEL, basename(ribFile)].filter(Boolean).join(' '),
  aspas: { file: basename(aspasFile), records: records.length, fetched: (await stat(aspasFile)).mtime.toISOString() },
  groups: groups.map((g) => ({ name: g.name, aspas: g.aspas, cases: g.cases })),
}));
for (const g of groups) console.log(`${g.name}: ${g.cases.length} paths, ${g.aspas.length} ASPAs`);
