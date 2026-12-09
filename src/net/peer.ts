import { fromSdp, toSdp, type Signal } from './signal';

/**
 * A direct WebRTC data channel between two devices on the same local network, paired by hand:
 * no STUN, no TURN, no signalling server. The inviter creates an offer, the joiner answers it,
 * and the two signals travel between the devices as QR codes (or pasted text).
 */
export class Peer {
  readonly pc: RTCPeerConnection;
  readonly channel: RTCDataChannel;

  onMessage: (data: string) => void = () => {};
  onOpen: () => void = () => {};
  onClose: () => void = () => {};

  private constructor() {
    // Host candidates only: nothing goes out to the internet.
    this.pc = new RTCPeerConnection({ iceServers: [] });
    // Negotiated on both sides with a fixed id, so neither waits for the other to announce it.
    this.channel = this.pc.createDataChannel('xakolimpo', { negotiated: true, id: 0, ordered: true });
    this.channel.onopen = () => this.onOpen();
    this.channel.onclose = () => this.onClose();
    this.channel.onmessage = (e: MessageEvent<unknown>) => {
      if (typeof e.data === 'string') this.onMessage(e.data);
    };
    this.pc.onconnectionstatechange = () => {
      if (this.pc.connectionState === 'failed' || this.pc.connectionState === 'closed') this.onClose();
    };
  }

  /** The inviter: creates the offer and returns its signal, for the first QR code. */
  static async invite(): Promise<{ peer: Peer; signal: Signal }> {
    const peer = new Peer();
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    return { peer, signal: await peer.gathered() };
  }

  /** The joiner: answers the inviter's signal and returns its own, for the second QR code. */
  static async join(offer: Signal): Promise<{ peer: Peer; signal: Signal }> {
    const peer = new Peer();
    await peer.pc.setRemoteDescription({ type: 'offer', sdp: toSdp(offer, 'offer') });
    await peer.pc.setLocalDescription(await peer.pc.createAnswer());
    return { peer, signal: await peer.gathered() };
  }

  /** The inviter, once it has scanned the joiner's answer. */
  async accept(answer: Signal): Promise<void> {
    await this.pc.setRemoteDescription({ type: 'answer', sdp: toSdp(answer, 'answer') });
  }

  get open(): boolean {
    return this.channel.readyState === 'open';
  }

  send(data: string): void {
    if (this.open) this.channel.send(data);
  }

  close(): void {
    this.onClose = () => {};
    this.channel.close();
    this.pc.close();
  }

  /** Waits for local candidates (there is no trickle: the code is shown once). */
  private async gathered(timeoutMs = 3000): Promise<Signal> {
    if (this.pc.iceGatheringState !== 'complete') {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, timeoutMs);
        function done(): void {
          clearTimeout(timer);
          resolve();
        }
        this.pc.addEventListener('icegatheringstatechange', () => {
          if (this.pc.iceGatheringState === 'complete') done();
        });
      });
    }
    const signal = fromSdp(this.pc.localDescription?.sdp ?? '');
    if (signal.candidates.length === 0) throw new Error('no local network address');
    return signal;
  }
}
