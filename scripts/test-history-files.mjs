// Unit tests for scripts/history-files.mjs (no dependencies, no network). Run with: node scripts/test-history-files.mjs
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { historyFile } from './history-files.mjs';

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('ok  ', name); };

const BRANCH = 'https://gitlab.example.org/api/v4/projects/1/repository/files';
const EVENTS = [['2026-12-18', 'AS1', ['AS2']], ['2026-12-19', 'AS3', null]];
const COPY = [['2026-12-18', 'AS1', ['AS2']]];
const answer = (status, body) => async () => ({ ok: status >= 200 && status < 300, status, text: async () => body });
const down = async () => { throw new Error('fetch failed'); };

const dir = await mkdtemp(join(tmpdir(), 'history-files-'));
try {
  await writeFile(join(dir, 'events.json'), JSON.stringify(COPY));
  await writeFile(join(dir, 'visibility.json'), '<html>not JSON</html>');
  const quiet = { copy: dir, warn: () => {} };

  await test('GitLab answers: its file, and the copy is not read', async () => {
    let asked = null;
    const fetchFn = async (url, opts) => { asked = { url, opts }; return answer(200, JSON.stringify(EVENTS))(); };
    assert.deepEqual(await historyFile('events', { src: BRANCH, fetchFn, ...quiet }), EVENTS);
    assert.equal(asked.url, `${BRANCH}/events.json/raw?ref=history`);
    assert.ok(asked.opts.signal, 'the request has a time limit');
  });

  await test('GitLab answers 502, or does not answer: the copy, and a warning that says so', async () => {
    for (const fetchFn of [answer(502, '<html>502 Bad Gateway</html>'), down]) {
      const said = [];
      assert.deepEqual(await historyFile('events', { src: BRANCH, fetchFn, copy: dir, warn: (m) => said.push(m) }), COPY);
      assert.equal(said.length, 1);
      assert.match(said[0], /GitLab did not answer/);
    }
  });

  await test('an error page sent with 200, or a file of another shape, is not taken for the branch', async () => {
    for (const body of ['GitLab is not responding', '[{"date":"2026-12-19"}]', '[]']) {
      assert.deepEqual(await historyFile('events', { src: BRANCH, fetchFn: answer(200, body), ...quiet }), COPY, body);
    }
  });

  await test('no copy: the error of GitLab is thrown', async () => {
    await assert.rejects(historyFile('events', { src: BRANCH, fetchFn: down, copy: null }), /events\.json from GitLab: fetch failed/);
  });

  await test('a copy that is missing or broken is an error, not an empty history', async () => {
    await assert.rejects(historyFile('history', { src: BRANCH, fetchFn: down, ...quiet }), /ENOENT/);
    await assert.rejects(historyFile('visibility', { src: BRANCH, fetchFn: down, ...quiet }), /not a JSON of the expected shape/);
  });

  await test('a directory as the source is read as it is, without GitLab', async () => {
    assert.deepEqual(await historyFile('events', { src: dir, fetchFn: () => assert.fail('no request'), copy: null }), COPY);
  });
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(`${passed} tests passed`);
