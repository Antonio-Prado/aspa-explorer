// Two runs of dump-places.mjs over different collectors, the same day and the same state of the ASPAs, made into the run that
// would have read all of them, the collectors of A first:   node merge-places.mjs DIR_A DIR_B OUT_DIR
// (each DIR has places-YYYYMMDD.json; run it once for before/ and once for day/, then robust.mjs on the two OUT_DIRs).
// What is exact: the places and their order, routes, v4, v6, feeders, collectors, the first eight paths in the order of reading
// (A's, then B's not yet there), the totals and the list of collectors. What is not: `origins` (distinct origins, a count, so
// the larger of the two is a lower bound) and the route counts of the eight paths (B's count of a path is known only when B
// kept that path among its own eight). Neither is read by robust.mjs, classify.mjs or summary.mjs.
import { readdir, readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';

const MAX_PATHS = 8;
const [dirA, dirB, out] = process.argv.slice(2);
if (!dirA || !dirB || !out) { console.error('usage: merge-places.mjs DIR_A DIR_B OUT_DIR'); process.exit(2); }
await mkdir(out, { recursive: true });
const key = (g) => `${g.from}|${g.between.join('-')}|${g.to}`;
const files = (d) => readdir(d).then((l) => l.filter((x) => /^places-\d{8}\.json$/.test(x)).sort());
const fa = await files(dirA), fb = new Set(await files(dirB));
if (fa.length !== fb.size || fa.some((f) => !fb.has(f))) { console.error('the two directories do not have the same days'); process.exit(1); }

function mergePlace(a, b) {
  const paths = new Map(a.paths.map((p) => [p.path.join(' '), { path: p.path, routes: p.routes }]));
  for (const p of b.paths) {
    const k = p.path.join(' ');
    if (paths.has(k)) paths.get(k).routes += p.routes;
    else if (paths.size < MAX_PATHS) paths.set(k, { path: p.path, routes: p.routes });
  }
  return {
    from: a.from, between: a.between, to: a.to,
    routes: a.routes + b.routes, v4: a.v4 + b.v4, v6: a.v6 + b.v6,
    feeders: [...new Set([...a.feeders, ...b.feeders])].sort((x, y) => x - y),
    origins: Math.max(a.origins, b.origins),
    collectors: [...a.collectors, ...b.collectors.filter((c) => !a.collectors.includes(c))],
    paths: [...paths.values()],
  };
}

let both = 0, onlyA = 0, onlyB = 0;
for (const f of fa) {
  const A = JSON.parse(await readFile(join(dirA, f), 'utf8'));
  const B = JSON.parse(await readFile(join(dirB, f), 'utf8'));
  if (A.day !== B.day || A.aspas !== B.aspas) { console.error(`${f}: day ${A.day}/${B.day} or ASPAs ${A.aspas}/${B.aspas} differ`); process.exit(1); }
  const shared = A.collectors.map((c) => c.collector).filter((c) => B.collectors.some((d) => d.collector === c));
  if (shared.length) { console.error(`${f}: collectors in both runs: ${shared.join(',')}`); process.exit(1); }
  const bByKey = new Map(B.places.map((g) => [key(g), g]));
  const places = A.places.map((g) => {
    const h = bByKey.get(key(g));
    if (!h) { onlyA++; return g; }
    both++; bByKey.delete(key(g)); return mergePlace(g, h);
  });
  for (const h of bByKey.values()) { onlyB++; places.push(h); }
  const total = Object.fromEntries(Object.keys(A.total).map((k) => [k, A.total[k] + B.total[k]]));
  const doc = { day: A.day, aspas: A.aspas, collectors: [...A.collectors, ...B.collectors], total, places };
  await writeFile(join(out, `${f}.tmp`), JSON.stringify(doc));
  await rename(join(out, `${f}.tmp`), join(out, f));
}
console.log(`${fa.length} days: ${both} place-days in both, ${onlyA} only in A, ${onlyB} only in B`);
