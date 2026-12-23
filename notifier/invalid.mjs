// Alerts on invalid announcements, for the subscriptions that asked for a threshold: scripts/watch-invalid.mjs writes, every ten minutes,
// invalid-last.json with what the RIPE RIS collectors showed in that run, by origin; a subscription to an AS with a threshold is told when that
// AS was the origin of at least that many announcements that the ASPAs prove invalid, and not again for six hours.
export const COOLDOWN = 6 * 3600;
export const MIN_THRESHOLD = 5, MAX_THRESHOLD = 100000;

// doc: invalid-last.json; subs: the active subscriptions; alerts: {subscription id: seconds of the last alert}; now: seconds.
// Returns the alerts to send ({sub, asn, invalid, announcements, prefixes, breaks, from, to}) and the new `alerts`.
export function dueInvalid(doc, subs, alerts, now) {
  const next = {};
  for (const [id, t] of Object.entries(alerts || {})) if (now - t < 2 * COOLDOWN) next[id] = t;
  const events = [];
  if (!doc || typeof doc.origins !== 'object' || !doc.generated) return { events, alerts: next };
  for (const sub of subs) {
    if (!(sub.invalid_min >= MIN_THRESHOLD)) continue;
    const o = doc.origins[sub.asn];
    if (!o || o.invalid < sub.invalid_min) continue;
    if (next[sub.id] !== undefined && now - next[sub.id] < COOLDOWN) continue;
    next[sub.id] = now;
    events.push({ sub, asn: sub.asn, invalid: o.invalid, announcements: o.announcements, prefixes: o.prefixes || [], breaks: Array.isArray(o.breaks) ? o.breaks : [], from: doc.from, to: doc.to });
  }
  return { events, alerts: next };
}

export function describeInvalid(e) {
  const share = e.announcements ? ` (${Math.round((1000 * e.invalid) / e.announcements) / 10}% of its ${e.announcements})` : '';
  const top = e.prefixes.slice(0, 3).map((p) => `${p.prefix} (${p.invalid})`).join(', ');
  return `${e.asn} was the origin of ${e.invalid} announcements that the ASPAs prove invalid${share}, seen by the RIPE RIS collectors between ${e.from} and ${e.to}.${top ? ` The prefixes with most: ${top}.` : ''} Invalid means a valley in the AS path: a route leak, a forged path, or an ASPA that misses a provider.`;
}

const SHOWN = 6;                                                   // the providers of an ASPA that a sentence names
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const lists = (h) => {
  const p = h.providers.filter((x) => x !== 'AS0');
  if (!p.length) return 'lists no provider';
  return `lists ${list(p.length > SHOWN ? [...p.slice(0, SHOWN), `${p.length - SHOWN} more`] : p)}, not ${h.next}`;
};

// The body of the mail: the line above, then the hops that the ASPAs exclude, the path seen most and what the subscriber can look at.
// A file with no hops (an origin that is not among the busiest, or a watcher of before) gives the line alone.
export function explainInvalid(e, site) {
  const out = [describeInvalid(e)];
  if (!e.breaks || !e.breaks.length) return out;
  out.push('', 'It counts announcements, not routes: a route that is withdrawn and announced again counts every time.', '',
    'WHY THEY ARE INVALID', '',
    'From its origin, a good path climbs from customer to provider, crosses at most one link between peers, and then only goes down. By the ASPAs, these paths stop climbing at the first hop below, and at the second one, further along, they are still not going down.');
  for (const b of e.breaks) {
    const [up, down] = b.hops;
    out.push('', `${b.invalid === e.invalid ? `All ${b.invalid}` : `${b.invalid} of the ${e.invalid}`}:`,
      `- ${up.customer} passed the route to ${up.next}: the ASPA of ${up.customer} ${lists(up)}.`,
      `- ${down.customer} received it from ${down.next}: the ASPA of ${down.customer} ${lists(down)}.`,
      `The path seen most (${b.path_invalid} announcement${b.path_invalid === 1 ? '' : 's'}; the origin is the last AS):`,
      `  ${b.path}`,
      `  ${site}/network.html#${new URLSearchParams({ path: b.path, from: 'down' })}`);
  }
  const rest = e.invalid - e.breaks.reduce((n, b) => n + b.invalid, 0);
  if (rest > 0) out.push('', `The other ${rest} break at other hops.`);
  // the hop of the subscriber's own ASPA is the only one that the subscriber can put right
  const own = [...new Set(e.breaks.filter((b) => b.hops[0].customer === e.asn).map((b) => b.hops[0].next))];
  out.push('', 'WHAT TO LOOK AT', '');
  if (own.length) {
    const many = own.length > 1;
    out.push(`Your ASPA does not list ${list(own)}. ${many ? 'If one of them' : 'If it'} is a provider of yours, or a route server that puts its own AS in the paths, add it. ${many ? 'For the ones that are peers' : 'If it is a peer'}, your ASPA is right as it is, and the cause is further along the path: a network that passed on a route that it should not have, or a provider missing in the other ASPA named above.`);
  } else out.push('None of these hops is about your ASPA. The cause is further along the path: a network that passed on a route that it should not have, or a provider missing in one of the ASPAs named above.');
  return out;
}
