// Unit tests for scripts/build-incidents-collectors.mjs (no dependencies). Run with: node scripts/test-incidents-collectors.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { collectorsIndex, projectOf } from './build-incidents-collectors.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };
const doc = (collector, days, extra = {}) => ({ generated: '2026-11-19T13:10:20Z', collector, days_expected: 1134, days: days.map((day) => ({ day, incidents: 10 })), periods: { all: { total: { incidents: 10 * days.length } } }, ...extra });

test('the list of the collectors: the one of the recorder first, the days each covers, bad files left out', () => {
  const index = collectorsIndex([
    { file: 'incidents-history-rrc18.json', doc: doc('rrc18', ['2023-10-12', '2026-10-31', '2024-05-01']) },
    { file: 'incidents-history.json', doc: doc('rrc00', ['2026-11-18', '2025-10-01']) },
    { file: 'incidents-history-rrc06.json', doc: doc('rrc06', ['2024-04-17']) },
    { file: 'incidents-history-rrc22.json', doc: doc('rrc22', []) },                         // no day read yet
    { file: 'incidents-history-rrc23.json', doc: doc('rrc10', ['2026-09-29']) },             // under the name of another collector
    { file: 'incidents-history-rrc01.json', doc: null },
    { file: 'incidents-history-rrc03.json', doc: doc('../x', ['2026-09-29']) },
    { file: 'incidents.json', doc: doc('rrc00', ['2026-11-18']) },                           // not a history
    { file: 'incidents-history-rrc18.json', doc: doc('rrc18', ['2026-01-01']) },             // the same collector twice: the first is kept
  ], new Date('2026-11-19T14:00:00.500Z'));
  assert.equal(index.generated, '2026-11-19T14:00:00Z');
  assert.deepEqual(index.collectors.map((c) => [c.id, c.main, c.history, c.days_covered, c.first, c.last, c.incidents]), [
    ['rrc00', true, '/api/v1/incidents-history.json', 2, '2025-10-01', '2026-11-18', 20],
    ['rrc06', false, '/api/v1/incidents-history-rrc06.json', 1, '2024-04-17', '2024-04-17', 10],
    ['rrc18', false, '/api/v1/incidents-history-rrc18.json', 3, '2023-10-12', '2026-10-31', 30],
  ]);
  assert.equal(index.collectors[0].days_expected, 1134);
  assert.deepEqual(collectorsIndex([]).collectors, []);
});

test('the collectors of RouteViews: names with dots and dashes, after the ones of RIPE RIS; a name that could climb out is left out', () => {
  const names = ['amsix.ams', 'route-views2.saopaulo', 'route-views2', 'rrc18', 'route-views.napafrica'];
  const bad = ['..', '../x', '.x', 'x.', 'a..b', 'a.-b', '-x', 'X', 'a/b', ''];
  const index = collectorsIndex([...names, ...bad].map((c) => ({ file: `incidents-history-${c}.json`, doc: doc(c, ['2026-12-06']) })).concat({ file: 'incidents-history.json', doc: doc('rrc00', ['2026-12-28']) }));
  assert.deepEqual(index.collectors.map((c) => [c.id, c.project]), [['rrc00', 'RIPE RIS'], ['rrc18', 'RIPE RIS'],
    ['amsix.ams', 'RouteViews'], ['route-views.napafrica', 'RouteViews'], ['route-views2', 'RouteViews'], ['route-views2.saopaulo', 'RouteViews']]);
  assert.equal(index.collectors[5].history, '/api/v1/incidents-history-route-views2.saopaulo.json');
  assert.equal(projectOf('rrc00'), 'RIPE RIS');
  assert.equal(projectOf('rrc00x'), 'RouteViews');
});

test('the job, the page and nginx take the same names', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const good = ['rrc18', 'route-views2', 'route-views2.saopaulo', 'amsix.ams'], bad = ['..', '.x', 'x.', 'a..b', 'a.-b', '-x', 'x-', 'X', 'a b', 'a/b'];
  const ngx = [...read('deploy/nginx/aspa.conf').matchAll(/location ~ "(\^\/api\/v1\/incidents[^"]+)"/g)].map((m) => new RegExp(m[1]));
  assert.equal(ngx.length, 2);
  const page = new RegExp(/const ID = \/(.+?)\/,/.exec(read('site/incidents.js'))[1]);
  const line = /^ {2}case "\$name" in .+$/m.exec(read('scripts/run-incidents-collectors.sh'))[0].replace(/echo .*?;;/, 'echo no;; *) echo yes;;');
  assert.match(read('scripts/run-incidents-collectors.sh'), /^LC_ALL=C; export LC_ALL/m);
  for (const [list, ok] of [[good, true], [bad, false]]) for (const n of list) {
    assert.equal(ngx[0].test(`/api/v1/incidents-history-${n}.json`), ok, `nginx, history of ${n}`);
    assert.equal(ngx[1].test(`/api/v1/incidents/${n}/2026-12-06.jsonl.gz`), ok, `nginx, day of ${n}`);
    assert.equal(page.test(n), ok, `the page, ${n}`);
    assert.equal(execFileSync('sh', ['-c', `LC_ALL=C; name=$1\n${line}`, 'sh', n], { encoding: 'utf8' }).trim(), ok ? 'yes' : 'no', `the job, ${n}`);
  }
});

console.log(`${passed} tests passed`);
