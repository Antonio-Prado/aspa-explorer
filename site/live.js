'use strict';

// RIPE RIS Live in the browser: the BGP updates that the route collectors receive, as they arrive
// (https://ris-live.ripe.net/manual/). The page opens one WebSocket, subscribes to the updates whose AS path
// has the AS in it (or ends with it), and gives every announcement to a callback. Nothing is kept.
(function (root) {
  const URL = 'wss://ris-live.ripe.net/v1/ws/?client=aspa-explorer';

  // The subscription message: updates with announcements whose path ends with the AS ("origin") or has it anywhere.
  function subscription(asn, mode) {
    return { type: 'ris_subscribe', data: { path: mode === 'origin' ? `${asn}$` : String(asn), type: 'UPDATE', require: 'announcements' } };
  }

  // The announcements of one "ris_message" payload: [{prefix, path, peer, host}], the path as the collector got it
  // (collector side first). Paths with an AS_SET (a nested array) are left out, as everywhere on the site.
  function parseUpdate(data) {
    const path = data && data.path;
    if (!Array.isArray(path) || !path.length || !path.every((n) => Number.isInteger(n))) return [];
    const out = [];
    for (const a of data.announcements || []) for (const prefix of a.prefixes || []) out.push({ prefix, path, peer: data.peer_asn, host: data.host });
    return out;
  }

  // How old a moment is, in words: "12 min", "3 h 39 min", "2 days".
  function ageText(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    if (m < 1) return 'less than a minute';
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    return h >= 48 ? `${Math.floor(h / 24)} days` : `${h} h ${m % 60} min`;
  }

  // The origins of the routes of a RIPEstat "bgp-state" answer, by prefix: Map prefix -> Map origin -> routes.
  // Paths that end in an AS_SET (a nested array) have no single origin and are left out.
  function snapshotOrigins(routes) {
    const out = new Map();
    for (const r of routes) {
      const origin = Array.isArray(r.path) ? r.path[r.path.length - 1] : null;
      if (!Number.isInteger(origin)) continue;
      const prefix = String(r.target_prefix).toLowerCase();
      if (!out.has(prefix)) out.set(prefix, new Map());
      const o = out.get(prefix);
      o.set(origin, (o.get(origin) || 0) + 1);
    }
    return out;
  }

  // The origins in a RIPEstat "looking-glass" answer for one prefix: Map origin -> peers that hold a route
  // with it right now. Only the routes of that very prefix count.
  function lookingGlassOrigins(data, prefix) {
    const out = new Map();
    for (const rrc of (data && data.rrcs) || []) {
      for (const p of rrc.peers || []) {
        const origin = Number(p.asn_origin);
        if (!Number.isInteger(origin) || String(p.prefix).toLowerCase() !== prefix.toLowerCase()) continue;
        out.set(origin, (out.get(origin) || 0) + 1);
      }
    }
    return out;
  }

  // The snapshot against the looking glass, prefix by prefix. `snapshot` is the Map of snapshotOrigins; `now` maps
  // a prefix to the Map of lookingGlassOrigins (a prefix that could not be read is left out of it). A row says
  // which origins of the snapshot are no longer announced (gone), which are new (added) and which stayed (kept).
  function compare(snapshot, now) {
    const rows = [];
    for (const [prefix, before] of snapshot) {
      const after = now.get(prefix);
      if (!after) continue;
      const gone = [...before.keys()].filter((o) => !after.has(o));
      const added = [...after.keys()].filter((o) => !before.has(o));
      const kept = [...before.keys()].filter((o) => after.has(o));
      rows.push({ prefix, before, after, gone, added, kept, changed: gone.length > 0 || added.length > 0 });
    }
    return rows;
  }

  // The routes of the snapshot whose origin the looking glass no longer holds, from the rows of compare: how many routes,
  // and for which prefixes (`items`: prefix, the origins gone, the routes they had in the snapshot).
  function withdrawn(rows) {
    const items = rows.filter((r) => r.gone.length).map((r) => ({ prefix: r.prefix, origins: r.gone, routes: r.gone.reduce((n, o) => n + r.before.get(o), 0) }));
    return { routes: items.reduce((n, i) => n + i.routes, 0), items };
  }

  // ---- a place of valley checked again with the routes of now ("check again")

  // The routes that the looking glass of RIPE RIS holds now for one prefix, from a RIPEstat "looking-glass" answer:
  // [{rrc, peer, path}], the path as BGP shows it (the side of the collector first), as numbers. Routes of other prefixes and
  // paths with an AS_SET (written in braces) are left out.
  function lookingGlassPaths(data, prefix) {
    const out = [];
    for (const rrc of (data && data.rrcs) || []) {
      for (const p of rrc.peers || []) {
        if (String(p.prefix).toLowerCase() !== prefix.toLowerCase()) continue;
        const path = String(p.as_path || '').trim().split(/\s+/).map(Number);
        if (!path.every((n) => Number.isInteger(n) && n > 0)) continue;
        out.push({ rrc: rrc.rrc, peer: p.peer, path });
      }
    }
    return out;
  }

  // A place of valley checked again. place: {from, to, first} ('AS…'; `first`, the AS right after the climb, only where it tells
  // places apart too, as on the page of the valleys); now: Map prefix -> lookingGlassPaths, for the prefixes that could be read;
  // aspas: Map customer -> Set of providers; verify: the procedure (site/verify.js); ixp: AS numbers left out of the paths, only for
  // a place found by a daily build of before 1.120.0, which left the ASes of the exchange points out (now every AS stays, as in a router). Each prefix gets its routes now, the ones that still have this valley (same), a valley in another
  // place (other) or none (fine). `state`: 'still', 'gone' (routes, none with this valley), 'withdrawn' (no route at all) or
  // 'unread' (no prefix could be read).
  function recheckPlace(place, now, aspas, verify, ixp = new Set()) {
    const rows = [];
    for (const [prefix, routes] of now) {
      const r = { prefix, routes: routes.length, same: 0, other: 0, fine: 0 };
      for (const rt of routes) {
        const path = rt.path.filter((a) => !ixp.has(a)).reverse().map((a) => `AS${a}`);
        const v = path.length ? verify(aspas, path, 'down') : { result: 'Unknown' };
        if (v.result !== 'Invalid') { r.fine++; continue; }
        const from = v.path[v.maxUp - 1], to = v.path[v.N - v.maxDown], first = v.path[v.maxUp];
        if (from === place.from && to === place.to && (!place.first || first === place.first)) r.same++; else r.other++;
      }
      rows.push(r);
    }
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    const routes = sum('routes'), same = sum('same');
    const state = !rows.length ? 'unread' : same ? 'still' : routes ? 'gone' : 'withdrawn';
    return { state, rows, routes, same, other: sum('other'), withValley: rows.filter((r) => r.same).length };
  }

  // The result of recheckPlace in words: {lead, text}. failed: the prefixes that could not be read; left: the prefixes of the
  // place that were not asked (past RECHECK_MAX); open: the list of prefixes may not be all of the place (the daily build keeps a
  // few). A valley that is not on the prefixes read is "gone" only when they are all the prefixes of the place.
  const nf = new Intl.NumberFormat('en-US');
  function recheckWords(r, failed = 0, left = 0, open = false) {
    const n = r.rows.length, these = n === 1 ? 'this prefix' : n === 2 ? 'both prefixes' : `these ${n} prefixes`;
    const routes = (k) => `${nf.format(k)} route${k === 1 ? '' : 's'}`;
    const elsewhere = r.other ? ` ${routes(r.other)} ${r.other === 1 ? 'has' : 'have'} a valley in another place.` : '';
    const unread = failed && r.state !== 'unread' ? ` ${failed} prefix${failed === 1 ? '' : 'es'} could not be read.` : '';
    if (r.state === 'unread') return { lead: 'Not read.', text: 'The looking glass could not be read. Try again in a moment.' };
    // what was not read, when the valley is not on what was
    const why = [failed && `${failed} prefix${failed === 1 ? '' : 'es'} could not be read`, left && `${left} more prefix${left === 1 ? ' was' : 'es were'} not asked`,
      open && 'the place may have more prefixes than the ones the daily build keeps'].filter(Boolean);
    const caveat = why.length ? ` Not every prefix of the place was read (${why.join('; ')}): the valley may still be on the others.` : '';
    if (r.state === 'withdrawn') return { lead: why.length ? 'No routes for the prefixes read.' : 'No routes.', text: `The collectors of RIPE RIS hold no route for ${these} now: ${n === 1 ? 'it is' : 'they are'} withdrawn, or announced only where the collectors do not listen.${why.length ? caveat : unread}` };
    if (r.state === 'gone') return { lead: why.length ? 'Not on the prefixes read.' : 'Gone.', text: `None of the ${routes(r.routes)} that the collectors of RIPE RIS hold now for ${these} ${r.routes === 1 ? 'has' : 'have'} this valley.${elsewhere}${why.length ? caveat : unread}` };
    const where = r.withValley === n ? (n === 1 ? 'for this prefix' : n === 2 ? 'for both prefixes' : `for all ${n} prefixes`) : `for ${r.withValley} of ${n === 2 ? 'the two prefixes' : these}`;
    const which = r.same < r.routes ? `${nf.format(r.same)} of the ${routes(r.routes)}` : r.same === 1 ? 'The one route' : `All ${nf.format(r.same)} routes`;
    return { lead: 'Still there.', text: `${which} that the collectors of RIPE RIS hold now ${where} ${r.same === 1 ? 'has' : 'have'} this valley.${elsewhere}${unread}` };
  }

  // the prefixes read at one press, the shortest first: one request each
  const RECHECK_MAX = 24;
  function recheckPick(prefixes) {
    const len = (pf) => Number(String(pf).split('/')[1]);
    return [...new Set(prefixes)].sort((a, b) => len(a) - len(b) || (a < b ? -1 : a > b ? 1 : 0)).slice(0, RECHECK_MAX);
  }

  const api = { subscription, parseUpdate, URL, ageText, snapshotOrigins, lookingGlassOrigins, compare, withdrawn, lookingGlassPaths, recheckPlace, recheckWords, recheckPick, RECHECK_MAX };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // "Check again": the looking glass of RIPE RIS (RIPEstat, four prefixes at a time) and the ASPAs of now (/data/aspas.json),
  // asked when the button is pressed, and the place judged again; the result is written into `box`. opts: {ixp: Set of AS
  // numbers left out of the paths (only for a place of a build of before 1.120.0), open: true when `prefixes` may not be all the
  // prefixes of the place}.
  const LG = 'https://stat.ripe.net/data/looking-glass/data.json?resource=';
  const hhmm = (iso) => `${new Date(iso).toISOString().slice(11, 16)} UTC`;
  function node(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined) continue;
      // eslint-disable-next-line no-restricted-syntax -- the element builder: its keys come from the code that calls it
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
    }
    n.append(...kids);
    return n;
  }
  async function recheckInto(box, place, prefixes, opts = {}) {
    const used = recheckPick(prefixes);
    box.replaceChildren(node('p', { class: 'hint' }, node('span', { class: 'busy', text: 'Reading the looking glass of RIPE RIS' })));
    let aspas, made = '';
    try {
      const r = await fetch('/data/aspas.json', { cache: 'no-cache', headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      aspas = new Map((d.aspas || []).map((a) => [a.customer, new Set(a.providers)]));
      made = (d.metadata && d.metadata.generatedTime) || '';
    } catch { box.replaceChildren(node('p', { class: 'error', text: 'The ASPAs could not be read. Try again in a moment.' })); return; }
    const now = new Map(), queue = [...used];
    let failed = 0, read = '';
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let pf = queue.shift(); pf; pf = queue.shift()) {
        try {
          const r = await fetch(LG + encodeURIComponent(pf), { headers: { Accept: 'application/json' } });
          const d = r.ok ? await r.json() : null;
          if (!d || d.status !== 'ok') throw new Error('no answer');
          now.set(pf, lookingGlassPaths(d.data, pf));
          read = read || d.data.latest_time || '';
        } catch { failed++; }
      }
    }));
    const res = recheckPlace(place, now, aspas, root.AspaVerify.verify, opts.ixp || new Set());
    const notAsked = new Set(prefixes).size - used.length;
    const w = recheckWords(res, failed, notAsked, Boolean(opts.open));
    const cls = res.state === 'still' ? 'v-invalid' : res.state === 'gone' && !failed && !notAsked && !opts.open ? 'v-valid' : 'v-unknown';
    const kids = [node('p', { class: `verdict ${cls}` }, node('strong', { class: 'plain-lead', text: w.lead }), ' ', w.text)];
    const left = res.rows.filter((r) => r.same).sort((a, b) => b.same - a.same);
    if (left.length) {
      kids.push(node('section', { class: 'table-wrap card', tabindex: '0', 'aria-label': 'The prefixes whose routes still have this valley' }, node('table', { class: 'checks live' },
        node('caption', { class: 'sr-only', text: 'For each prefix whose routes still have this valley: the routes that the collectors of RIPE RIS hold now, and how many of them have it' }),
        node('thead', {}, node('tr', {}, ...['Prefix', 'Routes now', 'With this valley'].map((t, i) => node('th', { scope: 'col', class: i ? 'num' : undefined, text: t })))),
        node('tbody', {}, ...left.slice(0, 8).map((r) => node('tr', {}, node('td', { class: 'mono', text: r.prefix }), node('td', { class: 'num', text: nf.format(r.routes) }), node('td', { class: 'num', text: nf.format(r.same) })))))));
      if (left.length > 8) kids.push(node('p', { class: 'hint', text: `And ${left.length - 8} more prefixes.` }));
    }
    const notes = [];
    if (read) notes.push(`The looking glass of RIPE RIS (RIPEstat), read at ${hhmm(read.endsWith('Z') ? read : `${read}Z`)}${made ? `, with the ASPAs of ${hhmm(made)}` : ''}.`);
    if (prefixes.length > used.length) notes.push(`Only the ${used.length} shortest of ${new Set(prefixes).size} prefixes were read.`);
    notes.push('It follows the routers within a few minutes: give a change some minutes before you check. The collectors of RouteViews are not in it.');
    kids.push(node('p', { class: 'hint', text: notes.join(' ') }));
    box.replaceChildren(...kids);
  }

  // handlers: {announcement(a), status(text, state)}; returns {stop()}
  function watch(asn, mode, handlers) {
    const ws = new WebSocket(URL);
    let closed = false;
    ws.onopen = () => { handlers.status('Connected: waiting for updates…', 'open'); ws.send(JSON.stringify(subscription(asn, mode))); };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'ris_error') { handlers.status(`RIS Live said: ${(m.data && m.data.message) || 'an error'}`, 'error'); return; }
      if (m.type === 'ris_message') for (const a of parseUpdate(m.data)) handlers.announcement(a);
    };
    ws.onerror = () => handlers.status('Could not reach RIS Live.', 'error');
    ws.onclose = () => { if (!closed) handlers.status('The connection was closed.', 'closed'); };
    return { stop() { closed = true; ws.close(); handlers.status('Stopped.', 'closed'); } };
  }

  root.AspaLive = Object.assign(api, { watch, recheckInto });
})(typeof self !== 'undefined' ? self : this);
