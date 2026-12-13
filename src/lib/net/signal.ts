import { ByteReader, ByteWriter, fromBase64Url, fromHex, toBase64Url, toHex } from './bytes';

/**
 * The few facts of a WebRTC session description that the other device needs to connect: ICE
 * credentials, the DTLS certificate fingerprint and the local addresses. Everything else in the
 * SDP of a data-channel-only session is boilerplate, rebuilt by `toSdp`. This keeps a pairing code
 * around a hundred bytes, small enough for a QR code that reads at a glance.
 */
export interface Signal {
  ufrag: string;
  pwd: string;
  /** SHA-256 fingerprint of the DTLS certificate (32 bytes). */
  fingerprint: Uint8Array;
  candidates: HostCandidate[];
}

/** A local (host) UDP address: no STUN or TURN, so these are the only candidates there are. */
export interface HostCandidate {
  /** IPv4, IPv6, or an mDNS name (`<uuid>.local`) where the browser hides local IPs. */
  address: string;
  port: number;
}

const MAX_CANDIDATES = 4;
const KIND_MDNS = 0;
const KIND_IPV4 = 4;
const KIND_IPV6 = 6;
const MDNS = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** Reads the signal out of a local session description. */
export function fromSdp(sdp: string): Signal {
  const lines = sdp.split(/\r?\n/);
  const value = (prefix: string): string => {
    const line = lines.find((l) => l.startsWith(prefix));
    if (!line) throw new Error(`SDP without ${prefix}`);
    return line.slice(prefix.length).trim();
  };
  const fingerprint = fromHex(value('a=fingerprint:sha-256 ').replaceAll(':', ''));
  if (fingerprint.length !== 32) throw new Error('SDP fingerprint is not SHA-256');

  const candidates: HostCandidate[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    // a=candidate:<foundation> <component> <protocol> <priority> <address> <port> typ <type> …
    const parts = line.trim().split(' ');
    if (!parts[0]?.startsWith('a=candidate:') || parts.length < 8) continue;
    const [, component, protocol, , address, port, , type] = parts;
    if (component !== '1' || protocol?.toLowerCase() !== 'udp' || type !== 'host') continue;
    if (!address || kindOf(address) === null || seen.has(address)) continue;
    seen.add(address);
    candidates.push({ address, port: Number(port) });
  }
  // IPv4 and mDNS first: they work on more home networks than IPv6 link-local addresses.
  candidates.sort(
    (a, b) => Number(kindOf(a.address) === KIND_IPV6) - Number(kindOf(b.address) === KIND_IPV6),
  );
  return {
    ufrag: value('a=ice-ufrag:'),
    pwd: value('a=ice-pwd:'),
    fingerprint,
    candidates: candidates.slice(0, MAX_CANDIDATES),
  };
}

/** Rebuilds a complete session description for a data-channel-only session from a signal. */
export function toSdp(signal: Signal, type: 'offer' | 'answer'): string {
  const fp = toHex(signal.fingerprint)
    .toUpperCase()
    .replace(/(..)(?!$)/g, '$1:');
  const lines = [
    'v=0',
    `o=- ${sessionId(signal)} 2 IN IP4 127.0.0.1`,
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    ...signal.candidates.map(
      (c, i) =>
        `a=candidate:${i + 1} 1 udp ${2122260223 - i * 256} ${c.address} ${c.port} typ host generation 0`,
    ),
    'a=end-of-candidates',
    `a=ice-ufrag:${signal.ufrag}`,
    `a=ice-pwd:${signal.pwd}`,
    `a=fingerprint:sha-256 ${fp}`,
    // The inviter offers either role; the joiner answers as the DTLS client.
    `a=setup:${type === 'offer' ? 'actpass' : 'active'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
  ];
  return lines.join('\r\n') + '\r\n';
}

export function writeSignal(w: ByteWriter, signal: Signal): void {
  w.text(signal.ufrag).text(signal.pwd).raw(signal.fingerprint).u8(signal.candidates.length);
  for (const { address, port } of signal.candidates) {
    const kind = kindOf(address);
    if (kind === KIND_IPV4) {
      w.u8(KIND_IPV4).raw(Uint8Array.from(address.split('.').map(Number)));
    } else if (kind === KIND_IPV6) {
      w.u8(KIND_IPV6).raw(ipv6Bytes(address));
    } else {
      w.u8(KIND_MDNS).raw(fromHex(address.slice(0, -'.local'.length).replaceAll('-', '')));
    }
    w.u16(port);
  }
}

export function readSignal(r: ByteReader): Signal {
  const ufrag = r.text();
  const pwd = r.text();
  const fingerprint = r.raw(32);
  const count = r.u8();
  if (count > MAX_CANDIDATES) throw new RangeError('too many candidates');
  const candidates: HostCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const kind = r.u8();
    let address: string;
    if (kind === KIND_IPV4) address = Array.from(r.raw(4)).join('.');
    else if (kind === KIND_IPV6) address = ipv6Text(r.raw(16));
    else if (kind === KIND_MDNS) {
      const h = toHex(r.raw(16));
      address = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
    } else throw new RangeError('unknown candidate kind');
    candidates.push({ address, port: r.u16() });
  }
  if (!/^[\x21-\x7e]{4,256}$/.test(ufrag) || !/^[\x21-\x7e]{22,256}$/.test(pwd)) {
    throw new RangeError('bad ICE credentials');
  }
  return { ufrag, pwd, fingerprint, candidates };
}

function kindOf(address: string): number | null {
  const v4 = IPV4.exec(address);
  if (v4) return v4.slice(1).every((n) => Number(n) <= 255) ? KIND_IPV4 : null;
  if (MDNS.test(address)) return KIND_MDNS;
  if (address.includes(':') && /^[0-9a-f:]+$/i.test(address)) return KIND_IPV6;
  return null;
}

function ipv6Bytes(address: string): Uint8Array {
  const [head = '', tail = ''] = address.split('::');
  const h = head ? head.split(':') : [];
  const t = address.includes('::') ? (tail ? tail.split(':') : []) : [];
  const groups = [...h, ...Array<string>(8 - h.length - t.length).fill('0'), ...t];
  const out = new Uint8Array(16);
  groups.forEach((g, i) => {
    const n = parseInt(g, 16);
    out[i * 2] = n >> 8;
    out[i * 2 + 1] = n & 0xff;
  });
  return out;
}

function ipv6Text(bytes: Uint8Array): string {
  const groups: string[] = [];
  for (let i = 0; i < 16; i += 2) groups.push(((bytes[i]! << 8) | bytes[i + 1]!).toString(16));
  return groups.join(':');
}

/** A stable numeric session id derived from the fingerprint (any 64-bit-safe number works). */
function sessionId(signal: Signal): string {
  let n = 0;
  for (let i = 0; i < 6; i++) n = n * 256 + signal.fingerprint[i]!;
  return String(n);
}

/** A signal on its own as text (used by tests and the copy-and-paste fallback). */
export function signalToText(signal: Signal): string {
  const w = new ByteWriter();
  writeSignal(w, signal);
  return toBase64Url(w.done());
}

export function signalFromText(text: string): Signal {
  const r = new ByteReader(fromBase64Url(text));
  const signal = readSignal(r);
  if (!r.finished) throw new RangeError('trailing bytes');
  return signal;
}
