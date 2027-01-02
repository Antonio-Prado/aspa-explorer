// Alerts on the anomalies that the RTR monitor finds in the session with the validator (rtr.json, written every five minutes by
// scripts/build-rtr.mjs from the telemetry of RAVEN's `rtr monitor`: an independent RTR client that follows the cache as a router would,
// with a detector that compares each sync with the ones before it). Each anomaly is announced once, to the subscribers of the status alerts
// (the topic "status"); the first poll only takes note of what is already in the file. With several caches, each is watched on its own.
// The operator is told by episode (episode(), below): the first anomaly at once, the ones that follow in one message.
import { isIP } from 'node:net';
import { lookup } from 'node:dns/promises';

export const WHAT = {
  interval_since_ns: 'the time since the previous sync', serial_change_interval_ns: 'the time between two changes of the serial',
  sync_duration_ns: 'the duration of the sync',
  vrp_announced: 'the number of VRPs announced', vrp_withdrawn: 'the number of VRPs withdrawn',
  aspa_announced: 'the number of ASPAs announced', aspa_withdrawn: 'the number of ASPAs withdrawn',
  correlated: 'several measures of the sync at once',
  protocol_error: 'the cache sent records against the protocol',
  reset: 'the session was reset', error: 'an error in the session', disconnected: 'the session dropped', cache_not_ready: 'the cache was not ready',
  serial_stale: 'the cache answers but its serial has not advanced', serial_advancing: 'the serial of the cache advances again',
  data_stale: 'the data of the cache has not changed for longer than it usually does',
  data_regressed: 'the cache went back to data that it had served before',
  no_session: 'the monitor has no session with the cache', session_back: 'the session with the cache is open again',
  apart: 'the cache holds a different number of records from the other caches', apart_over: 'the cache is back in line with the other caches',
};
// a cache further from the median of the others than a fault needs (`apart.beyond` in rtr.json) is told when it has been so for this long
export const APART_AFTER = 3 * 3600e3;
// a cache with which the monitor has had no session for this long is told
export const DOWN_AFTER = 3600e3;
export const MAX_LINES = 10;

const at = (a) => Date.parse(a && a.at);

// A statistical anomaly is told only when it means something for a router. The detector says how far a sync is from the usual of its
// cache, which is not yet a reason to write to somebody: a sync a minute late on a cache polled every ten minutes is far from its usual
// and harms nobody. So a measure counts only above its median (z > 0) and above a floor that a fault would cross: a gap of half an hour
// between syncs, a sync of 10 s, a thousand VRPs or twenty ASPAs announced or withdrawn in one sync (about 0.1% of the VRPs and 0.5% of
// the ASPAs). A correlated anomaly needs two measures that count. RAVEN up to 0.4.0 also scored both tails and had no minimum deviation,
// so a cache that syncs every 600 s to the millisecond scored -90000 for a sync 9 s after the previous one and 341 for one of 0.7 s;
// later versions score the upper tail only, with a minimum deviation for each measure, and the floors here are the policy of the alerts.
export const FLOOR = { interval_since_ns: 1800e9, sync_duration_ns: 10e9, vrp_announced: 1000, vrp_withdrawn: 1000, aspa_announced: 20, aspa_withdrawn: 20 };
// The time between two changes of the serial (RAVEN from 0.5.0, which scores it in place of the time since the previous sync: the
// cache itself decides how soon it is asked again) is shown on the page and never told. It is known only when the serial moves again,
// so it says that a stall is over, and the stall is told once while it lasts (the serial that stands still, watchRtr).
export const PAGE_ONLY = ['serial_change_interval_ns'];
// A sync that brought nothing (no VRP and no ASPA announced or withdrawn) and came late is the refresh timer of a cache with nothing
// new to say: a cache whose serial stands still is asked again only when its refresh interval ends, an hour on some. That is the
// stall, which is told once when the serial has stood still for hours, not a fault of its own every hour for as long as it lasts.
const CHANGES = ['vrp_announced', 'vrp_withdrawn', 'aspa_announced', 'aspa_withdrawn'];
const empty = (a) => Boolean(a.raw) && CHANGES.every((k) => a.raw[k] === 0);
// `muted` are the measures that the alerts leave out for the cache of the anomaly (`alerts_muted` in rtr.json, from the list of the
// caches): a cache with a known fault, which would be told every day, keeps its anomalies on the page and stays quiet in the alerts.
// The VRPs announced again while the monitor held them (`repeated`, error 7 of RFC 8210) changed nothing, and in the delta of a cache
// that repeats records each is withdrawn as well: the floor is for the records that did change.
const changed = (a, k) => {
  const v = a.raw && a.raw[k];
  return Number.isFinite(v) && (k === 'vrp_announced' || k === 'vrp_withdrawn') && Number.isFinite(a.repeated) ? Math.max(0, v - a.repeated) : v;
};
function counts(a, k, muted) {
  const z = a.z && a.z[k], v = changed(a, k);
  if (muted.includes(k) || PAGE_ONLY.includes(k) || (k === 'interval_since_ns' && empty(a))) return false;
  return Number.isFinite(z) && z > 0 && (!(k in FLOOR) || (Number.isFinite(v) && v >= FLOOR[k]));
}
// the anomaly as it should be told (its trigger the strongest measure that counts), or null when it is not worth a message
export function worthTelling(a, muted = []) {
  if (a && a.category === 'structural' && muted.includes(a.trigger)) return null;
  // the monitor's own word on data that stopped changing (RAVEN, from the fingerprint of the set): the stall of the serial, which
  // this service already tells once for each stall (watchRtr), is the same fact, and one message is enough; when the data stands
  // still because there is no session at all, that is told as such (watchRtr again)
  if (a && a.category === 'structural' && a.trigger === 'data_stale') return null;
  if (!a || a.category !== 'statistical') return a;
  const z = a.z && typeof a.z === 'object' ? a.z : {};
  const keep = Object.keys(z).filter((k) => counts(a, k, muted)).sort((x, y) => z[y] - z[x]);
  if (a.trigger === 'correlated') return keep.length >= 2 ? a : null;
  if (!keep.length) {
    // an anomaly without z scores (an older file) is judged on its trigger's value alone
    const v = changed(a, a.trigger);
    return !Object.keys(z).length && !muted.includes(a.trigger) && !PAGE_ONLY.includes(a.trigger) && !(a.trigger === 'interval_since_ns' && empty(a)) && (!(a.trigger in FLOOR) || (Number.isFinite(v) && v >= FLOOR[a.trigger])) ? a : null;
  }
  return keep.includes(a.trigger) ? a : { ...a, trigger: keep[0] };
}

// doc: rtr.json, with its `caches` (or the single cache of its top level); saved: what this function returned the previous time (null
// the first time, which only takes note). Returns {events, saved}: the anomalies newer than the newest seen before on their cache,
// oldest first, each with the `cache` it belongs to; `saved.last` keeps the newest time seen for each cache id.
// the fields of an event that name its cache: its name and id, and, when rtr.json says it, what the monitor dials and the host on the list
const of = (c) => ({ cache: c.name || c.id, cache_id: c.id, ...(typeof c.endpoint === 'string' && c.endpoint ? { endpoint: c.endpoint, ...(c.host ? { host: c.host } : {}) } : {}) });
export function watchRtr(doc, saved) {
  const caches = doc && Array.isArray(doc.caches) && doc.caches.length ? doc.caches : (doc ? [{ id: doc.cache_id || 'routinator', name: doc.cache_name || doc.cache || 'the validator', anomalies: doc.anomalies }] : []);
  const old = saved && saved.last && typeof saved.last === 'object' ? saved.last : (saved && Number.isFinite(saved.last) ? { routinator: saved.last } : null);
  const oldStale = saved && saved.stale && typeof saved.stale === 'object' ? saved.stale : {};
  const oldTold = saved && saved.told && typeof saved.told === 'object' ? saved.told : {};
  const oldApart = saved && saved.apart && typeof saved.apart === 'object' ? saved.apart : {};
  const oldDown = saved && saved.down && typeof saved.down === 'object' ? saved.down : null;
  const next = {}, stale = {}, told = {}, apart = {}, down = {}, events = [];
  const when = doc && Number.isFinite(Date.parse(doc.generated)) ? doc.generated : new Date().toISOString();
  // Without the metrics of a monitor (`from_metrics` false) the file says how its telemetry ended, which is the monitor that was
  // stopped, not the cache: such a cache is not counted. When at least half of the caches have no session at the same time, the cause
  // is `ours` (the network of the monitor): the operator is told, the people who run the caches are not (forContact).
  const watched = caches.filter((c) => c.session && c.session.from_metrics !== false), off = watched.filter((c) => c.session.connected === false);
  const ours = watched.length > 2 && off.length * 2 >= watched.length;
  for (const c of caches) {
    const list = c.anomalies && Array.isArray(c.anomalies.list) ? c.anomalies.list.filter((a) => Number.isFinite(at(a))) : [];
    const newest = list.reduce((m, a) => Math.max(m, at(a)), 0);
    const seen = old && Number.isFinite(old[c.id]) ? old[c.id] : null;
    if (seen !== null) for (const a of list) {
      const t = at(a) > seen ? worthTelling(a, Array.isArray(c.alerts_muted) ? c.alerts_muted : []) : null;
      if (t) events.push({ ...t, ...of(c) });
    }
    next[c.id] = seen === null ? newest : Math.max(seen, newest);
    // the serial that stops advancing while the cache answers (and its recovery): the builder says so, the first poll only takes note.
    // The stall is told once for each serial that stalls (`since`): a session that drops and comes back with the same serial is the
    // same stall, not a new one, and its coming back is not a recovery; the recovery is a serial later than the one that stalled.
    // A full resync on a new session ends the stall for the builder (the data is fresh) but is not a recovery either: the client may
    // have reached another node of the cache, or been started again. The recovery is told when the serial moves on after it.
    const isStale = Boolean(c.session && c.session.serial_stale);
    const since = c.session && c.session.last_serial_change ? c.session.last_serial_change : null;
    stale[c.id] = isStale;
    told[c.id] = c.id in oldTold ? oldTold[c.id] : (oldStale[c.id] ? '' : null);   // a state saved before 1.62.3 knows the stall but not its serial
    if (old && c.id in oldStale) {
      if (isStale && !oldStale[c.id] && (since === null || told[c.id] !== since)) {
        events.push({ at: when, ...of(c), severity: 'high', category: 'structural', trigger: 'serial_stale', since, hours: c.session.stale_after_s ? Math.round(c.session.stale_after_s / 3600) : null });
        told[c.id] = since;
      } else if (!isStale && told[c.id] !== null && !(c.session && c.session.connected === false) && !(c.session && c.session.last_change_resync) && (since === null || told[c.id] === '' || Date.parse(since) > Date.parse(told[c.id]))) {
        events.push({ at: when, ...of(c), severity: 'medium', category: 'structural', trigger: 'serial_advancing' });
        told[c.id] = null;
      }
    } else if (isStale && !old) told[c.id] = since;   // the first poll: what is already stale is not news later either
    // The cache next to the others (the builder says how far it is from their median): told once when it has been apart for
    // APART_AFTER without a break, and once when it is back. The time starts at the first poll that sees it, also the very first.
    const isApart = Boolean(c.apart && Array.isArray(c.apart.beyond) && c.apart.beyond.length);
    const was = oldApart[c.id] && typeof oldApart[c.id] === 'object' ? oldApart[c.id] : null;
    if (isApart) {
      apart[c.id] = { since: was ? was.since : when, told: Boolean(was && was.told) };
      if (!apart[c.id].told && Date.parse(when) - Date.parse(apart[c.id].since) >= APART_AFTER) {
        events.push({ at: when, ...of(c), severity: 'medium', category: 'structural', trigger: 'apart', since: apart[c.id].since, apart: { vrp: c.apart.vrp, aspa: c.apart.aspa, others: c.apart.others, beyond: c.apart.beyond } });
        apart[c.id].told = true;
      }
    } else if (was && was.told) {
      // A cache that is not compared now (no session with it, or too few others to compare it with) is not back in line: what was told
      // stays told, and its end is said when the cache is compared again and is in line.
      if (c.apart) events.push({ at: when, ...of(c), severity: 'medium', category: 'structural', trigger: 'apart_over' });
      else apart[c.id] = was;
    }
    // The cache with which the monitor has no session: told once when it has been so for DOWN_AFTER, and once when it is over. A cache
    // that lets the session open and has nothing to send drops it at each try, so what ends it is a sync later than its start, not a
    // session seen open. What was already so for that long when a cache is first looked at is not news, as for the serial; its end is.
    const gone = oldDown && oldDown[c.id] && typeof oldDown[c.id] === 'object' ? oldDown[c.id] : null;
    const synced = Date.parse(c.last_sync && c.last_sync.at);
    if (!watched.includes(c)) { if (gone) down[c.id] = gone; continue; }          // its monitor says nothing now: as it was
    if (off.includes(c) || (gone && synced <= Date.parse(gone.since))) {
      // the later of the last event of the connection and the last sync: a drop that the telemetry missed is not older than its data
      const start = Math.max(...[Date.parse(c.session.since), synced].filter(Number.isFinite));
      const d = gone ? { ...gone } : { since: Number.isFinite(start) ? new Date(start).toISOString() : when, told: false };
      const long = passed(Date.parse((!ours && d.from) || d.since), Date.parse(when), DOWN_AFTER);
      if (!gone && long && !(oldDown && seen !== null)) d.told = true;
      else if (long && (ours ? !d.told : d.told !== true)) {
        const others = watched.length - 1, up = others - off.filter((x) => x !== c).length;
        events.push({ at: when, ...of(c), severity: 'high', category: 'structural', trigger: 'no_session', since: d.since, reached: { up, of: others }, ...(ours ? { ours } : {}) });
        d.told = ours ? 'ours' : true;
      }
      if (ours && d.told !== true) d.from = when;       // once the network is back, the hour of the cache itself starts again
      down[c.id] = d;
    } else if (gone && gone.told) events.push({ at: when, ...of(c), severity: 'medium', category: 'structural', trigger: 'session_back', since: gone.since, ...(gone.told === 'ours' ? { ours: true } : {}) });
  }
  const kept = { last: next, stale, told, apart, down };
  if (!old) return { events: [], saved: kept };
  return { events: events.sort((a, b) => at(a) - at(b)), saved: kept };
}

const utc = (s) => new Date(s).toISOString().replace(/\.\d+Z$/, '').replace('T', ' ') + ' UTC';
const value = (k, v) => (k.endsWith('_ns') ? `${Math.round(v / 1e9)} s` : String(v));

// What the monitor dials (`endpoint`, as the telemetry writes it): {host, port}, or null for anything else. An IPv6 address comes in
// brackets before its port ("[2001:db8::1]:3323"); a bare address or name has no port.
export function splitEndpoint(s) {
  if (typeof s !== 'string' || !s) return null;
  const m = /^\[([0-9A-Fa-f:.]+)\]:(\d{1,5})$/.exec(s) || /^([A-Za-z0-9.-]+):(\d{1,5})$/.exec(s);
  if (m) return isIP(m[1]) || /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*$/.test(m[1]) ? { host: m[1], port: Number(m[2]) } : null;
  return isIP(s) || /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(s) ? { host: s, port: null } : null;
}

// The machine of a cache, as its people know it: the name, the IP address and the port that the monitor reaches ("rpki.example.net,
// 192.0.2.1, port 3323"). A cache dialled by its address has the name of the list of the caches next to it; a cache dialled by name
// has the addresses that the name had when its anomalies were queued (`addresses`, addAddresses). Empty when the event does not say.
export function machineOf(a) {
  const ep = splitEndpoint(a && a.endpoint);
  if (!ep) return '';
  const ips = isIP(ep.host) ? [ep.host] : (Array.isArray(a.addresses) ? a.addresses.filter((x) => isIP(x)) : []);
  const name = !isIP(ep.host) ? ep.host : (typeof a.host === 'string' && a.host && !isIP(a.host) ? a.host : null);
  return `(${[name, ips.length ? ips.join(' and ') : null, ep.port ? `port ${ep.port}` : null].filter(Boolean).join(', ')})`;
}

// The events with the addresses of the caches that the monitor dials by name, looked up once for each name. A name that cannot be
// looked up within `ms` leaves its events as they are: the message names the host and the port, without the address.
export async function addAddresses(events, resolve = (h) => lookup(h, { all: true }), ms = 5000) {
  const names = [...new Set(events.map((e) => splitEndpoint(e.endpoint)).filter((ep) => ep && !isIP(ep.host)).map((ep) => ep.host))];
  const found = new Map();
  await Promise.all(names.map(async (h) => {
    let timer;
    try {
      const list = await Promise.race([resolve(h), new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), ms); })]);
      const ips = [...new Set((list || []).map((x) => x && x.address).filter((x) => isIP(x)))].sort((x, y) => isIP(x) - isIP(y));
      if (ips.length) found.set(h, ips);
    } catch { /* the name alone, then */ } finally { clearTimeout(timer); }
  }));
  return events.map((e) => {
    const ep = splitEndpoint(e.endpoint);
    return ep && found.has(ep.host) ? { ...e, addresses: found.get(ep.host) } : e;
  });
}

// What an anomaly is, in two parts: `core`, the fact with its numbers, and `tail`, the sentence that says what it means for a router
// (empty for the kinds that need none). A message on its own has both; the message that closes an episode has the fact alone.
function partsOf(a) {
  const what = WHAT[a.trigger] || a.trigger || 'something in the sync';
  if (a.trigger === 'serial_stale') return { core: `${what}${a.since ? ` since ${utc(a.since)}` : ''}${a.hours ? ` (more than ${a.hours} hours)` : ''}`, tail: 'The validator behind it, or the node of it that answers this session, has stopped publishing or stalled: its routers keep old data without an alarm.' };
  if (a.trigger === 'no_session') {
    const r = a.reached || {}, n = Number.isFinite(r.of) ? r.of : 0;
    return { core: `the monitor has had no session with the cache${a.since ? ` since ${utc(a.since)}` : ''}`, tail: a.ours
      ? `${n - r.up} of the other ${n} caches followed have none either: the cause is likely the network of the monitor, not the cache.`
      : `The cache may be off, have no data to serve, or not let in the address of the monitor: from here they look alike.${n ? ` The monitor has a session with ${r.up === n ? 'all' : `${r.up} of`} the other ${n} caches followed.` : ''}` };
  }
  if (a.trigger === 'session_back') return { core: `${what}${a.since ? ` (there was none since ${utc(a.since)})` : ''}`, tail: '' };
  if (a.trigger === 'serial_advancing' || a.trigger === 'apart_over') return { core: what, tail: '' };
  if (a.trigger === 'apart') {
    const p = a.apart || {}, n = (v, unit) => `${Math.abs(v).toLocaleString('en-US')} ${unit}${Math.abs(v) === 1 ? '' : 's'} ${v < 0 ? 'fewer' : 'more'}`;
    const far = [(p.beyond || []).includes('vrp') ? n(p.vrp, 'VRP') : null, (p.beyond || []).includes('aspa') ? n(p.aspa, 'ASPA') : null].filter(Boolean).join(' and ');
    return { core: `it holds ${far} than the median of the other ${p.others} caches followed, and has since ${utc(a.since)}`, tail: 'Its own syncs look ordinary: a set that is old, or filtered in another way, or a validator that is losing records a few at a time, shows only next to the others.' };
  }
  if (a.trigger === 'protocol_error') {
    const n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
    const parts = [a.repeated ? `${n(a.repeated, 'VRP', 'VRPs')} announced again while held` : null, a.unknown ? `${n(a.unknown, 'record', 'records')} withdrawn while not held` : null,
      a.unreadable ? `${n(a.unreadable, 'record', 'records')} that the monitor could not read` : null].filter(Boolean);
    const said = parts.length > 1 ? `, ${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts.length ? `, ${parts[0]}` : '';
    return { core: `${what}${said}`, tail: `A router that applies such a delta as it comes can lose valid records, or drops the session (RFC 8210, errors ${a.unreadable ? '0, ' : ''}6 and 7).` };
  }
  if (a.trigger === 'data_regressed') return { core: what, tail: 'A router that follows it now holds an older set than before, as after a change of node behind an anycast address.' };
  if (a.category === 'structural') return { core: what, tail: 'The session itself misbehaved.' };
  const raw = a.raw && a.trigger in a.raw ? ` (${value(a.trigger, a.raw[a.trigger])}` + (a.z && Number.isFinite(a.z[a.trigger]) ? `, ${a.z[a.trigger]} deviations from the usual)` : ')') : '';
  return { core: `${what} was off the baseline${raw}`, tail: 'The sync was unlike the ones before it.' };
}

// `named`, when given, holds the caches already named with their machine in the same message: the machine is said once for each cache.
export const describeRtrEvent = (a, named = null) => {
  const sev = a.severity === 'high' ? 'High' : a.severity === 'medium' ? 'Medium' : 'An';
  const key = a.cache_id || a.cache;
  const machine = named && named.has(key) ? '' : machineOf(a);
  if (named && machine) named.add(key);
  const where = a.cache ? ` on ${a.cache}${machine ? ` ${machine}` : ''}` : '';
  const { core, tail } = partsOf(a);
  return `${sev} anomaly${where} at ${utc(a.at)}: ${core}.${tail ? ` ${tail}` : ''}`;
};

// the lines of a message for a set of events: at most MAX_LINES, then how many more
export const describeRtrEvents = (events) => {
  const named = new Set();
  const lines = events.slice(0, MAX_LINES).map((e) => describeRtrEvent(e, named));
  if (events.length > MAX_LINES) lines.push(`And ${events.length - MAX_LINES} more, on the Right now page.`);
  return lines;
};

// `more`: the message that closes an episode, with the anomalies that came after its first message
export function rtrSubject(events, more = false) {
  const high = events.some((e) => e.severity === 'high');
  const n = more ? (events.length === 1 ? 'one more anomaly' : `${events.length} more anomalies`) : (events.length === 1 ? 'an anomaly' : `${events.length} anomalies`);
  return `ASPA Explorer: ${n} in the RTR session with the validator${high ? ' (high)' : ''}`;
}

// The operator of the site is told by episode. One fault upstream of the caches (a repository that some validators cannot refresh, a
// trust anchor that falls) shows as anomalies on several caches for hours, each a message of its own when every poll sends what it
// found: thirteen on 20 December 2026, for one such fault on five caches. So the first anomaly is sent at once and opens an episode;
// the ones that follow are kept and come in one message when the episode is over, which is EPISODE_QUIET without a new anomaly, or
// EPISODE_LONGEST from its first message at the latest. A fault of a session does not wait: it is sent as it is found (`urgent`).
export const EPISODE_QUIET = 90 * 60e3;
export const EPISODE_LONGEST = 6 * 3600e3;
// what is kept: the syncs out of the ordinary (the statistical anomalies), the cache next to the others, and the recoveries;
// anything else is a fault of a session and is sent at once, also a kind that this file does not know yet
const KEPT_STRUCTURAL = ['apart', 'apart_over', 'serial_advancing', 'session_back'];
export const urgent = (e) => Boolean(e) && e.category !== 'statistical' && !KEPT_STRUCTURAL.includes(e.trigger);

// saved: what this function returned the previous time (null: no episode is open). events: the anomalies of this poll, oldest first.
// now: the time of the poll, in ms. Returns {send, saved}: `send` the messages to queue now, each {events} with `opens: true` for the
// first message of an episode, or `closes` (why it is over: 'quiet' or 'longest') and `since` (the time of that first message) for the
// one that ends it; `saved` the episode that is open after this poll, with the anomalies it keeps, or null.
// The polls are a whole number of minutes apart, give or take the time that one takes: a time that ends exactly on a poll counts
// as passed half a minute early, so that it does not wait for the next poll one time out of two.
const GRACE = 30e3;
const passed = (from, now, span) => now - from >= span - GRACE;
export function episode(saved, events, now, { quiet = EPISODE_QUIET, longest = EPISODE_LONGEST } = {}) {
  let ep = saved && Number.isFinite(saved.since) && Number.isFinite(saved.last) ? { since: saved.since, last: saved.last, held: Array.isArray(saved.held) ? [...saved.held] : [] } : null;
  const send = [];
  // quiet for long enough: the episode is over before the anomalies of this poll are looked at, so that after a pause of the service
  // (or a poll that brings one exactly then) the new anomaly opens an episode of its own and is sent at once
  if (ep && passed(ep.last, now, quiet)) {
    if (ep.held.length) send.push({ events: ep.held, closes: 'quiet', since: ep.since });
    ep = null;
  }
  if (events.length) {
    if (!ep) {
      send.push({ events, opens: true });
      ep = { since: now, last: now, held: [] };
    } else {
      const first = events.filter(urgent);
      if (first.length) send.push({ events: first });
      ep.held.push(...events.filter((e) => !urgent(e)));
      ep.last = now;
    }
  }
  // still going after the longest time: what is kept is sent, with the anomalies of this poll
  if (ep && passed(ep.since, now, longest)) {
    if (ep.held.length) send.push({ events: ep.held, closes: 'longest', since: ep.since });
    ep = null;
  }
  return { send, saved: ep };
}

const span = (ms) => (ms % 3600e3 === 0 ? `${ms / 3600e3} hour${ms === 3600e3 ? '' : 's'}` : `${Math.round(ms / 60e3)} minutes`);
// the sentence under the first message of an episode
export const episodeNote = (quiet = EPISODE_QUIET, longest = EPISODE_LONGEST) =>
  `The anomalies that follow are kept and come in one message when the episode is over: after ${span(quiet)} without a new one, or ${span(longest)} from this message. A fault of a session (a reset, an error, records against the protocol, a serial that stops, a return to older data, a cache without a session) is still sent at once.`;

// The lines of the message that closes an episode: how many anomalies came after its first message and why they come now, then the
// anomalies cache by cache (in the order in which the caches were first touched), each on one line: the time, how grave, the fact.
export const DIGEST_PER_CACHE = 12;
export function describeRtrDigest(events, { since, closes, quiet = EPISODE_QUIET, longest = EPISODE_LONGEST } = {}) {
  const by = new Map();
  for (const e of [...events].sort((x, y) => at(x) - at(y))) {
    const key = e.cache_id || e.cache || '';
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(e);
  }
  const n = events.length, caches = by.size;
  const lines = [`${Number.isFinite(since) ? `Since the message of ${utc(since)}` : 'Since the first message of this episode'}: ${n === 1 ? 'one more anomaly' : `${n} more anomalies`} on ${caches === 1 ? 'one cache' : `${caches} caches`}. ${closes === 'longest'
    ? `It is ${span(longest)} since that message: what was kept is sent now, and the next anomaly opens a new episode.`
    : `No new one for ${span(quiet)}: the episode is taken as over.`}`];
  for (const list of by.values()) {
    const machine = machineOf(list.find((e) => machineOf(e)) || list[0]);
    lines.push('', `${list[0].cache || 'The validator'}${machine ? ` ${machine}` : ''}, ${list.length === 1 ? 'one anomaly' : `${list.length} anomalies`}:`);
    for (const e of list.slice(0, DIGEST_PER_CACHE)) lines.push(`- ${utc(e.at)}${e.severity === 'high' ? ', high' : e.severity === 'medium' ? ', medium' : ''}: ${partsOf(e).core}.`);
    if (list.length > DIGEST_PER_CACHE) lines.push(`- and ${list.length - DIGEST_PER_CACHE} more, on the Right now page.`);
  }
  return lines;
}

// The people who run a cache that the site follows are told of the anomalies of their own cache, when they asked for it: a subscription
// whose topic names the caches ("RTR:connesi+connesi_stayrtr"), made by the operator of the site with notifier/contact.mjs after the
// contact agreed, never from the public form. The anomalies are the ones worth telling the operator of the site, no others.
export const CONTACT = 'RTR:';
const CACHE_ID = /^[a-z0-9_]{1,40}$/;
export const contactTopic = (ids) => {
  const list = [...new Set(ids)].sort();
  if (!list.length || list.length > 8 || !list.every((id) => CACHE_ID.test(id))) throw new Error('cache ids are 1 to 8 names of lowercase letters, digits and _');
  return `${CONTACT}${list.join('+')}`;
};
export const contactCaches = (topic) => {
  if (typeof topic !== 'string' || !topic.startsWith(CONTACT)) return null;
  const list = topic.slice(CONTACT.length).split('+');
  return list.length && list.every((id) => CACHE_ID.test(id)) ? list : null;
};

// The events of the caches `ids`, each with what the other caches followed did at about the same time: `also`, the names of the ones
// with an anomaly worth telling within `windowMs` of it, and `others`, how many other caches are followed. An anomaly that other
// caches share comes from upstream of the cache (a registry, a repository), one that it has alone is its own. What comes from the
// network of the monitor (`ours`, watchRtr) is not for them.
export function forContact(events, ids, doc, windowMs = 20 * 60e3) {
  const caches = doc && Array.isArray(doc.caches) ? doc.caches : [];
  const others = caches.filter((c) => !ids.includes(c.id));
  return events.filter((e) => ids.includes(e.cache_id) && !e.ours).map((e) => ({
    ...e,
    others: others.length,
    also: others.filter((c) => ((c.anomalies && c.anomalies.list) || []).some((a) => Math.abs(at(a) - at(e)) <= windowMs && worthTelling(a, Array.isArray(c.alerts_muted) ? c.alerts_muted : []))).map((c) => c.name || c.id),
  }));
}

// The message to the operator of the site for a job of the outbox ({events}, with `opens`, or `closes` and `since`: episode()), in
// one place for the service, the tests and a preview: the subject, the lines, the page that shows the anomalies, the text of a mail
// (given the address of the page that stops the alerts) and what a webhook gets besides its envelope. A job without `opens` and
// `closes` is a fault sent at once during an episode, or a row queued by a version that sent the anomalies of every poll.
export const RTR_ABOUT = 'An independent RTR client follows the validator of the site as a router would; its detector compares each sync with the ones before it. An anomaly is a sync out of the ordinary, not a verdict on the data.';
export function rtrMessage(job, site) {
  const events = Array.isArray(job.events) ? job.events : [];
  const closes = job.closes === 'quiet' || job.closes === 'longest' ? job.closes : null;
  const lines = closes ? describeRtrDigest(events, { since: job.since, closes }) : [...describeRtrEvents(events), ...(job.opens ? ['', episodeNote()] : [])];
  const page = `${site}/now.html#${closes ? periodOf(events) : 'rtr-title'}`;
  return {
    subject: rtrSubject(events, Boolean(closes)), lines, page,
    mail: (stopPage) => [...lines, '', `Details: ${page}`, '', 'You receive this because you subscribed to the status alerts of ASPA Explorer. To stop:', stopPage, '', RTR_ABOUT].join('\n'),
    hook: {
      text: lines.filter(Boolean).join(' '), episode: job.opens ? 'opens' : closes ? 'closes' : null, ...(closes && Number.isFinite(job.since) ? { since: new Date(job.since).toISOString() } : {}),
      anomalies: events.map((a) => ({ at: a.at, cache: a.cache || null, cache_id: a.cache_id || null, severity: a.severity, category: a.category, trigger: a.trigger, values: a.raw || {}, z: a.z || {} })),
      page,
    },
  };
}

// the address of the period around the events on the Right now page: a quarter of an hour before the first, half an hour after the last
const stamp = (ms) => `${new Date(ms).toISOString().replace(/[-:]/g, '').slice(0, 13)}Z`;
export function periodOf(events) {
  const times = events.map(at).filter(Number.isFinite);
  if (!times.length) return 'rtr-title';
  const from = Math.floor(Math.min(...times) / 60e3) * 60e3 - 15 * 60e3;
  const to = Math.min(Math.floor(Math.max(...times) / 60e3) * 60e3 + 30 * 60e3, from + 24 * 3600e3);
  return `rtr-w-${stamp(from)}-${stamp(to)}`;
}

export const describeContactEvent = (e, named = null) => {
  const also = Array.isArray(e.also) ? e.also : [];
  const n = Number.isFinite(e.others) ? e.others : 0;
  // a state of the cache, not a sync: what the others did in those minutes says nothing about it
  if (!n || ['apart', 'apart_over', 'serial_stale', 'serial_advancing', 'no_session', 'session_back'].includes(e.trigger)) return describeRtrEvent(e, named);
  return `${describeRtrEvent(e, named)} ${also.length
    ? `At about the same time ${also.length} of the other ${n} caches followed here had an anomaly too (${also.join(', ')}): the cause is likely upstream of your cache.`
    : `None of the other ${n} caches followed here had an anomaly at about that time.`}`;
};
export const describeContactEvents = (events) => {
  const named = new Set();
  const lines = events.slice(0, MAX_LINES).map((e) => describeContactEvent(e, named));
  if (events.length > MAX_LINES) lines.push(`And ${events.length - MAX_LINES} more, on the Right now page.`);
  return lines;
};
export function contactSubject(events) {
  const names = [...new Set(events.map((e) => e.cache).filter(Boolean))];
  const high = events.some((e) => e.severity === 'high');
  return `ASPA Explorer: ${events.length === 1 ? 'an anomaly' : `${events.length} anomalies`} on your RTR cache${names.length === 1 ? ` ${names[0]}` : 's'}${high ? ' (high)' : ''}`;
}
// at most this many messages to a contact in 24 hours; the last one says that the next ones wait
export const CONTACT_A_DAY = 3;
