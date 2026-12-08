// A reader of MRT table dumps (TABLE_DUMP_V2, RFC 6396), as the RIPE RIS collectors publish them
// (https://data.ris.ripe.net/rrcNN/latest-bview.gz). It only reads what the leak job needs: for every
// route of every peer, the AS path. No dependencies.
import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { createGunzip, gunzipSync, constants } from 'node:zlib';
import { spawn } from 'node:child_process';

const TABLE_DUMP_V2 = 13;
const PEER_INDEX_TABLE = 1, RIB_IPV4_UNICAST = 2, RIB_IPV6_UNICAST = 4, RIB_IPV4_UNICAST_ADDPATH = 8, RIB_IPV6_UNICAST_ADDPATH = 10;
const MAX_PATH = 512;

// The AS numbers of an AS_PATH attribute (4-byte numbers) written into `out`; returns their count, or -1 when
// the path has anything but AS_SEQUENCE segments (an AS_SET, a confederation) or does not fit.
export function readAsPath(buf, pos, end, out) {
  let n = 0;
  while (pos + 2 <= end) {
    const type = buf[pos], count = buf[pos + 1];
    pos += 2;
    if (type !== 2 || pos + count * 4 > end || n + count > out.length) return -1;
    for (let i = 0; i < count; i++, pos += 4) out[n++] = buf.readUInt32BE(pos);
  }
  return n;
}

// Walk the path attributes of one RIB entry and read the AS_PATH. Returns the number of ASes, or -1.
export function pathOfAttributes(buf, pos, end, out) {
  while (pos + 3 <= end) {
    const flags = buf[pos], type = buf[pos + 1];
    let len, hdr;
    if (flags & 0x10) { len = buf.readUInt16BE(pos + 2); hdr = 4; } else { len = buf[pos + 2]; hdr = 3; }
    if (pos + hdr + len > end) return -1;
    if (type === 2) return readAsPath(buf, pos + hdr, pos + hdr + len, out);
    pos += hdr + len;
  }
  return -1;
}

// The peers of a PEER_INDEX_TABLE record: [{as, ip}]
export function readPeers(buf, pos, end) {
  pos += 4;                                           // collector BGP id
  pos += 2 + buf.readUInt16BE(pos);                   // view name
  const count = buf.readUInt16BE(pos); pos += 2;
  const peers = [];
  for (let i = 0; i < count && pos < end; i++) {
    const t = buf[pos]; pos += 1 + 4;                 // type and BGP id
    const v6 = (t & 1) !== 0, as4 = (t & 2) !== 0;
    pos += v6 ? 16 : 4;
    peers.push({ as: as4 ? buf.readUInt32BE(pos) : buf.readUInt16BE(pos) });
    pos += as4 ? 4 : 2;
  }
  return peers;
}

// An IPv6 address as text, from its eight groups (numbers): the longest run of two or more zero groups (the first of runs as long)
// written as "::", the groups in lower case without leading zeros (RFC 5952), the way RIPEstat writes them.
export function v6Text(g) {
  let at = -1, len = 0;
  for (let i = 0; i < 8;) {
    if (g[i]) { i++; continue; }
    let j = i;
    while (j < 8 && !g[j]) j++;
    if (j - i >= 2 && j - i > len) { at = i; len = j - i; }
    i = j;
  }
  const hex = g.map((x) => x.toString(16));
  return at < 0 ? hex.join(':') : `${hex.slice(0, at).join(':')}::${hex.slice(at + len).join(':')}`;
}

// The prefix of a RIB record as text ("192.0.2.0/24", "2001:db8::/32"): `at` is where its bytes start, after the length. Bits past
// the length are set to zero, as they should already be.
export function prefixText(buf, at, plen, v6) {
  const size = v6 ? 16 : 4, n = Math.min(Math.ceil(plen / 8), size), b = new Array(size).fill(0);
  for (let i = 0; i < n; i++) b[i] = buf[at + i];
  if (plen % 8 && n) b[n - 1] &= 0xff << (8 - (plen % 8));
  if (!v6) return `${b.join('.')}/${plen}`;
  const g = [];
  for (let i = 0; i < 16; i += 2) g.push((b[i] << 8) | b[i + 1]);
  return `${v6Text(g)}/${plen}`;
}

// Read a (gunzipped) MRT byte stream. onEntry(peerAs, path, length, prefixLength, isV6, prefixOf) is called for every route whose
// path is a plain AS_SEQUENCE; `path` is a buffer that is reused, so copy what you keep; prefixOf() gives the prefix as text, made
// only when it is asked for (call it during onEntry). Resolves with the counts.
export async function readRib(stream, onEntry) {
  const path = new Uint32Array(MAX_PATH);
  let carry = null, peers = [];
  const stats = { records: 0, entries: 0, skipped: 0, other: 0 };
  const record = (buf, pos, len, type, subtype) => {
    stats.records++;
    if (type !== TABLE_DUMP_V2) return;
    const end = pos + len;
    if (subtype === PEER_INDEX_TABLE) { peers = readPeers(buf, pos, end); return; }
    const addPath = subtype === RIB_IPV4_UNICAST_ADDPATH || subtype === RIB_IPV6_UNICAST_ADDPATH;   // an entry has a path identifier
    if (subtype !== RIB_IPV4_UNICAST && subtype !== RIB_IPV6_UNICAST && !addPath) { if (![3, 5, 9, 11].includes(subtype)) stats.other++; return; }   // (the multicast tables are of no use here)
    const head = addPath ? 12 : 8;                    // peer, time, [path identifier,] attribute length
    pos += 4;                                         // sequence number
    const v6 = subtype === RIB_IPV6_UNICAST || subtype === RIB_IPV6_UNICAST_ADDPATH;
    const plen = buf[pos], at = pos + 1; pos += 1 + Math.ceil(plen / 8);
    let text = null;
    const prefixOf = () => text || (text = prefixText(buf, at, plen, v6));
    const count = buf.readUInt16BE(pos); pos += 2;
    for (let i = 0; i < count && pos + head <= end; i++) {
      const peer = buf.readUInt16BE(pos);
      const alen = buf.readUInt16BE(pos + head - 2);
      const n = pathOfAttributes(buf, pos + head, pos + head + alen, path);
      pos += head + alen;
      if (n < 1) { stats.skipped++; continue; }
      stats.entries++;
      onEntry(peers[peer] ? peers[peer].as : 0, path, n, plen, v6, prefixOf);
    }
  };
  for await (let chunk of stream) {
    if (carry) { chunk = Buffer.concat([carry, chunk]); carry = null; }
    let pos = 0;
    while (chunk.length - pos >= 12) {
      const len = chunk.readUInt32BE(pos + 8);
      if (chunk.length - pos - 12 < len) break;
      record(chunk, pos + 12, len, chunk.readUInt16BE(pos + 4), chunk.readUInt16BE(pos + 6));
      pos += 12 + len;
    }
    if (pos < chunk.length) carry = chunk.subarray(pos);
  }
  return stats;
}

export const openGz = (file) => createReadStream(file).pipe(createGunzip({ chunkSize: 1 << 20 }));

// RouteViews publishes bzip2 files: the system's bzip2 reads them (a failure of the program ends the stream with an error).
export function openBz2(file) {
  const child = spawn('bzip2', ['-dc', file], { stdio: ['ignore', 'pipe', 'inherit'] });
  child.on('error', (err) => child.stdout.destroy(err));
  child.on('close', (code) => { if (code) child.stdout.destroy(new Error(`bzip2 ended with code ${code} on ${file}`)); });
  return child.stdout;
}

export const openDump = (file) => (file.endsWith('.bz2') ? openBz2(file) : openGz(file));

// The time a dump says it was taken at: the one of its first record (epoch seconds), or null when it has none. Only the
// start of the file is read: the name of a file and the time it was downloaded at do not say how old its routes are.
export async function dumpTime(file) {
  let head = Buffer.alloc(0);
  if (file.endsWith('.bz2')) {
    const child = spawn('bzip2', ['-dc', file], { stdio: ['ignore', 'pipe', 'ignore'] });
    child.on('error', () => {});                                     // no bzip2: the stream ends with nothing, and the answer is null
    try { for await (const chunk of child.stdout) { head = Buffer.concat([head, chunk]); if (head.length >= 4) break; } } finally { child.kill(); }
  } else {
    const fh = await open(file);
    try {
      const { buffer, bytesRead } = await fh.read(Buffer.alloc(1 << 16), 0, 1 << 16, 0);
      try { head = gunzipSync(buffer.subarray(0, bytesRead), { finishFlush: constants.Z_SYNC_FLUSH }); } catch { /* not a gzip file */ }
    } finally { await fh.close(); }
  }
  return head.length >= 4 ? head.readUInt32BE(0) : null;
}
