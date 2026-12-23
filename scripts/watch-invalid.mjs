// The announcements that the ASPAs prove invalid, as the route collectors receive them (RIPE RIS Live): a few minutes of the
// stream at a time, every announcement checked with the downstream verification, counted by hour, by origin AS and by prefix;
// the last 14 days are summed into one report (served as /api/v1/invalid.json) with the busiest origins and prefixes, in the
// manner of a BGP instability report. Meant for a cron job every ten minutes: each run listens for most of the ten.
//
//   node scripts/watch-invalid.mjs OUT_DIR [SECONDS]
//
// OUT_DIR gets invalid-days/YYYYMMDD.json (one file for each day, kept 14 days), invalid.json (the report) and invalid-last.json (what this run saw, by origin).
// Environment: ASPA_DATA (Routinator's jsonext, default http://127.0.0.1:8080/data/aspas.json), WATCH_HOSTS (the collectors of RIS
// Live to listen to, comma separated; default all of them: it costs about a tenth of a core).
// The paths are judged as they are, as a router judges them: the AS of an exchange point stays in a path (a route server that puts its
// own AS in the paths is a provider of its members for the ASPA verification). Before 1.120.0 the ASes of the list of exchange points of
// CAIDA were left out: a day file says from when it was written so (ixp_kept_from), and the report says it while hours of before are in it.
import { readFileSync } from 'node:fs';
import { readFile, writeFile, rename, mkdir, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { classify, aspaMap } from './build-leaks.mjs';

if (net.setDefaultAutoSelectFamilyAttemptTimeout) net.setDefaultAutoSelectFamilyAttemptTimeout(3000);
const UA = 'aspa-explorer';
const RIS_LIVE = `wss://ris-live.ripe.net/v1/ws/?client=${UA}`;
export const KEEP_DAYS = 14;
export const LAST_MIN = 5;          // an origin is in invalid-last.json when it had at least this many invalid announcements in the run
export const LAST_TOP = 5000;       // every origin that reached the threshold must be in the file, also in a large incident: this is a limit of size, and `omitted` says when it cut
export const LAST_DETAIL = 300;     // the busiest origins get their prefixes and the hops where their paths break, the others only the counts
export const LAST_BREAKS = 3;       // the pairs of hops kept for an origin, the ones with most announcements
export const MAX_RUN_PATHS = 200000;   // the distinct invalid paths kept in a run: the announcements on the ones beyond it are counted, with no hops
const VERDICT = ['valid', 'unknown', 'invalid'];

// The announcements of one RIS Live message: [{prefix, path (origin first, no prepending), peer}]; paths with an AS_SET
// (a nested array) are left out, as everywhere on the site.
export function announcementsOf(data) {
  const raw = data && data.path;
  if (!Array.isArray(raw) || !raw.length || !raw.every((n) => Number.isInteger(n))) return [];
  const path = [];
  for (let i = raw.length - 1; i >= 0; i--) {
    const a = raw[i];
    if (path[path.length - 1] !== a) path.push(a);
  }
  const out = [];
  for (const a of data.announcements || []) for (const prefix of a.prefixes || []) out.push({ prefix, path, peer: data.peer_asn });
  return out;
}

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
export const blankDay = (date) => ({ date, hours: Array.from({ length: 24 }, () => ({ seconds: 0, messages: 0, announcements: 0, valid: 0, unknown: 0, invalid: 0, peak_ann: 0, peak_inv: 0 })), origins: {}, prefixes: {} });

// The (prefix, origin) pairs kept for one day: the prefixes come from the BGP peers of RIS, and a day file is read again at every run, so it has a size
// limit; the pairs beyond it are only counted (prefixes_omitted). A prefix that is not written as a prefix is not kept either.
export const MAX_DAY_PREFIXES = 200000;
const PREFIX_RE = /^[0-9a-f.:]{2,39}\/\d{1,3}$/i;

// One announcement into a day: `verdict` 0 valid, 1 unknown, 2 invalid.
export function count(day, ms, origin, prefix, verdict) {
  const h = day.hours[new Date(ms).getUTCHours()];
  h.announcements++; h[VERDICT[verdict]]++;
  const o = day.origins[origin] || (day.origins[origin] = [0, 0]);
  o[0]++;
  if (verdict === 2) {
    o[1]++;
    if (!PREFIX_RE.test(String(prefix))) return;
    const k = `${prefix}|${origin}`;
    if (day.prefixes[k] === undefined) {
      if (day.prefixes_kept === undefined) day.prefixes_kept = Object.keys(day.prefixes).length;     // a day file written before the limit
      if (day.prefixes_kept >= MAX_DAY_PREFIXES) { day.prefixes_omitted = (day.prefixes_omitted || 0) + 1; return; }
      day.prefixes_kept++;
    }
    day.prefixes[k] = (day.prefixes[k] || 0) + 1;
  }
}

// Why a path is invalid: the first hop, from the origin up, that the ASPA of the AS below excludes, and the first one, from the collector's
// side, that the ASPA of the AS that received the route excludes: the path stops climbing at the first and does not go down yet at the second.
// path: origin first, as classify() takes it. Returns [[customer, next], [customer, next]], or null for a path that is not invalid.
export function breaksOf(aspas, path) {
  if (classify(aspas, path) !== 2) return null;
  const excluded = (customer, next) => { const s = aspas.get(customer); return !!s && !s.has(next); };
  const last = path.length - 1;
  let i = 0; while (!excluded(path[i], path[i + 1])) i++;
  let j = last; while (!excluded(path[j], path[j - 1])) j--;
  return [[path[i], path[i + 1]], [path[j], path[j - 1]]];
}

// The invalid paths of an origin ([path with the origin first, announcements]) by the two hops where they break, the busiest first:
// the ASPAs that exclude the hops, and the path seen most as a router prints it (collector's side first, origin last).
function groupBreaks(aspas, paths) {
  const groups = new Map();
  for (const [path, n] of paths) {
    const hops = breaksOf(aspas, path);
    if (!hops) continue;
    const k = hops.join('|');
    const g = groups.get(k) || { invalid: 0, paths: 0, hops, path: null, most: 0 };
    g.invalid += n; g.paths++;
    if (n > g.most) { g.most = n; g.path = path; }
    groups.set(k, g);
  }
  return [...groups.values()].sort((a, b) => b.invalid - a.invalid).slice(0, LAST_BREAKS).map((g) => ({
    invalid: g.invalid, paths: g.paths,
    hops: g.hops.map(([customer, next]) => ({ customer: `AS${customer}`, next: `AS${next}`, providers: [...aspas.get(customer)].sort((a, b) => a - b).map((n) => `AS${n}`) })),
    path: [...g.path].reverse().join(' '), path_invalid: g.most,
  }));
}

// What one run saw, by origin: the file that the notifier reads (invalid-last.json) to tell the subscribers who asked for a threshold.
// run: {origins: Map origin -> [announcements, invalid], prefixes: Map 'prefix|origin' -> invalid, paths: Map 'path, origin first' -> invalid,
// aspas: the ASPAs that judged them}; only the origins with at least `min` invalid announcements are listed, the busiest `top`, each with its
// busiest prefixes and, when the run has the paths, the hops where they break.
// `collected` says how the run went (see collection()): no origin in the file means "no invalid announcements" only when collected.ok is true.
export function buildLast(run, from, to, now = Date.now(), min = LAST_MIN, top = LAST_TOP, collected = null, detail = LAST_DETAIL) {
  const byOrigin = new Map();
  for (const [k, n] of run.prefixes) {
    const at = k.lastIndexOf('|'), origin = k.slice(at + 1);
    if (!byOrigin.has(origin)) byOrigin.set(origin, []);
    byOrigin.get(origin).push({ prefix: k.slice(0, at), invalid: n });
  }
  const pathsOf = new Map();
  for (const [k, n] of run.paths || []) {
    const path = k.split(' ').map(Number);
    if (!pathsOf.has(path[0])) pathsOf.set(path[0], []);
    pathsOf.get(path[0]).push([path, n]);
  }
  const origins = {};
  const all = [...run.origins].filter(([, [, inv]]) => inv >= min).sort((a, b) => b[1][1] - a[1][1]);
  const list = all.slice(0, top);
  list.forEach(([as, [ann, inv]], i) => { origins[`AS${as}`] = { invalid: inv, announcements: ann, prefixes: i < detail ? (byOrigin.get(String(as)) || []).sort((x, y) => y.invalid - x.invalid).slice(0, 5) : [], ...(i < detail && pathsOf.has(Number(as)) ? { breaks: groupBreaks(run.aspas, pathsOf.get(Number(as))) } : {}) }; });
  return { generated: new Date(now).toISOString().replace(/\.\d+Z$/, 'Z'), from: new Date(from).toISOString().replace(/\.\d+Z$/, 'Z'), to: new Date(to).toISOString().replace(/\.\d+Z$/, 'Z'), min, omitted: all.length - list.length, ...(collected ? { collected } : {}), origins };
}

// How a run went: a run that could not listen (RIS Live down, connection refused, nothing received) must not look like a quiet one.
// stat: {connections, messages, announcements, up: [[from, to], ...] (ms, the times the socket was open), error}; seconds: what was asked for.
export function collection(stat, seconds, hosts = []) {
  const listened = Math.round(stat.up.reduce((s, [a, b]) => s + Math.max(0, b - a), 0) / 1000);
  const seen = stat.collectors ? stat.collectors.size : 0;
  const errors = stat.errors || 0;
  // a subscription that RIS Live did not confirm or refused, or a collector that was asked for and never spoke, makes the run partial
  const confirmed = stat.requested === undefined || stat.acked >= stat.requested;
  const complete = errors === 0 && confirmed && (!hosts.length || !stat.collectors || hosts.every((h) => stat.collectors.has(h)));
  const ok = stat.connections > 0 && stat.messages > 0 && listened >= seconds / 2 && complete;
  return { ok, connections: stat.connections, listened_seconds: listened, requested_seconds: seconds, messages: stat.messages, announcements: stat.announcements, subscriptions: stat.requested || 0, confirmed: stat.acked || 0, collectors: seen, ris_errors: errors, error: stat.error };
}

// The report of the days (oldest first): the hours, the profile and the busiest origins and prefixes.
export function buildReport(days, now = Date.now(), top = 50) {
  const hours = [];
  const origins = new Map(), prefixes = new Map();
  let messages = 0, announcements = 0, valid = 0, unknown = 0, invalid = 0, seconds = 0;
  const peak = { ann: { v: 0, at: null }, inv: { v: 0, at: null } };
  for (const d of days) {
    d.hours.forEach((h, i) => {
      if (!h.seconds && !h.announcements) return;
      const at = `${d.date}T${String(i).padStart(2, '0')}:00:00Z`;
      hours.push({ at, seconds: h.seconds, messages: h.messages, announcements: h.announcements, valid: h.valid, unknown: h.unknown, invalid: h.invalid });
      messages += h.messages; announcements += h.announcements; valid += h.valid; unknown += h.unknown; invalid += h.invalid; seconds += h.seconds;
      if (h.peak_ann > peak.ann.v) peak.ann = { v: h.peak_ann, at };
      if (h.peak_inv > peak.inv.v) peak.inv = { v: h.peak_inv, at };
    });
    for (const [as, [a, inv]] of Object.entries(d.origins)) { const e = origins.get(as) || [0, 0]; e[0] += a; e[1] += inv; origins.set(as, e); }
    for (const [k, n] of Object.entries(d.prefixes)) prefixes.set(k, (prefixes.get(k) || 0) + n);
  }
  // the moment from which the paths keep the ASes of the exchange points, while hours of before (when they were left out) are in the report
  const keptFrom = days.map((d) => d.ixp_kept_from).filter(Boolean).sort()[0] || null;
  const mixed = keptFrom !== null && hours.some((h) => h.at < `${keptFrom.slice(0, 13)}:00:00Z`);
  const prefixCount = new Map();                                   // distinct prefixes with an invalid announcement, by origin
  for (const k of prefixes.keys()) { const as = k.slice(k.lastIndexOf('|') + 1); prefixCount.set(as, (prefixCount.get(as) || 0) + 1); }
  const withInvalid = [...origins].filter(([, [, inv]]) => inv > 0);
  const row = ([as, [a, inv]]) => ({ asn: `AS${as}`, invalid: inv, announcements: a, share: Math.round((inv / a) * 10000) / 100, prefixes: prefixCount.get(as) || 0 });
  const byCount = withInvalid.map(row).sort((x, y) => y.invalid - x.invalid || x.asn.localeCompare(y.asn)).slice(0, top);
  const byShare = withInvalid.filter(([, [a]]) => a >= 100).map(row).sort((x, y) => y.share - x.share || y.invalid - x.invalid).slice(0, top);
  const topPrefixes = [...prefixes].sort((x, y) => y[1] - x[1]).slice(0, top).map(([k, n]) => ({ prefix: k.slice(0, k.lastIndexOf('|')), origin: `AS${k.slice(k.lastIndexOf('|') + 1)}`, invalid: n }));
  return {
    generated: new Date(now).toISOString().replace(/\.\d+Z$/, 'Z'),
    from: days.length ? days[0].date : null, to: days.length ? days[days.length - 1].date : null,
    ixp: 'kept', ...(mixed ? { ixp_kept_from: keptFrom } : {}),
    profile: {
      seconds, messages, announcements, valid, unknown, invalid,
      invalid_share: announcements ? Math.round((invalid / announcements) * 1e6) / 1e4 : 0,
      announcements_per_second: seconds ? Math.round((announcements / seconds) * 100) / 100 : 0,
      origins: origins.size, origins_with_invalid: withInvalid.length, prefixes_with_invalid: prefixes.size,
      peak_announcements_per_second: peak.ann, peak_invalid_per_second: peak.inv,
    },
    hours, by_count: byCount, by_share: byShare, prefixes: topPrefixes,
  };
}

// sync: a message that arrives after midnight UTC needs the document of the new day at once (the handler of the socket cannot wait)
function readDay(dir, date) {
  try { return JSON.parse(readFileSync(join(dir, `${date.replaceAll('-', '')}.json`), 'utf8')); } catch { return blankDay(date); }
}
// the documents of the days a run touches, by the day of each moment (a run that crosses midnight UTC touches two); a day that
// had no run that keeps the ASes of the exchange points in the paths gets the moment of the first one
export function makeDays(dir) {
  const days = new Map();
  return {
    days,
    at: (ms) => {
      const d = dayOf(ms);
      if (!days.has(d)) {
        const doc = readDay(dir, d);
        if (!doc.ixp_kept_from) doc.ixp_kept_from = new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
        days.set(d, doc);
      }
      return days.get(d);
    },
  };
}
const writeJson = async (file, value) => { await writeFile(`${file}.tmp`, JSON.stringify(value)); await rename(`${file}.tmp`, file); };

async function main() {
  const out = process.argv[2];
  const seconds = Number(process.argv[3] || 540);
  if (!out) { console.error('usage: node scripts/watch-invalid.mjs OUT_DIR [SECONDS]'); process.exit(2); }
  const dir = join(out, 'invalid-days');
  await mkdir(dir, { recursive: true });
  const data = await (await fetch(process.env.ASPA_DATA || 'http://127.0.0.1:8080/data/aspas.json', { headers: { 'User-Agent': UA } })).json();
  if (!Array.isArray(data.aspas) || !data.aspas.length) throw new Error('the ASPA data is empty');
  const aspas = aspaMap(data.aspas);
  const hosts = (process.env.WATCH_HOSTS || '').split(',').map((s) => s.trim()).filter(Boolean);

  const { days, at: dayAt } = makeDays(dir);
  let sec = { at: 0, ann: 0, inv: 0 };
  const started = Date.now();
  dayAt(started);

  const run = { origins: new Map(), prefixes: new Map(), paths: new Map(), aspas };       // this run only, for invalid-last.json
  const stat = { connections: 0, messages: 0, announcements: 0, up: [], error: null, requested: 0, acked: 0, errors: 0, collectors: new Set(), lastMsg: 0 };
  let upSince = null;
  const closeUp = () => { if (upSince !== null) { stat.up.push([upSince, Date.now()]); upSince = null; } };
  const onMessage = (m) => {
    const now = Date.now();
    const d = dayAt(now);                                          // the day of this message, which is not the one of the start when the run crosses midnight UTC
    const h = d.hours[new Date(now).getUTCHours()];
    h.messages++; stat.messages++;
    const s = Math.floor(now / 1000);
    if (s !== sec.at) {                                            // close the second that ended: its peak, and the time listened to
      if (sec.at) { const sh = (days.get(dayOf(sec.at * 1000)) || d).hours[new Date(sec.at * 1000).getUTCHours()]; sh.peak_ann = Math.max(sh.peak_ann, sec.ann); sh.peak_inv = Math.max(sh.peak_inv, sec.inv); }
      sec = { at: s, ann: 0, inv: 0 };
    }
    for (const a of announcementsOf(m)) {
      stat.announcements++;
      const k = classify(aspas, a.path);
      sec.ann++; if (k === 2) sec.inv++;
      count(d, now, a.path[0], a.prefix, k);
      const o = run.origins.get(a.path[0]) || [0, 0];
      o[0]++; if (k === 2) o[1]++;
      run.origins.set(a.path[0], o);
      if (k === 2) {
        const pk = `${a.prefix}|${a.path[0]}`; run.prefixes.set(pk, (run.prefixes.get(pk) || 0) + 1);
        const path = a.path.join(' ');
        if (run.paths.has(path) || run.paths.size < MAX_RUN_PATHS) run.paths.set(path, (run.paths.get(path) || 0) + 1);
      }
    }
  };

  await new Promise((resolve) => {
    const deadline = started + seconds * 1000;
    let ws = null, tries = 0;
    const open = () => {
      ws = new WebSocket(RIS_LIVE);
      ws.onopen = () => { stat.connections++; upSince = Date.now(); stat.lastMsg = upSince; for (const host of hosts.length ? hosts : [undefined]) { stat.requested++; ws.send(JSON.stringify({ type: 'ris_subscribe', data: { type: 'UPDATE', require: 'announcements', ...(host ? { host } : {}), socketOptions: { acknowledge: true } } })); } };
      ws.onmessage = (e) => {
        try {
          const m = JSON.parse(e.data);
          stat.lastMsg = Date.now();
          // "rrc00.ripe.net" is asked for as "rrc00"
          if (m.type === 'ris_message') { if (m.data && m.data.host) stat.collectors.add(String(m.data.host).split('.')[0]); onMessage(m.data); }
          else if (m.type === 'ris_subscribe_ok') stat.acked++;
          else if (m.type === 'ris_error') { stat.errors++; stat.error = String((m.data && m.data.message) || 'ris_error').slice(0, 100); }
        } catch { /* a message that is not JSON */ }
      };
      ws.onclose = () => { closeUp(); if (Date.now() < deadline - 5000 && tries++ < 3) setTimeout(open, 2000); else resolve(); };
      ws.onerror = (e) => { stat.error = String((e && (e.message || e.type)) || 'error').slice(0, 100); };
    };
    open();
    // the stream of the collectors never stays silent for long: a socket that says nothing for 30 s is dead, and is closed to be opened again
    const watchdog = setInterval(() => { if (upSince !== null && Date.now() - stat.lastMsg > 30000 && ws) ws.close(); }, 5000);
    setTimeout(() => { clearInterval(watchdog); if (ws) { ws.onclose = () => { closeUp(); resolve(); }; ws.close(); } setTimeout(resolve, 2000); }, seconds * 1000);
  });
  closeUp();
  const collected = collection(stat, seconds, hosts);
  // the time listened to goes to the hours it covered: the seconds in which the socket was open, not the ones in which nothing could be heard
  for (const [from, to] of stat.up) for (let t = from; t < to; t += 1000) { const d = dayAt(t); d.hours[new Date(t).getUTCHours()].seconds++; }
  for (const d of days.values()) await writeJson(join(dir, `${d.date.replaceAll('-', '')}.json`), d);
  const names = (await readdir(dir)).filter((f) => /^\d{8}\.json$/.test(f)).sort();
  for (const f of names.slice(0, -KEEP_DAYS)) await unlink(join(dir, f));
  const keep = [];
  for (const f of names.slice(-KEEP_DAYS)) keep.push(JSON.parse(await readFile(join(dir, f), 'utf8')));
  const report = buildReport(keep);
  await writeJson(join(out, 'invalid.json'), report);
  await writeJson(join(out, 'invalid-last.json'), buildLast(run, started, Date.now(), Date.now(), LAST_MIN, LAST_TOP, collected));
  if (!collected.ok) {
    // the error text comes from the stream and the figures from the command line: no line break of theirs may forge a line of the log
    const failure = `collection failed: ${collected.connections} connection(s), ${collected.messages} message(s), ${collected.listened_seconds} s listened of ${seconds}${collected.error ? `, ${collected.error}` : ''}`;
    console.error(failure.replace(/\n|\r/g, ''));
  }
  const summary = `${report.generated}: ${report.profile.announcements} announcements in ${report.profile.seconds} s over ${keep.length} days, ${report.profile.invalid} invalid (${report.profile.invalid_share}%)`;
  console.log(summary.replace(/\n|\r/g, ''));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((err) => { console.error(String(err.message).replace(/\n|\r/g, '')); process.exit(1); });
