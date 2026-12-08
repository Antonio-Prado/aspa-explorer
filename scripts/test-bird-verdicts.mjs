// The verdicts of this site against those of another implementation, BIRD (scripts/fixtures/bird-aspa-verdicts.json, made by
// tools/bird-oracle): for every path of the fixture, verify() of site/verify.js in both directions, GET /api/v1/verify
// (notifier/verify.mjs, which reads the path as text, neighbour first) in both directions and classify() of
// scripts/build-leaks.mjs (downstream, the one of the places of valley) must give what BIRD gave. Run with:
//   node scripts/test-bird-verdicts.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { aspaMap, classify } from './build-leaks.mjs';
import { makeVerifier } from '../notifier/verify.mjs';

const require = createRequire(import.meta.url);
const { verify, compress } = require('../site/verify.js');
const fixture = JSON.parse(readFileSync(new URL('./fixtures/bird-aspa-verdicts.json', import.meta.url), 'utf8'));
const V = ['v', 'u', 'i'];
// each verdict, each direction: a fixture without enough of one would test little (the exhaustive group has few paths that
// only climb, so few valid or unknown upstream)
const MIN = { ris: 50, exhaustive: 5 };

// what this site says of one case: [verify down, verify up, classify down, API down, API up]
function ours(group, path) {
  const origin = compress(path.split(' ').map(Number).reverse());
  const vd = verify(group.str, origin.map((a) => `AS${a}`), 'down').result[0].toLowerCase();
  const vu = verify(group.str, origin.map((a) => `AS${a}`), 'up').result[0].toLowerCase();
  const api = (direction) => {
    const r = group.api.check(new URLSearchParams({ path, direction }));
    assert.equal(r.status, 200, `${group.name} "${path}": ${JSON.stringify(r.body)}`);
    return r.body.result[0].toLowerCase();
  };
  return [vd, vu, V[classify(group.num, origin)], api('downstream'), api('upstream')];
}

// the cases where this site and BIRD differ
function differences(group, cases) {
  const out = [];
  for (const [path, down, up] of cases) {
    const [vd, vu, cd, ad, au] = ours(group, path);
    if (vd !== down || vu !== up || cd !== down || ad !== down || au !== up) out.push(`${group.name} "${path}": BIRD ${down}/${up}, verify ${vd}/${vu}, classify ${cd}, API ${ad}/${au}`);
  }
  return out;
}

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

assert.match(fixture.bird, /^BIRD \d+\.\d+/);
for (const g of fixture.groups) {
  const records = g.aspas.map(([customer, providers]) => ({ customer, providers }));
  const api = makeVerifier();
  api.set(records, fixture.made);
  const group = { name: g.name, str: new Map(records.map((r) => [r.customer, new Set(r.providers)])), num: aspaMap(records), api };

  test(`${g.name}: ${g.cases.length} paths, enough of each verdict in both directions`, () => {
    for (const [k, dir] of [[1, 'downstream'], [2, 'upstream']]) {
      for (const v of V) {
        const n = g.cases.filter((c) => c[k] === v).length;
        assert.ok(n >= MIN[g.name], `${g.name}: only ${n} ${v} ${dir}`);
      }
    }
  });

  test(`${g.name}: the same verdicts as ${fixture.bird}`, () => {
    const diff = differences(group, g.cases);
    assert.deepEqual(diff.slice(0, 20), [], `${diff.length} paths differ`);
  });

  test(`${g.name}: a verdict changed on purpose is caught`, () => {
    const [path, down, up] = g.cases[0];
    const wrong = V.find((v) => v !== down);
    assert.equal(differences(group, [[path, wrong, up]]).length, 1);
    assert.equal(differences(group, [[path, down, V.find((v) => v !== up)]]).length, 1);
  });
}

// the worked examples of scripts/test-verify.mjs on documentation AS numbers, read in the exhaustive group
test('exhaustive: a path up to the apex and down again is valid downstream and invalid upstream', () => {
  const ex = new Map(fixture.groups.find((g) => g.name === 'exhaustive').cases.map(([p, d, u]) => [p, d + u]));
  assert.equal(ex.get('64499 64498 64497 64496'), 'vi');   // origin 64496 up to 64498 (AS0), down to 64499
  assert.equal(ex.get('64498 64497 64496'), 'vv');         // only uphill
  assert.equal(ex.get('64496 64497 64498'), 'vi');         // only downhill: fine from a provider, not from a customer
  assert.equal(ex.get('64497 64498 64499'), 'vi');         // 64499 up to 64498, down to its customer 64497
  assert.equal(ex.get('64498 64499 64497 64496'), 'ii');   // 64496 up to 64497, across to 64499, up again to 64498: a valley
});

console.log(`\n${passed} tests passed`);
