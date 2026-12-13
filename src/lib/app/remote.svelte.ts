import type { MessageKey } from '../core/i18n';
import { toBase64Url } from '../net/bytes';
import { Peer } from '../net/peer';
import {
  CodeError,
  Envelopes,
  exportKey,
  importKey,
  inviteFromText,
  inviteToLink,
  newId,
  replyFromText,
  replyToText,
  type Body,
  type PairCode,
} from '../net/protocol';
import { deviceKeys } from './identity';

/**
 * Pairing with another device and keeping the connection (PLAN.md §7 bis). Pairing connects two
 * people, not a game: games are agreed once connected. Both scan, and each screen says which step
 * it is on and what each person does next:
 *   inviter: name → invite (shows code 1) → scanReply → connecting → connected
 *   joiner:  scanInvite → confirm (name) → reply (shows code 2) → connected
 * Each player writes their own name before showing their code; it travels inside the code.
 */
export type PairStage =
  'name' | 'invite' | 'scanReply' | 'scanInvite' | 'confirm' | 'reply' | 'connecting' | 'connected' | 'lost';

/** The person on the other device: their key (who they are) and the name they gave. */
export interface RemotePeer {
  key: string;
  name: string;
}

export interface RemoteHandlers {
  connected(peer: RemotePeer): void;
  message(body: Body, hash: string): void;
  lost(): void;
}

/** How long to wait for the channel to open before suggesting the usual fixes. */
const CONNECT_TIMEOUT_MS = 20_000;

export class RemoteSession {
  stage = $state<PairStage>('name');
  /** The code on screen: the invitation link (step 1) or the reply (step 2). */
  code = $state('');
  /** Who invites, as read by the joiner, shown before accepting. */
  pending = $state<RemotePeer | null>(null);
  error = $state<MessageKey | null>(null);
  busy = $state(false);
  /** The person connected (or last connected) with. */
  peer = $state<RemotePeer | null>(null);
  /** Whether the data channel is open. */
  open = $state(false);

  private link: Peer | null = null;
  private envelopes: Envelopes | null = null;
  private invite: PairCode | null = null;
  private pendingCode: PairCode | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly handlers: RemoteHandlers) {}

  get connected(): boolean {
    return this.open && this.stage === 'connected';
  }

  /** Back to the start (`stage`), closing any connection. */
  reset(stage: PairStage = 'name'): void {
    clearTimeout(this.timer);
    this.link?.close();
    this.link = null;
    this.envelopes = null;
    this.invite = null;
    this.pendingCode = null;
    this.pending = null;
    this.code = '';
    this.error = null;
    this.busy = false;
    this.open = false;
    this.stage = stage;
  }

  // ------------------------------------------------------------- inviter

  /** Step 1: creates the invitation with the player's name and shows its code. */
  async createInvite(name: string, base: string): Promise<void> {
    this.reset('name');
    this.busy = true;
    try {
      const keys = await deviceKeys();
      const { peer, signal } = await Peer.invite();
      this.adopt(peer);
      this.invite = { linkId: newId(), key: await exportKey(keys.publicKey), name, signal };
      this.code = inviteToLink(this.invite, base);
      this.stage = 'invite';
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy = false;
    }
  }

  /** Step 2 (inviter): the joiner's reply, scanned or pasted. */
  async submitReply(text: string): Promise<boolean> {
    const invite = this.invite;
    const link = this.link;
    if (!invite || !link) return false;
    this.error = null;
    try {
      const reply = replyFromText(text);
      if (reply.linkId !== invite.linkId) {
        this.error = 'pair.error.otherGame';
        return false;
      }
      this.stage = 'connecting';
      await this.prepare(invite.linkId, reply.key);
      this.peer = { key: toBase64Url(reply.key), name: reply.name };
      this.waitForOpen();
      await link.accept(reply.signal);
      return true;
    } catch (error) {
      if (error instanceof CodeError) this.error = codeMessage(error, 'reply');
      else this.fail(error);
      if (this.stage === 'connecting') this.stage = 'scanReply';
      return false;
    }
  }

  // -------------------------------------------------------------- joiner

  /** Step 1 (joiner): an invitation read from a QR code, a pasted text or the link that opened the app. */
  readInvite(text: string): boolean {
    this.error = null;
    try {
      const code = inviteFromText(text);
      this.pendingCode = code;
      this.pending = { key: toBase64Url(code.key), name: code.name };
      this.stage = 'confirm';
      return true;
    } catch (error) {
      this.error = codeMessage(error, 'invite');
      return false;
    }
  }

  /** The joiner accepts with their name: answers the invitation and shows the reply (step 2). */
  async acceptInvite(name: string): Promise<void> {
    const invite = this.pendingCode;
    if (!invite) return;
    this.busy = true;
    try {
      const keys = await deviceKeys();
      const { peer, signal } = await Peer.join(invite.signal);
      this.adopt(peer);
      await this.prepare(invite.linkId, invite.key);
      this.peer = { key: toBase64Url(invite.key), name: invite.name };
      this.code = replyToText({ linkId: invite.linkId, key: await exportKey(keys.publicKey), name, signal });
      this.stage = 'reply';
      this.waitForOpen();
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy = false;
    }
  }

  // ------------------------------------------------------------ messages

  async send(body: Body, moves: readonly string[]): Promise<void> {
    const { link, envelopes } = this;
    if (!link?.open || !envelopes) return;
    link.send(await envelopes.seal(body, moves));
  }

  /** Ends the connection on purpose (both keep the friend and any unfinished game). */
  disconnect(): void {
    this.reset('name');
    this.peer = null;
  }

  // ------------------------------------------------------------- helpers

  private adopt(link: Peer): void {
    this.link?.close();
    this.link = link;
    link.onOpen = () => {
      clearTimeout(this.timer);
      const peer = this.peer;
      if (!peer) return;
      this.open = true;
      this.stage = 'connected';
      this.error = null;
      this.handlers.connected(peer);
    };
    link.onMessage = (wire) => {
      void this.envelopes?.open(wire).then((msg) => {
        if (msg && link === this.link) this.handlers.message(msg.body, msg.hash);
      });
    };
    link.onClose = () => {
      if (link !== this.link) return;
      const was = this.stage === 'connected';
      this.open = false;
      this.stage = 'lost';
      if (was) this.handlers.lost();
    };
  }

  private async prepare(linkId: string, rivalKey: Uint8Array): Promise<void> {
    const keys = await deviceKeys();
    this.envelopes = new Envelopes(linkId, keys.privateKey, await importKey(rivalKey));
  }

  private waitForOpen(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.stage !== 'connected') this.error = 'pair.error.slow';
    }, CONNECT_TIMEOUT_MS);
  }

  private fail(error: unknown): void {
    console.warn('Pairing failed', error);
    this.error =
      error instanceof Error && error.message === 'no local network address'
        ? 'pair.error.network'
        : 'pair.error.failed';
  }
}

function codeMessage(error: unknown, expected: 'invite' | 'reply'): MessageKey {
  if (!(error instanceof CodeError)) return 'pair.error.damaged';
  switch (error.reason) {
    case 'version':
      return 'pair.error.version';
    case 'notInvite':
    case 'notReply':
      return expected === 'invite' ? 'pair.error.notInvite' : 'pair.error.notReply';
    case 'foreign':
      return 'pair.error.foreign';
    default:
      return 'pair.error.damaged';
  }
}
