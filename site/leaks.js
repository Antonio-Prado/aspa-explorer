'use strict';

// The "Valleys today" section of the Right now page: /api/v1/leaks.json, built once a day by
// scripts/build-leaks.mjs from the table dumps of collectors of RIPE RIS and RouteViews.
(function () {
  const $ = (id) => document.getElementById(id);
  const fmt = new Intl.NumberFormat('en-US');
  const CAIDA = { provider: 'a provider of the first', peer: 'a peer of the first', customer: 'a customer of the first', unknown: 'nothing' };

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      // eslint-disable-next-line no-restricted-syntax -- the element builder: its keys come from the code that calls it
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
    }
    for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
    return n;
  }
  const chip = (as) => el('a', { class: 'chip', href: `/as/${as}`, text: as });
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(a / b < 0.1 ? 2 : 1)}%` : '0%');


  // The daily totals (/api/v1/leaks-history.json): the places of valley through a peer or a customer and of gap, one point a day.
  const SVG = 'http://www.w3.org/2000/svg';
  // eslint-disable-next-line no-restricted-syntax -- the element builder: its keys come from the code that calls it
  const svg = (tag, attrs, ...kids) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); n.append(...kids); return n; };
  const SERIES = [{ key: 'leak', label: 'Via peer or customer', cls: 's1' }, { key: 'gap', label: 'Gaps in ASPAs', cls: 's2' }];
  // the label inside a sentence: only its first letter goes down ("gaps in ASPAs")
  const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  // "1 Sep": the months in three letters (the browser writes "Sept" in British English)
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayLabel = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
  // "13 Oct 2023": the history runs over years
  const dateLabel = (iso) => `${dayLabel(iso)} ${iso.slice(0, 4)}`;

  const DAY = 86400e3;

  // The chart of the history, with a time window: the days from `a` to `b` (numbers of the day, 0 is the first day of the
  // history), all of them at the start. The buttons and the two dates choose another window, and so does a drag of the pointer
  // over the chart, from the first day wanted to the last one; two clicks show every day again. With the pointer on the chart,
  // a box says the day and its numbers. The vertical axis is made for the days in the window, so that a stretch of small numbers
  // (the first years) can be read.
  function historyChart(box, rows) {
    const t0 = Date.parse(rows[0].date), n = Math.round((Date.parse(rows[rows.length - 1].date) - t0) / DAY) + 1;
    const dn = (iso) => Math.round((Date.parse(iso) - t0) / DAY);
    const iso = (i) => new Date(t0 + i * DAY).toISOString().slice(0, 10);
    const days = rows.map((r) => dn(r.date));
    let a = 0, b = n - 1;
    const from = $('leaks-history-from'), to = $('leaks-history-to');
    const buttons = [...document.querySelectorAll('#leaks-history-range [data-range]')];
    for (const f of [from, to]) if (f) { f.min = iso(0); f.max = iso(n - 1); }
    const press = (v) => buttons.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.range === v)));

    const show = () => {
      if (from) from.value = iso(a);
      if (to) to.value = iso(b);
      const inside = rows.filter((r, k) => days[k] >= a && days[k] <= b);
      const W = Math.max(280, box.clientWidth || 640), H = 200, m = { l: 62, r: 10, t: 10, b: 24 };
      const iw = W - m.l - m.r, ih = H - m.t - m.b;
      const max = Math.max(0, ...inside.flatMap((r) => SERIES.map((s) => r[s.key])));
      // the top of the axis: the smallest round number over the highest point whose quarter is round as well (12,000 and not
      // 20,000 for 10,824); under 40, a multiple of 4, so that the four steps are whole numbers
      const step = 10 ** Math.floor(Math.log10(Math.max(1, max)));
      const top = max <= 40 ? Math.max(4, 4 * Math.ceil(max / 4)) : [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 4.8, 6, 8, 10].map((k) => k * step).find((v) => v >= max);
      // the place of a day comes from its date, so that a day that is missing leaves its room and the years fall where they are
      const span = b - a;
      const x = (i) => m.l + (span ? (iw * (i - a)) / span : iw / 2);
      const y = (v) => m.t + ih - (ih * v) / top;
      const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Places of valley through a peer or a customer and of gap, one value a day, from ${dateLabel(iso(a))} to ${dateLabel(iso(b))}${inside.length ? `: ${SERIES.map((s) => `${lower(s.label)} ${fmt.format(inside[inside.length - 1][s.key])} on the last day`).join(', ')}` : ': no day in this window'}.` });
      g.append(svg('text', { class: 'axistitle', transform: `translate(13 ${m.t + ih / 2}) rotate(-90)`, 'text-anchor': 'middle' }, 'Places of valley'));
      for (let k = 0; k <= 4; k++) {
        const v = (top * k) / 4;
        g.append(svg('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }), svg('text', { class: 'tick', x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end' }, fmt.format(Math.round(v))));
      }
      g.append(svg('text', { class: 'tick', x: m.l, y: H - 6, 'text-anchor': 'start' }, dateLabel(iso(a))), svg('text', { class: 'tick', x: W - m.r, y: H - 6, 'text-anchor': 'end' }, dateLabel(iso(b))));
      // a line on 1 January of each year inside the window, with the year at its top (under the axis it would touch the dates
      // of the ends), or on the first of each month when the window is a year or less; a name is left out where the next
      // line or the end of the chart is too near for it
      const months = span <= 400;
      const lines = [];
      for (let t = new Date(Date.UTC(Number(iso(a).slice(0, 4)), months ? Number(iso(a).slice(5, 7)) : 12, 1)); ; t.setUTCMonth(t.getUTCMonth() + (months ? 1 : 12))) {
        const i = Math.round((t.getTime() - t0) / DAY);
        if (i > b) break;
        if (i > a) lines.push([i, months ? `${MONTHS[t.getUTCMonth()]}${t.getUTCMonth() ? '' : ` ${t.getUTCFullYear()}`}` : String(t.getUTCFullYear())]);
      }
      lines.forEach(([i, text], k) => {
        const at = x(i), next = k + 1 < lines.length ? x(lines[k + 1][0]) : W - m.r;
        g.append(svg('line', { class: 'grid', x1: at, x2: at, y1: m.t, y2: m.t + ih }));
        if (next - at > (text.length > 4 ? 64 : 40)) g.append(svg('text', { class: 'tick', x: at + 4, y: m.t + 12, 'text-anchor': 'start' }, text));
      });
      for (const s of SERIES) {
        if (inside.length > 1) g.append(svg('polyline', { class: `line ${s.cls}`, points: inside.map((r) => `${x(dn(r.date)).toFixed(1)},${y(r[s.key]).toFixed(1)}`).join(' ') }));
        else if (inside.length === 1) g.append(svg('circle', { cx: x(dn(inside[0].date)), cy: y(inside[0][s.key]), r: 3, fill: `var(--${s.cls})` }));
      }
      const cross = svg('line', { class: 'crossline', y1: m.t, y2: m.t + ih, visibility: 'hidden' });
      const marks = SERIES.map((s) => svg('circle', { class: `dot ${s.cls}`, r: 4, visibility: 'hidden' }));
      // the days that the pointer is dragged over, from the day it was pressed on: they become the time window when it is let go
      const band = svg('rect', { class: 'zoomband', y: m.t, height: ih, visibility: 'hidden' });
      g.append(band, cross, ...marks);
      const tip = el('div', { class: 'ctip wide', hidden: '' }, el('strong', {}),
        ...SERIES.map((s) => el('span', { class: 'crow' }, el('i', { class: `sw ${s.cls}`, 'aria-hidden': 'true' }), el('span', {}))), el('span', {}));
      box.replaceChildren(g, tip);
      const title = tip.firstChild, rowsOf = SERIES.map((_, k) => tip.children[k + 1].lastChild), more = tip.lastChild;
      const hide = () => { tip.hidden = true; for (const z of [cross, ...marks]) z.setAttribute('visibility', 'hidden'); };
      const place = (cx, cy) => {
        const r = g.getBoundingClientRect(), left = (cx / W) * r.width, tw = tip.offsetWidth;
        tip.style.left = `${Math.max(0, Math.min(r.width - tw, left + 12 + tw > r.width ? left - 12 - tw : left + 12))}px`;
        tip.style.top = `${Math.max(0, Math.min(r.height - tip.offsetHeight, (cy / H) * r.height - tip.offsetHeight - 8))}px`;
      };
      // the day under the pointer, in the window
      const dayAt = (e) => {
        const r = g.getBoundingClientRect();
        if (!r.width) return -1;
        const px = ((e.clientX - r.left) / r.width) * W;
        return Math.max(a, Math.min(b, Math.round(a + (span ? ((px - m.l) / iw) * span : 0))));
      };
      // the day of the history nearest to the pointer: a day that is missing gives the one next to it
      const nearest = (i) => {
        let best = null;
        for (const r of inside) if (!best || Math.abs(dn(r.date) - i) < Math.abs(dn(best.date) - i)) best = r;
        return best;
      };
      const point = (e) => {
        const i = dayAt(e);
        if (i < 0) return -1;
        const r = nearest(i);
        if (!r) { hide(); return i; }
        const cx = x(dn(r.date));
        cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
        SERIES.forEach((s, k) => {
          marks[k].setAttribute('cx', cx); marks[k].setAttribute('cy', y(r[s.key])); marks[k].setAttribute('visibility', 'visible');
          rowsOf[k].textContent = `${fmt.format(r[s.key])} ${lower(s.label)}`;
        });
        title.textContent = dateLabel(r.date);
        const parts = [`${fmt.format(r.places)} places in all, ${fmt.format(r.unclear)} unclear`];
        if (typeof r.collectors === 'number') parts.push(`${r.collectors} collectors`);
        more.textContent = parts.join('; ');
        more.hidden = false;
        tip.hidden = false;
        place(cx, Math.min(...SERIES.map((s) => y(r[s.key]))));
        return i;
      };
      // A press and a drag over the days choose them as the time window (the same as the two dates). A drag that the browser
      // takes for itself (the page scrolled with a finger) is dropped.
      let drag = null;
      const over = (i) => {
        const lo = Math.min(drag.i, i), hi = Math.max(drag.i, i);
        band.setAttribute('x', x(lo)); band.setAttribute('width', Math.max(1, x(hi) - x(lo))); band.setAttribute('visibility', 'visible');
        for (const z of [cross, ...marks]) z.setAttribute('visibility', 'hidden');
        title.textContent = `${fmt.format(hi - lo + 1)} days`;
        rowsOf.forEach((z) => { z.parentNode.style.display = 'none'; });
        more.textContent = `${dateLabel(iso(lo))} to ${dateLabel(iso(hi))}: let go to look at these days`;
        tip.hidden = false;
        place(x(hi), m.t + 8);
      };
      const drop = () => { drag = null; band.setAttribute('visibility', 'hidden'); rowsOf.forEach((z) => { z.parentNode.style.display = ''; }); };
      box.onpointerdown = (e) => {
        if (e.button) return;                                       // the first button only
        const i = point(e);
        if (i < 0) return;
        drag = { i, x: e.clientX, moved: false };
        try { box.setPointerCapture(e.pointerId); } catch { /* a pointer that cannot be kept: the drag ends at the edge */ }
      };
      box.onpointermove = (e) => {
        if (!drag) { point(e); return; }
        const i = dayAt(e);
        if (i < 0) return;
        if (Math.abs(e.clientX - drag.x) > 4) drag.moved = true;
        if (drag.moved) over(i); else point(e);
      };
      box.onpointerup = (e) => {
        if (!drag) return;
        const from0 = drag.i, moved = drag.moved, i = dayAt(e);
        drop();
        if (moved && i >= 0 && i !== from0) { a = Math.min(from0, i); b = Math.max(from0, i); press(null); show(); return; }
        point(e);
      };
      box.onpointercancel = () => { drop(); hide(); };
      box.onpointerleave = () => { if (!drag) hide(); };
      // two clicks: every day again
      box.ondblclick = () => { if (a === 0 && b === n - 1) return; a = 0; b = n - 1; press('0'); show(); };
    };

    // the window: a button for the last days, or the two dates
    const last = n - 1;
    buttons.forEach((z) => z.addEventListener('click', () => {
      const k = Number(z.dataset.range);
      b = last; a = k ? Math.max(0, last - k + 1) : 0;
      press(z.dataset.range);
      show();
    }));
    const dated = () => {
      const i = (f, other) => (f && /^\d{4}-\d{2}-\d{2}$/.test(f.value) ? Math.max(0, Math.min(n - 1, dn(f.value))) : other);
      const p = i(from, a), q = i(to, b);
      a = Math.min(p, q); b = Math.max(p, q);
      press(null);
      show();
    };
    for (const f of [from, to]) if (f) f.addEventListener('change', dated);
    show();
    return show;
  }

  async function history() {
    const box = $('leaks-history');
    if (!box) return;
    let rows;
    try {
      const r = await fetch('/api/v1/leaks-history.json', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      rows = await r.json();
    } catch { box.replaceChildren(); $('leaks-history-note').textContent = 'The history of the valleys is not available.'; return; }
    if (!rows.length) return;
    $('leaks-history-note').textContent = rows.length < 2
      ? 'One point a day: the history starts on ' + dateLabel(rows[0].date) + ' and grows every day.'
      : `Places of valley, one point a day, ${fmt.format(rows.length)} days from ${dateLabel(rows[0].date)}. The places that CAIDA cannot classify (unclear) are not drawn. A change can come from the routes, from the ASPAs published that day or from the relationships dataset: when the one of a new month comes in, fewer places are unclear and the lines can step.${collectorsNote(rows)}${ixpNote(rows)}${softNote(rows)} Move the pointer over the chart for the numbers of a day; a drag from one day to another shows only those days, and so do the buttons and the two dates (two clicks: all of them again).`;
    const legend = $('leaks-history-legend');
    legend.replaceChildren(...SERIES.map((s) => el('li', {}, el('span', { class: `sw ${s.cls}`, 'aria-hidden': 'true' }), el('span', { class: 'lg', text: s.label }), ' ', el('span', { class: 'lv', text: fmt.format(rows[rows.length - 1][s.key]) }))));
    const range = $('leaks-history-range');
    if (range) range.style.display = rows.length < 2 ? 'none' : '';      // .histctl is a flex box: the hidden attribute would not hide it
    const redraw = historyChart(box, rows);
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(redraw, 150); });
    // drawn while its section was closed it took a width of its own: drawn again for the real one when the section is opened
    const more = $('leaks-more');
    if (more) more.addEventListener('toggle', () => { if (more.open) redraw(); });
  }

  // The collectors read are the ones with a table dump of 00:00 UTC that day, so their number changes (going back some did not
  // exist yet; one that stops writing table dumps is left out): for the note, the one change when there is one only, else the
  // first and the last day and the range.
  function collectorsNote(rows) {
    const known = rows.filter((r) => typeof r.collectors === 'number');
    const changes = known.filter((r, i) => i && r.collectors !== known[i - 1].collectors);
    if (!changes.length) return '';
    if (changes.length === 1) {
      const now = changes[0].collectors, before = known[known.indexOf(changes[0]) - 1].collectors;
      return ` From ${dateLabel(changes[0].date)} the days are read from ${now} collectors, ${before} before${now < before ? ' (a collector that stops writing table dumps is left out)' : ''}.`;
    }
    const n = known.map((r) => r.collectors), first = known[0], last = known[known.length - 1];
    return ` The days are read from the collectors that have a table dump of 00:00 UTC that day, so their number changes: ${first.collectors} on ${dateLabel(first.date)}, ${last.collectors} on ${dateLabel(last.date)}, between ${Math.min(...n)} and ${Math.max(...n)} in all.`;
  }

  // From 1.120.0 the paths keep the ASes of the exchange points, as a router sees them (the rows say "ixp": "kept"); the days built
  // before left out the ones of the list of CAIDA. The note says from which day, while both kinds of day are in the history.
  function ixpNote(rows) {
    const kept = rows.filter((r) => r.ixp === 'kept');
    if (!kept.length || kept.length === rows.length) return '';
    const first = rows.indexOf(kept[0]);
    if (rows.slice(first).every((r) => r.ixp === 'kept')) {
      return ` From ${dateLabel(kept[0].date)} the paths are read as a router reads them, with the AS of an exchange point in them when its route server puts it there; before that day the ASes of the exchange points were left out.`;
    }
    return ` ${fmt.format(kept.length)} of the days are read with the ASes of the exchange points in the paths, as a router reads them; the others leave them out.`;
  }

  // The days rebuilt from the dumps of 00:00 UTC say how many of their places depend on the state the ASPAs had at that time
  // (leak_soft, gap_soft: places with no route that is Invalid either way): a sentence for the note of the chart.
  function softNote(rows) {
    const past = rows.filter((r) => r.rule === 2);
    if (!past.length) return '';
    const soft = past.reduce((n, r) => n + (r.leak_soft || 0) + (r.gap_soft || 0), 0), all = past.reduce((n, r) => n + r.leak + r.gap, 0);
    return ` The ${past.length === 1 ? 'day' : `${fmt.format(past.length)} days`} read from the table dumps of 00:00 UTC ${past.length === 1 ? 'is' : 'are'} judged with the ASPAs known at that time, which for the days of the RIPE NCC archive are some 19 hours old: ${fmt.format(soft)} of ${past.length === 1 ? 'its' : 'their'} ${fmt.format(all)} places (${all ? ((100 * soft) / all).toFixed(1) : '0'}%) would not be there with the ASPAs of some hours later.`;
  }

  // 449,000,000 -> "449 M", 580,000 -> "580 k", 6,700,000,000 -> "6.7 billion"
  const short = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} billion` : n >= 1e6 ? `${fmt.format(Math.round(n / 1e6))} M` : n >= 1e3 ? `${fmt.format(Math.round(n / 1e3))} k` : fmt.format(n));
  const getJson = async (url) => { try { const r = await fetch(url, { headers: { Accept: 'application/json' } }); return r.ok ? await r.json() : null; } catch { return null; } };

  // The numbers of the project in two small lines under the title: the ASPAs, and the routes checked today.
  async function numbers(d) {
    const asBox = $('numbers'), routeBox = $('numbers-routes');
    if (!asBox || !routeBox) return;
    const [a, meta, hist] = await Promise.all([getJson('/api/v1/adoption.json'), getJson('/api/v1/meta.json'), getJson('/api/v1/leaks-history.json')]);
    const t = d.total;
    const first = [];
    if (a && a.seen) first.push(`${fmt.format(a.aspa)} of ${fmt.format(a.seen)} networks have an ASPA (${a.pct}%)`);
    if (meta && meta.events) first.push(`${fmt.format(meta.events)} changes to ASPAs recorded since 12 Oct 2023`);
    asBox.textContent = first.length ? `In numbers: ${first.join(' · ')}.` : '';
    const second = [`${short(t.routes)} routes checked today, from ${d.collectors.length} collectors${t.feeders ? ` and ${fmt.format(t.feeders)} feeder networks` : ''}`,
      `${pct(t.valid, t.routes)} valid, ${pct(t.unknown, t.routes)} unknown, ${pct(t.invalid, t.routes)} invalid`, `${fmt.format(d.places)} places of valley`];
    if (Array.isArray(hist) && hist.length > 1) second.push(`${short(hist.reduce((s, r) => s + r.routes, 0))} routes checked in ${hist.length} days`);
    routeBox.textContent = `${second.join(' · ')}.`;
  }


  // ---- the collectors compared, and RIS against RouteViews on the same places
  const pct1 = (a, b) => (b ? `${((100 * a) / b).toFixed(a / b < 0.1 ? 2 : 1)}%` : '0%');
  const METRICS = {
    places: { label: 'Places of valley seen', value: (c) => c.places, fmt: (v) => fmt.format(v) },
    only: { label: 'Places that only this collector sees', value: (c) => c.only, fmt: (v) => fmt.format(v) },
    invalid: { label: 'Invalid routes, as a share of its routes', value: (c) => (c.routes ? (100 * c.invalid) / c.routes : 0), fmt: (v) => `${v.toFixed(v < 1 ? 3 : 2)}%` },
    feeders: { label: 'Feeder networks', value: (c) => c.feeders, fmt: (v) => fmt.format(v) },
    routes: { label: 'Routes read', value: (c) => c.routes, fmt: (v) => short(v) },
  };
  const swatch = (cls, label, value) => el('li', {}, el('span', { class: `sw ${cls}`, 'aria-hidden': 'true' }), el('span', { class: 'lg', text: label }), value === undefined ? null : ' ', value === undefined ? null : el('span', { class: 'lv', text: value }));

  // One horizontal bar for each row {label, value, text, cls, tip}; the table for screen readers has the same numbers.
  function barsChart(box, rows, caption) {
    const W = Math.max(300, box.clientWidth || 640), L = Math.min(150, W * 0.45), R = 84, rh = 22, H = rows.length * rh + 6;
    const max = Math.max(...rows.map((r) => r.value), 1e-9), iw = W - L - R;
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bars-svg', 'aria-hidden': 'true' });
    rows.forEach((r, i) => {
      const y = 3 + i * rh, w = Math.max(r.value > 0 ? 2 : 0, (iw * r.value) / max);
      g.append(svg('text', { class: 'tick', x: L - 6, y: y + 14, 'text-anchor': 'end' }, r.label),
        svg('rect', { class: r.cls, x: L, y, width: w.toFixed(1), height: rh - 6, rx: 2 }, svg('title', {}, r.tip || `${r.label}: ${r.text}`)),
        svg('text', { class: 'tick', x: L + w + 6, y: y + 14 }, r.text));
    });
    const table = el('div', { class: 'sr-only' }, el('table', {}, el('caption', { text: caption }),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Collector' }), el('th', { scope: 'col', text: 'Value' }))),
      el('tbody', {}, ...rows.map((r) => el('tr', {}, el('th', { scope: 'row', text: r.label }), el('td', { text: r.text }))))));
    box.replaceChildren(g, table);
  }

  function drawCollectors(d) {
    const key = $('coll-metric').value, mt = METRICS[key];
    const rows = d.collectors.map((c) => ({ label: c.collector, value: mt.value(c), text: mt.fmt(mt.value(c)), cls: c.source === 'RIS' ? 's1' : 's2', tip: `${c.collector} (${c.source}): ${mt.fmt(mt.value(c))}` }))
      .sort((a, b) => b.value - a.value);
    barsChart($('coll-chart'), rows, `${mt.label}, for each collector`);
  }

  function collectors(d) {
    const sub = $('coll-sub');
    if (!sub) return;
    if (!d.collectors.every((c) => typeof c.places === 'number')) {
      sub.textContent = 'The figures of each collector come with the next daily build.';
      $('coll-metric').closest('.histctl').hidden = true;
      return;
    }
    const ris = d.collectors.filter((c) => c.source === 'RIS'), rv = d.collectors.filter((c) => c.source !== 'RIS');
    sub.textContent = `The ${ris.length} collectors of RIPE RIS and the ${rv.length} of RouteViews, each with the routes it reads, the places of valley it sees and the places that no other collector sees. A collector that sees many places alone has peers that the others do not have.`;
    $('coll-legend').replaceChildren(swatch('s1', 'RIPE RIS'), swatch('s2', 'RouteViews'));
    $('coll-metric').addEventListener('change', () => drawCollectors(d));
    drawCollectors(d);
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => drawCollectors(d), 150); });
  }

  // 100% stacked bars: the places seen by RIS alone, by both projects and by RouteViews alone
  function drawCompare(rows) {
    const box = $('cmp-chart');
    const W = Math.max(300, box.clientWidth || 640), L = Math.min(190, W * 0.45), R = 8, rh = 26, H = rows.length * rh + 6, iw = W - L - R;
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bars-svg', 'aria-hidden': 'true' });
    rows.forEach((r, i) => {
      const y = 3 + i * rh, total = r.ris + r.both + r.rv;
      g.append(svg('text', { class: 'tick', x: L - 6, y: y + 15, 'text-anchor': 'end' }, `${r.label} (${fmt.format(total)})`));
      let x = L;
      for (const [cls, n, name] of [['s1', r.ris, 'RIS only'], ['s3', r.both, 'both'], ['s2', r.rv, 'RouteViews only']]) {
        const w = total ? (iw * n) / total : 0;
        if (!w) continue;
        g.append(svg('rect', { class: cls, x: x.toFixed(1), y, width: w.toFixed(1), height: rh - 6 }, svg('title', {}, `${r.label}, ${name}: ${fmt.format(n)} (${pct1(n, total)})`)));
        x += w;
      }
    });
    // the shares are in the tooltips of the segments only: the table, under the chart, gives the numbers to everybody
    const table = el('details', { class: 'tableview' }, el('summary', { text: 'Show as a table' }), el('div', { class: 'table-wrap', tabindex: '0', 'aria-label': 'Places of valley by project' }, el('table', {}, el('caption', { class: 'sr-only', text: 'Places of valley seen by RIPE RIS only, by both projects and by RouteViews only' }),
      el('thead', {}, el('tr', {}, ...['Places', 'RIS only', 'Both', 'RouteViews only'].map((h) => el('th', { scope: 'col', text: h })))),
      el('tbody', {}, ...rows.map((r) => el('tr', {}, el('th', { scope: 'row', text: r.label }), el('td', { text: fmt.format(r.ris) }), el('td', { text: fmt.format(r.both) }), el('td', { text: fmt.format(r.rv) })))))));
    box.replaceChildren(g, table);
  }

  function compare(d) {
    const sub = $('cmp-sub');
    if (!sub) return;
    const c = d.comparison;
    if (!c) { sub.textContent = 'The comparison comes with the next daily build.'; return; }
    const all = c.all, tot = all.ris + all.both + all.rv;
    const rows = [
      { label: 'All places', ...all }, { label: 'Via peer or customer', ...all.kinds.leak }, { label: 'Gaps in ASPAs', ...all.kinds.gap },
      { label: '3+ feeders', ...c.strong },
    ];
    sub.textContent = `The same places of valley, told apart by who sees them: ${fmt.format(all.both)} of ${fmt.format(tot)} (${pct1(all.both, tot)}) are seen by both RIPE RIS and RouteViews, ${fmt.format(all.ris)} (${pct1(all.ris, tot)}) only by RIS and ${fmt.format(all.rv)} (${pct1(all.rv, tot)}) only by RouteViews.`;
    $('cmp-legend').replaceChildren(swatch('s1', 'RIS only'), swatch('s3', 'both'), swatch('s2', 'RouteViews only'));
    drawCompare(rows);
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => drawCompare(rows), 150); });
    const s = c.strong, st = s.ris + s.both + s.rv;
    const f = c.feeders;
    $('cmp-note').textContent = `Of the places seen by at least ${d.min_feeders || 3} feeders, ${pct1(s.both, st)} are seen by both projects. ${f ? `RIS has ${fmt.format(f.ris)} feeder networks, RouteViews ${fmt.format(f.rv)}, and ${fmt.format(f.both)} feed both.` : ''} A place that only one project sees is not wrong: it can come from a peer that the other has not, or from a leak that lasts a few hours, since the tables are taken at different times.`;
  }

  // The paths are judged as they are, the ASes of the exchange points in them, as the daily build does from 1.120.0 (its documents say
  // "ixp": "kept"). A document built before left them out: for one of those, the same ASes are left out when a place is checked again,
  // so that the place is the one it found. Asked once.
  let ixpAsked = null;
  const ixpOnce = () => (ixpAsked ||= getJson('/api/v1/adoption.json').then((a) => new Set((a && a.ixp) || [])));
  let kept = true;

  // One place of valley through a peer or a customer. "check again" (site/live.js) asks the looking glass of RIPE RIS for the
  // prefixes that the daily build kept for the place (`prefixes`, only routes of RIS); a place that only RouteViews saw has none,
  // and a document made before the prefixes were kept has no list at all.
  function leakRow(g) {
    const last = el('td', {}, el('a', { href: `/network.html#path=${encodeURIComponent([...g.example].reverse().map((a) => a.slice(2)).join(' '))}&from=down`, text: 'open the path' }));
    const row = el('tr', {},
      el('td', {}, chip(g.from), ' ', chip(g.to)),
      el('td', {}, ...g.between.flatMap((a, i) => (i ? [' ', chip(a)] : [chip(a)]))),
      el('td', { text: CAIDA[g.caida] }),
      el('td', { class: 'num', text: fmt.format(g.routes) }), el('td', { class: 'num', text: fmt.format(g.feeders) }), el('td', { class: 'num', text: fmt.format(g.origins) }),
      last);
    if (!Array.isArray(g.prefixes) || typeof AspaLive === 'undefined') return row;
    if (!g.prefixes.length) { last.append(' · ', el('span', { class: 'muted', text: 'seen by RouteViews only', title: 'Check again reads the looking glass of RIPE RIS, which does not hold the routes of RouteViews' })); return row; }
    const again = el('button', { type: 'button', class: 'linkish', text: 'check again', 'aria-expanded': 'false', title: 'Reads the routes of now from the looking glass of RIPE RIS (RIPEstat)' });
    last.append(' · ', again);
    let fresh = null;
    const body = el('div', { 'aria-live': 'polite' });
    again.addEventListener('click', async () => {
      if (!fresh) { fresh = el('tr', { class: 'detailrow' }, el('td', { colspan: '7' }, body)); row.after(fresh); again.setAttribute('aria-expanded', 'true'); }
      again.disabled = true;
      // the daily build keeps at most eight prefixes for a place (PLACE_PREFIXES): a full list may not be all of them
      try { await AspaLive.recheckInto(body, { from: g.from, to: g.to, first: g.between[0] }, g.prefixes, { ixp: kept ? new Set() : await ixpOnce(), open: g.prefixes.length >= 8 }); } finally { again.disabled = false; }
    });
    return row;
  }

  async function main() {
    if (!$('leaks-sub')) return;
    let d;
    try {
      const r = await fetch('/api/v1/leaks.json', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      d = await r.json();
    } catch (err) {
      $('leaks-sub').textContent = `The valleys are not available (${err.message}). They are rebuilt once a day.`;
      return;
    }
    kept = d.ixp === 'kept';
    numbers(d);
    collectors(d);
    compare(d);
    const t = d.total;
    const when = d.collectors.map((c) => c.built).sort()[0];
    // a collector whose newest table dump is more than a day old is not read: the document names it
    const stale = (Array.isArray(d.stale) ? d.stale : []).filter((s) => s && typeof s.collector === 'string');
    const staleNote = stale.length ? ` Left out, because ${stale.length === 1 ? 'its' : 'their'} newest table dump is more than a day old: ${stale.map((s) => `${s.collector} (${s.dump ? new Date(s.dump).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }) : 'none in two months'})`).join(', ')}.` : '';
    $('leaks-sub').textContent = `Every route of ${d.collectors.length} collectors, ${d.collectors.filter((c) => /^rrc/.test(c.collector)).length} of RIPE RIS and ${d.collectors.filter((c) => !/^rrc/.test(c.collector)).length} of RouteViews (${fmt.format(t.routes)} routes in the latest table dumps of the collectors, downloaded from ${new Date(when).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })} UTC) checked with the downstream ASPA verification. A valley is a route that came down from a provider or a peer and went up again.${staleNote}`;
    const tile = (label, value, note, cls) => el('div', { class: 'tile card ' + (cls || '') }, el('div', { class: 'label', text: label }), el('div', { class: 'value', text: value }), el('div', { class: 'note', text: note }));
    $('leaks-tiles').replaceChildren(
      tile('Invalid routes', fmt.format(t.invalid), `${pct(t.invalid, t.routes)} of the routes`, 'v-invalid'),
      tile('Places of valley', fmt.format(d.places), 'distinct places'),
      tile('Via peer or customer', fmt.format(d.kinds.leak), 'places'),
      tile('Gaps in ASPAs', fmt.format(d.kinds.gap), 'places'),
      tile('Unknown', pct(t.unknown, t.routes), 'of the routes, no ASPA to say', 'v-unknown'));

    const leaks = d.groups.filter((g) => g.kind === 'leak').slice(0, 15);
    $('leak-rows').replaceChildren(...(leaks.length ? leaks.map(leakRow) : [el('tr', {}, el('td', { colspan: '7', text: 'None.' }))]));

    $('gap-rows').replaceChildren(...(d.gaps.length ? d.gaps.slice(0, 15).map((g) => el('tr', {},
      el('td', {}, chip(g.customer)), el('td', {}, chip(g.missing)),
      el('td', { class: 'num', text: fmt.format(g.places) }), el('td', { class: 'num', text: fmt.format(g.routes) }), el('td', { class: 'num', text: fmt.format(g.feeders) }))) : [el('tr', {}, el('td', { colspan: '5', text: 'None.' }))]));

    $('leaks-note').textContent = `${fmt.format(d.kinds.unclear)} more places have no relation in ${d.relationships || 'the relationships dataset'} and are not listed. The tables show the places seen by most feeders first. The relation is inferred from observed routes, so it can be out of date; a place is a candidate, not a verdict, and the ASPAs prove a valley only where they are published (${pct(t.unknown, t.routes)} of the routes are Unknown, because an AS that matters on their path has none). A leak seen by one feeder only can be a leak at the feeder itself.`;
  }
  main();
  history();
})();
