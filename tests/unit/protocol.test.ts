import { describe, expect, it } from 'vitest';
import {
  CodeError,
  Envelopes,
  exportKey,
  generateKeys,
  importKey,
  inviteFromText,
  inviteToLink,
  linkHasInvite,
  newId,
  PROTOCOL_VERSION,
  replyFromText,
  replyToText,
  type PairCode,
} from '../../src/lib/net/protocol';
import type { Signal } from '../../src/lib/net/signal';

const signal: Signal = {
  ufrag: 'LDC+',
  pwd: 'YRhFPyQE1oytyiERIgyr86eF',
  fingerprint: new Uint8Array(32).map((_, i) => i * 7),
  candidates: [
    { address: '1af921c8-353d-4e5e-8db1-0b6019967688.local', port: 51680 },
    { address: '192.168.1.80', port: 51681 },
  ],
};

async function code(name = 'Ana'): Promise<PairCode> {
  const keys = await generateKeys();
  return { linkId: newId(), key: await exportKey(keys.publicKey), name, signal };
}

async function pair() {
  const a = await generateKeys();
  const b = await generateKeys();
  const id = newId();
  return {
    id,
    a,
    b,
    alice: new Envelopes(id, a.privateKey, await importKey(await exportKey(b.publicKey))),
    bob: new Envelopes(id, b.privateKey, await importKey(await exportKey(a.publicKey))),
  };
}

describe('pairing codes', () => {
  it('an invitation travels as a link to the app and comes back whole', async () => {
    const invite = await code('Ana María');
    const link = inviteToLink(invite, 'https://example.org/xakolimpo/?x=1#old');
    expect(link.startsWith('https://example.org/xakolimpo/?x=1#join=')).toBe(true);
    expect(linkHasInvite(link)).toBe(true);
    // Small enough for a QR code that a phone reads at a glance.
    expect(link.length).toBeLessThan(300);
    expect(inviteFromText(link)).toEqual(invite);
    expect(inviteFromText(link.split('#join=')[1]!)).toEqual(invite);
  });

  it('a reply is read back, and the two kinds are not mixed up', async () => {
    const reply = await code('Íñigo 🐴');
    const text = replyToText(reply);
    expect(replyFromText(text)).toEqual(reply);
    expect(() => inviteFromText(text)).toThrow(CodeError);
    expect(() => replyFromText('hello there')).toThrow(CodeError);
    expect(() => replyFromText(text.slice(0, -6))).toThrow(CodeError);
  });
});

describe('signed messages', () => {
  const game = newId();

  it('arrive in order and genuine', async () => {
    const { alice, bob } = await pair();
    const w1 = await alice.seal({ t: 'move', id: game, ply: 1, uci: 'e2e4', clock: null }, ['e2e4']);
    const w2 = await alice.seal({ t: 'offer', id: game, what: 'draw' }, ['e2e4']);
    expect((await bob.open(w1))?.body).toEqual({ t: 'move', id: game, ply: 1, uci: 'e2e4', clock: null });
    const second = await bob.open(w2);
    expect(second?.body).toEqual({ t: 'offer', id: game, what: 'draw' });
    expect(second?.hash).toMatch(/^[0-9a-f]{16}$/);
  });

  it('carry a whole game to compare after reconnecting', async () => {
    const { alice, bob } = await pair();
    const hello = {
      t: 'hello' as const,
      game: {
        id: game,
        moves: ['e2e4', 'c7c5'],
        color: 'w' as const,
        control: '5+3',
        clock: { w: 1000, b: 900 },
      },
    };
    expect((await bob.open(await alice.seal(hello, [])))?.body).toEqual(hello);
    expect((await bob.open(await alice.seal({ t: 'hello', game: null }, [])))?.body).toEqual({
      t: 'hello',
      game: null,
    });
  });

  it('drop replays, forgeries, other connections and nonsense', async () => {
    const { alice, bob, id } = await pair();
    const wire = await alice.seal({ t: 'resign', id: game }, []);
    expect(await bob.open(wire)).not.toBeNull();
    expect(await bob.open(wire)).toBeNull(); // replay

    const outer = JSON.parse(wire) as { e: string; sig: string };
    const tampered = JSON.stringify({ e: outer.e.replace('resign', 'leave'), sig: outer.sig });
    expect(await bob.open(tampered)).toBeNull();

    const mallory = await generateKeys();
    const forger = new Envelopes(id, mallory.privateKey, mallory.publicKey);
    expect(await bob.open(await forger.seal({ t: 'resign', id: game }, []))).toBeNull();

    const { alice: other } = await pair();
    expect(await bob.open(await other.seal({ t: 'resign', id: game }, []))).toBeNull();
    expect(await bob.open('not json')).toBeNull();
  });

  it('refuse well-signed messages that make no sense', async () => {
    const { alice, bob } = await pair();
    for (const body of [
      { t: 'move', id: game, ply: 1, uci: 'e2e9', clock: null },
      { t: 'propose', id: game, color: 'x', control: null },
      { t: 'propose', id: 'short', color: 'w', control: null },
      { t: 'offer', id: game, what: 'rematch' },
      { t: 'shout', id: game },
    ]) {
      expect(await bob.open(await alice.seal(body as never, []))).toBeNull();
    }
    expect(
      await bob.open(await alice.seal({ t: 'propose', id: game, color: 'b', control: '3+2' }, [])),
    ).not.toBeNull();
  });

  it('carry the starting position and the protocol version (v1.1)', async () => {
    const { alice, bob } = await pair();
    const fen = '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1';
    const propose = { t: 'propose' as const, id: game, color: 'w' as const, control: null, fen };
    expect((await bob.open(await alice.seal(propose, [])))?.body).toEqual(propose);
    const hello = {
      t: 'hello' as const,
      v: PROTOCOL_VERSION,
      game: { id: game, moves: ['e2e4'], color: 'b' as const, control: null, clock: null, fen },
    };
    expect((await bob.open(await alice.seal(hello, [])))?.body).toEqual(hello);
    for (const body of [
      { t: 'propose', id: game, color: 'w', control: null, fen: 'not a fen' },
      { t: 'propose', id: game, color: 'w', control: null, fen: 12 },
      { t: 'hello', game: null, v: 'two' },
      { t: 'hello', game: null, v: 0 },
    ]) {
      expect(await bob.open(await alice.seal(body as never, []))).toBeNull();
    }
  });
});
