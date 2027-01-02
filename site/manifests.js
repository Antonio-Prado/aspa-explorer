'use strict';

// The "Manifests" section of the Right now page: /api/v1/manifests.json, built every hour next to the validator by
// scripts/build-manifests.mjs from the manifests that Routinator keeps: for how long each is valid, and how it is signed again.
// The text on the security of it is in the page; here are the numbers that it quotes, and without them it still reads.
(function () {
  const $ = (id) => document.getElementById(id);
  const fmt = new Intl.NumberFormat('en-US');
  // A CA signs again every few hours or days, each registry with its own rhythm, and some of their manifests more often than others: what
  // was seen says how often only when it is about as much as the group has
  const known = (g) => g.manifests > 0 && g.reissued.seen >= 0.8 * g.manifests;
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      // eslint-disable-next-line no-restricted-syntax -- the element builder: its keys come from the code that calls it
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
    }
    for (const c of kids) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
    return n;
  }
  const when = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC' : 'unknown');
  const some = (n, one, many) => `${fmt.format(n)} ${n === 1 ? one : many}`;
  // hours in words: up to three days in hours, then in days
  const span = (h) => {
    if (h === null || h === undefined) return '–';
    if (h < 1) return 'less than an hour';
    if (h <= 72.5) return some(Math.round(h), 'hour', 'hours');
    const d = Math.round(h / 24 * 10) / 10;
    return some(d >= 10 ? Math.round(d) : d, 'day', 'days');
  };
  const pct = (a, b) => { const p = a / b * 100; return `${p > 99 && a < b ? 'over 99' : p < 1 && a ? 'under 1' : Math.round(p)}%`; };
  const sub = (text) => el('span', { class: 'hint block', text });

  function row(g) {
    const v = g.valid_hours, r = g.reissued, enough = known(g);
    const wide = span(v.p5) !== span(v.p95);
    return el('tr', {},
      el('th', { scope: 'row' }, g.name, g.id === 'delegated' || g.id === 'national' ? sub(`on ${some(g.hosts, 'server', 'servers')}`) : null),
      el('td', { class: 'num', text: fmt.format(g.manifests) }),
      el('td', { class: 'num', text: fmt.format(g.aspas) }),
      el('td', {}, span(v.median), wide ? sub(`most from ${span(v.p5)} to ${span(v.p95)}`) : null),
      el('td', {}, enough ? span(r.every_hours) : 'still measuring'),
      el('td', {}, enough ? span(r.left_hours.median) : '–', enough && r.left_hours.p5 !== null && r.left_hours.p5 !== r.left_hours.median ? sub(`1 in 20 with ${r.left_hours.p5 < 1 ? 'less than an hour' : `${span(r.left_hours.p5)} or less`}`) : null));
  }

  // the ASPAs that would be left after some hours without a new manifest, for a group or for all of them
  const left = (name, g, last) => el('tr', {},
    el('th', { scope: 'row' }, name),
    el('td', { class: 'num', text: fmt.format(g.aspas) }),
    ...last.map((h) => el('td', { class: 'num', text: pct(g.nothing_new.find((x) => x.after_hours === h).aspas, g.aspas) })));

  function show(d) {
    const t = d.total, c = d.counts, re = t.reissued, old = Date.now() - Date.parse(d.generated) > 6 * 3600e3;
    $('mft-sub').textContent = `The manifests that the Routinator of this site holds, read ${when(d.generated)}${old ? ' (this is hours ago: the numbers are late)' : ''}. They list ${fmt.format(t.aspas)} ASPAs and ${fmt.format(t.roas)} ROAs.`;
    const without = c ? c.missing + c.invalid + c.stale + c.premature : null;
    const tile = (label, value, note) => el('div', { class: 'tile card' }, el('div', { class: 'label', text: label }), el('div', { class: 'value', text: value }), el('div', { class: 'note', text: note }));
    $('mft-tiles').replaceChildren(
      tile('Manifests', fmt.format(t.manifests), `one for each CA, on ${some(t.hosts, 'server', 'servers')}`),
      ...(c ? [tile('CAs without a valid one', fmt.format(without), 'at the last run: nothing under them counts')] : []),
      tile('Valid for, typically', span(t.valid_hours.median), `most from ${span(t.valid_hours.p5)} to ${span(t.valid_hours.p95)}`),
      tile('Signed again', re.seen ? fmt.format(re.seen) : '–', re.seen ? `times since ${when(d.reissues_since)}` : 'the count has just begun'));
    $('mft-rows').replaceChildren(...d.groups.filter((g) => g.manifests).map(row));

    if (t.nothing_new && t.aspas) {
      const last = t.nothing_new.map((x) => x.after_hours);
      $('mft-last-head').append(...last.map((h) => el('th', { scope: 'col', class: 'num' }, 'After', el('br'), h <= 24 ? some(h, 'hour', 'hours') : some(h / 24, 'day', 'days'))));
      $('mft-last-rows').replaceChildren(...d.groups.filter((g) => g.aspas).map((g) => left(g.name, g, last)), left('All of them', t, last));
      $('mft-last').hidden = false;
    }

    const long = d.bands.filter((b) => b.up_to_hours === null || b.up_to_hours > 72).reduce((s, b) => s + b.aspas, 0);
    if (t.aspas) $('mft-long').textContent = ` Today ${fmt.format(long)} of the ${fmt.format(t.aspas)} ASPAs (${pct(long, t.aspas)}) are in manifests that are valid for more than three days.`;
    if (known(t)) {
      $('mft-same').textContent = ` Of the ${fmt.format(re.seen)} times that we saw a manifest signed again, ${pct(re.same_objects, re.seen)} had the same objects as before.`;
      const least = d.groups.filter(known).sort((a, b) => a.reissued.left_hours.median - b.reissued.left_hours.median);
      if (least.length > 1) $('mft-left').textContent = ` In the table it goes from ${span(least[0].reissued.left_hours.median)} to ${span(least[least.length - 1].reissued.left_hours.median)}.`;
    }
    const ta = d.trust_anchors.map((x) => x.valid_days).filter(Number.isFinite);
    if (ta.length) $('mft-ta').textContent = ` (today from ${Math.min(...ta)} to ${fmt.format(Math.max(...ta))} days)`;
  }

  async function main() {
    if (!$('mft-sub')) return;
    try {
      const r = await fetch('/api/v1/manifests.json', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      show(await r.json());
    } catch (err) {
      $('mft-sub').textContent = `The numbers are not available (${err.message}). They are rebuilt every hour.`;
      $('mft-table').hidden = true;
    }
  }
  main();
})();
