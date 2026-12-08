// Reads the networks that BIRD put under each verdict (run-bird.sh) and writes the fixture of scripts/test-bird-verdicts.mjs.
// Stops if BIRD did not load every path and every ASPA, or if a path is under no verdict or under two, in either direction.
//   node collect.mjs OUT_DIR FIXTURE_FILE
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [dir, fixture] = process.argv.slice(2);
if (!dir || !fixture) { console.error('usage: collect.mjs OUT_DIR FIXTURE_FILE'); process.exit(2); }
const cases = JSON.parse(await readFile(join(dir, 'cases.json'), 'utf8'));
const read = (f) => readFile(join(dir, 'verdicts', f), 'utf8');
const bird = `BIRD ${/^BIRD (\d+\.\d+\.\d+)/m.exec(await read('status'))[1]}`;
const LETTER = { VALID: 'v', UNKNOWN: 'u', INVALID: 'i' };
const counted = (text) => Number((/(\d+) of \d+ routes/.exec(text) || [])[1]);

const groups = [];
for (const g of cases.groups) {
  const routes = counted(await read(`${g.name}.count`)), aspas = counted(await read(`${g.name}.aspa-count`));
  if (routes !== g.cases.length) throw new Error(`${g.name}: BIRD has ${routes} routes for ${g.cases.length} paths`);
  if (aspas !== g.aspas.length) throw new Error(`${g.name}: BIRD has ${aspas} ASPAs for ${g.aspas.length} records`);
  const index = new Map(g.cases.map((c, i) => [c.net, i]));
  const got = { down: new Array(g.cases.length), up: new Array(g.cases.length) };
  for (const dirn of ['down', 'up']) {
    for (const v of Object.keys(LETTER)) {
      for (const line of (await read(`${g.name}.${dirn}.${v}`)).split('\n')) {
        const m = /^(\d+\.\d+\.\d+\.\d+\/\d+)\s/.exec(line);
        if (!m) continue;
        const i = index.get(m[1]);
        if (i === undefined) throw new Error(`${g.name}: unknown network ${m[1]}`);
        if (got[dirn][i]) throw new Error(`${g.name}: ${m[1]} is under two verdicts (${dirn})`);
        got[dirn][i] = LETTER[v];
      }
    }
    const missing = got[dirn].findIndex((x) => !x);
    if (missing >= 0 || got[dirn].length !== g.cases.length) throw new Error(`${g.name}: ${g.cases[missing].net} has no verdict (${dirn})`);
  }
  groups.push({ name: g.name, aspas: g.aspas, cases: g.cases.map((c, i) => [c.path, got.down[i], got.up[i]]) });
  const tally = (a) => ['v', 'u', 'i'].map((x) => `${x} ${a.filter((y) => y === x).length}`).join(', ');
  console.log(`${g.name}: ${g.cases.length} paths, ${g.aspas.length} ASPAs; downstream ${tally(got.down)}; upstream ${tally(got.up)}`);
}

// one ASPA and one path per line, so that a change of the fixture reads as a diff
const j = JSON.stringify;
const lines = ['{',
  `"about": ${j('ASPA verdicts of BIRD for paths of a RIPE RIS table dump and for every short path over five documentation AS numbers; made by tools/bird-oracle, checked by scripts/test-bird-verdicts.mjs. A case is [path as received (neighbour first, origin last), downstream, upstream], v valid, u unknown, i invalid.')},`,
  `"bird": ${j(bird)},`,
  `"made": ${j(cases.made)},`,
  `"rib": ${j(cases.rib)},`,
  `"aspas": ${j(`${cases.aspas.file} of aspa.ping6.it as of ${cases.aspas.fetched}, ${cases.aspas.records} records; each group keeps the ASPAs of the ASes in its paths`)},`,
  '"groups": ['];
groups.forEach((g, gi) => {
  lines.push(`{"name": ${j(g.name)}, "aspas": [`);
  g.aspas.forEach((a, i) => lines.push(`${j([a.customer, a.providers])}${i < g.aspas.length - 1 ? ',' : ''}`));
  lines.push('], "cases": [');
  g.cases.forEach((c, i) => lines.push(`${j(c)}${i < g.cases.length - 1 ? ',' : ''}`));
  lines.push(`]}${gi < groups.length - 1 ? ',' : ''}`);
});
lines.push(']}');
await writeFile(fixture, lines.join('\n') + '\n');
JSON.parse(await readFile(fixture, 'utf8'));
console.log(`${fixture}: written (${bird})`);
