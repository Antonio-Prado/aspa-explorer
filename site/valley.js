'use strict';

// Why a path is a valley: a reading of the evidence, never a verdict. Pure functions (tried without a browser in scripts/test-valley.mjs).
//
// The ASPA verification calls a path a valley when the up-ramp (from the origin) and the down-ramp (from the neighbour) do not meet. Each ramp
// stops at a hop that an ASPA says is not customer to provider: the *breakers* below, each one a customer X and the AS Y that its ASPA does not
// list as a provider. A valley can come from a leak, from a forged path, or from an ASPA that misses a real provider; this module looks at what
// else says that Y is a provider of X (the IRR object of X, the IRR object of Y, CAIDA, the paths that RIPEstat sees) and at what says the opposite,
// and tries the ASPA with Y added to see whether the path would stop being a valley.
(function (root) {
  const irrLib = typeof module !== 'undefined' && module.exports ? require('./irr.js') : root.AspaIrr;
  const verifyLib = typeof module !== 'undefined' && module.exports ? require('./verify.js') : root.AspaVerify;
  const num = (as) => Number(String(as).slice(2));

  // The hops of a valley that the ASPAs refuse: [{side: 'up'|'down', customer, provider}] (AS numbers as "AS123"), from a verify() result.
  function breakers(v) {
    const p = v.path, N = v.N, out = [];
    if (v.maxUp < N) out.push({ side: 'up', customer: p[v.maxUp - 1], provider: p[v.maxUp] });
    if (v.maxDown < N && N - v.maxDown - 1 >= 0) out.push({ side: 'down', customer: p[N - v.maxDown], provider: p[N - v.maxDown - 1] });
    return out;
  }

  // The neighbour that RIPEstat sees most often right before `n` in the paths (asn-neighbours, type "left"), with its share, or null if it is not the first
  // or has less than a quarter of them. It says how the AS is reached, not what it has paid for.
  function dominantUpstream(neighbours, y) {
    const left = (neighbours || []).filter((x) => x.type === 'left').sort((a, b) => b.power - a.power);
    const total = left.reduce((s, x) => s + x.power, 0);
    if (!left.length || !total || left[0].asn !== y || left[0].power < total * 0.25) return null;
    return { power: left[0].power, share: left[0].power / total };
  }

  // ctx: {irr: Map(number -> roles | null), caida: providers object or null, observed: Map(number -> neighbours list)}
  // An IRR number that is not in the map was not asked (or the question failed); null means that the registry holds no policy for it.
  function evidenceFor(b, ctx) {
    const X = num(b.customer), Y = num(b.provider);
    const forIt = [], against = [];
    const rx = ctx.irr.get(X), ry = ctx.irr.get(Y);
    if (rx) {
      const s = irrLib.say(rx, Y);
      if (rx.transit.includes(Y)) forIt.push({ w: 3, src: 'IRR', text: `the IRR object of ${b.customer} declares ${b.provider} as a transit provider` });
      else if (rx.candidate.includes(Y)) forIt.push({ w: 1, src: 'IRR', text: `the IRR object of ${b.customer} accepts ANY from ${b.provider} (it does not say what it is)` });
      else if (s) against.push({ src: 'IRR', text: `the IRR object of ${b.customer} describes ${b.provider} as ${s}` });
    }
    if (ry) {
      if (ry.customer.includes(X)) forIt.push({ w: 2, src: 'IRR', text: `the IRR object of ${b.provider} announces ANY to ${b.customer}, as it does to its customers` });
      else if (ry.transit.includes(X)) against.push({ src: 'IRR', text: `the IRR object of ${b.provider} declares ${b.customer} as its transit provider, the other way round` });
    }
    if (ctx.caida) {
      if ((ctx.caida[X] || []).includes(Y)) forIt.push({ w: 1, src: 'CAIDA', text: `CAIDA infers ${b.provider} as a provider of ${b.customer}` });
      else if ((ctx.caida[Y] || []).includes(X)) against.push({ src: 'CAIDA', text: `CAIDA infers ${b.customer} as a provider of ${b.provider}, the other way round` });
    }
    const obs = ctx.observed && ctx.observed.get(X) ? dominantUpstream(ctx.observed.get(X), Y) : null;
    if (obs) forIt.push({ w: 1, src: 'RIPEstat', text: `RIPEstat sees ${b.provider} right before ${b.customer} in ${Math.round(obs.share * 100)}% of the paths that go through ${b.customer}, more than any other neighbour` });
    const score = forIt.reduce((s, e) => s + e.w, 0);
    const strong = forIt.some((e) => e.w === 3);
    let kind = strong || score >= 3 ? 'gap' : score >= 1 ? 'maybe' : 'none';
    if (kind === 'gap' && !strong && against.length) kind = 'maybe';
    return { ...b, forIt, against, score, kind };
  }

  // The path with `provider` added to the ASPA of `customer`: what the verification would say.
  function whatIf(aspas, v, b) {
    const m = new Map([...aspas].map(([k, s]) => [k, new Set(s)]));
    if (!m.has(b.customer)) return null;
    m.get(b.customer).add(b.provider);
    return verifyLib.verify(m, v.path, 'down').result;
  }

  // The ASes of an Invalid downstream path that are in neither ramp, and the two ASes that close them in: `left`, the last of the
  // up-ramp, whose ASPA says that the first of them is not its provider, and `right`, the last of the down-ramp, whose ASPA says
  // the same of the last of them. zero: that AS declares no provider (AS0), so its ASPA cannot be missing one; ifLeft, ifRight: what
  // the downstream check would say with the AS in the ASPA of that side (null when the side declares no provider).
  // null when the two ramps meet. v: a verify() result of the path, in any direction.
  function squeeze(v, aspas) {
    const p = v.path, N = v.N;
    if (N < 3 || v.maxUp + v.maxDown >= N) return null;
    const between = p.slice(v.maxUp, N - v.maxDown);
    const left = p[v.maxUp - 1], right = p[N - v.maxDown];
    const leftZero = verifyLib.isZero(aspas, left), rightZero = verifyLib.isZero(aspas, right);
    return {
      between, left, right, leftZero, rightZero,
      ifLeft: leftZero ? null : whatIf(aspas, v, { customer: left, provider: between[0] }),
      ifRight: rightZero ? null : whatIf(aspas, v, { customer: right, provider: between[between.length - 1] }),
    };
  }

  // squeeze() in words: [what the ASPAs say, the two readings].
  function squeezeWords(s) {
    const one = s.between.length === 1, x = s.between[0], z = s.between[s.between.length - 1];
    const says = (as, zero, other) => (zero ? `${as} declares no provider (AS0)` : `the ASPA of ${as} does not list ${other}`);
    const what = one
      ? `${x} is between two ASes that both say it is not their provider: ${says(s.left, s.leftZero, x)}, and ${says(s.right, s.rightZero, x)}.`
      : `${s.between.join(', ')} are in neither ramp: ${says(s.left, s.leftZero, x)}, and ${says(s.right, s.rightZero, z)}.`;
    const gaps = [];
    if (!s.leftZero) gaps.push(`with ${x} in the ASPA of ${s.left} the path would be ${s.ifLeft}`);
    if (!s.rightZero) gaps.push(`with ${z} in the ASPA of ${s.right} the path would be ${s.ifRight}`);
    const leak = one
      ? `a route leak, where ${x} passed on to ${s.right} a route that it learned from ${s.left} although, by these ASPAs, neither is its customer`
      : 'a route leak or a forged part of the path';
    const gap = gaps.length
      ? `an ASPA that misses a real provider: ${gaps.join(', and ')}`
      : 'nothing else: both ASes declare that they have no provider, so no ASPA can be missing one';
    return [what, `Two readings: ${leak}; or ${gap}. The ASPAs alone cannot tell which.`];
  }

  const RANK = { gap: 3, maybe: 2, none: 1 };

  // The reading of one valley. `v` is the verify() result of the path (origin first), `ixp` a Set of exchange-point AS numbers.
  function explain(v, aspas, ctx, ixp) {
    const found = breakers(v).map((b) => {
      const e = evidenceFor(b, ctx);
      e.clears = e.kind === 'none' ? null : whatIf(aspas, v, b);
      return e;
    });
    const between = v.path.slice(v.maxUp, v.N - v.maxDown);
    const ixps = between.filter((as) => ixp && ixp.has(num(as)));
    const asked = [...new Set(found.flatMap((b) => [num(b.customer), num(b.provider)]))];
    const answered = asked.filter((n) => ctx.irr.get(n)).length;
    let kind = found.reduce((k, b) => (RANK[b.kind] > RANK[k] ? b.kind : k), 'none');
    if (kind === 'none' && ixps.length) kind = 'ixp';
    else if (kind === 'none' && !answered && !ctx.caida) kind = 'nodata';
    // for an exchange-point AS in the valley, its clients if it is a route server that puts its own AS in the paths: both ASes next to
    // it list it as a provider, the one that sent it the route and the one that received it. Only the ones whose ASPA, with it added,
    // clears the path are named (one of them, or the two together; an AS without an ASPA is not the cause): members, with clears, what
    // the path would then be
    const members = kind === 'ixp' ? ixps.flatMap((rs) => clientsOf(aspas, v, rs)) : [];
    return { kind, breakers: found, ixps, members, between };
  }

  // The clients of an exchange-point AS of the valley that would clear the path by listing it: [{as, rs, clears}], or [] when no such
  // listing clears it. aspas: Map customer -> Set of providers ('AS…').
  function clientsOf(aspas, v, rs) {
    const i = v.path.indexOf(rs);
    const side = [v.path[i - 1], v.path[i + 1]].filter((a) => a && a !== rs && aspas.has(a));
    const run = (who) => {
      const m = new Map([...aspas].map(([k, x]) => [k, new Set(x)]));
      for (const a of who) m.get(a).add(rs);
      return verifyLib.verify(m, v.path, 'down').result;
    };
    const one = side.map((a) => ({ as: a, rs, clears: run([a]) })).filter((x) => x.clears !== 'Invalid');
    if (one.length) return one;
    if (side.length === 2) { const both = run(side); if (both !== 'Invalid') return side.map((a) => ({ as: a, rs, clears: both, together: true })); }
    return [];
  }

  // The words for the page: {lead, body, ask}. `ask` lists who could clear it: [{as, add}].
  function words(r) {
    const act = r.breakers.filter((b) => b.kind !== 'none');
    const ask = act.map((b) => ({ as: b.customer, add: b.provider, clears: b.clears }));
    const clearsText = (b) => (b.clears && b.clears !== 'Invalid' ? ` With ${b.provider} in the ASPA of ${b.customer} this path would be ${b.clears}.` : '');
    if (r.kind === 'gap' || r.kind === 'maybe') {
      const lead = r.kind === 'gap' ? 'Probably a gap in an ASPA, not a leak.' : 'Possibly a gap in an ASPA.';
      const body = act.map((b) => `${b.customer} does not list ${b.provider} as a provider, and ${b.forIt.map((e) => e.text).join('; ')}.${b.against.length ? ` Against it: ${b.against.map((e) => e.text).join('; ')}.` : ''}${clearsText(b)}`).join(' ');
      return { lead, body, ask };
    }
    if (r.kind === 'ixp') {
      const ms = r.members || [];
      // each client that clears the path alone, or the two that clear it only together
      const pairs = ms.filter((m) => m.together), single = ms.filter((m) => !m.together);
      const client = [
        ...[...new Set(single.map((m) => m.rs))].map((rs) => {
          const l = single.filter((m) => m.rs === rs);
          if (l.length === 1) return `if ${rs} is the route server of an exchange where ${l[0].as} is a client, ${l[0].as} has to list ${rs} in its ASPA, and the valley is a gap in that ASPA, not a leak (with ${rs} listed by ${l[0].as} this path would be ${l[0].clears})`;
          const then = l[0].clears === l[1].clears ? `listed by either, this path would be ${l[0].clears}` : `listed by ${l[0].as} this path would be ${l[0].clears}, by ${l[1].as} ${l[1].clears}`;
          return `if ${rs} is the route server of an exchange where ${l[0].as} and ${l[1].as} are clients, each has to list ${rs} in its ASPA, and the valley is a gap in those ASPAs, not a leak (${then})`;
        }),
        ...[...new Set(pairs.map((m) => m.rs))].map((rs) => { const l = pairs.filter((m) => m.rs === rs); return `if ${rs} is the route server of an exchange where ${l[0].as} and ${l[1].as} are clients, both have to list ${rs} in their ASPAs, and the valley is a gap in them, not a leak (with ${rs} listed by both this path would be ${l[0].clears})`; }),
      ].join('; ');
      return {
        lead: 'An exchange-point AS is in the valley.',
        body: `${r.ixps.join(', ')} ${r.ixps.length === 1 ? 'is' : 'are'} in the list of exchange-point ASes. A route server that puts its own AS in the paths (RFC 7947 says it SHOULD NOT, but allows it for old clients) is a provider of its members for the ASPA verification${client ? `: ${client}` : ''}. The same AS number can also belong to a network that peers and sells transit (NetIX is both): then the valley may be real. Nothing else read here explains it.`,
        ask: ms.map((m) => ({ as: m.as, add: m.rs, clears: m.clears })),
      };
    }
    if (r.kind === 'nodata') {
      return { lead: 'Not enough data.', body: 'The registries did not answer, or hold no policy, for the ASes at the ends of the valley, and CAIDA is not available: there is nothing to read.', ask };
    }
    const pairs = r.breakers.map((b) => `${b.provider} as a provider of ${b.customer}`).join(' and ');
    const against = r.breakers.flatMap((b) => b.against.map((e) => e.text));
    return { lead: 'Nothing read here explains this valley.', body: `The IRR objects, CAIDA and RIPEstat do not say ${pairs}.${against.length ? ` What they do say: ${against.join('; ')}.` : ''} It can still be an ASPA that misses a provider that nobody declared, or a leak or a forged path. Look at who these ASes are and at the other paths of the same prefixes before concluding.`, ask };
  }

  // The hops of the path, with what each source says: [{a, b, aspa: [text, text], irr: [text], caida: text|null}] (origin first).
  function hops(v, aspas, ctx) {
    const listed = (x, y) => { const s = aspas.get(x); return !s ? `${x} publishes no ASPA` : s.has(y) ? `${x} lists ${y}` : `${x} does not list ${y}`; };
    const out = [];
    for (let i = 0; i < v.path.length - 1; i++) {
      const a = v.path[i], b = v.path[i + 1], A = num(a), B = num(b);
      const irr = [];
      for (const [x, y, X, Y] of [[a, b, A, B], [b, a, B, A]]) {
        const r = ctx.irr.get(X);
        if (r === undefined) continue;
        if (r === null) { irr.push(`IRR of ${x}: no policy in the registry`); continue; }
        irr.push(`IRR of ${x} on ${y}: ${irrLib.say(r, Y) || 'not mentioned'}`);
      }
      let caida = null;
      if (ctx.caida) caida = (ctx.caida[A] || []).includes(B) ? `${b} is a provider of ${a}` : (ctx.caida[B] || []).includes(A) ? `${a} is a provider of ${b}` : 'no relation';
      out.push({ a, b, aspa: [listed(a, b), listed(b, a)], irr, caida });
    }
    return out;
  }

  // What the registry and CAIDA add to a neighbour of the origin in the routes. `listed`: the ASPA of the origin lists it; `r`: the roles of the IRR object
  // of the origin (null when the registry holds no policy for it, undefined when it was not read); `caida`: the providers that CAIDA gives to the origin, or null;
  // `evidence`: the label of the evidence of the routes ('provider', 'weak', ..., or 'route server' for an exchange-point AS right above the origin
  // in the paths, which the ASPA verification treats as a provider). Returns {kind, label, sources, against}.
  function neighbourReading(listed, n, r, caida, evidence) {
    const N = Number(n), sources = [], against = [];
    let score = 0;
    if (r) {
      if (r.transit.includes(N)) { score += 3; sources.push('a transit provider in its IRR object'); }
      else if (r.candidate.includes(N)) { score += 1; sources.push('accepted from ANY in its IRR object'); }
      // an intermediary (import-via) is what a route server looks like in the object: with the route server in the paths, it agrees
      else { const s = irrLib.say(r, N); if (s) (evidence === 'route server' && (r.ixp.includes(N) || (r.via || []).includes(N)) ? sources : against).push(`its IRR object: ${s}`); }
    }
    if (caida && caida.includes(N)) { score += 1; sources.push('a provider for CAIDA'); }
    if (evidence === 'provider') { score += 1; sources.push('the routes reach a Tier-1 through it'); }
    // an exchange-point AS right above the origin in the paths: a route server that puts its AS in them if the origin is its client, which
    // an import-via in the object of the origin says; without it, the list cannot tell a route server from a network that peers
    const via = Boolean(r && (r.ixp.includes(N) || (r.via || []).includes(N)));
    if (evidence === 'route server') { score += via ? 3 : 1; sources.push('an exchange-point AS right above it in the paths: a provider for ASPA if it is a route server of which it is a client'); }
    const asked = r !== undefined || Boolean(caida);
    let kind;
    if (listed) kind = score > 0 ? 'agrees' : (asked ? 'aspa-only' : 'none');
    else if (score >= 3) kind = 'probably-missing';
    else if (score >= 1) kind = 'maybe-missing';
    else kind = against.length ? 'other' : 'none';
    const label = { agrees: 'confirmed', 'aspa-only': 'only the ASPA', 'probably-missing': 'probably missing', 'maybe-missing': 'maybe missing', other: 'not a provider?', none: '–' }[kind];
    return { kind, label, sources, against };
  }

  const api = { neighbourReading, breakers, dominantUpstream, evidenceFor, whatIf, squeeze, squeezeWords, explain, words, hops };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AspaValley = api;
})(typeof self !== 'undefined' ? self : this);
