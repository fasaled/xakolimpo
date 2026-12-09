import { cleanName } from '../core/friends';
import type { Color } from '../core/types';
import { ByteReader, ByteWriter, fromBase64Url, toBase64Url, toHex, fromHex } from './bytes';
import { readSignal, writeSignal, type Signal } from './signal';

/**
 * Pairing codes and game messages between two devices (PLAN.md §7 bis, "Partida entre dos
 * dispositivos"). Each device has an ECDSA P-256 key; its public half travels in its QR code,
 * face to face, and every message is signed with the private half.
 */

const MAGIC = 0x58; // 'X'
const VERSION = 2;
const KIND_INVITE = 1;
const KIND_REPLY = 2;
const KEY_BYTES = 65;
const ID_BYTES = 8;
/** Where an invitation sits in a link: after the `#`, so it never reaches any server. */
const LINK_PARAM = 'join=';

/**
 * A pairing code: the connection's id, who it comes from (their public key and the name they gave
 * themselves) and how to reach them. The inviter's code goes first; the joiner's comes back.
 * Neither says anything about a game: games are agreed once connected.
 */
export interface PairCode {
  /** The connection's id, chosen by the inviter; the reply must carry the same one. */
  linkId: string;
  /** The sender's public key (raw P-256 point). */
  key: Uint8Array;
  name: string;
  signal: Signal;
}

/** A fresh random id for a connection or a game. */
export function newId(): string {
  return toHex(crypto.getRandomValues(new Uint8Array(ID_BYTES)));
}

function write(kind: number, code: PairCode): Uint8Array {
  if (code.key.length !== KEY_BYTES) throw new RangeError('key');
  const w = new ByteWriter();
  w.u8(MAGIC).u8(VERSION).u8(kind).raw(fromHex(code.linkId)).raw(code.key);
  w.chunk(new TextEncoder().encode(cleanName(code.name)));
  writeSignal(w, code.signal);
  return w.done();
}

function read(r: ByteReader, kind: number): PairCode {
  if (r.u8() !== MAGIC) throw new CodeError('foreign');
  if (r.u8() !== VERSION) throw new CodeError('version');
  if (r.u8() !== kind) throw new CodeError(kind === KIND_INVITE ? 'notInvite' : 'notReply');
  const linkId = toHex(r.raw(ID_BYTES));
  const key = r.raw(KEY_BYTES);
  const name = cleanName(new TextDecoder('utf-8', { fatal: true }).decode(r.chunk()));
  return { linkId, key, name, signal: readSignal(r) };
}

/** Why a scanned or pasted code was refused, for a message in plain words. */
export class CodeError extends Error {
  constructor(readonly reason: 'foreign' | 'version' | 'notInvite' | 'notReply' | 'damaged') {
    super(reason);
  }
}

function decode<T>(text: string, readIt: (r: ByteReader) => T): T {
  let bytes: Uint8Array;
  try {
    bytes = fromBase64Url(text);
  } catch {
    throw new CodeError('foreign');
  }
  const r = new ByteReader(bytes);
  try {
    const value = readIt(r);
    if (!r.finished) throw new CodeError('damaged');
    return value;
  } catch (error) {
    throw error instanceof CodeError ? error : new CodeError('damaged');
  }
}

/**
 * The invitation as a link to this app: scanned with the phone's own camera it opens the app and
 * joins; scanned inside the app it is read directly. The code is in the fragment, which browsers
 * never send to the server.
 */
export function inviteToLink(invite: PairCode, base: string): string {
  return `${base.split('#')[0]}#${LINK_PARAM}${toBase64Url(write(KIND_INVITE, invite))}`;
}

export function inviteFromText(text: string): PairCode {
  const at = text.indexOf(LINK_PARAM);
  const code = at >= 0 ? text.slice(at + LINK_PARAM.length) : text;
  return decode(code, (r) => read(r, KIND_INVITE));
}

/** Whether a page address carries an invitation (the app opened from a scanned code). */
export function linkHasInvite(url: string): boolean {
  return url.includes(`#${LINK_PARAM}`);
}

export function replyToText(reply: PairCode): string {
  return toBase64Url(write(KIND_REPLY, reply));
}

export function replyFromText(text: string): PairCode {
  return decode(text, (r) => read(r, KIND_REPLY));
}

// ------------------------------------------------------------- messages

/** Each side's time left, in ms, as the sender saw it. */
export interface Remaining {
  w: number;
  b: number;
}

/**
 * Version of the messages below. 2 (v1.1): games may start from any position (`fen` in a proposal
 * and in a game's sync). A device that says nothing is 1: it would ignore the position, so no game
 * from one is proposed to it.
 */
export const PROTOCOL_VERSION = 2;

/** Proposals within a game: a draw, or taking back the proposer's last move. */
export type Proposal = 'draw' | 'undo';

/** A game as one device has it, to compare after a (re)connection. */
export interface GameSync {
  id: string;
  moves: string[];
  /** The colour the sender plays. */
  color: Color;
  /** Time control id, or null. */
  control: string | null;
  clock: Remaining | null;
  /** The starting position, when it is not the standard one (version 2). */
  fen?: string;
}

export type Body =
  /** On connecting and on coming back to a game: the game the sender has with us, if any. */
  | { t: 'hello'; game: GameSync | null; v?: number }
  /** A new game: the proposer's colour, the clock and the starting position if not the standard one. */
  | { t: 'propose'; id: string; color: Color; control: string | null; fen?: string }
  | { t: 'reply'; id: string; accept: boolean }
  | { t: 'move'; id: string; ply: number; uci: string; clock: Remaining | null }
  | { t: 'resign'; id: string }
  /** The sender ran out of time (each device only ever flags its own player). */
  | { t: 'timeout'; id: string }
  | { t: 'offer'; id: string; what: Proposal }
  | { t: 'answer'; id: string; what: Proposal; accept: boolean }
  /** The sender left the game for the menu; it stays saved on both devices to carry on. */
  | { t: 'leave'; id: string };

interface Envelope {
  /** Connection id: messages from another connection are dropped. */
  g: string;
  /**
   * Sequence number: anything not newer than the last one is a replay and is dropped. It follows
   * the wall clock, so it keeps rising across reconnections without being stored.
   */
  s: number;
  /** Hash of the sender's move list after this message, to notice a split at once. */
  h: string;
  b: Body;
}

export async function generateKeys(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
}

export async function exportKey(key: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey('raw', key));
}

export async function importKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', new Uint8Array(raw), { name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'verify',
  ]);
}

const ALG = { name: 'ECDSA', hash: 'SHA-256' } as const;

/** The first 8 bytes of SHA-256 over the moves in UCI, as hex. */
export async function movesHash(moves: readonly string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(moves.join(' ')));
  return toHex(new Uint8Array(digest).slice(0, 8));
}

/** Signs messages in order and checks the other side's: game id, order and signature. */
export class Envelopes {
  private sent = 0;
  private received = 0;
  private signing: Promise<unknown> = Promise.resolve();
  private checking: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly gameId: string,
    private readonly mine: CryptoKey,
    private readonly theirs: CryptoKey,
    /** Carries on the numbering of a resumed game. */
    start: { sent: number; received: number } = { sent: 0, received: 0 },
  ) {
    this.sent = start.sent;
    this.received = start.received;
  }

  get counters(): { sent: number; received: number } {
    return { sent: this.sent, received: this.received };
  }

  /** The wire text for a message, signed; messages leave in the order they were sealed. */
  seal(body: Body, moves: readonly string[]): Promise<string> {
    const s = (this.sent = Math.max(this.sent + 1, Date.now()));
    const result = this.signing.then(async () => {
      const envelope: Envelope = { g: this.gameId, s, h: await movesHash(moves), b: body };
      const text = JSON.stringify(envelope);
      const sig = await crypto.subtle.sign(ALG, this.mine, new TextEncoder().encode(text));
      return JSON.stringify({ e: text, sig: toBase64Url(new Uint8Array(sig)) });
    });
    this.signing = result.catch(() => undefined);
    return result;
  }

  /** The message in a wire text, or null when it is not genuine, not for this game, or a replay. */
  open(wire: string): Promise<{ body: Body; hash: string } | null> {
    const result = this.checking.then(async () => {
      let outer: { e?: unknown; sig?: unknown };
      let envelope: Partial<Envelope>;
      try {
        outer = JSON.parse(wire) as { e?: unknown; sig?: unknown };
        if (typeof outer.e !== 'string' || typeof outer.sig !== 'string') return null;
        const ok = await crypto.subtle.verify(
          ALG,
          this.theirs,
          fromBase64Url(outer.sig),
          new TextEncoder().encode(outer.e),
        );
        if (!ok) return null;
        envelope = JSON.parse(outer.e) as Partial<Envelope>;
      } catch {
        return null;
      }
      if (envelope.g !== this.gameId || typeof envelope.s !== 'number' || envelope.s <= this.received) {
        return null;
      }
      if (typeof envelope.h !== 'string' || !isBody(envelope.b)) return null;
      this.received = envelope.s;
      return { body: envelope.b, hash: envelope.h };
    });
    this.checking = result.catch(() => undefined);
    return result;
  }
}

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

function isRemaining(v: unknown): v is Remaining | null {
  if (v === null) return true;
  const r = v as Partial<Remaining> | undefined;
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  return !!r && ok(r.w) && ok(r.b);
}

function isProposal(v: unknown): v is Proposal {
  return v === 'draw' || v === 'undo';
}

const ID = /^[0-9a-f]{16}$/;
const CONTROL = /^\d{1,3}\+\d{1,3}$/;

function isControl(v: unknown): v is string | null {
  return v === null || (typeof v === 'string' && CONTROL.test(v));
}

/** The shape of a FEN; whether it can be played is for the game to check (core/position.ts). */
const FEN = /^[1-8pnbrqkPNBRQK/]{15,71} [wb] (-|K?Q?k?q?) (-|[a-h][36]) \d{1,3} \d{1,4}$/;

function isFen(v: unknown): v is string | undefined {
  return v === undefined || (typeof v === 'string' && FEN.test(v));
}

function isColor(v: unknown): v is Color {
  return v === 'w' || v === 'b';
}

function isSync(v: unknown): v is GameSync | null {
  if (v === null) return true;
  const g = v as Partial<GameSync> | undefined;
  return (
    !!g &&
    typeof g.id === 'string' &&
    ID.test(g.id) &&
    Array.isArray(g.moves) &&
    g.moves.length <= 1000 &&
    g.moves.every((m) => typeof m === 'string' && UCI.test(m)) &&
    isColor(g.color) &&
    isControl(g.control) &&
    isRemaining(g.clock) &&
    isFen(g.fen)
  );
}

function isBody(b: unknown): b is Body {
  if (!b || typeof b !== 'object') return false;
  const body = b as { t?: unknown; id?: unknown } & Record<string, unknown>;
  if (body.t === 'hello')
    return (
      isSync(body.game) && (body.v === undefined || (Number.isInteger(body.v) && (body.v as number) > 0))
    );
  if (typeof body.id !== 'string' || !ID.test(body.id)) return false;
  switch (body.t) {
    case 'propose':
      return isColor(body.color) && isControl(body.control) && isFen(body.fen);
    case 'reply':
      return typeof body.accept === 'boolean';
    case 'move':
      return (
        typeof body.uci === 'string' &&
        UCI.test(body.uci) &&
        Number.isInteger(body.ply) &&
        isRemaining(body.clock)
      );
    case 'offer':
      return isProposal(body.what);
    case 'answer':
      return isProposal(body.what) && typeof body.accept === 'boolean';
    case 'resign':
    case 'timeout':
    case 'leave':
      return true;
    default:
      return false;
  }
}
