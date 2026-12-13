import { describe, expect, it } from 'vitest';
import { fromSdp, signalFromText, signalToText, toSdp, type Signal } from '../../src/lib/net/signal';

const CHROME_OFFER = [
  'v=0',
  'o=- 8973719417230959371 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'a=group:BUNDLE 0',
  'a=extmap-allow-mixed',
  'a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 0.0.0.0',
  'a=candidate:3671390021 1 udp 2113937151 1af921c8-353d-4e5e-8db1-0b6019967688.local 51680 typ host generation 0 network-cost 999',
  'a=candidate:1 1 udp 2113937151 192.168.1.80 51681 typ host generation 0',
  'a=candidate:2 1 tcp 1518280447 192.168.1.80 9 typ host tcptype active generation 0',
  'a=candidate:3 1 udp 1677729535 81.2.3.4 51682 typ srflx raddr 0.0.0.0 rport 0 generation 0',
  'a=candidate:4 1 udp 2113937151 fe80::1c2b:3aff:fe00:12 51683 typ host generation 0',
  'a=ice-ufrag:LDC+',
  'a=ice-pwd:YRhFPyQE1oytyiERIgyr86eF',
  'a=ice-options:trickle',
  'a=fingerprint:sha-256 C5:4E:7D:66:FB:5B:9A:E7:02:FC:E2:1D:C1:53:48:BF:19:71:A8:4B:A4:B3:03:79:1D:1B:FC:5A:94:05:AE:8A',
  'a=setup:actpass',
  'a=mid:0',
  'a=sctp-port:5000',
  'a=max-message-size:262144',
].join('\r\n');

describe('pairing signal', () => {
  it('keeps only local UDP addresses, IPv4 and mDNS before IPv6', () => {
    const s = fromSdp(CHROME_OFFER);
    expect(s.ufrag).toBe('LDC+');
    expect(s.pwd).toBe('YRhFPyQE1oytyiERIgyr86eF');
    expect(s.fingerprint).toHaveLength(32);
    expect(s.candidates).toEqual([
      { address: '1af921c8-353d-4e5e-8db1-0b6019967688.local', port: 51680 },
      { address: '192.168.1.80', port: 51681 },
      { address: 'fe80::1c2b:3aff:fe00:12', port: 51683 },
    ]);
  });

  it('survives a trip as text, small enough for a quick QR code', () => {
    const s = fromSdp(CHROME_OFFER);
    const text = signalToText(s);
    expect(text.length).toBeLessThan(160);
    const back = signalFromText(text);
    expect(back.ufrag).toBe(s.ufrag);
    expect(back.pwd).toBe(s.pwd);
    expect(back.fingerprint).toEqual(s.fingerprint);
    expect(back.candidates.map((c) => c.port)).toEqual([51680, 51681, 51683]);
    expect(back.candidates[0]!.address).toBe(s.candidates[0]!.address);
    expect(back.candidates[1]!.address).toBe('192.168.1.80');
    expect(back.candidates[2]!.address).toBe('fe80:0:0:0:1c2b:3aff:fe00:12');
  });

  it('rebuilds a session description with the same essentials', () => {
    const s = fromSdp(CHROME_OFFER);
    const offer = toSdp(s, 'offer');
    expect(offer).toContain('a=setup:actpass');
    expect(toSdp(s, 'answer')).toContain('a=setup:active');
    const again: Signal = fromSdp(offer);
    expect(again.fingerprint).toEqual(s.fingerprint);
    expect(again.candidates).toEqual(s.candidates);
    expect(offer).toContain(
      'a=fingerprint:sha-256 C5:4E:7D:66:FB:5B:9A:E7:02:FC:E2:1D:C1:53:48:BF:19:71:A8:4B:A4:B3:03:79:1D:1B:FC:5A:94:05:AE:8A',
    );
  });

  it('rejects damaged or foreign codes', () => {
    const text = signalToText(fromSdp(CHROME_OFFER));
    expect(() => signalFromText(text.slice(0, 40))).toThrow();
    expect(() => signalFromText(text + 'AAAA')).toThrow();
    expect(() => signalFromText('https://example.com')).toThrow();
    expect(() => fromSdp('v=0')).toThrow();
  });
});
