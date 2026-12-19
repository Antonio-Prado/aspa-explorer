// The files of the `history` branch (history.json, events.json, visibility.json) as the builders of the host read them: from GitLab,
// and when GitLab does not answer, from the copy that scripts/fetch-archive.mjs keeps (every 10 minutes, the files checked before
// they are written). The branch is written only through GitLab, so while GitLab is down that copy is as new as the branch: on 18 and
// 19 December 2026 GitLab answered 502 for 31 hours, and the per-AS API, which read events.json from GitLab alone, stopped with it.
//
//   historyFile(name, { src, copy })   name: 'history', 'events' or 'visibility' -> the parsed JSON
//     src   the base URL of the files of the branch (GitLab API), or a directory that has them (a copy, the tests)
//     copy  the directory of the copy read when GitLab fails (null: none, the error is thrown)
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { valid } from './fetch-archive.mjs';

export const BRANCH_FILES = 'https://gitlab.dei.unipd.it/api/v4/projects/5246/repository/files';
export const COPY_DIR = '/var/db/aspa-gen/archive';
const UA = 'aspa-explorer (https://aspa.ping6.it; antonio.prado@dei.unipd.it)';

const readLocal = async (dir, name) => {
  const text = await readFile(join(dir, `${name}.json`), 'utf8');
  if (!valid(text, name)) throw new Error(`${join(dir, `${name}.json`)}: not a JSON of the expected shape`);
  return JSON.parse(text);
};

export async function historyFile(name, { src = BRANCH_FILES, copy = COPY_DIR, fetchFn = fetch, timeout = 60000, warn = console.error } = {}) {
  if (!/^https?:/.test(src)) return readLocal(src, name);
  try {
    const r = await fetchFn(`${src}/${name}.json/raw?ref=history`, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(timeout) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    // an error page sent with 200, or a file cut short, is not the branch
    if (!valid(text, name)) throw new Error('not a JSON of the expected shape');
    return JSON.parse(text);
  } catch (err) {
    if (!copy) throw new Error(`${name}.json from GitLab: ${err.message}`);
    const doc = await readLocal(copy, name);
    warn(`${name}.json: GitLab did not answer (${err.message}), read from the copy in ${copy}`);
    return doc;
  }
}
