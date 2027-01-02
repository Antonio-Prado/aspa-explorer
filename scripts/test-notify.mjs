// Unit tests for the notifier (no dependencies). Run with: node scripts/test-notify.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateKeyPairSync } from 'node:crypto';
import { makeToken, readToken } from '../notifier/tokens.mjs';
import { stabilise, audience, describeEvent, newPlaces, collectorsKey, seenFor, describePlace, changeBudget } from '../notifier/changes.mjs';
import { pool } from '../notifier/pool.mjs';
import { makePulse } from '../notifier/pulse.mjs';
import { makeOutbox, RETRY, MAX_FAILS } from '../notifier/outbox.mjs';
import { isPublicIp, parseWebhookUrl, post, signature } from '../notifier/webhook.mjs';
import { sign, verify, relaxBody } from '../notifier/dkim.mjs';
import { compose, serialize, sendmail, EMAIL_RE, mailDomainOk } from '../notifier/mail.mjs';
import { openStore } from '../notifier/store.mjs';
import { makeApi, httpHandler, parseAsn, limiter, clientKey } from '../notifier/server.mjs';
import { dueInvalid, describeInvalid, explainInvalid, COOLDOWN } from '../notifier/invalid.mjs';
import { checkReport, shell, headTags, newId, ID_RE, LIMITS, legacyIdOk, LEGACY_ID_UNTIL } from '../notifier/reports.mjs';
import { watchStatus, describeStatusEvent, statusSubject, MONITOR } from '../notifier/status.mjs';
import { makeVerifier, MAX_PATH, MAX_TEXT } from '../notifier/verify.mjs';
import { watchRtr, describeRtrEvent, describeRtrEvents, rtrSubject, MAX_LINES, worthTelling } from '../notifier/rtr.mjs';
import { APART_AFTER, DOWN_AFTER, WHAT as RTR_WHAT } from '../notifier/rtr.mjs';
import { contactTopic, contactCaches, forContact, periodOf, describeContactEvent, describeContactEvents, contactSubject, CONTACT_A_DAY, splitEndpoint, machineOf, addAddresses } from '../notifier/rtr.mjs';
import { run as contactRun } from '../notifier/contact.mjs';
import { episode, urgent, episodeNote, describeRtrDigest, rtrMessage, RTR_ABOUT, EPISODE_QUIET, EPISODE_LONGEST, DIGEST_PER_CACHE } from '../notifier/rtr.mjs';

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('ok  ', name); };

await test('tokens: genuine, wrong purpose, tampered, salted', () => {
  const k = 'secret';
  const t = makeToken(k, 'unsub', 7);
  assert.equal(readToken(k, 'unsub', t), 7);
  assert.equal(readToken(k, 'confirm', t), null);
  assert.equal(readToken(k, 'unsub', t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A')), null);
  assert.equal(readToken('other', 'unsub', t), null);
  const c = makeToken(k, 'confirm', 3, '100');
  assert.equal(readToken(k, 'confirm', c, () => '100'), 3);
  assert.equal(readToken(k, 'confirm', c, () => '101'), null);
  assert.equal(readToken(k, 'unsub', 'garbage'), null);
});

await test('tokens: nothing in them that a mail program leaves out of a link, and the old ones are still read', async () => {
  const { createHmac } = await import('node:crypto');
  for (let id = 1; id <= 300; id++) assert.match(makeToken('k', 'confirm', id, String(1792327991 + id)), /^\d+\.[0-9a-f]{32}$/);
  const old = `7.${createHmac('sha256', 'k').update('unsub:7:').digest('base64url').slice(0, 32)}`;   // as the mails sent before 1.34.0 have it
  assert.equal(readToken('k', 'unsub', old), 7);
  assert.equal(readToken('k', 'confirm', old), null);
});

await test('addresses: which webhook targets are public', () => {
  for (const ip of ['8.8.8.8', '193.0.0.1', '2001:67c:2e8::1', '2a00:1450:4001::1']) assert.equal(isPublicIp(ip), true, ip);
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fc00::1', 'fd12::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '2001:db8::1', 'not an ip']) assert.equal(isPublicIp(ip), false, ip);
  // the same network in every way of writing it, and the blocks the text comparison used to miss
  for (const ip of ['2001::1', '2001:0000::1', '2001:00::1', '2001:0:0:0:0:0:0:1', '2001:0001::1', '2001:1ff::1', '2001:db8::1', '2001:0DB8:0:0::1', '2002:c000:204::1', '3fff::1', '3fff:0fff::1', '3ffe::1', '5f00::1',
    '::ffff:7f00:1', '0:0:0:0:0:ffff:10.0.0.1', '64:ff9b::1', '100::1', '0::1', 'fe80::1%eth0']) assert.equal(isPublicIp(ip), false, ip);
  for (const ip of ['2001:200::1', '2001:4860:4860::8888', '2400:cb00::1', '2606:4700::1111', '::ffff:8.8.8.8', '3fef::1', '4000::1']) assert.equal(isPublicIp(ip), ip.startsWith('4') ? false : true, ip);
  assert.equal(isPublicIp('172.32.0.1'), true);
});

await test('webhook addresses: https, host name, port', () => {
  assert.ok(parseWebhookUrl('https://hooks.example.org/aspa'));
  assert.ok(parseWebhookUrl('https://hooks.example.org:8443/x?y=1'));
  for (const bad of ['http://hooks.example.org/', 'https://127.0.0.1/', 'https://[::1]/', 'https://localhost/', 'https://printer.local/', 'https://user:pw@hooks.example.org/',
    'https://hooks.example.org:22/', 'https://intranet/', 'ftp://x.example.org/', 'javascript:alert(1)', 'https://hooks.example.org/#frag', '']) assert.equal(parseWebhookUrl(bad), null, bad);
});

await test('webhook post: refuses a private resolution, pins the checked address, signs the body', async () => {
  await assert.rejects(() => post('https://evil.example.org/', {}, { lookup: async () => [{ address: '10.0.0.5', family: 4 }] }), /public/);
  await assert.rejects(() => post('https://evil.example.org/', {}, { lookup: async () => [{ address: '8.8.8.8', family: 4 }, { address: '127.0.0.1', family: 4 }] }), /public/);
  let seen;
  const fakeRequest = (opts, cb) => {
    seen = opts;
    const handlers = {};
    const res = { statusCode: 200, setEncoding() {}, on(e, f) { handlers[e] = f; return res; }, destroy() {} };
    return { on() { return this; }, end(body) { seen.body = body; setImmediate(() => { cb(res); handlers.data('ok'); handlers.end(); }); } };
  };
  const r = await post('https://hooks.example.org/a?b=1', { hello: 1 }, { secret: 's3', lookup: async () => [{ address: '93.184.216.34', family: 4 }], request: fakeRequest });
  assert.equal(r.status, 200);
  assert.equal(seen.host, '93.184.216.34');
  assert.equal(seen.servername, 'hooks.example.org');
  assert.equal(seen.headers.Host, 'hooks.example.org');
  assert.equal(seen.path, '/a?b=1');
  assert.equal(seen.headers['X-ASPA-Signature'], signature('s3', seen.headers['X-ASPA-Timestamp'], seen.body));
});

await test('changes: a change is announced when seen twice, a flap is not', () => {
  const m = (o) => new Map(Object.entries(o));
  const committed = m({ AS1: ['AS10'], AS2: ['AS20'] });
  const gone = m({ AS1: ['AS10'] });                          // AS2 disappears for one poll
  let r = stabilise(committed, gone, {});
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.pending, { AS2: 'null' });
  r = stabilise(r.committed, committed, r.pending);           // and comes back: nothing to say
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.pending, {});
  const changed = m({ AS1: ['AS10', 'AS11'], AS2: ['AS20'], AS3: ['AS30'] });
  r = stabilise(committed, changed, {});
  assert.equal(r.events.length, 0);
  r = stabilise(r.committed, changed, r.pending);
  assert.deepEqual(r.events.map((e) => [e.customer, e.kind, e.added, e.dropped]), [['AS1', 'changed', ['AS11'], []], ['AS3', 'new', ['AS30'], []]]);
  assert.deepEqual(r.committed.get('AS1'), ['AS10', 'AS11']);
  r = stabilise(r.committed, m({ AS1: ['AS10', 'AS11'], AS3: ['AS30'] }), {});
  r = stabilise(r.committed, m({ AS1: ['AS10', 'AS11'], AS3: ['AS30'] }), r.pending);
  assert.deepEqual(r.events.map((e) => [e.customer, e.kind, e.dropped]), [['AS2', 'removed', ['AS20']]]);
});

await test('audience and descriptions', () => {
  const e = { customer: 'AS1', kind: 'changed', providers: ['AS10', 'AS11'], added: ['AS11'], dropped: ['AS12'], before: ['AS10', 'AS12'] };
  const subs = [{ id: 1, asn: 'AS1' }, { id: 2, asn: 'AS11' }, { id: 3, asn: 'AS12' }, { id: 4, asn: 'AS10' }, { id: 5, asn: 'AS99' }];
  assert.deepEqual(audience(e, subs).map((a) => [a.sub.id, a.relation]), [[1, 'own'], [2, 'provider'], [3, 'provider']]);
  assert.match(describeEvent(e, 'AS1', 'own'), /added AS11 and dropped AS12/);
  assert.match(describeEvent(e, 'AS11', 'provider'), /AS1 now lists AS11/);
  assert.match(describeEvent(e, 'AS12', 'provider'), /no longer lists AS12/);
  assert.deepEqual(audience({ customer: 'AS5', kind: 'new', providers: ['AS0'], added: ['AS0'], dropped: [] }, [{ id: 1, asn: 'AS0' }]), []);
});

await test('DKIM: the signature verifies, and breaks when the body or a header changes', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pub = publicKey.export({ type: 'spki', format: 'pem' }), priv = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const msg = compose({ from: 'n@aspa.example.org', to: 'a@example.com', subject: 'Hello  world', text: 'line one  \nline two\n\n\n', domain: 'aspa.example.org', unsubscribeUrl: 'https://x.example.org/u?token=1' });
  const signature = sign({ domain: 'aspa.example.org', selector: 's1', privateKey: priv, headers: msg.headers, body: msg.body });
  assert.equal(verify({ signature, headers: msg.headers, body: msg.body, publicKey: pub }), true);
  assert.equal(verify({ signature, headers: msg.headers, body: msg.body + 'x\n', publicKey: pub }), false);
  const tampered = msg.headers.map(([n, v]) => (n === 'Subject' ? [n, 'Other'] : [n, v]));
  assert.equal(verify({ signature, headers: tampered, body: msg.body, publicKey: pub }), false);
  assert.equal(relaxBody('a  b \r\n\r\n\r\n'), 'a b\r\n');
  assert.equal(relaxBody(''), '');
  const text = serialize(msg, { domain: 'aspa.example.org', selector: 's1', privateKey: priv });
  assert.match(text, /^DKIM-Signature: v=1; a=rsa-sha256;/);
  assert.doesNotMatch(text, /\r/);
});

await test('mail: addresses, headers cannot be injected, ASCII only', () => {
  assert.ok(EMAIL_RE.test('a.b+c@example.co.uk'));
  for (const bad of ['a@b', 'a b@example.com', 'a@example.com\nBcc: x@y.zz', '@example.com', 'a@@example.com', '<a@example.com>']) assert.equal(EMAIL_RE.test(bad), false, bad);
  assert.throws(() => compose({ from: 'n@x.org', to: 'a@example.com\nBcc: z@example.com', subject: 's', text: 't', domain: 'x.org' }));
  const m = compose({ from: 'n@x.org', to: 'a@example.com', subject: 'café\r\nBcc: z@example.com', text: 'ok → here\n', domain: 'x.org' });
  assert.equal(m.headers.find(([n]) => n === 'Subject')[1].includes('\n'), false);
  assert.match(m.body, /^ok \? here\n$/);
});

await test('mail: sendmail gets the envelope and the message', async () => {
  let args, written = '';
  const run = (cmd, a) => {
    args = [cmd, ...a];
    const handlers = {};
    return { stderr: { on() {} }, on(e, f) { handlers[e] = f; }, stdin: { on() {}, end(m) { written = m; setImmediate(() => handlers.close(0)); } } };
  };
  await sendmail('hello', 'n@x.org', 'a@example.com', { command: '/usr/sbin/sendmail', run });
  assert.deepEqual(args, ['/usr/sbin/sendmail', '-i', '-f', 'n@x.org', '--', 'a@example.com']);
  assert.equal(written, 'hello');
});

await test('limiter: a window per key', () => {
  let t = 0;
  const l = limiter(2, 10, () => t);
  assert.deepEqual([l('a'), l('a'), l('a'), l('b')], [true, true, false, true]);
  t = 11;
  assert.equal(l('a'), true);
});

await test('AS numbers', () => {
  assert.equal(parseAsn('as3333'), 'AS3333');
  assert.equal(parseAsn('4294967295'), 'AS4294967295');
  for (const bad of ['0', '4294967296', 'AS', '-1', '12a', '', 'AS 3333x']) assert.equal(parseAsn(bad), null, bad);
});

// ---- the API with faked mail and webhook ----
const setup = (extra = {}) => {
  const store = openStore(':memory:');
  const mails = [], hooks = [];
  let clock = 1000;
  const api = makeApi({
    store, key: 'k', site: 'https://aspa.example.org', now: () => clock,
    sendConfirmation: async (m) => { mails.push(m); },
    verifyWebhook: async (url, payload, secret, headers) => { hooks.push({ url, payload, secret, headers }); return extra.hook ? extra.hook(payload, headers) : { status: 200, body: JSON.stringify({ challenge: headers['X-ASPA-Challenge'] }) }; },
    ...extra,
  });
  return { store, api, mails, hooks, tick: (s) => { clock += s; } };
};

await test('API: e-mail subscription needs confirmation, then unsubscribe is idempotent', async () => {
  const { store, api, mails, tick } = setup();
  let r = await api.subscribe({ kind: 'email', target: 'Me@Example.com', asn: 'AS3333' }, '1.1.1.1');
  assert.equal(r.status, 202);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'me@example.com');
  assert.equal(store.allActive().length, 0);
  // the same request within the hour sends nothing new
  await api.subscribe({ kind: 'email', target: 'me@example.com', asn: 'AS3333' }, '1.1.1.1');
  assert.equal(mails.length, 1);
  assert.equal(api.confirm({ token: 'nope' }).status, 404);
  r = api.confirm({ token: mails[0].token });
  assert.deepEqual(r.body, { status: 'active', asn: 'AS3333', kind: 'email' });
  assert.equal(store.allActive().length, 1);
  // an active subscription looks exactly like a new one from outside
  tick(7200);
  r = await api.subscribe({ kind: 'email', target: 'me@example.com', asn: 'AS3333' }, '1.1.1.1');
  assert.equal(r.status, 202);
  assert.equal(mails.length, 1);
  const id = store.allActive()[0].id;
  const tok = api.unsubscribeToken(id);
  assert.equal(api.unsubscribe(tok).body.status, 'unsubscribed');
  assert.equal(store.allActive().length, 0);
  assert.equal(api.unsubscribe(tok).status, 200);
});

await test('API: a new confirmation invalidates the previous link', async () => {
  const { api, mails, tick } = setup();
  await api.subscribe({ kind: 'email', target: 'a@example.com', asn: '3333' }, '1.1.1.1');
  tick(4000);
  await api.subscribe({ kind: 'email', target: 'a@example.com', asn: '3333' }, '1.1.1.1');
  assert.equal(mails.length, 2);
  assert.equal(api.confirm({ token: mails[0].token }).status, 404);
  assert.equal(api.confirm({ token: mails[1].token }).status, 200);
});

await test('API: validation, honeypot and limits', async () => {
  const { api, mails } = setup({ perIp: limiter(3, 3600), maxPerAsn: 3 });
  assert.equal((await api.subscribe(null, 'ip')).status, 400);
  assert.equal((await api.subscribe({ kind: 'email', target: 'a@example.com', asn: 'x' }, 'ip')).status, 400);
  assert.equal((await api.subscribe({ kind: 'sms', target: '1', asn: 'AS1' }, 'ip2')).status, 400);
  assert.equal((await api.subscribe({ kind: 'email', target: 'not an address', asn: 'AS1' }, 'ip3')).status, 400);
  assert.equal((await api.subscribe({ kind: 'email', target: 'a@example.com', asn: 'AS1', website: 'http://spam' }, 'ip4')).status, 202);
  assert.equal(mails.length, 0);
  assert.equal((await api.subscribe({ kind: 'email', target: 'a@example.com', asn: 'AS9' }, 'ipx')).status, 202);
  assert.equal((await api.subscribe({ kind: 'email', target: 'b@example.com', asn: 'AS9' }, 'ipx')).status, 202);
  assert.equal((await api.subscribe({ kind: 'email', target: 'c@example.com', asn: 'AS9' }, 'ipx')).status, 202);
  assert.equal((await api.subscribe({ kind: 'email', target: 'd@example.com', asn: 'AS9' }, 'ipx')).status, 429);   // per IP: 3 an hour
  for (const m of mails) api.confirm({ token: m.token });                                                            // the limit of an AS is on the working ones
  assert.equal((await api.subscribe({ kind: 'email', target: 'd@example.com', asn: 'AS9' }, 'ipy')).status, 429);   // per AS: 3
});

await test('API: webhook is active only after it repeats the challenge', async () => {
  const { store, api, hooks } = setup();
  let r = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.2');
  assert.equal(r.status, 201);
  assert.match(r.body.secret, /^whsec_[0-9a-f]{48}$/);
  assert.equal(hooks[0].payload.type, 'verification');
  assert.equal(store.allActive().length, 1);
  assert.equal(store.allActive()[0].secret, r.body.secret);
  r = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.2');
  assert.equal(r.status, 409);
  assert.equal((await api.subscribe({ kind: 'webhook', target: 'http://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.2')).status, 400);
  assert.equal((await api.subscribe({ kind: 'webhook', target: 'https://10.0.0.1/in', asn: 'AS3333' }, '2.2.2.2')).status, 400);
});

await test('API: a webhook that does not answer the challenge is not kept', async () => {
  const { store, api } = setup({ hook: async () => ({ status: 200, body: 'thanks' }) });
  const r = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '3.3.3.3');
  assert.equal(r.status, 400);
  assert.match(r.body.error, /challenge/);
  assert.equal(store.counts().length, 0);
  const down = setup({ hook: async () => { throw new Error('timeout'); } });
  assert.equal((await down.api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '3.3.3.3')).status, 400);
  assert.equal(down.store.counts().length, 0);
});

await test('API: the challenge is in a header, not in the body, and an endpoint that only echoes what it gets does not pass', async () => {
  const echo = setup({ hook: async (payload, headers) => ({ status: 200, body: JSON.stringify({ json: payload, headers }) }) });   // a test service: echoes body and headers, nested
  assert.equal((await echo.api.subscribe({ kind: 'webhook', target: 'https://echo.example.org/anything', asn: 'AS3333' }, '3.3.3.4')).status, 400);
  const body = setup({ hook: async (payload) => ({ status: 200, body: JSON.stringify(payload) }) });                         // echoes the body only
  assert.equal((await body.api.subscribe({ kind: 'webhook', target: 'https://echo.example.org/body', asn: 'AS3333' }, '3.3.3.5')).status, 400);
  assert.equal(body.hooks[0].payload.challenge, undefined);
  assert.match(body.hooks[0].headers['X-ASPA-Challenge'], /^[0-9a-f]{32}$/);
  const text = setup({ hook: async (payload, headers) => ({ status: 200, body: `ok ${headers['X-ASPA-Challenge']}` }) });    // the value, but not as JSON
  assert.equal((await text.api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '3.3.3.6')).status, 400);
});

await test('store: unconfirmed requests are purged, failures counted', () => {
  const s = openStore(':memory:');
  const a = s.insert('email', 'a@example.com', 'AS1', null, 100);
  const b = s.insert('email', 'b@example.com', 'AS1', null, 1000);
  s.activate(b, 1001);
  assert.equal(s.purge(500), 1);
  assert.equal(s.get(a), null);
  s.failed(b); s.failed(b);
  assert.equal(s.get(b).fails, 2);
  s.sent(b, 2000);
  assert.equal(s.get(b).fails, 0);
  s.setState('x', { a: [1, 2] });
  assert.deepEqual(s.getState('x'), { a: [1, 2] });
  assert.equal(s.getState('missing'), null);
});

await test('HTTP: methods, content types, origin, one-click unsubscribe', async () => {
  const { store, api, mails } = setup();
  const server = http.createServer(httpHandler(api, { site: 'https://aspa.example.org' }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, opts = {}) => { const r = await fetch(base + path, opts); return [r.status, await r.json()]; };
  const json = { 'Content-Type': 'application/json' };
  assert.equal((await call('/api/v1/subscriptions'))[0], 405);
  assert.equal((await call('/api/v1/subscriptions/health'))[0], 405);   // no health function given: not exposed
  assert.equal((await call('/api/v1/subscriptions', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' }))[0], 415);
  assert.equal((await call('/api/v1/subscriptions', { method: 'POST', headers: json, body: '{bad' }))[0], 400);
  assert.equal((await call('/api/v1/subscriptions', { method: 'POST', headers: { ...json, Origin: 'https://evil.example.com' }, body: '{}' }))[0], 403);
  assert.equal((await call('/api/v1/subscriptions', { method: 'POST', headers: json, body: 'x'.repeat(5000) }))[0], 413);
  assert.equal((await call('/api/v1/nothing', { method: 'POST', headers: json, body: '{}' }))[0], 404);
  const [st] = await call('/api/v1/subscriptions', { method: 'POST', headers: { ...json, Origin: 'https://aspa.example.org' }, body: JSON.stringify({ kind: 'email', target: 'z@example.com', asn: 'AS1' }) });
  assert.equal(st, 202);
  assert.equal((await call('/api/v1/subscriptions/confirm', { method: 'POST', headers: json, body: JSON.stringify({ token: mails[0].token }) }))[0], 200);
  const id = store.allActive()[0].id;
  const [s2, b2] = await call(`/api/v1/subscriptions/unsubscribe?token=${api.unsubscribeToken(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' });
  assert.equal(s2, 200);
  assert.equal(b2.status, 'unsubscribed');
  assert.equal(store.allActive().length, 0);
  await new Promise((r) => server.close(r));
});

await test('HTTP: the health answer, when a function is given', async () => {
  const { api } = setup();
  const server = http.createServer(httpHandler(api, { site: 'https://aspa.example.org', health: () => ({ ok: true, last_poll: 'x' }) }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/subscriptions/health`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, last_poll: 'x' });
  await new Promise((res) => server.close(res));
});

await test('places of valley: a baseline first, then only the new ones, only for the ASes asked', () => {
  const place = (from, between, feeders = 5) => ({ role: 'valley', kind: 'leak', from, to: 'AS9', between, feeders, routes: 10 });
  const doc1 = { AS2: [place('AS1', ['AS2'])], AS7: [place('AS1', ['AS7'])] };
  let r = newPlaces(doc1, ['AS2', 'AS3'], null);
  assert.deepEqual(r.events, []);                                    // the first build only sets the baseline
  assert.deepEqual(Object.keys(r.seen).sort(), ['AS2', 'AS3']);      // nothing kept for AS7: nobody asked
  const doc2 = { AS2: [place('AS1', ['AS2']), place('AS4', ['AS2', 'AS5'])], AS3: [place('AS1', ['AS3'])] };
  r = newPlaces(doc2, ['AS2', 'AS3'], r.seen);
  assert.deepEqual(r.events.map((e) => [e.asn, e.from]), [['AS2', 'AS4'], ['AS3', 'AS1']]);
  assert.equal(newPlaces(doc2, ['AS2', 'AS3'], r.seen).events.length, 0);   // the same build again says nothing
  assert.equal(newPlaces(doc2, ['AS8'], r.seen).events.length, 0);          // an AS that is new to the list gets a baseline
  // a build made with other collectors: what it shows is not news, every AS gets a baseline
  const k1 = collectorsKey({ collectors: ['rrc01', 'rrc00'] }), k2 = collectorsKey({ collectors: ['rrc00', 'rrc01', 'hkix.hkg'] });
  assert.equal(k1, 'rrc00,rrc01');
  assert.equal(collectorsKey({ as: {} }), null);                             // a file that does not name its collectors
  assert.equal(collectorsKey({ collectors: 'rrc00' }), null);
  const saved = { generated: 'g', collectors: k1, seen: r.seen };
  assert.equal(seenFor(saved, k1), r.seen);                                  // the same collectors: the places seen before count
  assert.equal(seenFor(saved, k2), null);                                    // one more: a baseline
  assert.equal(seenFor(saved, null), r.seen);                                // the file does not say: as before
  assert.equal(seenFor({ generated: 'g', seen: r.seen }, k1), null);         // the first build that names them, after ones that did not
  assert.equal(newPlaces(doc2, ['AS2', 'AS3'], seenFor(saved, k2)).events.length, 0);
  // the first build that keeps the ASes of the exchange points in the paths (1.120.0): a baseline, so nobody is told of places
  // that only the new way of reading brings; a file without the field keeps the key of before, so the notifier can go first
  assert.equal(collectorsKey({ collectors: ['rrc01', 'rrc00'], ixp: 'kept' }), 'rrc00,rrc01;ixp=kept');
  assert.equal(collectorsKey({ collectors: ['rrc01', 'rrc00'] }), k1);
  const kept = collectorsKey({ collectors: ['rrc00', 'rrc01'], ixp: 'kept' });
  assert.equal(seenFor(saved, kept), null);
  const doc3 = { AS2: [place('AS1', ['AS2', 'AS6695'])], AS3: [place('AS1', ['AS3'])] };
  assert.equal(newPlaces(doc3, ['AS2', 'AS3'], seenFor(saved, kept)).events.length, 0);
  assert.equal(seenFor({ generated: 'h', collectors: kept, seen: r.seen }, kept), r.seen);   // and from the next build on, as always
});

await test('places of valley: the descriptions say leak or gap in plain words', () => {
  const v = describePlace({ asn: 'AS2', role: 'valley', kind: 'leak', from: 'AS1', to: 'AS9', between: ['AS2', 'AS3'], feeders: 5, routes: 10 });
  assert.match(v, /AS2 sits inside a valley between AS1 and AS9/);
  assert.match(v, /peer or a customer/);
  const g = describePlace({ asn: 'AS1', role: 'gap', kind: 'gap', from: 'AS1', to: 'AS9', between: ['AS4'], feeders: 4, routes: 8 });
  assert.match(g, /does not seem to list AS4/);
  assert.match(describePlace({ asn: 'AS2', role: 'valley', kind: 'gap', from: 'AS1', to: 'AS9', between: ['AS2'], feeders: 3, routes: 3 }), /misses a provider/);
});

await test('API: the request for places of valley is kept, only as an explicit true', async () => {
  const { store, api, mails } = setup();
  await api.subscribe({ kind: 'email', target: 'a@example.com', asn: 'AS1', leaks: true }, '1.1.1.1');
  await api.subscribe({ kind: 'email', target: 'b@example.com', asn: 'AS1', leaks: 'yes' }, '1.1.1.2');
  assert.equal(mails[0].leaks, true);
  assert.equal(mails[1].leaks, false);
  assert.equal(store.find('email', 'a@example.com', 'AS1').leaks, 1);
  assert.equal(store.find('email', 'b@example.com', 'AS1').leaks, 0);
  await api.subscribe({ kind: 'email', target: 'b@example.com', asn: 'AS1', leaks: true }, '1.1.1.3');   // a pending request can change its mind (not within the hour: ignored)
  const w = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/x', asn: 'AS2', leaks: true }, '1.1.1.4');
  assert.equal(w.body.leaks, true);
});

// ---- the alerts on the state of the service ----
const T0 = 1_000_000;
const hist = (rows) => ({
  interval: 900,
  checks: [{ id: 'validator', name: 'Validator', expected: 'every 10 minutes' }, { id: 'leaks', name: 'Leaks', expected: 'every day' }],
  samples: rows.map((r, i) => [T0 + 900 * i, r]),
});
const run = (doc, saved, now = doc.samples[doc.samples.length - 1][0] + 60) => watchStatus(doc, saved, now);

await test('status alerts: the first run only takes note', () => {
  const r = run(hist(['od', 'od', 'ol']), null);
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.saved.committed, { validator: 'o', leaks: 'l', monitor: 'o' });
});

await test('status alerts: a change counts after two samples in a row, once', () => {
  let r = run(hist(['oo']), null);
  r = run(hist(['oo', 'lo']), r.saved);                       // seen once: not yet
  assert.deepEqual(r.events, []);
  r = run(hist(['oo', 'lo', 'lo']), r.saved);                 // seen twice: announced
  assert.equal(r.events.length, 1);
  assert.deepEqual([r.events[0].id, r.events[0].from, r.events[0].to, r.events[0].at], ['validator', 'o', 'l', T0 + 1800]);
  r = run(hist(['oo', 'lo', 'lo', 'lo']), r.saved);           // still late: nothing more
  assert.deepEqual(r.events, []);
});

await test('status alerts: a single bad sample is not announced, and the way back is', () => {
  let r = run(hist(['oo']), null);
  r = run(hist(['oo', 'do', 'oo', 'oo']), r.saved);
  assert.deepEqual(r.events, []);
  r = run(hist(['oo', 'do', 'oo', 'oo', 'dd', 'dd']), r.saved);
  assert.deepEqual(r.events.map((e) => [e.id, e.to]), [['validator', 'd'], ['leaks', 'd']]);
  r = run(hist(['oo', 'do', 'oo', 'oo', 'dd', 'dd', 'od', 'od']), r.saved);
  assert.deepEqual(r.events.map((e) => [e.id, e.from, e.to]), [['validator', 'd', 'o']]);
  assert.equal(r.events[0].since, T0 + 3600 + 900);           // down since the moment it was announced
});

await test('status alerts: the same samples are not read twice, a part that is not checked is ignored', () => {
  let r = run(hist(['oo']), null);
  r = run(hist(['oo', 'l-', 'l-']), r.saved);
  assert.deepEqual(r.events.map((e) => e.id), ['validator']);
  r = run(hist(['oo', 'l-', 'l-']), r.saved);
  assert.deepEqual(r.events, []);
  assert.equal(r.saved.committed.leaks, 'o');
});

await test('status alerts: a monitor that stopped writing is told, twice in a row like the rest', () => {
  const doc = hist(['oo', 'oo']);
  let r = run(doc, null);
  r = watchStatus(doc, r.saved, T0 + 900 + 3 * 900 + 10);      // 45 minutes and some without a sample: first sight
  assert.deepEqual(r.events, []);
  r = watchStatus(doc, r.saved, T0 + 900 + 3 * 900 + 610);
  assert.deepEqual(r.events.map((e) => [e.id, e.to]), [[MONITOR.id, 'd']]);
  assert.match(describeStatusEvent(r.events[0]), /not being watched/);
  r = watchStatus(hist(['oo', 'oo', 'oo']), r.saved, T0 + 1800 + 60);
  assert.deepEqual(r.events, []);                              // one good reading is not enough yet
  r = watchStatus(hist(['oo', 'oo', 'oo']), r.saved, T0 + 1800 + 660);
  assert.deepEqual(r.events.map((e) => [e.id, e.to]), [[MONITOR.id, 'o']]);
});

await test('status alerts: words and subject', () => {
  const down = { id: 'leaks', name: 'Leaks', expected: 'every day', from: 'o', to: 'd', at: 1_700_000_000, since: null };
  assert.match(describeStatusEvent(down), /^Leaks: now down \(was OK\) since 2023-11-14 22:13:20 UTC\. It should be updated every day\.$/);
  const back = { ...down, from: 'd', to: 'o', since: 1_700_000_000 - 4500 };
  assert.match(describeStatusEvent(back), /^Leaks: back to OK after 75 minutes \(/);
  assert.equal(statusSubject([down]), 'ASPA Explorer status: Leaks down');
  assert.equal(statusSubject([back]), 'ASPA Explorer: Leaks is back to OK');
  assert.equal(statusSubject([down, { ...down, id: 'api', name: 'API', to: 'l' }]), 'ASPA Explorer status: Leaks down');
});

await test('API: the status alerts are closed to subscription unless the operator opens them', async () => {
  const { store, api, mails, hooks } = setup();
  const r = await api.subscribe({ kind: 'email', target: 'ops@example.com', topic: 'status' }, '3.3.3.1');
  assert.equal(r.status, 403);
  assert.match(r.body.error, /for the operator of the site/);
  assert.equal((await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/s', topic: 'status' }, '3.3.3.2')).status, 403);
  assert.ok(!store.find('email', 'ops@example.com', 'STATUS'));
  assert.equal(mails.length + hooks.length, 0, 'nothing is sent and nothing is called');
  assert.equal((await api.subscribe({ kind: 'email', target: 'ops@example.com', asn: 'AS3333' }, '3.3.3.3')).status, 202, 'an AS is subscribed as before');
});

await test('API: a subscription to the status alerts, not to an AS', async () => {
  const { store, api, mails } = setup({ statusOpen: true });
  const r = await api.subscribe({ kind: 'email', target: 'ops@example.com', topic: 'status', leaks: true }, '3.3.3.3');
  assert.equal(r.status, 202);
  assert.equal(mails[0].asn, 'STATUS');
  const row = store.find('email', 'ops@example.com', 'STATUS');
  assert.equal(row.leaks, 0);
  assert.equal((await api.subscribe({ kind: 'email', target: 'ops@example.com', asn: 'STATUS' }, '3.3.3.4')).status, 400);   // "STATUS" is not an AS number
  const w = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/s', topic: 'status' }, '3.3.3.5');
  assert.equal(w.status, 201);
  assert.equal(w.body.asn, 'STATUS');
});

// ---- shared results ----
const goodReport = () => ({ kind: 'path', title: 'AS path 3356 1299 680: Valid', source: '/#path=3356+1299+680&from=down', sections: [{ heading: 'Verdict', text: 'Valid.' }, { heading: 'Hops', table: { columns: ['Hop', 'Check'], rows: [['AS680 → AS1299', ['AS680 lists AS1299', 'provider']], ['AS1299 → AS3356', 'ok']] } }] });

await test('reports: a good one is kept as it is, with the classes of its cells', () => {
  const c = checkReport(goodReport());
  assert.equal(c.error, undefined);
  assert.deepEqual(c.report.sections[1].table.rows[0], ['AS680 → AS1299', ['AS680 lists AS1299', 'provider']]);
  assert.equal(c.report.source, '/#path=3356+1299+680&from=down');
});

await test('reports: what is not understood is refused or dropped', () => {
  const bad = (f, re) => { const r = goodReport(); f(r); assert.match(checkReport(r).error, re); };
  assert.match(checkReport(null).error, /JSON object/);
  bad((r) => { r.kind = 'script'; }, /kind must be/);
  bad((r) => { r.title = '   '; }, /title/);
  bad((r) => { r.sections = []; }, /sections/);
  bad((r) => { r.source = 'https://evil.example/'; }, /on this site/);
  bad((r) => { r.source = '//evil.example/x'; }, /on this site/);
  bad((r) => { r.sections[1].table.rows[0] = ['one cell only']; }, /as many cells/);
  bad((r) => { r.sections[1].table.rows[0][1] = ['x', 'blink']; }, /class/);
  bad((r) => { r.sections[1].table.rows = Array.from({ length: LIMITS.rows + 1 }, () => ['a', 'b']); }, /rows/);
  const long = goodReport(); long.title = 'x'.repeat(500); long.sections[0].text = '<b>hi</b>\u202e';
  const c = checkReport(long);
  assert.equal(c.report.title.length, LIMITS.title);
  assert.equal(c.report.sections[0].text, '<b>hi</b>');                     // kept as text (the viewer never reads it as markup), without the control character
  const big = goodReport(); big.sections = Array.from({ length: 12 }, () => ({ text: 'y'.repeat(LIMITS.text) })); big.sections.push(...[]);
  assert.equal(checkReport(big).error, undefined);
});

await test('reports: the tags of the head are escaped and replace the ones between the markers', () => {
  const r = goodReport(); r.title = 'A "quoted" <title>'; r.sections[0].text = 'Valid & sound';
  const out = shell('<head><!--og-->\n<title>x</title>\n<!--/og-->\n<meta name="robots" content="noindex"></head>', 'abcdef012345', checkReport(r).report, 'https://aspa.example.org');
  assert.match(out, /<title>Unverified report: A &quot;quoted&quot; &lt;title&gt; · ASPA Explorer<\/title>/);
  assert.match(out, /og:description" content="Unverified report shared by a visitor. Valid &amp; sound"/);
  assert.match(out, /og:url" content="https:\/\/aspa.example.org\/r\/abcdef012345"/);
  assert.match(out, /<meta name="robots" content="noindex">/);
  assert.equal((out.match(/<title>/g) || []).length, 1);
  assert.match(newId(), ID_RE);
});

await test('API: a report is made, read back and refused when it is bad; the limits hold', async () => {
  const { api, tick, store } = setup({ perIpReport: limiter(2, 3600, () => 0) });
  const made = api.createReport(goodReport(), '1.1.1.1');
  assert.equal(made.status, 201);
  assert.match(made.body.id, ID_RE);
  assert.equal(made.body.url, `https://aspa.example.org/r/${made.body.id}`);
  const got = api.getReport(made.body.id);
  assert.equal(got.status, 200);
  assert.equal(got.body.title, 'AS path 3356 1299 680: Valid');
  assert.equal(got.body.expires.slice(0, 4), '1970');
  assert.equal(api.getReport('nothex').status, 404);
  assert.equal(api.getReport('0123456789ab').status, 404);
  assert.equal(api.createReport({ kind: 'path' }, '1.1.1.1').status, 400);
  assert.equal(api.createReport(goodReport(), '1.1.1.1').status, 201);
  assert.equal(api.createReport(goodReport(), '1.1.1.1').status, 429);      // two an hour from one address
  assert.equal(store.purgeReports(5000), 2);                                 // purged when old enough
  assert.equal(api.getReport(made.body.id).status, 404);
  const { api: small } = setup({ maxReports: 1 });
  assert.equal(small.createReport(goodReport(), '2.2.2.2').status, 201);
  assert.equal(small.createReport(goodReport(), '2.2.2.3').status, 503);
  const one = Buffer.byteLength(JSON.stringify(checkReport(goodReport()).report));
  const { api: tiny, store: tinyStore } = setup({ maxReportBytes: one + 10 });
  assert.equal(tiny.createReport(goodReport(), '3.3.3.3').status, 201);
  assert.ok(tinyStore.reportBytes() > 0);
  assert.equal(tiny.createReport(goodReport(), '3.3.3.4').status, 503);      // the bytes kept count, not only the number
  // bytes, not characters: 100 emoji are 100 characters and 400 bytes
  const wide = openStore(':memory:'); wide.addReport('aaaaaaaaaaaa', 1, 'path', 't', '😀'.repeat(100));
  assert.equal(wide.reportBytes(), 400);
  const { api: room, store: roomStore } = setup({ maxReportBytes: 600 });
  assert.equal(room.createReport(goodReport(), '4.4.4.4').status, 201);
  roomStore.addReport('bbbbbbbbbbbb', 1, 'path', 't', 'x'.repeat(Math.max(0, 550 - roomStore.reportBytes())));
  assert.equal(room.createReport(goodReport(), '4.4.4.5').status, 503);      // the one that arrives counts too
});

await test('HTTP: POST /api/v1/reports, GET as JSON and as a page', async () => {
  const { api } = setup();
  const server = http.createServer(httpHandler(api, { site: 'https://aspa.example.org', template: () => '<head><!--og-->\n<title>x</title>\n<!--/og--></head><body>shell</body>' }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) => fetch(`${base}/api/v1/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const r = await post(goodReport());
  assert.equal(r.status, 201);
  const { id } = await r.json();
  const j = await fetch(`${base}/api/v1/reports/${id}`);
  assert.equal(j.status, 200);
  assert.equal(j.headers.get('cache-control'), 'no-store');             // a report is read from the notifier every time: it expires, and its address is the only key
  assert.equal((await j.json()).kind, 'path');
  const page = await fetch(`${base}/r/${id}`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.equal(page.headers.get('x-robots-tag'), 'noindex');
  assert.match(await page.text(), /<title>Unverified report: AS path 3356 1299 680: Valid · ASPA Explorer<\/title>[\s\S]*shell/);
  assert.equal((await fetch(`${base}/r/ffffffffffff`)).status, 404);
  assert.equal((await fetch(`${base}/api/v1/reports/ffffffffffff`)).status, 404);
  assert.equal((await post(goodReport(), { Origin: 'https://evil.example' })).status, 403);
  server.close();
});

await test('pool: runs a few jobs at a time, finishes all of them, and a job that throws does not stop the rest', async () => {
  let running = 0, peak = 0, done = 0; const errors = [];
  const jobs = Array.from({ length: 20 }, (_, i) => async () => {
    running++; peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, 5));
    running--; done++;
    if (i === 3) throw new Error('boom');
  });
  await pool(jobs, 4, (e) => errors.push(e.message));
  assert.equal(done, 20);
  assert.equal(peak, 4);
  assert.deepEqual(errors, ['boom']);
  await pool([], 4);
});

await test('API: a disabled e-mail subscription is asked again, and it works only after the new confirmation', async () => {
  const { store, api, mails, tick } = setup();
  await api.subscribe({ kind: 'email', target: 'me@example.com', asn: 'AS3333' }, '1.1.1.1');
  api.confirm({ token: mails[0].token });
  const id = store.allActive()[0].id;
  store.disable(id, 1000);
  assert.equal(store.get(id).status, 'disabled');
  tick(7200);
  assert.equal((await api.subscribe({ kind: 'email', target: 'me@example.com', asn: 'AS3333' }, '1.1.1.2')).status, 202);
  assert.equal(store.get(id).status, 'pending');                  // asked again, not working yet
  assert.equal(store.allActive().length, 0);
  assert.equal(api.confirm({ token: mails[1].token }).status, 200);
  assert.equal(store.get(id).status, 'active');
  assert.equal(store.get(id).fails, 0);
});

await test('API: the limit of an AS counts the working subscriptions, and the unconfirmed ones have limits of their own', async () => {
  const { store, api } = setup({ maxPerAsn: 2, maxPendingPerAsn: 3, maxPending: 4, perIp: () => true, global: () => true });
  for (let i = 0; i < 3; i++) assert.equal((await api.subscribe({ kind: 'email', target: `p${i}@example.com`, asn: 'AS3333' }, `9.9.9.${i}`)).status, 202);
  assert.equal(store.countAsn('AS3333'), 0);                       // three waiting, none working
  assert.equal((await api.subscribe({ kind: 'email', target: 'p3@example.com', asn: 'AS3333' }, '9.9.9.9')).status, 503);   // too many waiting for this AS
  assert.equal((await api.subscribe({ kind: 'email', target: 'q0@example.com', asn: 'AS3334' }, '9.9.8.1')).status, 202);
  assert.equal((await api.subscribe({ kind: 'email', target: 'q1@example.com', asn: 'AS3335' }, '9.9.8.2')).status, 503);   // too many waiting in all
  const ids = store.allActive();
  assert.equal(ids.length, 0);
});

const outboxSetup = (send) => {
  const store = openStore(':memory:');
  let clock = 1000;
  const logs = [];
  const id = store.insert('webhook', 'https://hook.example.org/x', 'AS3333', 's', clock, 0, 0); store.activate(id, clock);
  const outbox = makeOutbox({ store, send, log: (m) => logs.push(m), now: () => clock });
  return { store, outbox, id, logs, tick: (n) => { clock += n; } };
};

await test('outbox: a message that went is deleted, and the messages of one subscription go out in order', async () => {
  const seen = [];
  const { store, outbox, id } = outboxSetup(async (sub, job) => { seen.push(job.n); });
  for (const n of [1, 2, 3]) outbox.enqueue(id, { n });
  assert.equal(store.outboxCount(), 3);
  await outbox.drain();
  assert.deepEqual(seen, [1, 2, 3]);
  assert.equal(store.outboxCount(), 0);
  assert.equal(store.get(id).last_sent, 1000);
});

await test('outbox: a failure keeps the message, waits, tries again, and the ones behind it wait too', async () => {
  let up = false; const seen = [];
  const { store, outbox, id, tick } = outboxSetup(async (sub, job) => { if (!up) throw new Error('down'); seen.push(job.n); });
  outbox.enqueue(id, { n: 1 }); outbox.enqueue(id, { n: 2 });
  await outbox.drain();
  assert.equal(store.outboxCount(), 2);                            // nothing lost
  assert.equal(store.get(id).fails, 1);
  await outbox.drain();                                            // too early: not tried again
  assert.equal(store.get(id).fails, 1);
  up = true; tick(RETRY[0] + 1);
  await outbox.drain();
  assert.deepEqual(seen, [1, 2]);                                  // in order, after the retry
  assert.equal(store.outboxCount(), 0);
  assert.equal(store.get(id).fails, 0);                            // a delivery that works clears the count
  assert.equal(store.get(id).status, 'active');
});

await test('outbox: a new message does not overtake one that is waiting to be tried again', async () => {
  const delivered = []; let first = true;
  const { outbox, id, tick } = outboxSetup(async (sub, job) => { if (job.n === 1 && first) { first = false; throw new Error('temporary'); } delivered.push(job.n); });
  outbox.enqueue(id, { n: 1 });
  await outbox.drain();
  tick(1);
  outbox.enqueue(id, { n: 2 });
  await outbox.drain();
  assert.deepEqual(delivered, []);                                 // 2 waits for 1
  tick(RETRY[0]);
  await outbox.drain();
  assert.deepEqual(delivered, [1, 2]);
});

await test('outbox: the row is given to the sender, and its id is the same in every attempt', async () => {
  const ids = []; let n = 0;
  const { outbox, id, tick } = outboxSetup(async (sub, job, row) => { ids.push(row.id); if (++n === 1) throw new Error('once'); });
  outbox.enqueue(id, { a: 1 });
  await outbox.drain(); tick(RETRY[0] + 1); await outbox.drain();
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1]);
});

await test('API: the limit of an AS is checked again at the confirmation', async () => {
  const { store, api, mails } = setup({ maxPerAsn: 1, perIp: () => true, global: () => true });
  await api.subscribe({ kind: 'email', target: 'a@example.com', asn: 'AS7' }, '1.1.1.1');
  await api.subscribe({ kind: 'email', target: 'b@example.com', asn: 'AS7' }, '1.1.1.2');
  assert.equal(api.confirm({ token: mails[0].token }).status, 200);
  assert.equal(api.confirm({ token: mails[1].token }).status, 429);          // the place was taken while it waited
  assert.equal(store.countAsn('AS7'), 1);
});

await test('API: the subscriptions that are switched off do not count for the limit of an address, and they are deleted after thirty days', async () => {
  const { store, api } = setup({ perIp: () => true, global: () => true });
  for (let i = 0; i < 20; i++) { const id = store.insert('email', 'me@example.com', `AS${100 + i}`, null, 1000, 0, 0); store.activate(id, 1000); store.disable(id, 5000); }
  assert.equal(store.countTarget('email', 'me@example.com'), 0);
  assert.equal((await api.subscribe({ kind: 'email', target: 'me@example.com', asn: 'AS3333' }, '1.1.1.1')).status, 202);
  assert.equal(store.find('email', 'me@example.com', 'AS3333').status, 'pending');   // it is a new subscription: it was not refused for the 20 that do not work
  assert.equal(store.purgeDisabled(5000 - 1), 0);                          // counted from the day it was switched off, not from the day it was confirmed
  assert.equal(store.purgeDisabled(5000 + 30 * 86400 + 1), 20);
  assert.equal(store.find('email', 'me@example.com', 'AS3333').status, 'pending');   // the one that is waiting stays
});

await test('API: two verifications of the same webhook and AS do not run together', async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const { store, api } = setup({ perIp: () => true, global: () => true, verifyWebhook: async (url, payload, secret, headers) => { await gate; return { status: 200, body: JSON.stringify({ challenge: headers['X-ASPA-Challenge'] }) }; } });
  const first = api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.2');
  const second = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.3');
  assert.equal(second.status, 409);                                        // the first one is still being checked
  release();
  const r = await first;
  assert.equal(r.status, 201);
  assert.equal(store.allActive().length, 1);
  // and a failed check removes only its own record, once it is over the same address can try again
  const { store: s2, api: a2 } = setup({ perIp: () => true, global: () => true, verifyWebhook: async () => ({ status: 500, body: '' }) });
  assert.equal((await a2.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.2')).status, 400);
  assert.equal((await a2.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/in', asn: 'AS3333' }, '2.2.2.3')).status, 400);
  assert.equal(s2.countAsn('AS3333'), 0);
});

await test('pulse: each source has its own count, and one that is down shows although the others work', () => {
  let t = 1000000;
  const p = makePulse(['aspas', 'invalid'], () => t, {});
  p.ok('aspas'); p.ok('invalid');
  assert.equal(p.summary(600000).invalid.ok, true);
  p.fail('invalid'); p.fail('invalid');
  assert.equal(p.summary(600000).invalid.ok, true);                        // two in a row is not yet down
  p.fail('invalid');
  const s = p.summary(600000);
  assert.equal(s.invalid.ok, false);
  assert.equal(s.invalid.failures_in_a_row, 3);
  assert.equal(s.aspas.ok, true);
  p.ok('invalid');
  assert.equal(p.summary(600000).invalid.ok, true);                        // read well again
  t += 3 * 600000 + 1;
  assert.equal(p.summary(600000).aspas.ok, false);                         // not read for three rounds
  assert.equal(makePulse(['x']).summary(1).x.ok, false);                   // never read
});

await test('pulse: track counts the failure and gives the error back', async () => {
  const p = makePulse(['leaks'], undefined, {});
  assert.equal(await p.track('leaks', async () => 7), 7);
  await assert.rejects(() => p.track('leaks', async () => { throw new Error('no file'); }), /no file/);
  assert.equal(p.get('leaks').failures, 1);
});

await test('outbox: after five failures the subscription is disabled and its messages are dropped; a message that arrives later does not wake it', async () => {
  const { store, outbox, id, tick } = outboxSetup(async () => { throw new Error('down'); });
  outbox.enqueue(id, { n: 1 });
  for (let i = 0; i < MAX_FAILS; i++) { await outbox.drain(); tick(RETRY[RETRY.length - 1] + 1); }
  assert.equal(store.get(id).status, 'disabled');
  assert.equal(store.outboxCount(), 0);
  outbox.enqueue(id, { n: 2 });
  await outbox.drain();
  assert.equal(store.outboxCount(), 0);                            // dropped, not sent
  assert.equal(store.get(id).status, 'disabled');
});

await test('outbox: old messages are dropped, an unsubscribed one is cleaned, and the subscriptions go on in parallel', async () => {
  const seen = []; let running = 0, peak = 0;
  const { store, outbox, id, tick } = outboxSetup(async (sub, job) => { running++; peak = Math.max(peak, running); await new Promise((r) => setTimeout(r, 5)); running--; seen.push([sub.id, job.n]); });
  outbox.enqueue(id, { n: 'old' });
  tick(2 * 86400 + 1);
  outbox.enqueue(id, { n: 'new' });
  const ids = [id];
  for (let i = 0; i < 5; i++) { const x = store.insert('webhook', `https://h${i}.example.org/x`, 'AS3333', 's', 1000, 0, 0); store.activate(x, 1000); ids.push(x); outbox.enqueue(x, { n: i }); }
  const gone = store.insert('webhook', 'https://gone.example.org/x', 'AS3333', 's', 1000, 0, 0); store.activate(gone, 1000); outbox.enqueue(gone, { n: 'x' }); store.remove(gone);
  await outbox.drain();
  assert.deepEqual(seen.filter(([i]) => i === id).map(([, n]) => n), ['new']);   // the old one was not sent
  assert.equal(seen.length, 6);
  assert.ok(peak > 1);
  assert.equal(store.outboxCount(), 0);
});

// ---- alerts on invalid announcements ----
const lastDoc = () => ({ generated: '2026-10-18T12:00:00Z', from: '2026-10-18T11:51:00Z', to: '2026-10-18T12:00:00Z', min: 5, origins: { AS100: { invalid: 30, announcements: 300, prefixes: [{ prefix: '192.0.2.0/24', invalid: 20 }, { prefix: '198.51.100.0/24', invalid: 10 }] }, AS200: { invalid: 6, announcements: 10, prefixes: [] } } });
const isub = (id, asn, min) => ({ id, asn, invalid_min: min });

await test('invalid alerts: sent when the threshold is reached, once for six hours, and only to those who asked', () => {
  const subs = [isub(1, 'AS100', 10), isub(2, 'AS100', 50), isub(3, 'AS200', 5), isub(4, 'AS200', 0), isub(5, 'AS300', 5)];
  let r = dueInvalid(lastDoc(), subs, {}, 10000);
  assert.deepEqual(r.events.map((e) => e.sub.id), [1, 3]);               // 2: 30 < 50, 4: no threshold, 5: not in the file
  assert.deepEqual(r.alerts, { 1: 10000, 3: 10000 });
  r = dueInvalid(lastDoc(), subs, r.alerts, 10000 + 600);
  assert.deepEqual(r.events, []);                                        // the next run, still there: not again
  r = dueInvalid(lastDoc(), subs, r.alerts, 10000 + COOLDOWN);
  assert.deepEqual(r.events.map((e) => e.sub.id), [1, 3]);               // six hours later, again
  assert.deepEqual(dueInvalid(lastDoc(), subs, { 9: 1 }, 10 * COOLDOWN).alerts, { 1: 10 * COOLDOWN, 3: 10 * COOLDOWN });   // old marks are forgotten
  assert.deepEqual(dueInvalid({}, subs, {}, 1).events, []);
  assert.deepEqual(dueInvalid(null, subs, {}, 1).events, []);
});

await test('invalid alerts: the words', () => {
  const [e] = dueInvalid(lastDoc(), [isub(1, 'AS100', 10)], {}, 1).events;
  const t = describeInvalid(e);
  assert.match(t, /^AS100 was the origin of 30 announcements that the ASPAs prove invalid \(10% of its 300\)/);
  assert.match(t, /192\.0\.2\.0\/24 \(20\), 198\.51\.100\.0\/24 \(10\)/);
  assert.match(describeInvalid({ asn: 'AS1', invalid: 5, announcements: 0, prefixes: [], from: 'a', to: 'b' }), /^AS1 was the origin of 5 announcements that the ASPAs prove invalid, seen/);
});

const hop = (customer, next, ...providers) => ({ customer, next, providers });
await test('invalid alerts: the mail says which hops the ASPAs exclude, shows the path and what the subscriber can look at', () => {
  const doc = lastDoc();
  doc.origins.AS100.breaks = [
    { invalid: 18, paths: 3, hops: [hop('AS100', 'AS60', 'AS10', 'AS20'), hop('AS30', 'AS70', 'AS40')], path: '50 30 70 60 100', path_invalid: 12 },
    { invalid: 7, paths: 1, hops: [hop('AS10', 'AS61', 'AS1', 'AS2', 'AS3', 'AS4', 'AS5', 'AS6', 'AS7', 'AS8'), hop('AS31', 'AS61', 'AS0')], path: '31 61 10 100', path_invalid: 1 },
  ];
  const [e] = dueInvalid(doc, [isub(1, 'AS100', 10)], {}, 1).events;
  const lines = explainInvalid(e, 'https://aspa.example'), t = lines.join('\n');
  assert.equal(lines[0], describeInvalid(e));
  assert.match(t, /18 of the 30:\n- AS100 passed the route to AS60: the ASPA of AS100 lists AS10 and AS20, not AS60\.\n- AS30 received it from AS70: the ASPA of AS30 lists AS40, not AS70\./);
  assert.match(t, /\(12 announcements; the origin is the last AS\):\n {2}50 30 70 60 100\n {2}https:\/\/aspa\.example\/network\.html#path=50\+30\+70\+60\+100&from=down/);
  assert.match(t, /lists AS1, AS2, AS3, AS4, AS5, AS6 and 2 more, not AS61\./);
  assert.match(t, /the ASPA of AS31 lists no provider\./);
  assert.match(t, /\(1 announcement; /);
  assert.match(t, /The other 5 break at other hops\./);
  assert.match(t, /Your ASPA does not list AS60\. If it is a provider of yours/);          // AS61 is a hop of another network
  assert.ok(/^[\x20-\x7e\n]*$/.test(t));                                                   // the mail is plain ASCII
});

await test('invalid alerts: the mail when all break at the same hops, when no hop is of the subscriber, and when the file has no hops', () => {
  const e = { asn: 'AS100', invalid: 20, announcements: 58, prefixes: [], from: 'a', to: 'b', breaks: [{ invalid: 20, paths: 1, hops: [hop('AS10', 'AS60', 'AS1'), hop('AS30', 'AS70', 'AS40')], path: '30 70 60 10 100', path_invalid: 20 }] };
  const t = explainInvalid(e, 'https://aspa.example').join('\n');
  assert.match(t, /\nAll 20:\n/);
  assert.doesNotMatch(t, /break at other hops|Your ASPA does not list/);
  assert.match(t, /None of these hops is about your ASPA\./);
  const [plain] = dueInvalid(lastDoc(), [isub(1, 'AS100', 10)], {}, 1).events;
  assert.deepEqual(plain.breaks, []);
  assert.deepEqual(explainInvalid(plain, 'https://aspa.example'), [describeInvalid(plain)]);
});

await test('API: the threshold is kept only as a whole number in range, for an AS', async () => {
  const { store, api, mails } = setup({ statusOpen: true });
  await api.subscribe({ kind: 'email', target: 'a@example.com', asn: 'AS1', invalid: 50 }, '4.4.4.1');
  assert.equal(mails[0].invalid, 50);
  assert.equal(store.find('email', 'a@example.com', 'AS1').invalid_min, 50);
  for (const bad of [4, 100001, 7.5, '10', true]) assert.equal((await api.subscribe({ kind: 'email', target: 'b@example.com', asn: 'AS1', invalid: bad }, '4.4.4.2')).status, 400, String(bad));
  assert.equal((await api.subscribe({ kind: 'email', target: 'c@example.com', topic: 'status', invalid: 10 }, '4.4.4.3')).status, 400);
  await api.subscribe({ kind: 'email', target: 'd@example.com', asn: 'AS1' }, '4.4.4.4');
  assert.equal(store.find('email', 'd@example.com', 'AS1').invalid_min, 0);
  const w = await api.subscribe({ kind: 'webhook', target: 'https://hooks.example.org/i', asn: 'AS2', invalid: 5 }, '4.4.4.5');
  assert.equal(w.body.invalid, 5);
});


await test('API: a webhook that was switched off and is subscribed again keeps what was asked this time', async () => {
  const { store, api } = setup({ perIp: () => true, global: () => true });
  const t = 'https://hooks.example.org/in';
  assert.equal((await api.subscribe({ kind: 'webhook', target: t, asn: 'AS3333' }, '2.2.2.2')).status, 201);
  const id = store.allActive()[0].id;
  assert.equal(store.get(id).leaks, 0);
  store.disable(id, 1000);
  const r = await api.subscribe({ kind: 'webhook', target: t, asn: 'AS3333', leaks: true, invalid: 25 }, '2.2.2.2');
  assert.equal(r.status, 201);
  const row = store.get(id);
  assert.equal(row.status, 'active');
  assert.equal(row.leaks, 1);
  assert.equal(row.invalid_min, 25);
  assert.equal(row.disabled_at, null);
});

await test('store: the queue and the state are written together, or not at all', () => {
  const store = openStore(':memory:');
  const sub = store.insert('email', 'a@example.com', 'AS1', null, 1000);
  assert.throws(() => store.transaction(() => { store.outboxAdd(sub, '{}', 1000); store.setState('committed', [1]); throw new Error('crash'); }), /crash/);
  assert.equal(store.outboxCount(), 0);
  assert.equal(store.getState('committed'), null);
  store.transaction(() => { store.outboxAdd(sub, '{}', 1000); store.setState('committed', [1]); });
  assert.equal(store.outboxCount(), 1);
  assert.deepEqual(store.getState('committed'), [1]);
});

await test('webhook post: the whole exchange has a limit, also when the peer answers a byte at a time', async () => {
  let destroyed = false;
  const slow = (opts, cb) => {
    const handlers = {};
    const res = { statusCode: 200, setEncoding() {}, on(e, f) { handlers[e] = f; return res; }, destroy() {} };
    let t;
    const req = { on() { return req; }, destroy() { destroyed = true; clearInterval(t); handlers.close && handlers.close(); },
      end() { setImmediate(() => { cb(res); t = setInterval(() => handlers.data && handlers.data('x'), 10); }); } };
    return req;
  };
  const t0 = Date.now();
  await assert.rejects(() => post('https://hooks.example.org/a', {}, { lookup: async () => [{ address: '93.184.216.34', family: 4 }], request: slow, timeoutMs: 5000, deadlineMs: 80 }), /timeout/);
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(destroyed, true);
  await assert.rejects(() => post('https://hooks.example.org/a', {}, { lookup: () => new Promise(() => {}), deadlineMs: 50 }), /timeout/);     // a name that never resolves
});

await test('mail: a sendmail that hangs is killed and the delivery fails', async () => {
  let killed = null;
  const run = () => ({ stderr: { on() {} }, on() {}, kill(sig) { killed = sig; }, stdin: { on() {}, end() {} } });
  await assert.rejects(() => sendmail('hello', 'n@x.org', 'a@example.com', { run, timeoutMs: 30 }), /in time/);
  assert.equal(killed, 'SIGKILL');
});

await test('pulse: the delivery of the queue is a source of its own', async () => {
  const p = makePulse(['aspas', 'delivery'], undefined, {});
  p.ok('aspas');
  for (let i = 0; i < 5; i++) { p.ok('aspas'); await assert.rejects(() => p.track('delivery', async () => { throw new Error('db'); })); }
  const s = p.summary(600000);
  assert.equal(s.aspas.ok, true);                                          // reading works, and does not clear the failures of the delivery
  assert.equal(s.delivery.failures_in_a_row, 5);
  assert.equal(s.delivery.ok, false);
});


await test('mail: an error on the pipe to sendmail (EPIPE) fails the delivery and does not end the process', async () => {
  const handlers = {};
  const run = () => ({ stderr: { on() {} }, on(e, f) { handlers[e] = f; }, kill() {}, stdin: { on(e, f) { handlers['stdin.' + e] = f; }, end() { setImmediate(() => { handlers['stdin.error'](new Error('write EPIPE')); handlers.close(1); }); } } });
  await assert.rejects(() => sendmail('hello', 'n@x.org', 'a@example.com', { run }), /did not take the message: write EPIPE/);
});

await test('outbox: an error of the queue itself (the database) reaches the caller, a failure of a recipient does not', async () => {
  const a = outboxSetup(async () => { throw new Error('recipient down'); });
  a.outbox.enqueue(a.id, { n: 1 });
  await a.outbox.drain();                                           // normal: retried later, no error for the caller
  const b = outboxSetup(async () => {});
  b.outbox.enqueue(b.id, { n: 1 });
  b.store.outboxDone = () => { throw new Error('SQLITE_IOERR'); };
  b.store.failed = () => { throw new Error('SQLITE_IOERR'); };          // and the counter of failures cannot be saved either
  await assert.rejects(() => b.outbox.drain(), /could not be processed: SQLITE_IOERR/);
  const p = makePulse(['delivery']);
  await assert.rejects(() => p.track('delivery', () => b.outbox.drain()));
  assert.equal(p.get('delivery').failures, 1);
});


await test('pulse: a source that is read well but whose data is old is not ok', () => {
  let t = Date.UTC(2026, 9, 20, 12, 0, 0);
  const p = makePulse(['invalid', 'leaks', 'delivery'], () => t, { invalid: 1800, leaks: 36 * 3600 });
  p.ok('invalid', t - 600 * 1000); p.ok('leaks', t - 20 * 3600 * 1000); p.ok('delivery');
  let s = p.summary(60000 * 10);
  assert.equal(s.invalid.ok, true); assert.equal(s.leaks.ok, true); assert.equal(s.delivery.ok, true);
  for (let i = 0; i < 4; i++) { t += 600 * 1000; p.ok('invalid', t - 3 * 86400 * 1000); p.ok('delivery'); }     // read well every ten minutes, always the same old file
  s = p.summary(60000 * 10);
  assert.equal(s.invalid.ok, false);
  assert.equal(s.invalid.failures_in_a_row, 0);
  assert.ok(s.invalid.data_age_seconds >= 3 * 86400);
  assert.equal(s.delivery.ok, true);                                       // no age for the queue
  const fresh = makePulse(['invalid'], () => t, { invalid: 1800 });
  fresh.ok('invalid');                                                      // a read with no date of the data is not fresh either
  assert.equal(fresh.summary(600000).invalid.ok, false);
});

await test('outbox: a subscription with a long queue does not take the round from the others', async () => {
  const { store, outbox, id } = outboxSetup(async () => {});
  const b = store.insert('webhook', 'https://b.example.org/x', 'AS2', 's', 1000, 0, 0); store.activate(b, 1000);
  const c = store.insert('webhook', 'https://c.example.org/x', 'AS3', 's', 1000, 0, 0); store.activate(c, 1000);
  for (let i = 0; i < 40; i++) store.outboxAdd(id, '{}', 1000);
  store.outboxAdd(b, '{}', 1000); store.outboxAdd(c, '{}', 1000);
  const rows = store.outboxDue(1000, 30, 8);
  const by = {}; for (const r of rows) by[r.sub_id] = (by[r.sub_id] || 0) + 1;
  assert.deepEqual(by, { [id]: 8, [b]: 1, [c]: 1 });                         // the old limit of 30 would have been all for the first
  assert.deepEqual(rows.filter((r) => r.sub_id === id).map((r) => r.id), [1, 2, 3, 4, 5, 6, 7, 8]);     // in order
  await outbox.drain();
  assert.equal(store.outboxCount(), 0);                                      // and a drain goes on in rounds until all has gone
});


await test('outbox: an error of the database after a delivery that went is not a failure of the recipient', async () => {
  const { store, outbox, id, logs } = outboxSetup(async () => {});
  outbox.enqueue(id, { n: 1 });
  const done = store.outboxDone;
  store.outboxDone = () => { throw new Error('SQLITE_BUSY'); };
  await assert.rejects(() => outbox.drain(), /SQLITE_BUSY/);
  assert.equal(store.get(id).fails, 0);                                      // the webhook answered: nothing is counted against it
  assert.equal(store.get(id).last_sent, null);                               // and the delivery is not recorded either: the two are written together
  assert.equal(store.outboxCount(), 1);                                      // so the message goes again (at least once)
  assert.ok(!logs.some((l) => /failed:/.test(l) && /subscription 1 \(/.test(l)));
  store.outboxDone = done;
  await outbox.drain();
  assert.equal(store.outboxCount(), 0);
});

await test('outbox: a call that comes while a drain runs waits for it and has its outcome', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const { outbox, id } = outboxSetup(async () => { await gate; });
  outbox.enqueue(id, { n: 1 });
  const first = outbox.drain();
  const second = outbox.drain();
  assert.equal(first, second);                                               // the same promise: the second is not "done" before the first
  let settled = false; second.then(() => { settled = true; });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(settled, false);                                              // still running
  release();
  await second;
  assert.equal(settled, true);
});


await test('reports: an expired one is not served even if the clean-up has not run, and the new ones have 128 bits', async () => {
  const { api, tick, store } = setup({ perIp: () => true, perIpReport: () => true, globalReport: () => true });
  const made = api.createReport(goodReport(), '1.1.1.1');
  assert.match(made.body.id, /^[0-9a-f]{32}$/);
  tick(30 * 86400 - 10);
  assert.equal(api.getReport(made.body.id).status, 200);
  assert.ok(api.reportPage(made.body.id, '<html><head><title>x</title></head><body></body></html>'));
  tick(20);                                                                  // thirty days and ten seconds: past the expiry, the record is still there
  assert.equal(store.countReports(), 1);
  assert.equal(api.getReport(made.body.id).status, 404);
  assert.equal(api.reportPage(made.body.id, '<html><head><title>x</title></head><body></body></html>'), null);
  store.addReport('0123456789ab', 1000, 'path', 't', JSON.stringify(goodReport()));        // the 48-bit ones made before are still read, until they expire
  assert.equal(api.getReport('0123456789ab').status, 404);                   // (this one is old: expired)
  store.addReport('abcdef012345', 1000 + 30 * 86400 - 5, 'path', 't', JSON.stringify(goodReport()));
  assert.equal(api.getReport('abcdef012345').status, 200);
});

await test('reports: an address has a limit for the day as well as for the hour', () => {
  let t = 0;
  const { api } = setup({ perIpReport: limiter(1000, 3600, () => t), perIpReportDay: limiter(3, 86400, () => t), globalReport: () => true, maxReports: 1000 });
  for (let i = 0; i < 3; i++) { t += 3700; assert.equal(api.createReport(goodReport(), '5.5.5.5').status, 201); }
  t += 3700;
  assert.equal(api.createReport(goodReport(), '5.5.5.5').status, 429);
  assert.equal(api.createReport(goodReport(), '5.5.5.6').status, 201);
});

await test('limits: an IPv6 visitor is one /64, an IPv4 visitor one address', () => {
  assert.equal(clientKey('198.51.100.7'), '198.51.100.7');
  assert.equal(clientKey('::ffff:198.51.100.7'), '198.51.100.7');
  assert.equal(clientKey('2001:db8:1:2::1'), '2001:db8:1:2::/64');
  assert.equal(clientKey('2001:0db8:0001:0002:ffff:0:0:9'), '2001:db8:1:2::/64');
  assert.equal(clientKey('2001:db8::1'), '2001:db8:0:0::/64');
  assert.notEqual(clientKey('2001:db8:1:3::1'), clientKey('2001:db8:1:2::1'));
  const l = limiter(2, 3600, () => 0);
  assert.deepEqual([1, 2, 3].map((i) => l(clientKey(`2001:db8:1:2::${i}`))), [true, true, false]);   // three addresses of one /64 share its two
});

await test('limiter: a flood of new keys forgets the oldest ones one at a time, not every key at once', () => {
  const l = limiter(1, 3600, () => 0, 3);
  assert.equal(l('a'), true);
  assert.equal(l('b'), true);
  assert.equal(l('b'), false);
  for (const k of ['c', 'd']) l(k);                                        // four keys: 'a', the least used, is forgotten
  assert.equal(l('b'), false);                                             // 'b' keeps its window
  assert.equal(l('a'), true);
});

await test('API: requests that nobody confirmed do not take the places of the owner of an address', async () => {
  const { store, api, mails, tick } = setup({ perIp: () => true, global: () => true, perTargetFrom: () => true });
  for (let i = 1; i <= 20; i++) assert.equal((await api.subscribe({ kind: 'email', target: 'victim@example.org', asn: `AS${i}` }, '203.0.113.9')).status, 202);
  for (let day = 0; day < 3; day++) {                                      // the requests are asked again every day, so that they are never purged
    tick(86400);
    for (let i = 1; i <= 20; i++) await api.subscribe({ kind: 'email', target: 'victim@example.org', asn: `AS${i}` }, '203.0.113.9');
  }
  const before = mails.length;
  assert.equal((await api.subscribe({ kind: 'email', target: 'victim@example.org', asn: 'AS3333' }, '198.51.100.1')).status, 202);
  assert.equal(mails.length, before + 1);                                  // the owner gets the confirmation
  assert.equal(api.confirm({ token: mails[mails.length - 1].token }).status, 200);
  assert.equal(store.countTarget('email', 'victim@example.org'), 1);       // only the working subscription counts
});

await test('API: one network may ask a few confirmations for one address a day; another network is not affected', async () => {
  const { api, mails, tick } = setup({ perIp: () => true, global: () => true });
  for (let i = 1; i <= 3; i++) assert.equal((await api.subscribe({ kind: 'email', target: 'x@example.org', asn: `AS${i}` }, '203.0.113.9')).status, 202);
  const r = await api.subscribe({ kind: 'email', target: 'x@example.org', asn: 'AS4' }, '203.0.113.9');
  assert.equal(r.status, 429);
  assert.match(r.body.error, /from your network/);
  assert.equal(mails.length, 3);
  assert.equal((await api.subscribe({ kind: 'email', target: 'x@example.org', asn: 'AS4' }, '198.51.100.1')).status, 202);
  assert.equal(mails.length, 4);
  tick(86400 + 1);
  assert.equal((await api.subscribe({ kind: 'email', target: 'x@example.org', asn: 'AS5' }, '203.0.113.9')).status, 202);
});

await test('API: the link of a subscription that was switched off does not say it is active', async () => {
  const { store, api, mails } = setup();
  await api.subscribe({ kind: 'email', target: 'off@example.com', asn: 'AS3333' }, '1.1.1.1');
  const id = store.find('email', 'off@example.com', 'AS3333').id;
  store.activate(id, 1000); store.disable(id, 2000);
  const r = api.confirm({ token: mails[0].token });
  assert.equal(r.status, 404);
  assert.match(r.body.error, /switched off/);
  assert.equal(store.get(id).status, 'disabled');
});

await test('HTTP: a path that the URL parser would change is refused, so nginx and the service agree on the route', async () => {
  const { api, mails } = setup();
  const server = http.createServer(httpHandler(api, { site: 'https://aspa.example.org' }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const raw = (path) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: server.address().port, path, method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject);
    req.end(JSON.stringify({ kind: 'email', target: 'r@example.com', asn: 'AS1' }));
  });
  assert.equal(await raw('/api/v1/reports\\..\\subscriptions'), 400);
  assert.equal(await raw('/api/v1/reports/../subscriptions'), 400);
  assert.equal(mails.length, 0);
  assert.equal(await raw('/api/v1/subscriptions'), 202);
  await new Promise((r) => server.close(r));
});

await test('outbox: a slow subscription gives up its worker after its time budget, and the others go before the rest of its queue', async () => {
  let clock = 1000, ms = 0;
  const store = openStore(':memory:');
  const slow = store.insert('webhook', 'https://slow.example.org/', 'AS1', 's', clock); store.activate(slow, clock);
  const fast = store.insert('webhook', 'https://fast.example.org/', 'AS1', 'f', clock); store.activate(fast, clock);
  const order = [];
  const send = async (sub) => { order.push(sub.id === slow ? 's' : 'f'); if (sub.id === slow) ms += 14000; };
  const outbox = makeOutbox({ store, send, now: () => clock, clock: () => ms, concurrency: 1, budgetMs: 30000 });
  for (let i = 0; i < 10; i++) outbox.enqueue(slow, { n: i });
  outbox.enqueue(fast, { n: 0 });
  await outbox.drain();
  assert.ok(order.indexOf('f') <= 3, order.join(''));                      // the fast one is not behind ten slow deliveries
  assert.equal(order.filter((x) => x === 's').length, 10);                  // and the slow queue is still delivered, in later rounds
  assert.equal(store.outboxCount(), 0);
});

await test('store: the bytes of the reports are kept up to date without reading them all again', () => {
  const s = openStore(':memory:');
  assert.equal(s.reportBytes(), 0);
  s.addReport('a'.repeat(32), 100, 'other', 't', JSON.stringify({ title: 'è' }));
  s.addReport('b'.repeat(32), 200, 'other', 't', '{"x":1}');
  const sum = () => s.reportBytes();
  assert.equal(sum(), Buffer.byteLength(JSON.stringify({ title: 'è' })) + 7);
  assert.equal(s.purgeReports(150), 1);
  assert.equal(sum(), 7);
});

await test('mail: the domain of an address must have its mail servers on the public Internet', async () => {
  const dnsOf = (mx, hosts) => ({
    resolveMx: async (d) => { if (mx[d] === undefined) { const e = new Error('nodata'); e.code = 'ENODATA'; throw e; } if (mx[d] === null) { const e = new Error('nx'); e.code = 'ENOTFOUND'; throw e; } return mx[d]; },
    lookup: async (h) => { if (!hosts[h]) throw new Error('no address'); return hosts[h].map((address) => ({ address, family: address.includes(':') ? 6 : 4 })); },
  });
  const ok = (d, mx, hosts) => mailDomainOk(d, dnsOf(mx, hosts));
  assert.equal(await ok('example.org', { 'example.org': [{ exchange: 'mx.example.org', priority: 10 }] }, { 'mx.example.org': ['198.51.99.1'] }), true);
  assert.equal(await ok('example.org', { 'example.org': [{ exchange: 'mx.example.org', priority: 10 }] }, { 'mx.example.org': ['10.0.0.5'] }), false);       // a private network
  assert.equal(await ok('example.org', { 'example.org': [{ exchange: 'a.example.org', priority: 10 }, { exchange: 'b.example.org', priority: 20 }] }, { 'a.example.org': ['198.51.99.1'], 'b.example.org': ['127.0.0.1'] }), false);
  assert.equal(await ok('example.org', {}, { 'example.org': ['2001:4860::1'] }), true);                      // no MX: the domain itself
  assert.equal(await ok('example.org', {}, { 'example.org': ['::1'] }), false);
  assert.equal(await ok('example.org', { 'example.org': [{ exchange: '', priority: 0 }] }, {}), false);       // null MX: takes no mail
  assert.equal(await ok('example.org', { 'example.org': null }, {}), false);                                 // no such domain
});

await test('mail: name servers that do not answer say nothing about the domain, and are asked a second time', async () => {
  const mx = [{ exchange: 'mx.example.org', priority: 10 }];
  const lookup = async () => [{ address: '198.51.99.1', family: 4 }];
  const fail = (code) => { const e = new Error(code); e.code = code; return e; };
  let asked = 0;
  assert.equal(await mailDomainOk('slow.example', { resolveMx: () => { asked++; return new Promise(() => {}); }, timeoutMs: 20 }), null);
  assert.equal(asked, 2);
  asked = 0;                                                                // slow the first time, answered the second: the address is taken
  assert.equal(await mailDomainOk('example.org', { resolveMx: () => (++asked === 1 ? new Promise(() => {}) : Promise.resolve(mx)), lookup, timeoutMs: 20 }), true);
  asked = 0;
  assert.equal(await mailDomainOk('example.org', { resolveMx: async () => { if (++asked === 1) throw fail('ESERVFAIL'); return mx; }, lookup }), true);
  assert.equal(await mailDomainOk('example.org', { resolveMx: async () => { throw fail('ETIMEOUT'); }, lookup }), null);
  asked = 0;                                                                // the address of the mail server: a failure of the resolver, then an answer
  assert.equal(await mailDomainOk('example.org', { resolveMx: async () => mx, lookup: async (h, o) => { if (++asked === 1) throw fail('EAI_AGAIN'); return lookup(h, o); } }), true);
  asked = 0;                                                                // an answer that says no is final: nobody is asked again
  assert.equal(await mailDomainOk('example.org', { resolveMx: async () => { asked++; throw fail('ENOTFOUND'); }, lookup }), false);
  assert.equal(asked, 1);
});

await test('API: when the mail servers of a domain cannot be looked up the answer says to try again, and nothing is stored', async () => {
  const { store, api, mails } = setup({ perIp: () => true, mailDomainOk: async () => null });
  const r = await api.subscribe({ kind: 'email', target: 'x@example.org', asn: 'AS1' }, '1.1.1.1');
  assert.equal(r.status, 503);
  assert.match(r.body.error, /try again/);
  assert.doesNotMatch(r.body.error, /no mail server/);
  assert.equal(mails.length, 0);
  assert.equal(store.counts().length, 0);
});

await test('API: an address whose domain cannot receive mail on the public Internet is refused, before anything is stored', async () => {
  const { store, api, mails } = setup({ perIp: () => true, mailDomainOk: async (d) => d !== 'lan.example' });
  const r = await api.subscribe({ kind: 'email', target: 'x@lan.example', asn: 'AS1' }, '1.1.1.1');
  assert.equal(r.status, 400);
  assert.equal(mails.length, 0);
  assert.equal(store.counts().length, 0);
});

await test('API: an address answers alike whether or not it is subscribed already, also once the limits are used', async () => {
  const { store, api, mails } = setup({ perIp: () => true, global: () => true });
  await api.subscribe({ kind: 'email', target: 's@example.org', asn: 'AS1' }, '198.51.100.1');
  api.confirm({ token: mails[0].token });                                   // AS1 is subscribed, AS2 and AS3 are not
  assert.equal(store.find('email', 's@example.org', 'AS1').status, 'active');
  const from = '203.0.113.7';
  const answers = [];
  for (const asn of ['AS1', 'AS2', 'AS1', 'AS3']) answers.push((await api.subscribe({ kind: 'email', target: 's@example.org', asn }, from)).status);
  assert.deepEqual(answers, [202, 202, 202, 429]);                           // the subscribed AS uses the limit of the network as the others do
});

await test('API: the answer comes before the confirmation is sent, and a request whose message could not go is removed', async () => {
  let fail;
  const failing = new Promise((_, rej) => { fail = rej; });
  const logs = [];
  const { store, api } = setup({ perIp: () => true, sendConfirmation: () => failing, log: (m) => logs.push(m) });
  const r = await api.subscribe({ kind: 'email', target: 'f@example.org', asn: 'AS5' }, '1.1.1.1');
  assert.equal(r.status, 202);                                               // answered while the mailer is still working
  assert.equal(store.find('email', 'f@example.org', 'AS5').status, 'pending');
  fail(new Error('mailer down'));
  await new Promise((res) => setImmediate(res));
  assert.equal(store.find('email', 'f@example.org', 'AS5'), null);
  assert.match(logs.join(' '), /mailer down/);
});

await test('changes: one subscription gets a limited number of change messages a day, then one notice, then nothing until the day is over', () => {
  let t = 0;
  const b = changeBudget(3, 100, () => t);
  assert.deepEqual([1, 2, 3, 4, 5].map(() => b(7)), ['send', 'send', 'send', 'notice', 'skip']);
  assert.equal(b(8), 'send');                                                // another subscription has its own
  t = 101;
  assert.equal(b(7), 'send');
});

await test('HTTP: the health through nginx says only what the status page reads; the whole of it only on the host', async () => {
  const { api } = setup();
  const full = { ok: true, last_poll: 'x', failures_in_a_row: 0, poll_seconds: 600, outbox_pending: 3, disabled_subscriptions: 1, reports: 9, report_bytes: 99 };
  const server = http.createServer(httpHandler(api, { site: 'https://aspa.example.org', health: () => full }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/subscriptions/health`;
  assert.deepEqual(await (await fetch(url, { headers: { 'X-Real-IP': '198.51.100.1' } })).json(), { ok: true, last_poll: 'x', failures_in_a_row: 0, poll_seconds: 600 });
  assert.deepEqual(await (await fetch(url)).json(), full);
  await new Promise((r) => server.close(r));
});

await test('reports: the short ids of before 1.47.6 are read only until the last of them has expired', () => {
  assert.equal(legacyIdOk('0123456789ab', LEGACY_ID_UNTIL - 1), true);
  assert.equal(legacyIdOk('0123456789ab', LEGACY_ID_UNTIL), false);
  assert.equal(legacyIdOk('0'.repeat(32), LEGACY_ID_UNTIL + 86400 * 365), true);
  assert.equal(LEGACY_ID_UNTIL, Date.parse('2026-11-20T00:00:00Z') / 1000);
});

await test('webhooks: the AS112 servers are not public receivers', () => {
  for (const ip of ['192.31.196.1', '192.52.193.1', '192.175.48.6', '2620:4f:8000::1']) assert.equal(isPublicIp(ip), false, ip);
  assert.equal(isPublicIp('192.31.197.1'), true);
});

await test('mail: no header value can carry a line break, whatever the configuration', () => {
  const m = compose({ from: 'n@example.org', fromName: 'X\r\nBcc: a@b.c', to: 'r@example.org', subject: 's', text: 't', replyTo: 'r@x.y\nBcc: b@c.d', unsubscribeUrl: 'https://x/\r\nX: y', domain: 'example.org' });
  for (const [, v] of m.headers) assert.ok(!/[\r\n]/.test(v), v);
});

await test('rtr: a statistical anomaly is told only above its median and, for the times, above a floor a fault would cross', () => {
  // Fort on 2026-11-10: a sync 9 s after the previous one, of 0.7 s, against a baseline of 600 s to the millisecond
  const fort = { at: '2026-11-10T07:48:54Z', severity: 'high', category: 'statistical', trigger: 'interval_since_ns', z: { interval_since_ns: -90638.4, sync_duration_ns: 341.5 }, raw: { interval_since_ns: 8906063216, sync_duration_ns: 738510280, vrp_announced: 783 } };
  assert.equal(worthTelling(fort), null);
  assert.equal(worthTelling({ ...fort, z: { interval_since_ns: 8.1 }, raw: { interval_since_ns: 600e9 } }), null);   // 600 s: the usual refresh
  const gap = { ...fort, z: { interval_since_ns: 40 }, raw: { interval_since_ns: 3600e9 } };
  assert.equal(worthTelling(gap), gap);                                                                     // an hour without a sync
  // Cloudflare on 2026-11-12: a node stalled on its serial is asked again every hour, and each empty sync was an anomaly of its own
  const idle = { at: '2026-11-12T05:49:43Z', severity: 'high', category: 'statistical', trigger: 'interval_since_ns', z: { interval_since_ns: 11.8 }, raw: { aspa_announced: 0, aspa_withdrawn: 0, interval_since_ns: 3600368042763, sync_duration_ns: 345748743, vrp_announced: 0, vrp_withdrawn: 0 } };
  assert.equal(worthTelling(idle), null);                                                                   // nothing new, an hour later: the stall says it
  assert.equal(worthTelling({ ...idle, z: {} }), null);
  const late = { ...idle, raw: { ...idle.raw, vrp_announced: 12 } };
  assert.equal(worthTelling(late), late);                                                                   // an hour late with changes: told
  // Fort on 2026-11-12: its deltas announce and withdraw records that did not change, so its counts of VRPs are muted in the alerts
  const churn = { at: '2026-11-12T19:20:01Z', severity: 'high', category: 'statistical', trigger: 'vrp_announced', z: { vrp_announced: 34.8, vrp_withdrawn: 34.7 }, raw: { aspa_announced: 0, aspa_withdrawn: 0, interval_since_ns: 600e9, sync_duration_ns: 7e8, vrp_announced: 5330, vrp_withdrawn: 5316 } };
  const MUTE = ['vrp_announced', 'vrp_withdrawn'];
  assert.equal(worthTelling(churn), churn);
  // the monitor's records on stale data: the stall is told by the serial (watchRtr), the return to older data is told in words
  assert.equal(worthTelling({ category: 'structural', trigger: 'data_stale', severity: 'high' }), null);
  const back = { at: '2026-11-14T15:52:12Z', cache: 'Cloudflare', category: 'structural', trigger: 'data_regressed', severity: 'high' };
  assert.equal(worthTelling(back), back);
  assert.match(describeRtrEvent(back), /Cloudflare.*went back to data that it had served before\. A router that follows it now holds an older set/);
  assert.equal(worthTelling(churn, MUTE), null);
  assert.equal(worthTelling({ ...churn, z: {} }, MUTE), null);
  assert.equal(worthTelling({ ...churn, z: { ...churn.z, aspa_withdrawn: 90 }, raw: { ...churn.raw, aspa_withdrawn: 400 } }, MUTE).trigger, 'aspa_withdrawn');   // the rest is still told
  const quiet = { caches: [{ id: 'fort', name: 'Fort', alerts_muted: MUTE, anomalies: { list: [] } }, { id: 'routinator', name: 'Routinator', anomalies: { list: [] } }] };
  const q0 = watchRtr(quiet, null).saved;
  const q1 = watchRtr({ caches: [{ ...quiet.caches[0], anomalies: { list: [churn] } }, { ...quiet.caches[1], anomalies: { list: [churn] } }] }, q0);
  assert.deepEqual(q1.events.map((e) => e.cache_id), ['routinator']);                                       // muted on the cache that says so only
  const slow = worthTelling({ ...fort, z: { interval_since_ns: -5, sync_duration_ns: 50 }, raw: { interval_since_ns: 300e9, sync_duration_ns: 45e9 } });
  assert.equal(slow.trigger, 'sync_duration_ns');                                                           // told on the measure that counts
  // the time between two changes of the serial (RAVEN from 0.5.0) is shown on the page and never told: alone, without z scores, and
  // next to measures that do not count; an anomaly that has it next to a measure that counts is told on that one
  const serialLate = { at: '2026-11-28T20:10:00Z', severity: 'high', category: 'statistical', trigger: 'serial_change_interval_ns', z: { serial_change_interval_ns: 14.2 }, raw: { serial_change_interval_ns: 7200e9, sync_duration_ns: 8e8, vrp_announced: 12, vrp_withdrawn: 3, aspa_announced: 0, aspa_withdrawn: 0 } };
  assert.equal(worthTelling(serialLate), null);
  assert.equal(worthTelling({ ...serialLate, z: {} }), null);
  assert.equal(worthTelling({ ...serialLate, trigger: 'serial_change_interval_ns+sync_duration_ns', severity: 'medium', z: { serial_change_interval_ns: 4.1, sync_duration_ns: 3.8 }, raw: { ...serialLate.raw, sync_duration_ns: 3e9 } }), null);
  const lateAndSlow = worthTelling({ ...serialLate, z: { serial_change_interval_ns: 14.2, sync_duration_ns: 50 }, raw: { ...serialLate.raw, sync_duration_ns: 45e9 } });
  assert.equal(lateAndSlow.trigger, 'sync_duration_ns');
  assert.ok(RTR_WHAT.serial_change_interval_ns);                                                            // a message has words for it
  assert.equal(worthTelling({ ...fort, trigger: 'correlated', severity: 'medium', z: { vrp_announced: 3.6, sync_duration_ns: 3.9 }, raw: { vrp_announced: 300, sync_duration_ns: 3e9 } }), null);
  const vrp = { at: fort.at, severity: 'high', category: 'statistical', trigger: 'vrp_announced', z: { vrp_announced: 161.2 }, raw: { vrp_announced: 1200 } };
  assert.equal(worthTelling(vrp), vrp);
  assert.equal(worthTelling({ ...vrp, z: { vrp_announced: -7 } }), null);                                    // fewer changes than usual: no fault
  // DaKnObNET Zurich on 2026-11-10: 23 VRPs withdrawn against a median of 2, an ordinary churn
  assert.equal(worthTelling({ at: fort.at, severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn', z: { vrp_withdrawn: 7.1 }, raw: { vrp_announced: 23, vrp_withdrawn: 23 } }), null);
  assert.equal(worthTelling({ ...vrp, trigger: 'aspa_withdrawn', z: { aspa_withdrawn: 9 }, raw: { aspa_withdrawn: 5 } }), null);
  const aspas = { ...vrp, trigger: 'aspa_withdrawn', z: { aspa_withdrawn: 90 }, raw: { aspa_withdrawn: 400 } };
  assert.equal(worthTelling(aspas), aspas);                                                                 // a tenth of the ASPAs gone at once
  const reset = { at: fort.at, severity: 'high', category: 'structural', trigger: 'reset' };
  assert.equal(worthTelling(reset), reset);                                                                 // the session itself: always told
  // a later monitor names the fault of Fort: a structural anomaly for the records against the protocol, which a cache can have muted,
  // and the count of the VRPs announced again while held, which are not changes
  const proto = { at: '2026-11-14T09:15:03Z', severity: 'high', category: 'structural', trigger: 'protocol_error', z: {}, raw: {}, repeated: 2255, unknown: 3 };
  assert.equal(worthTelling(proto), proto);
  assert.equal(worthTelling(proto, ['protocol_error']), null);
  assert.equal(worthTelling(reset, ['protocol_error']), reset);                                             // the other faults of the session are still told
  assert.match(describeRtrEvent({ ...proto, cache: 'Fort' }), /records against the protocol, 2255 VRPs announced again while held and 3 records withdrawn while not held\. A router/);
  assert.match(describeRtrEvent({ ...proto, repeated: 1, unknown: undefined }), /, 1 VRP announced again while held\. /);
  assert.match(describeRtrEvent({ ...proto, repeated: undefined, unknown: 1 }), /protocol, 1 record withdrawn while not held\. /);
  // a record that the monitor could not read (code 0, a later monitor still)
  assert.match(describeRtrEvent({ ...proto, repeated: undefined, unknown: undefined, unreadable: 2 }), /protocol, 2 records that the monitor could not read\. .*errors 0, 6 and 7\)/);
  assert.match(describeRtrEvent({ ...proto, unreadable: 1 }), /held, 3 records withdrawn while not held and 1 record that the monitor could not read\. /);
  assert.match(describeRtrEvent(proto), /errors 6 and 7\)/);
  assert.equal(worthTelling({ ...churn, repeated: 5300 }), null);                                           // 30 and 16 records did change: no fault
  assert.equal(worthTelling({ ...churn, z: {}, repeated: 5300 }), null);
  const real = { ...churn, repeated: 300 };
  assert.equal(worthTelling(real), real);                                                                   // five thousand did change
  const saved = watchRtr({ anomalies: { list: [] } }, null).saved;
  assert.deepEqual(watchRtr({ anomalies: { list: [fort] } }, saved).events, []);
  assert.equal(watchRtr({ anomalies: { list: [fort] } }, saved).saved.last.routinator, Date.parse(fort.at)); // not told, but seen
});

await test('rtr: the first poll takes note, a new anomaly is announced once, an old one never', () => {
  const a1 = { at: '2026-11-09T14:00:00Z', severity: 'medium', category: 'statistical', trigger: 'correlated', z: { vrp_announced: 3.6, sync_duration_ns: 3.9 }, raw: { vrp_announced: 3000, sync_duration_ns: 31000000000 } };
  const a2 = { at: '2026-11-09T15:00:00Z', severity: 'high', category: 'statistical', trigger: 'vrp_announced', z: { vrp_announced: 161.2 }, raw: { vrp_announced: 1200 } };
  const first = watchRtr({ anomalies: { list: [a1] } }, null);
  assert.deepEqual(first.events, []);
  assert.deepEqual(first.saved.last, { routinator: Date.parse(a1.at) });
  const second = watchRtr({ anomalies: { list: [a2, a1] } }, first.saved);          // the file lists the newest first
  assert.equal(second.events.length, 1);
  assert.equal(second.events[0].at, a2.at);
  assert.equal(second.events[0].cache, 'the validator');
  assert.deepEqual(second.saved.last, { routinator: Date.parse(a2.at) });
  assert.deepEqual(watchRtr({ anomalies: { list: [a2, a1] } }, second.saved).events, []);
  assert.deepEqual(watchRtr({}, second.saved).events, []);                           // a file without anomalies, or broken
  assert.deepEqual(watchRtr(null, null), { events: [], saved: { last: {}, stale: {}, told: {}, apart: {}, down: {} } });
  assert.equal(watchRtr({ anomalies: { list: [{ at: 'never' }, a1] } }, { last: 0 }).events.length, 1);   // the state of 1.58 (one number) still works
  // several caches: each has its own memory, and the events say which cache
  const two = { caches: [{ id: 'routinator', name: 'Routinator of this site', anomalies: { list: [a1] } }, { id: 'cloudflare', name: 'Cloudflare', anomalies: { list: [] } }] };
  const s1 = watchRtr(two, null);
  assert.deepEqual(s1.saved.last, { routinator: Date.parse(a1.at), cloudflare: 0 });
  assert.deepEqual(s1.saved.stale, { routinator: false, cloudflare: false });
  two.caches[1].anomalies.list = [a1];                                              // an older anomaly, but new on this cache
  const s2 = watchRtr(two, s1.saved);
  assert.equal(s2.events.length, 1);
  assert.equal(s2.events[0].cache, 'Cloudflare');
  assert.equal(describeRtrEvent(s2.events[0]), 'Medium anomaly on Cloudflare at 2026-11-09 14:00:00 UTC: several measures of the sync at once was off the baseline. The sync was unlike the ones before it.');
  assert.deepEqual(watchRtr(two, s2.saved).events, []);
  const s3 = watchRtr({ caches: [two.caches[0], { id: 'fort', name: 'Fort', anomalies: { list: [a2] } }] }, s2.saved);   // a cache added later: its first poll only takes note
  assert.deepEqual(s3.events, []);
  assert.equal(s3.saved.last.fort, Date.parse(a2.at));
  // a serial that stops advancing: announced when the builder starts saying so, and its recovery; the first poll only takes note
  const stuck = { generated: '2026-11-10T09:00:00Z', caches: [{ id: 'routinator', name: 'Routinator of this site', anomalies: { list: [] }, session: { serial_stale: true, last_serial_change: '2026-11-10T05:50:00Z', stale_after_s: 10800 } }] };
  const t0 = watchRtr(stuck, null);
  assert.deepEqual(t0.events, []);
  assert.deepEqual(t0.saved.stale, { routinator: true });
  const fine = { generated: '2026-11-10T09:10:00Z', caches: [{ id: 'routinator', name: 'Routinator of this site', anomalies: { list: [] }, session: { serial_stale: false } }] };
  const t1 = watchRtr(fine, t0.saved);
  assert.equal(t1.events.length, 1);
  assert.equal(t1.events[0].trigger, 'serial_advancing');
  assert.equal(describeRtrEvent(t1.events[0]), 'Medium anomaly on Routinator of this site at 2026-11-10 09:10:00 UTC: the serial of the cache advances again.');
  const t2 = watchRtr(stuck, t1.saved);
  assert.equal(t2.events.length, 1);
  assert.equal(t2.events[0].trigger, 'serial_stale');
  assert.equal(describeRtrEvent(t2.events[0]), 'High anomaly on Routinator of this site at 2026-11-10 09:00:00 UTC: the cache answers but its serial has not advanced since 2026-11-10 05:50:00 UTC (more than 3 hours). The validator behind it, or the node of it that answers this session, has stopped publishing or stalled: its routers keep old data without an alarm.');
  assert.deepEqual(watchRtr(stuck, t2.saved).events, []);                           // said once
  // the session drops while the serial is stale and comes back with the same serial: the same stall, said already; the recovery is a
  // later serial, and a cache that was already stale at the first poll is not news when its session comes back either
  const c = (session, generated) => ({ generated, caches: [{ id: 'routinator', name: 'R', anomalies: { list: [] }, session }] });
  const S = '2026-11-10T05:50:00Z';
  let st = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: S }, '2026-11-10T08:00:00Z'), null);
  st = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: S, stale_after_s: 10800 }, '2026-11-10T09:00:00Z'), st.saved);
  assert.equal(st.events.length, 1); assert.equal(st.events[0].trigger, 'serial_stale');
  st = watchRtr(c({ serial_stale: false, connected: false, last_serial_change: S }, '2026-11-10T09:05:00Z'), st.saved);
  assert.deepEqual(st.events, []);                                                  // dropped: not a recovery
  st = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: S, stale_after_s: 10800 }, '2026-11-10T09:10:00Z'), st.saved);
  assert.deepEqual(st.events, []);                                                  // back, same serial: said already
  st = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: S }, '2026-11-10T09:15:00Z'), st.saved);
  assert.deepEqual(st.events, []);                                                  // a reset gave a full resync, the serial itself did not move
  st = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: '2026-11-10T09:20:00Z' }, '2026-11-10T09:20:00Z'), st.saved);
  assert.equal(st.events.length, 1); assert.equal(st.events[0].trigger, 'serial_advancing');
  st = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: '2026-11-10T09:20:00Z', stale_after_s: 10800 }, '2026-11-10T12:30:00Z'), st.saved);
  assert.equal(st.events.length, 1); assert.equal(st.events[0].trigger, 'serial_stale');   // a new stall, said again
  // a stall that ends with a full resync on a new session (the monitor was started again, or reached another node): not told as a
  // recovery; it is told when the serial moves on after that, and a new stall of the new session is told as a new stall
  let n = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: S }, '2026-11-14T12:00:00Z'), null);
  n = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: S, stale_after_s: 10800 }, '2026-11-14T19:00:00Z'), n.saved);
  assert.equal(n.events[0].trigger, 'serial_stale');
  n = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: '2026-11-15T18:55:39Z', last_change_resync: true }, '2026-11-15T19:00:00Z'), n.saved);
  assert.deepEqual(n.events, []);
  const moved = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: '2026-11-15T19:55:40Z', last_change_resync: false }, '2026-11-15T20:00:00Z'), n.saved);
  assert.equal(moved.events.length, 1); assert.equal(moved.events[0].trigger, 'serial_advancing');
  const again = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: '2026-11-15T18:55:39Z', last_change_resync: true, stale_after_s: 10800 }, '2026-11-15T22:00:00Z'), n.saved);
  assert.equal(again.events.length, 1); assert.equal(again.events[0].trigger, 'serial_stale');
  let u = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: S, stale_after_s: 10800 }, '2026-11-10T09:00:00Z'), null);
  u = watchRtr(c({ serial_stale: false, connected: false, last_serial_change: S }, '2026-11-10T09:05:00Z'), u.saved);
  u = watchRtr(c({ serial_stale: true, connected: true, last_serial_change: S, stale_after_s: 10800 }, '2026-11-10T09:10:00Z'), u.saved);
  assert.deepEqual(u.events, []);                                                   // stale since before the first poll: still not news
  const v = watchRtr(c({ serial_stale: false, connected: true, last_serial_change: '2026-11-10T09:20:00Z' }, '2026-11-10T09:20:00Z'), { last: { routinator: 0 }, stale: { routinator: true } });
  assert.equal(v.events.length, 1); assert.equal(v.events[0].trigger, 'serial_advancing');   // a state saved before 1.62.3: the recovery is still told
  assert.equal(describeRtrEvent(a2), 'High anomaly at 2026-11-09 15:00:00 UTC: the number of VRPs announced was off the baseline (1200, 161.2 deviations from the usual). The sync was unlike the ones before it.');
  assert.equal(describeRtrEvent(a1), 'Medium anomaly at 2026-11-09 14:00:00 UTC: several measures of the sync at once was off the baseline. The sync was unlike the ones before it.');
  assert.equal(describeRtrEvent({ at: '2026-11-09T16:00:00Z', severity: 'high', category: 'structural', trigger: 'reset', raw: {} }), 'High anomaly at 2026-11-09 16:00:00 UTC: the session was reset. The session itself misbehaved.');
  assert.equal(describeRtrEvent({ at: '2026-11-09T16:00:00Z', severity: 'high', category: 'statistical', trigger: 'sync_duration_ns', raw: { sync_duration_ns: 31000000000 }, z: {} }), 'High anomaly at 2026-11-09 16:00:00 UTC: the duration of the sync was off the baseline (31 s). The sync was unlike the ones before it.');
  assert.equal(rtrSubject([a1]), 'ASPA Explorer: an anomaly in the RTR session with the validator');
  assert.equal(rtrSubject([a1, a2]), 'ASPA Explorer: 2 anomalies in the RTR session with the validator (high)');
  const many = Array.from({ length: MAX_LINES + 4 }, () => a1);
  assert.equal(describeRtrEvents(many).length, MAX_LINES + 1);
  assert.equal(describeRtrEvents(many)[MAX_LINES], 'And 4 more, on the Right now page.');
  assert.equal(describeRtrEvents([a1]).length, 1);
});

const verifyAspas = [
  { customer: 'AS680', providers: ['AS1299', 'AS3356'] },
  { customer: 'AS680', providers: ['AS20965'] },                    // a second object of the same customer: merged
  { customer: 'AS1299', providers: ['AS0'] },
  { customer: 'AS64500', providers: ['AS64501', 'not an AS'] },
  { customer: 'bad', providers: ['AS1'] },
];
const q = (s) => new URLSearchParams(s);

await test('verify: the verdict, the hops and what the answer says about the data', () => {
  const v = makeVerifier();
  assert.equal(v.check(q('path=1299+680')).status, 503);              // nothing read yet
  v.set(verifyAspas, '2026-11-13T10:00:00Z');
  const up = v.check(q('path=3356 1299 1299 680')).body;              // neighbour first, prepending removed
  assert.equal(up.result, 'Invalid');                                // AS1299 says it has no provider, so AS3356 is not one
  assert.equal(up.direction, 'upstream');
  assert.deepEqual(up.as_path, ['AS3356', 'AS1299', 'AS680']);
  assert.equal(up.origin, 'AS680'); assert.equal(up.neighbour, 'AS3356');
  assert.deepEqual(up.hops, [
    { from: 'AS680', to: 'AS1299', from_lists_to: 'Provider+', to_lists_from: 'Not Provider+' },
    { from: 'AS1299', to: 'AS3356', from_lists_to: 'Not Provider+', to_lists_from: 'No Attestation' },
  ]);
  assert.deepEqual(up.aspas, { generated: '2026-11-13T10:00:00Z', count: 3 });
  assert.equal(v.check(q('path=AS20965,AS680')).body.result, 'Valid');                  // the merged provider
  const down = v.check(q('path=3356 1299 680&direction=downstream')).body;
  assert.equal(down.result, 'Valid');                                                   // up one hop from the origin, then down
  assert.equal(down.direction, 'downstream');
  assert.deepEqual(down.ramps, { max_up: 2, min_up: 2, max_down: 2, min_down: 1 });
  assert.deepEqual(down.without_aspa, ['AS3356']);
  assert.equal(v.check(q('path=64501 64500 174&direction=up')).body.result, 'Unknown'); // AS174 has no ASPA
  assert.equal(v.check(q('path=680')).body.result, 'Valid');
  assert.deepEqual(v.check(q('path=680')).body.hops, []);
});

await test('verify: what is refused', () => {
  const v = makeVerifier();
  v.set(verifyAspas, null);
  for (const bad of ['', 'path=', 'path=%20', 'path=abc', 'path=1299+0', 'path=1+4294967296', 'path={1,2}+3', 'path=1+2&direction=sideways',
    `path=${'1 '.repeat(MAX_PATH + 1)}`, `path=${'1'.repeat(MAX_TEXT + 1)}`]) {
    const r = v.check(q(bad));
    assert.equal(r.status, 400, bad);
    assert.equal(typeof r.body.error, 'string');
  }
  assert.equal(v.check(q(`path=${'1 '.repeat(MAX_PATH)}`)).status, 200);
});

await test('HTTP: the path check is GET only, cached for a minute, and limited for each visitor', async () => {
  const { api } = setup();
  const verifier = makeVerifier();
  verifier.set(verifyAspas, '2026-11-13T10:00:00Z');
  const server = http.createServer(httpHandler(api, { site: 'https://aspa.example.org', verifier, perIpVerify: limiter(3, 3600) }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const ok = await fetch(`${base}/api/v1/verify?path=1299+680`, { headers: { Origin: 'https://other.example.net' } });   // another site may ask
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'public, max-age=60');
  assert.equal((await ok.json()).result, 'Valid');
  const bad = await fetch(`${base}/api/v1/verify?path=x`);
  assert.equal(bad.status, 400);
  assert.equal(bad.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(`${base}/api/v1/verify?path=1`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 405);
  assert.equal((await fetch(`${base}/api/v1/verify?path=1`)).status, 200);
  assert.equal((await fetch(`${base}/api/v1/verify?path=1`)).status, 429);                 // the fourth counted request of the hour (the POST was not counted)
  await new Promise((r) => server.close(r));
  // without a verifier the route does not exist
  const plain = http.createServer(httpHandler(api, { site: 'https://aspa.example.org' }));
  await new Promise((r) => plain.listen(0, '127.0.0.1', r));
  assert.equal((await fetch(`http://127.0.0.1:${plain.address().port}/api/v1/verify?path=1`)).status, 405);
  await new Promise((r) => plain.close(r));
});

await test('rtr contacts: the topic of a contact, the anomalies of its caches only, and what the other caches did', () => {
  assert.equal(contactTopic(['connesi_stayrtr', 'connesi', 'connesi']), 'RTR:connesi+connesi_stayrtr');
  assert.deepEqual(contactCaches('RTR:connesi+connesi_stayrtr'), ['connesi', 'connesi_stayrtr']);
  for (const bad of ['AS64496', 'STATUS', 'RTR:', 'RTR:a+', 'RTR:A', 'RTR:../x', null, undefined]) assert.equal(contactCaches(bad), null);
  for (const bad of [[], ['A'], ['a b'], ['x'.repeat(41)], Array.from({ length: 9 }, (_, i) => `c${i}`)]) assert.throws(() => contactTopic(bad));

  const drop = (t) => ({ at: t, severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn', z: { vrp_withdrawn: 3864.4, aspa_withdrawn: 871.2 }, raw: { vrp_withdrawn: 377520, aspa_withdrawn: 2352 } });
  const small = { at: '2026-11-18T14:20:00Z', severity: 'medium', category: 'statistical', trigger: 'vrp_withdrawn', z: { vrp_withdrawn: 4 }, raw: { vrp_withdrawn: 30 } };
  const doc = { caches: [
    { id: 'routinator', name: 'Routinator of this site', anomalies: { list: [drop('2026-11-18T14:18:02Z')] } },
    { id: 'connesi', name: 'Routinator of Connesi', anomalies: { list: [drop('2026-11-18T14:24:21Z')] } },
    { id: 'fort', name: 'Fort of this site', anomalies: { list: [small, drop('2026-11-18T10:00:00Z')] } },       // not worth telling, and too far
    { id: 'level66', name: 'Level66', anomalies: { list: [] } },
  ] };
  const events = [{ ...drop('2026-11-18T14:18:02Z'), cache: 'Routinator of this site', cache_id: 'routinator' }, { ...drop('2026-11-18T14:24:21Z'), cache: 'Routinator of Connesi', cache_id: 'connesi' }];
  const mine = forContact(events, ['connesi', 'connesi_stayrtr'], doc);
  assert.equal(mine.length, 1);
  assert.deepEqual([mine[0].cache_id, mine[0].others, mine[0].also], ['connesi', 3, ['Routinator of this site']]);
  assert.match(describeContactEvent(mine[0]), /on Routinator of Connesi at 2026-11-18 14:24:21 UTC: the number of VRPs withdrawn was off the baseline \(377520, 3864\.4 deviations from the usual\)\. .* At about the same time 1 of the other 3 caches followed here had an anomaly too \(Routinator of this site\): the cause is likely upstream of your cache\.$/);
  assert.match(describeContactEvent({ ...mine[0], also: [] }), /None of the other 3 caches followed here had an anomaly at about that time\.$/);
  assert.equal(describeContactEvent({ ...mine[0], others: 0 }), describeRtrEvent(mine[0]));
  assert.deepEqual(forContact(events, ['level66'], doc), []);
  assert.equal(contactSubject(mine), 'ASPA Explorer: an anomaly on your RTR cache Routinator of Connesi (high)');
  assert.equal(contactSubject([mine[0], { ...mine[0], cache: 'StayRTR of Connesi', severity: 'medium' }]), 'ASPA Explorer: 2 anomalies on your RTR caches (high)');
  assert.equal(periodOf(mine), 'rtr-w-20261118T1409Z-20261118T1454Z');
  assert.equal(periodOf([mine[0], { ...mine[0], at: '2026-11-18T14:37:28Z' }]), 'rtr-w-20261118T1409Z-20261118T1507Z');
  assert.equal(periodOf([mine[0], { ...mine[0], at: '2026-11-20T14:37:28Z' }]), 'rtr-w-20261118T1409Z-20261119T1409Z');   // a day at most
  assert.equal(periodOf([]), 'rtr-title');
  assert.equal(describeContactEvents(Array.from({ length: MAX_LINES + 2 }, () => mine[0])).length, MAX_LINES + 1);
  assert.equal(CONTACT_A_DAY, 3);
});

await test('rtr contacts: the operator adds, lists and removes a contact; the first message is queued', () => {
  const store = openStore(':memory:');
  assert.deepEqual(contactRun(['list'], store), []);
  const [line] = contactRun(['add', 'noc@example.net', 'connesi_stayrtr', 'connesi'], store, 1000);
  assert.match(line, /^contact 1: noc@example\.net for connesi, connesi_stayrtr; the first message is queued$/);
  const sub = store.get(1);
  assert.deepEqual([sub.kind, sub.target, sub.asn, sub.status, sub.confirmed], ['email', 'noc@example.net', 'RTR:connesi+connesi_stayrtr', 'active', 1000]);
  assert.equal(store.outboxCount(), 1);
  assert.deepEqual(JSON.parse(store.outboxDue(1000)[0].job), { type: 'rtr-welcome' });
  assert.deepEqual(contactRun(['list'], store), ['1\tnoc@example.net\tconnesi connesi_stayrtr']);
  assert.throws(() => contactRun(['add', 'noc@example.net', 'fort'], store), /is a contact already/);
  assert.throws(() => contactRun(['add', 'not an address', 'fort'], store), /an e-mail address/);
  assert.throws(() => contactRun(['add', 'a@example.net'], store), /cache ids/);
  assert.throws(() => contactRun(['add', 'a@example.net', 'Bad Id'], store), /cache ids/);
  contactRun(['add', 'b@example.net', 'fort', '--quiet'], store, 1000);
  assert.equal(store.outboxCount(), 1);
  assert.match(contactRun(['remove', 'noc@example.net'], store)[0], /^removed 1 contact of/);
  assert.equal(store.outboxCount(), 0);
  assert.deepEqual(contactRun(['list'], store), ['2\tb@example.net\tfort']);
  assert.throws(() => contactRun(['remove', 'noc@example.net'], store), /is not a contact/);
  assert.throws(() => contactRun(['what'], store), /usage/);
  // --note TEXT: a paragraph of the first message, kept in the job; the text is not taken for a cache id, and it cannot be empty
  contactRun(['add', 'c@example.net', 'karsolink', '--note', '  The second cache\n does not answer yet. ', 'karsolink2'], store, 2000);
  assert.deepEqual(contactRun(['list'], store).slice(-1), ['3\tc@example.net\tkarsolink karsolink2']);
  assert.deepEqual(JSON.parse(store.outboxDue(2000).slice(-1)[0].job), { type: 'rtr-welcome', note: 'The second cache does not answer yet.' });
  assert.throws(() => contactRun(['add', 'd@example.net', 'fort', '--note'], store), /--note wants a text/);
  // a contact is not an audience of the changes of ASPAs or of the status alerts
  assert.deepEqual(audience({ customer: 'AS64496', kind: 'added', providers: ['AS64497'], added: ['AS64497'], dropped: [] }, store.allActive()), []);
  store.close();
});

await test('rtr: a cache that stays apart from the others is told once after three hours, and once when it is back', () => {
  const T = Date.parse('2026-11-19T12:00:00Z');
  const doc = (min, apart) => ({ generated: new Date(T + min * 60e3).toISOString(), caches: [
    { id: 'a', name: 'A', anomalies: { list: [] }, session: { connected: true }, apart: { vrp: 10, aspa: 0, others: 3, beyond: [] } },
    { id: 'old', name: 'Old cache', anomalies: { list: [] }, session: { connected: true }, apart },
  ] });
  const far = { vrp: -6053, aspa: null, others: 8, beyond: ['vrp'] };
  let r = watchRtr(doc(0, far), null);                                         // the first poll: nothing told, the time starts
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.saved.apart, { old: { since: '2026-11-19T12:00:00.000Z', told: false } });
  r = watchRtr(doc(170, far), r.saved);
  assert.deepEqual(r.events, []);                                              // not yet three hours
  r = watchRtr(doc(180, far), r.saved);
  assert.equal(r.events.length, 1);
  assert.deepEqual([r.events[0].trigger, r.events[0].cache_id, r.events[0].since, r.events[0].apart.vrp], ['apart', 'old', '2026-11-19T12:00:00.000Z', -6053]);
  assert.equal(describeRtrEvent(r.events[0]), 'Medium anomaly on Old cache at 2026-11-19 15:00:00 UTC: it holds 6,053 VRPs fewer than the median of the other 8 caches followed, and has since 2026-11-19 12:00:00 UTC. Its own syncs look ordinary: a set that is old, or filtered in another way, or a validator that is losing records a few at a time, shows only next to the others.');
  assert.match(describeRtrEvent({ ...r.events[0], apart: { vrp: 1500, aspa: -1, others: 4, beyond: ['vrp', 'aspa'] } }), /it holds 1,500 VRPs more and 1 ASPA fewer than the median of the other 4 caches/);
  assert.equal(describeContactEvent({ ...r.events[0], others: 8, also: [] }), describeRtrEvent(r.events[0]));   // a state: what the others did then is not said
  r = watchRtr(doc(600, far), r.saved);
  assert.deepEqual(r.events, []);                                              // told once
  r = watchRtr(doc(610, { ...far, beyond: [] }), r.saved);
  assert.deepEqual(r.events.map((e) => [e.trigger, e.cache_id]), [['apart_over', 'old']]);
  assert.match(describeRtrEvent(r.events[0]), /on Old cache at 2026-11-19 22:10:00 UTC: the cache is back in line with the other caches\.$/);
  assert.deepEqual(r.saved.apart, {});
  // apart for an hour and back: never told, and the next time starts again; a cache without the field (an older file) is not apart
  r = watchRtr(doc(700, far), r.saved);
  r = watchRtr(doc(760, null), r.saved);
  assert.deepEqual([r.events, r.saved.apart], [[], {}]);
  r = watchRtr(doc(770, far), r.saved);
  r = watchRtr(doc(770 + APART_AFTER / 60e3 - 1, far), r.saved);
  assert.deepEqual(r.events, []);
  r = watchRtr(doc(770 + APART_AFTER / 60e3, far), r.saved);
  assert.equal(r.events.length, 1);
  // told, and then its session drops: it is not compared (`apart` null), which is not being back in line. Still apart when it comes
  // back: said already; in line: told once
  const told = r.saved;
  r = watchRtr(doc(1000, null), told);
  assert.deepEqual([r.events, r.saved.apart], [[], told.apart]);
  r = watchRtr(doc(1010, far), r.saved);
  assert.deepEqual(r.events, []);
  r = watchRtr(doc(1020, null), r.saved);
  r = watchRtr(doc(1030, { ...far, beyond: [] }), r.saved);
  assert.deepEqual([r.events.map((e) => e.trigger), r.saved.apart], [['apart_over'], {}]);
  // a state saved before this version has no `apart`: the time starts now
  const older = watchRtr(doc(0, far), { last: { a: 0, old: 0 }, stale: {}, told: {} });
  assert.deepEqual([older.events, older.saved.apart.old.told], [[], false]);
});

await test('rtr: the machine of a cache, by its name, IP address and port, once in a message', async () => {
  assert.deepEqual(splitEndpoint('185.5.202.121:8323'), { host: '185.5.202.121', port: 8323 });
  assert.deepEqual(splitEndpoint('[2001:db8::1]:3323'), { host: '2001:db8::1', port: 3323 });
  assert.deepEqual(splitEndpoint('rpki.example.net:3323'), { host: 'rpki.example.net', port: 3323 });
  assert.deepEqual(splitEndpoint('2001:db8::1'), { host: '2001:db8::1', port: null });
  for (const bad of [null, '', 7, 'a b:3323', '[nothost]:3323', 'host:port', 'x:123456']) assert.equal(splitEndpoint(bad), null, String(bad));
  // dialled by address: the name of the list next to it
  const fort = { at: '2026-12-01T10:49:53Z', cache: 'Fort of AS59715', cache_id: 'as59715_fort', endpoint: '185.5.202.121:8323', host: 'rpki-01-ap.as59715.net',
    severity: 'high', category: 'statistical', trigger: 'vrp_announced', raw: { vrp_announced: 98258 }, z: { vrp_announced: 636.6 } };
  assert.equal(machineOf(fort), '(rpki-01-ap.as59715.net, 185.5.202.121, port 8323)');
  assert.equal(describeRtrEvent(fort), 'High anomaly on Fort of AS59715 (rpki-01-ap.as59715.net, 185.5.202.121, port 8323) at 2026-12-01 10:49:53 UTC: the number of VRPs announced was off the baseline (98258, 636.6 deviations from the usual). The sync was unlike the ones before it.');
  assert.equal(machineOf({ ...fort, host: '185.5.202.121' }), '(185.5.202.121, port 8323)');          // no name on the list: the address alone
  // dialled by name: the addresses that were looked up, IPv4 first; without them the name and the port
  const named = { ...fort, cache: 'Routinator of X', cache_id: 'x', endpoint: 'rpki.example.net:3323', host: 'rpki.example.net' };
  assert.equal(machineOf(named), '(rpki.example.net, port 3323)');
  assert.equal(machineOf({ ...named, addresses: ['192.0.2.1', '2001:db8::1'] }), '(rpki.example.net, 192.0.2.1 and 2001:db8::1, port 3323)');
  // an event queued before this version, or of a file without the field: as before
  const { endpoint, host, ...old } = fort;
  assert.equal(machineOf(old), '');
  assert.match(describeRtrEvent(old), /^High anomaly on Fort of AS59715 at 2026-12-01/);
  // several lines on the same cache: the machine with the first only; another cache has its own
  const lines = describeContactEvents([{ ...fort, others: 12, also: [] }, { ...fort, at: '2026-12-01T11:00:00Z', others: 12, also: [] }]);
  assert.match(lines[0], /on Fort of AS59715 \(rpki-01-ap\.as59715\.net, 185\.5\.202\.121, port 8323\) at /);
  assert.match(lines[1], /on Fort of AS59715 at 2026-12-01 11:00:00 UTC/);
  const mixed = describeRtrEvents([fort, { ...named, addresses: ['192.0.2.1'] }, fort]);
  assert.match(mixed[1], /on Routinator of X \(rpki\.example\.net, 192\.0\.2\.1, port 3323\) at /);
  assert.doesNotMatch(mixed[2], /port/);
  // the lookup: once for each name, IPv4 first, none for an address; a name that fails or is slow keeps its events as they were
  const asked = [];
  const resolve = async (h) => { asked.push(h); if (h === 'gone.example.net') throw new Error('ENOTFOUND'); if (h === 'slow.example.net') return new Promise(() => {}); return [{ address: '2001:db8::1', family: 6 }, { address: '192.0.2.1', family: 4 }, { address: '192.0.2.1', family: 4 }]; };
  const evs = [named, named, fort, { ...named, endpoint: 'gone.example.net:3323' }, { ...named, endpoint: 'slow.example.net:3323' }, old];
  const out = await addAddresses(evs, resolve, 50);
  assert.deepEqual(asked.sort(), ['gone.example.net', 'rpki.example.net', 'slow.example.net']);
  assert.deepEqual(out.map((e) => e.addresses || null), [['192.0.2.1', '2001:db8::1'], ['192.0.2.1', '2001:db8::1'], null, null, null, null]);
  assert.deepEqual(await addAddresses([], resolve), []);
  // watchRtr carries what the monitor dials, and the host on the list, from rtr.json
  const doc = (list) => ({ generated: '2026-12-01T11:00:00Z', caches: [{ id: 'as59715_fort', name: 'Fort of AS59715', host: 'rpki-01-ap.as59715.net', endpoint: '185.5.202.121:8323', anomalies: { list } }] });
  const a = { at: '2026-12-01T10:49:53Z', severity: 'high', category: 'statistical', trigger: 'vrp_announced', raw: { vrp_announced: 98258 }, z: { vrp_announced: 636.6 } };
  const w = watchRtr(doc([a]), watchRtr(doc([]), null).saved);
  assert.deepEqual([w.events[0].endpoint, w.events[0].host], ['185.5.202.121:8323', 'rpki-01-ap.as59715.net']);
});

await test('rtr episodes: the first anomaly at once, the ones that follow in one message when the episode is over', () => {
  const M = 60e3, t0 = Date.parse('2026-12-20T11:43:00Z');
  const e = (min, trigger = 'vrp_withdrawn', category = 'statistical') => ({ at: new Date(t0 + min * M).toISOString(), cache: 'A', cache_id: 'a', severity: 'high', category, trigger });
  assert.deepEqual(episode(null, [], t0), { send: [], saved: null });                       // nothing happens, nothing is open
  const e1 = e(-2), e2 = e(8), e3 = e(9, 'apart', 'structural');
  const open = episode(null, [e1], t0);
  assert.deepEqual(open.send, [{ events: [e1], opens: true }]);
  assert.deepEqual(open.saved, { since: t0, last: t0, held: [] });
  const more = episode(open.saved, [e2, e3], t0 + 10 * M);
  assert.deepEqual(more.send, []);                                                          // kept, the cache next to the others too
  assert.deepEqual(more.saved, { since: t0, last: t0 + 10 * M, held: [e2, e3] });
  assert.deepEqual(open.saved.held, []);                                                    // the state given is not touched
  const kept = JSON.parse(JSON.stringify(more.saved));                                      // as the store keeps it
  assert.deepEqual(episode(kept, [], t0 + 10 * M + EPISODE_QUIET - 10 * M), { send: [], saved: kept });
  const over = episode(kept, [], t0 + 10 * M + EPISODE_QUIET);
  assert.deepEqual(over, { send: [{ events: [e2, e3], closes: 'quiet', since: t0 }], saved: null });
  // an episode of one message ends without a second one
  assert.deepEqual(episode(open.saved, [], t0 + EPISODE_QUIET), { send: [], saved: null });
  // a fault of a session does not wait, and is not said twice; the recoveries wait
  const reset = e(20, 'reset', 'structural'), back = e(21, 'apart_over', 'structural'), moves = e(22, 'serial_advancing', 'structural');
  assert.deepEqual([reset, e(0, 'serial_stale', 'structural'), e(0, 'protocol_error', 'structural'), e(0, 'data_regressed', 'structural'), e(0, 'disconnected', 'structural')].map(urgent), [true, true, true, true, true]);
  assert.deepEqual([e2, e3, back, moves, null].map(urgent), [false, false, false, false, false]);
  const mixed = episode(more.saved, [reset, back, moves], t0 + 30 * M);
  assert.deepEqual(mixed.send, [{ events: [reset] }]);
  assert.deepEqual(mixed.saved.held, [e2, e3, back, moves]);
  assert.equal(mixed.saved.last, t0 + 30 * M);
  // anomalies that never leave an hour and a half of quiet: what is kept is sent six hours after the first message, and the next one opens again
  let st = open.saved, sent = [];
  for (let min = 60; min <= 420; min += 60) { const r = episode(st, [e(min)], t0 + min * M); st = r.saved; sent.push(...r.send.map((m) => [min, m.opens ? 'opens' : m.closes, m.events.length])); }
  assert.deepEqual(sent, [[360, 'longest', 6], [420, 'opens', 1]]);
  assert.equal(EPISODE_LONGEST, 360 * M);
  // a state that is not an episode (an older version, a broken row) is no episode
  assert.deepEqual(episode({ held: [e1] }, [e2], t0).send, [{ events: [e2], opens: true }]);
});

await test('rtr episodes: the thirteen messages of 20 December 2026 are two, and the two of the night before stay two', () => {
  const M = 60e3, day = (hm) => Date.parse(`2026-12-20T${hm}:00Z`);
  // the polls that found anomalies that day, with how many (the log of the notifier): one fault on five caches, from 11:36 to 16:06 UTC
  const found = { '00:23': 1, '04:13': 2, '11:43': 1, '11:53': 4, '12:03': 2, '12:13': 1, '13:33': 2, '13:53': 1, '14:43': 1, '14:53': 2, '15:03': 1, '15:13': 1, '15:53': 2, '16:03': 2, '16:13': 4 };
  let st = null; const sent = [];
  for (let t = day('00:03'); t <= day('19:53'); t += 10 * M) {
    const hm = new Date(t).toISOString().slice(11, 16);
    const events = Array.from({ length: found[hm] || 0 }, (_, i) => ({ at: new Date(t - 5 * M + i).toISOString(), cache_id: `c${i}`, severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn' }));
    const r = episode(st, events, t); st = r.saved;
    sent.push(...r.send.map((m) => `${hm} ${m.opens ? 'opens' : m.closes} ${m.events.length}`));
  }
  assert.deepEqual(sent, ['00:23 opens 1', '04:13 opens 2', '11:43 opens 1', '17:43 quiet 23']);
  assert.equal(st, null);
  assert.equal(Object.values(found).reduce((a, b) => a + b, 0), 27);                         // nothing is lost: 1 + 2 + 1 + 23
});

await test('rtr episodes: the message that closes one says the anomalies cache by cache, one line each', () => {
  const since = Date.parse('2026-12-20T11:43:02Z');
  const connesi = { cache: 'Routinator of Connesi SpA', cache_id: 'connesi', endpoint: 'rpki.connesi.it:8323', addresses: ['109.73.81.216'] };
  const fort = { cache: 'Fort of AS59715', cache_id: 'as59715_fort', endpoint: '185.5.202.121:8323', host: 'rpki-01-ap.as59715.net' };
  const out = { ...connesi, at: '2026-12-20T11:41:07Z', severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn', raw: { vrp_withdrawn: 1230 }, z: { vrp_withdrawn: 7.9 } };
  const apart = { ...connesi, at: '2026-12-20T14:50:00Z', severity: 'medium', category: 'structural', trigger: 'apart', since: '2026-12-20T11:50:00Z', apart: { vrp: -2815, aspa: 0, others: 13, beyond: ['vrp'] } };
  const back = { ...connesi, addresses: undefined, at: '2026-12-20T15:55:21Z', severity: 'high', category: 'statistical', trigger: 'vrp_announced', raw: { vrp_announced: 3416 }, z: { vrp_announced: 21.9 } };
  const other = { ...fort, at: '2026-12-20T12:05:57Z', severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn', raw: { vrp_withdrawn: 1399 }, z: { vrp_withdrawn: 9 } };
  assert.deepEqual(describeRtrDigest([apart, other, back, out], { since, closes: 'quiet' }), [
    'Since the message of 2026-12-20 11:43:02 UTC: 4 more anomalies on 2 caches. No new one for 90 minutes: the episode is taken as over.',
    '',
    'Routinator of Connesi SpA (rpki.connesi.it, 109.73.81.216, port 8323), 3 anomalies:',
    '- 2026-12-20 11:41:07 UTC, high: the number of VRPs withdrawn was off the baseline (1230, 7.9 deviations from the usual).',
    '- 2026-12-20 14:50:00 UTC, medium: it holds 2,815 VRPs fewer than the median of the other 13 caches followed, and has since 2026-12-20 11:50:00 UTC.',
    '- 2026-12-20 15:55:21 UTC, high: the number of VRPs announced was off the baseline (3416, 21.9 deviations from the usual).',
    '',
    'Fort of AS59715 (rpki-01-ap.as59715.net, 185.5.202.121, port 8323), one anomaly:',
    '- 2026-12-20 12:05:57 UTC, high: the number of VRPs withdrawn was off the baseline (1399, 9 deviations from the usual).',
  ]);
  const one = describeRtrDigest([{ ...other, cache: undefined, endpoint: undefined, severity: 'low' }], { since, closes: 'longest' });
  assert.equal(one[0], 'Since the message of 2026-12-20 11:43:02 UTC: one more anomaly on one cache. It is 6 hours since that message: what was kept is sent now, and the next anomaly opens a new episode.');
  assert.deepEqual(one.slice(1), ['', 'The validator, one anomaly:', '- 2026-12-20 12:05:57 UTC: the number of VRPs withdrawn was off the baseline (1399, 9 deviations from the usual).']);
  assert.match(describeRtrDigest([out])[0], /^Since the first message of this episode: one more anomaly on one cache\. No new one for 90 minutes/);
  // a cache with many anomalies: the first ones, then how many more
  const many = Array.from({ length: DIGEST_PER_CACHE + 3 }, (_, i) => ({ ...out, at: new Date(Date.parse(out.at) + i * 600e3).toISOString() }));
  const lines = describeRtrDigest(many, { since, closes: 'quiet' });
  assert.equal(lines.length, 3 + DIGEST_PER_CACHE + 1);
  assert.equal(lines[lines.length - 1], '- and 3 more, on the Right now page.');
  assert.equal(rtrSubject([out], true), 'ASPA Explorer: one more anomaly in the RTR session with the validator (high)');
  assert.equal(rtrSubject([apart, { ...apart }], true), 'ASPA Explorer: 2 more anomalies in the RTR session with the validator');
  assert.equal(rtrSubject([out, apart]), 'ASPA Explorer: 2 anomalies in the RTR session with the validator (high)');            // the other messages, as before
  assert.equal(episodeNote(), 'The anomalies that follow are kept and come in one message when the episode is over: after 90 minutes without a new one, or 6 hours from this message. A fault of a session (a reset, an error, records against the protocol, a serial that stops, a return to older data, a cache without a session) is still sent at once.');
  assert.equal(EPISODE_QUIET, 90 * 60e3);
});

await test('rtr episodes: an anomaly after the quiet time ends the episode and opens the next, in one poll', () => {
  const M = 60e3, t0 = Date.parse('2026-12-20T11:43:00Z');
  const e = (min) => ({ at: new Date(t0 + min * M).toISOString(), cache_id: 'a', severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn' });
  const e1 = e(5), e2 = e(200);
  const open = episode(null, [e(-2)], t0), more = episode(open.saved, [e1], t0 + 10 * M);
  // the service was down, or the anomaly comes with the poll that would have closed the episode: the old one is told first
  const late = episode(more.saved, [e2], t0 + 10 * M + EPISODE_QUIET);
  assert.deepEqual(late.send, [{ events: [e1], closes: 'quiet', since: t0 }, { events: [e2], opens: true }]);
  assert.deepEqual(late.saved, { since: t0 + 10 * M + EPISODE_QUIET, last: t0 + 10 * M + EPISODE_QUIET, held: [] });
  // with nothing kept, only the new episode speaks
  assert.deepEqual(episode(open.saved, [e2], t0 + 4 * 60 * M).send, [{ events: [e2], opens: true }]);
  // one minute before the quiet time it is still the same episode
  assert.deepEqual(episode(more.saved, [e2], t0 + 10 * M + EPISODE_QUIET - M).send, []);
  // a poll that comes a moment early (the one before took longer) still counts: the time is over, not one poll later
  assert.deepEqual(episode(more.saved, [], t0 + 10 * M + EPISODE_QUIET - 400).send, [{ events: [e1], closes: 'quiet', since: t0 }]);
  // six hours after the first message and an hour and a half after the last anomaly at once, as on 20 December 2026: it is the quiet that ends it
  const day = episode({ since: t0, last: t0 + 270 * M, held: [e1] }, [], t0 + 360 * M - 400);
  assert.deepEqual(day, { send: [{ events: [e1], closes: 'quiet', since: t0 }], saved: null });
  assert.deepEqual(episode({ since: t0, last: t0 + 300 * M, held: [e1] }, [], t0 + 360 * M - 400).send, [{ events: [e1], closes: 'longest', since: t0 }]);
});

await test('rtr without a session: told after an hour and when it is back, once each; a monitor that is stopped or a network that is ours is not the cache', () => {
  const H = (h, m = 0) => `2026-12-28T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`;
  // `offs`: the caches without a session, each with the time it dropped; every other one synced at the time of the file
  const file = (generated, offs = {}, over = {}) => ({ generated, caches: ['a', 'b', 'c', 'd', 'e'].map((id) => ({
    id, name: id.toUpperCase(), endpoint: '192.0.2.1:3323', anomalies: { list: [] }, last_sync: { at: offs[id] || generated },
    session: { connected: !offs[id], from_metrics: true, serial_stale: false, since: offs[id] || H(0) }, ...(over[id] || {}) })) });
  const run = (first) => { let st = watchRtr(first, null).saved; return (doc) => { const r = watchRtr(doc, JSON.parse(JSON.stringify(st))); st = r.saved; return r.events; }; };
  const what = (ev) => ev.map((x) => [x.trigger, x.cache_id, x.since ? x.since.slice(11, 16) : null, Boolean(x.ours)]);
  assert.equal(DOWN_AFTER, 3600e3);

  // one cache: nothing before the hour, one message after it, nothing more for days, one message when a new sync comes
  let step = run(file(H(10)));
  assert.deepEqual(step(file(H(10, 50), { a: H(10, 47) })), []);
  assert.deepEqual(step(file(H(11, 40), { a: H(10, 47) })), []);
  const gone = step(file(H(11, 50), { a: H(10, 47) }));
  assert.deepEqual(what(gone), [['no_session', 'a', '10:47', false]]);
  assert.equal(urgent(gone[0]), true);
  assert.equal(describeRtrEvent(gone[0]), 'High anomaly on A (192.0.2.1, port 3323) at 2026-12-28 11:50:00 UTC: the monitor has had no session with the cache since 2026-12-28 10:47:00 UTC. The cache may be off, have no data to serve, or not let in the address of the monitor: from here they look alike. The monitor has a session with all the other 4 caches followed.');
  assert.equal(describeContactEvent({ ...gone[0], others: 4, also: [] }), describeRtrEvent(gone[0]));
  assert.equal(forContact(gone, ['a'], file(H(11, 50))).length, 1);
  assert.deepEqual(step(file(H(23), { a: H(10, 47) })), []);
  // the session opens and brings nothing (the cache has no data yet), then drops again: the same outage
  assert.deepEqual(step(file(H(23, 10), {}, { a: { last_sync: { at: H(10, 37) } } })), []);
  assert.deepEqual(step(file(H(23, 20), { a: H(23, 11) }, { a: { last_sync: { at: H(10, 37) }, session: { connected: false, from_metrics: true, since: H(23, 11) } } })), []);
  const back = step(file(H(23, 30)));
  assert.deepEqual(what(back), [['session_back', 'a', '10:47', false]]);
  assert.equal(urgent(back[0]), false);
  assert.equal(describeRtrEvent(back[0]), 'Medium anomaly on A (192.0.2.1, port 3323) at 2026-12-28 23:30:00 UTC: the session with the cache is open again (there was none since 2026-12-28 10:47:00 UTC).');
  assert.deepEqual(step(file(H(23, 40))), []);

  // a drop shorter than an hour is not told, nor is its end
  step = run(file(H(10)));
  assert.deepEqual(step(file(H(10, 10), { a: H(10, 5) })), []);
  assert.deepEqual(step(file(H(10, 20))), []);

  // already so for hours when it is first looked at (also with a state saved before this alert): not news, its end is
  for (const first of [null, { last: { a: 0, b: 0, c: 0, d: 0, e: 0 }, stale: {}, told: {}, apart: {} }]) {
    const r = watchRtr(file(H(20), { a: H(10, 47) }), first);
    assert.deepEqual(r.events, []);
    assert.deepEqual(watchRtr(file(H(23), { a: H(10, 47) }), r.saved).events, []);
    assert.deepEqual(what(watchRtr(file(H(23, 10)), r.saved).events), [['session_back', 'a', '10:47', false]]);
  }
  // the service was stopped while the cache dropped: told at its first poll
  step = run(file(H(10)));
  assert.deepEqual(what(step(file(H(15), { a: H(10, 47) }))), [['no_session', 'a', '10:47', false]]);

  // the monitor of a cache is stopped (no metrics): nothing is said of the cache, and an outage told before stays told
  step = run(file(H(10)));
  const stopped = { a: { session: { connected: false, from_metrics: false, since: H(10, 5) } } };
  assert.deepEqual(step(file(H(10, 10), {}, stopped)), []);
  assert.deepEqual(step(file(H(15), {}, stopped)), []);

  // half of the caches or more at once: the network of the monitor. The operator is told after the hour, the contacts are not; a
  // cache that stays without a session when the others are back has an hour of its own before its contact is told
  step = run(file(H(10)));
  const all = { a: H(10, 5), b: H(10, 5), c: H(10, 5) };
  for (const m of [10, 20, 30, 40, 50]) assert.deepEqual(step(file(H(10, m), all)), []);
  const net = step(file(H(11, 10), all));
  assert.deepEqual(what(net), [['no_session', 'a', '10:05', true], ['no_session', 'b', '10:05', true], ['no_session', 'c', '10:05', true]]);
  assert.match(describeRtrEvent(net[0]), /2 of the other 4 caches followed have none either: the cause is likely the network of the monitor, not the cache\.$/);
  assert.deepEqual(forContact(net, ['a'], file(H(11, 10), all)), []);
  assert.deepEqual(step(file(H(11, 20), all)), []);
  const part = step(file(H(11, 30), { a: H(10, 5) }));
  assert.deepEqual(what(part), [['session_back', 'b', '10:05', true], ['session_back', 'c', '10:05', true]]);
  assert.deepEqual(forContact(part, ['b'], file(H(11, 30))), []);
  assert.deepEqual(step(file(H(12, 10), { a: H(10, 5) })), []);
  assert.deepEqual(what(step(file(H(12, 20), { a: H(10, 5) }))), [['no_session', 'a', '10:05', false]]);
  assert.deepEqual(what(step(file(H(12, 30)))), [['session_back', 'a', '10:05', false]]);
});

await test('rtr episodes: what the watcher itself finds: the serial that stops goes at once, the cache next to the others and the recoveries wait', () => {
  const cache = (over = {}) => ({ id: 'a', name: 'A', endpoint: '192.0.2.1:3323', session: { connected: true, serial_stale: false, last_serial_change: '2026-12-20T08:00:00Z', ...(over.session || {}) }, anomalies: { list: over.list || [] }, ...(over.apart ? { apart: over.apart } : {}) });
  const file = (generated, over) => ({ generated, caches: [cache(over)] });
  const far = { vrp: -2815, aspa: 0, others: 13, beyond: ['vrp'] };
  let st = watchRtr(file('2026-12-20T09:00:00Z'), null).saved;
  const step = (generated, over) => { const r = watchRtr(file(generated, over), st); st = r.saved; return r.events.map((x) => [x.trigger, x.category, urgent(x)]); };
  assert.deepEqual(step('2026-12-20T09:10:00Z', { session: { serial_stale: true, stale_after_s: 7200 } }), [['serial_stale', 'structural', true]]);
  assert.deepEqual(step('2026-12-20T09:20:00Z', { session: { last_serial_change: '2026-12-20T09:15:00Z' } }), [['serial_advancing', 'structural', false]]);
  assert.deepEqual(step('2026-12-20T09:30:00Z', { apart: far }), []);
  assert.deepEqual(step('2026-12-20T12:30:00Z', { apart: far }), [['apart', 'structural', false]]);
  assert.deepEqual(step('2026-12-20T12:40:00Z', { apart: { ...far, beyond: [] } }), [['apart_over', 'structural', false]]);
  // from the list of the monitor: records against the protocol and a session reset go at once, a sync out of the ordinary waits
  const listed = [
    { at: '2026-12-20T12:41:00Z', severity: 'high', category: 'structural', trigger: 'protocol_error', repeated: 3 },
    { at: '2026-12-20T12:42:00Z', severity: 'high', category: 'structural', trigger: 'reset' },
    { at: '2026-12-20T12:43:00Z', severity: 'high', category: 'structural', trigger: 'data_regressed' },
    { at: '2026-12-20T12:44:00Z', severity: 'high', category: 'statistical', trigger: 'vrp_withdrawn', raw: { vrp_withdrawn: 1230 }, z: { vrp_withdrawn: 7.9 } },
    { at: '2026-12-20T12:45:00Z', severity: 'high', category: 'another', trigger: 'something_new' },
  ];
  assert.deepEqual(step('2026-12-20T12:50:00Z', { list: listed }), [['protocol_error', 'structural', true], ['reset', 'structural', true], ['data_regressed', 'structural', true], ['vrp_withdrawn', 'statistical', false], ['something_new', 'another', true]]);
});

await test('rtr episodes: the message of the operator, as the service sends it: a row of before, the one that opens and the one that closes', () => {
  const site = 'https://aspa.ping6.it', stop = 'https://aspa.ping6.it/subscription.html#unsubscribe=1.0';
  const fort = { cache: 'Fort of AS59715', cache_id: 'as59715_fort', endpoint: '185.5.202.121:8323', host: 'rpki-01-ap.as59715.net' };
  const ns2 = { cache: 'Routinator of Karsolink, ns2', cache_id: 'karsolink2', endpoint: 'ns2.karsolink.com:3323', addresses: ['217.197.106.130'] };
  const up = (c, at, n, z) => ({ ...c, at, severity: 'high', category: 'statistical', trigger: 'vrp_announced', raw: { vrp_announced: n }, z: { vrp_announced: z } });
  const back = (c, at) => ({ ...c, at, severity: 'medium', category: 'structural', trigger: 'apart_over' });
  const events = [up(fort, '2026-12-20T16:00:58Z', 3315, 21.3), up(ns2, '2026-12-20T16:06:10Z', 3642, 23.3), back(fort, '2026-12-20T16:10:00Z'), back(ns2, '2026-12-20T16:10:00Z')];
  const stored = (job) => JSON.parse(JSON.stringify(job));                                   // as the outbox keeps it
  // a row queued before the episodes: the text of the message of 20 December 2026, 16:13 UTC, word for word
  const old = rtrMessage(stored({ type: 'rtr', events }), site);
  assert.equal(old.subject, 'ASPA Explorer: 4 anomalies in the RTR session with the validator (high)');
  assert.equal(old.mail(stop), [
    'High anomaly on Fort of AS59715 (rpki-01-ap.as59715.net, 185.5.202.121, port 8323) at 2026-12-20 16:00:58 UTC: the number of VRPs announced was off the baseline (3315, 21.3 deviations from the usual). The sync was unlike the ones before it.',
    'High anomaly on Routinator of Karsolink, ns2 (ns2.karsolink.com, 217.197.106.130, port 3323) at 2026-12-20 16:06:10 UTC: the number of VRPs announced was off the baseline (3642, 23.3 deviations from the usual). The sync was unlike the ones before it.',
    'Medium anomaly on Fort of AS59715 at 2026-12-20 16:10:00 UTC: the cache is back in line with the other caches.',
    'Medium anomaly on Routinator of Karsolink, ns2 at 2026-12-20 16:10:00 UTC: the cache is back in line with the other caches.',
    '', 'Details: https://aspa.ping6.it/now.html#rtr-title', '',
    'You receive this because you subscribed to the status alerts of ASPA Explorer. To stop:', stop, '',
    'An independent RTR client follows the validator of the site as a router would; its detector compares each sync with the ones before it. An anomaly is a sync out of the ordinary, not a verdict on the data.',
  ].join('\n'));
  assert.equal(old.hook.episode, null);
  assert.equal('since' in old.hook, false);
  assert.deepEqual(old.hook.anomalies[2], { at: '2026-12-20T16:10:00Z', cache: 'Fort of AS59715', cache_id: 'as59715_fort', severity: 'medium', category: 'structural', trigger: 'apart_over', values: {}, z: {} });
  // the first message of an episode: the same lines, and what follows
  const opens = rtrMessage(stored({ type: 'rtr', events: [events[0]], opens: true }), site);
  assert.equal(opens.subject, 'ASPA Explorer: an anomaly in the RTR session with the validator (high)');
  assert.deepEqual(opens.mail(stop).split('\n'), [old.lines[0], '', episodeNote(), '', 'Details: https://aspa.ping6.it/now.html#rtr-title', '', 'You receive this because you subscribed to the status alerts of ASPA Explorer. To stop:', stop, '', RTR_ABOUT]);
  assert.equal(opens.hook.episode, 'opens');
  assert.equal(opens.hook.text, `${old.lines[0]} ${episodeNote()}`);
  // the one that closes it: cache by cache, the page of the period, and since when
  const since = Date.parse('2026-12-20T11:43:02.807Z');
  const closes = rtrMessage(stored({ type: 'rtr', events, closes: 'quiet', since }), site);
  assert.equal(closes.subject, 'ASPA Explorer: 4 more anomalies in the RTR session with the validator (high)');
  assert.deepEqual(closes.mail(stop).split('\n'), [
    'Since the message of 2026-12-20 11:43:02 UTC: 4 more anomalies on 2 caches. No new one for 90 minutes: the episode is taken as over.',
    '',
    'Fort of AS59715 (rpki-01-ap.as59715.net, 185.5.202.121, port 8323), 2 anomalies:',
    '- 2026-12-20 16:00:58 UTC, high: the number of VRPs announced was off the baseline (3315, 21.3 deviations from the usual).',
    '- 2026-12-20 16:10:00 UTC, medium: the cache is back in line with the other caches.',
    '',
    'Routinator of Karsolink, ns2 (ns2.karsolink.com, 217.197.106.130, port 3323), 2 anomalies:',
    '- 2026-12-20 16:06:10 UTC, high: the number of VRPs announced was off the baseline (3642, 23.3 deviations from the usual).',
    '- 2026-12-20 16:10:00 UTC, medium: the cache is back in line with the other caches.',
    '', 'Details: https://aspa.ping6.it/now.html#rtr-w-20261220T1545Z-20261220T1640Z', '',
    'You receive this because you subscribed to the status alerts of ASPA Explorer. To stop:', stop, '', RTR_ABOUT,
  ]);
  assert.deepEqual([closes.hook.episode, closes.hook.since, closes.hook.page, closes.hook.anomalies.length], ['closes', '2026-12-20T11:43:02.807Z', 'https://aspa.ping6.it/now.html#rtr-w-20261220T1545Z-20261220T1640Z', 4]);
  // a row that is not what it should be does not throw: the outbox would try it again and drop it
  assert.equal(rtrMessage({ type: 'rtr' }, site).subject, 'ASPA Explorer: 0 anomalies in the RTR session with the validator');
  assert.equal(rtrMessage({ type: 'rtr', events: [events[0]], closes: 'odd' }, site).hook.episode, null);
});

console.log(`${passed} tests passed`);
