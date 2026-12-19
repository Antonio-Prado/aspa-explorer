// A dated snapshot of the data behind the site, for research that has to be repeated: the ASPAs as they are now, their
// history and events, the adoption numbers, the valleys and the status of the validators, with a manifest (size and
// SHA-256 of each file) and a README, in one .tar.gz, plus an index of all the snapshots (served under /datasets/).
// Run it once a month (cron) as an unprivileged user.
//
//   node scripts/build-dataset.mjs OUT_DIR [SITE_URL]
//
// The files come from the public site (default https://aspa.ping6.it) and from the history branch of the public project.
import { mkdir, mkdtemp, writeFile, readFile, rename, rm, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'aspa-explorer dataset (https://aspa.ping6.it; antonio.prado@dei.unipd.it)';
export const LICENSE = 'CC BY 4.0';

// name in the archive -> where it comes from: a path of the site. The three files of the history branch are the copy that the site serves
// (scripts/fetch-archive.mjs, every 10 minutes), not GitLab, so that a snapshot does not fail when GitLab does not answer.
export const FILES = (site) => [
  ['aspas.csv', `${site}/api/v1/aspas.csv`, 'the validated ASPAs now: customer AS and its providers'],
  ['aspas.json', `${site}/api/v1/aspas.json`, 'the same, as JSON'],
  ['history.json', `${site}/api/v1/archive/history.json`, 'one row a day since 12 October 2023: ASPAs in total and per RIR, provider ASes, coverage'],
  ['events.json', `${site}/api/v1/archive/events.json`, 'every change of an ASPA since 12 October 2023: [date, customer, providers or null]'],
  ['visibility.json', `${site}/api/v1/archive/visibility.json`, 'the ASes with an ASPA that the RIPE RIS collectors do not see, with the day'],
  ['adoption.json', `${site}/api/v1/adoption.json`, 'networks seen in BGP with an ASPA: by RIR, country and size, the largest transit networks'],
  ['resources.json', `${site}/api/v1/resources.json`, 'AS numbers allocated, advertised and with an ASPA, by RIR, region, economy, year and width; ASPAs that name numbers that are not allocated'],
  ['invalid.json', `${site}/api/v1/invalid.json`, 'the invalid announcements of the last 14 days as the RIS Live stream gives them: by hour, origin and prefix'],
  ['trends.json', `${site}/api/v1/trends.json`, 'networks with an ASPA, month by month, for each RIR and country'],
  ['leaks.json', `${site}/api/v1/leaks.json`, 'places of valley in the routes of the 50 collectors of RIPE RIS and RouteViews, today'],
  ['leaks-history.json', `${site}/api/v1/leaks-history.json`, 'one row a day of the totals of the leaks'],
  ['validators.json', `${site}/api/v1/validators.json`, 'the ASPAs of four validators compared'],
  ['rtr.json', `${site}/api/v1/rtr.json`, 'the RTR session with the validator of the site and with the reference caches, as independent RTR clients see them: the records held and changed by hour for 30 days, the anomalies'],
];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// The manifest of a snapshot. files: [{ name, about, data: Buffer }]
export const MAX_FILE_BYTES = 400 * 1024 * 1024;

// A downloaded file is kept in the archive only if it is what its name says: JSON that parses, a CSV with a header and a row, not empty and not
// larger than a snapshot can be. A half-sent file or an error page would otherwise go into a dataset that people cite.
export function checkFile(name, data) {
  if (!Buffer.isBuffer(data) || !data.length) throw new Error(`${name}: the file is empty`);
  if (data.length > MAX_FILE_BYTES) throw new Error(`${name}: the file is larger than ${MAX_FILE_BYTES / 1048576} MB`);
  if (name.endsWith('.json')) { try { JSON.parse(data.toString('utf8')); } catch { throw new Error(`${name}: the file is not valid JSON`); } }
  else if (name.endsWith('.csv') && data.toString('utf8').split('\n').filter(Boolean).length < 2) throw new Error(`${name}: the CSV has no data row`);
  return data;
}

export function manifestOf(files, date, version) {
  return {
    name: 'ASPA Explorer data',
    date,
    version,
    license: LICENSE,
    source: 'https://aspa.ping6.it',
    cite: 'Prado, A., Centenaro, M., Vangelista, L., ASPA Explorer (https://aspa.ping6.it); see CITATION.cff in https://gitlab.dei.unipd.it/Antonio-Prado/aspa-explorer',
    files: files.map((f) => ({ name: f.name, about: f.about, bytes: f.data.length, sha256: sha256(f.data) })),
  };
}

export function readmeOf(manifest) {
  return [
    `ASPA Explorer data, snapshot of ${manifest.date}`,
    '',
    `License: ${manifest.license}. Source: ${manifest.source}. How to cite: ${manifest.cite}`,
    '',
    'Files (size and SHA-256 are in MANIFEST.json):',
    ...manifest.files.map((f) => `  ${f.name.padEnd(20)} ${f.about}`),
    '',
    'The ASPAs are the objects validated by Routinator (rpki.ping6.it); the history before 16 October 2026 was rebuilt from the RIPE NCC RPKI archive,',
    'and since then it comes from that validator. Countries and registries are those of the delegation files of the five RIRs, the customer cones',
    'those of the CAIDA AS Relationships dataset. The documentation of each file is on https://aspa.ping6.it/api.html and in the wiki of the project.',
    '',
  ].join('\n');
}

// The index of the snapshots in a folder: [{ name, date, bytes, sha256 }], newest first.
export function addToIndex(index, entry) {
  return index.filter((e) => e.name !== entry.name).concat(entry).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

async function main() {
  const out = process.argv[2];
  if (!out) { console.error('usage: node scripts/build-dataset.mjs OUT_DIR [SITE_URL]'); process.exit(2); }
  const site = (process.argv[3] || 'https://aspa.ping6.it').replace(/\/$/, '');
  const date = new Date().toISOString().slice(0, 10);
  const get = async (url) => {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  };
  const files = [];
  for (const [name, url, about] of FILES(site)) files.push({ name, about, data: checkFile(name, await get(url)) });
  let version = 'unknown';
  try { version = JSON.parse(await get(`${site}/version.json`)).version; } catch { /* the version is only a note */ }
  const manifest = manifestOf(files, date, version);
  const base = `aspa-explorer-data-${date}`;
  const stage = await mkdtemp(join(tmpdir(), 'aspa-dataset-'));
  try {
    const dir = join(stage, base);
    await mkdir(dir);
    for (const f of files) await writeFile(join(dir, f.name), f.data);
    await writeFile(join(dir, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');
    await writeFile(join(dir, 'README.txt'), readmeOf(manifest));
    await mkdir(out, { recursive: true });
    const archive = join(out, `${base}.tar.gz`);
    await promisify(execFile)('tar', ['-czf', `${archive}.tmp`, '-C', stage, base]);
    await rename(`${archive}.tmp`, archive);
    const data = await readFile(archive);
    let index = [];
    try { index = JSON.parse(await readFile(join(out, 'index.json'), 'utf8')).snapshots; } catch { /* the first snapshot */ }
    index = addToIndex(index, { name: `${base}.tar.gz`, date, bytes: (await stat(archive)).size, sha256: sha256(data), license: LICENSE });
    await writeFile(join(out, 'index.json.tmp'), JSON.stringify({ generated: new Date().toISOString(), snapshots: index }, null, 2) + '\n');
    await rename(join(out, 'index.json.tmp'), join(out, 'index.json'));
    console.log(`${base}.tar.gz: ${files.length} files, ${(data.length / 1e6).toFixed(1)} MB, ${index.length} snapshot${index.length === 1 ? '' : 's'}; the folder has ${(await readdir(out)).length} entries`);
  } finally { await rm(stage, { recursive: true, force: true }); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((err) => { console.error(err.message); process.exit(1); });
