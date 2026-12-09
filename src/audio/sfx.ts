/**
 * Procedural sound effects with the Web Audio API: no audio files, so no
 * licensing questions and almost no download size.
 *  - Stone "clacks" for moves and captures (filtered noise + a low thump).
 *  - Lyre-like plucked strings (Karplus–Strong) for check and game end.
 *  - A soft wooden tick for buttons, like a small piece set down (lower for back and close).
 */
export type SoundName =
  | 'move'
  | 'capture'
  | 'check'
  | 'select'
  | 'illegal'
  | 'win'
  | 'lose'
  | 'draw'
  | 'tap'
  | 'promote'
  | 'lowTime'
  | 'ui'
  | 'uiBack';

type AudioContextCtor = typeof AudioContext;

export class Sfx {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private strings = new Map<number, AudioBuffer>();

  /**
   * Must be called from a user gesture (browsers block audio until then). On iOS only the end of a
   * touch counts, and the context comes back from the background "interrupted", not "suspended":
   * anything but running is resumed.
   */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
      return;
    }
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    // Everything goes through a gentle low-pass: wood and stone, never a hiss.
    const soften = this.ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 4200;
    soften.Q.value = 0.5;
    this.master.connect(soften).connect(this.ctx.destination);
    const length = Math.floor(this.ctx.sampleRate * 0.4);
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  play(name: SoundName): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'move':
        this.clack(t, 1700, 0.5);
        this.thump(t, 170, 0.35, 0.08);
        break;
      case 'capture':
        this.clack(t, 1300, 0.6);
        this.clack(t + 0.045, 2300, 0.35);
        this.thump(t, 120, 0.5, 0.14);
        this.crumble(t + 0.03);
        break;
      case 'select':
        this.pluck(t, 880, 0.12, 0.35);
        break;
      case 'tap':
        this.pluck(t, 660, 0.1, 0.25);
        break;
      case 'ui':
        this.clack(t, 1500, 0.09);
        this.thump(t, 210, 0.09, 0.05);
        break;
      case 'uiBack':
        this.clack(t, 1100, 0.08);
        this.thump(t, 150, 0.09, 0.06);
        break;
      case 'illegal':
        this.thump(t, 110, 0.3, 0.12);
        break;
      case 'check':
        this.pluck(t, 659.25, 0.35, 0.9);
        this.pluck(t + 0.09, 987.77, 0.3, 0.9);
        break;
      case 'promote':
        [783.99, 1046.5, 1318.51].forEach((f, i) => this.pluck(t + i * 0.06, f, 0.28, 0.9));
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.pluck(t + i * 0.11, f, 0.32, 1.4));
        break;
      case 'lose':
        [440, 349.23, 293.66].forEach((f, i) => this.pluck(t + i * 0.16, f, 0.3, 1.4));
        break;
      case 'lowTime':
        // Two short high ticks: ten seconds left.
        this.pluck(t, 1174.66, 0.2, 0.25);
        this.pluck(t + 0.12, 1174.66, 0.2, 0.25);
        break;
      case 'draw':
        [392, 523.25].forEach((f, i) => this.pluck(t + i * 0.14, f, 0.3, 1.2));
        break;
    }
  }

  private clack(t: number, freq: number, gain: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq * (0.9 + Math.random() * 0.2);
    filter.Q.value = 4;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(filter).connect(env).connect(this.master!);
    src.start(t);
    src.stop(t + 0.08);
  }

  private crumble(t: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.18, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter).connect(env).connect(this.master!);
    src.start(t, Math.random() * 0.1);
    src.stop(t + 0.24);
  }

  private thump(t: number, freq: number, gain: number, length: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.6, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + length * 0.6);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(env).connect(this.master!);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  private pluck(t: number, freq: number, gain: number, seconds: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.string(freq, seconds);
    const env = ctx.createGain();
    env.gain.value = gain;
    src.connect(env).connect(this.master!);
    src.start(t);
  }

  /** Karplus–Strong plucked string, cached per frequency. */
  private string(freq: number, seconds: number): AudioBuffer {
    const key = Math.round(freq * 100) * 10 + Math.round(seconds * 10);
    const cached = this.strings.get(key);
    if (cached) return cached;
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(1, length, rate);
    const out = buffer.getChannelData(0);
    const period = Math.max(2, Math.round(rate / freq));
    const ring = new Float32Array(period);
    // Smoothed noise to start: a rounder, less metallic string.
    let prev = 0;
    for (let i = 0; i < period; i++) {
      prev = 0.5 * prev + 0.5 * (Math.random() * 2 - 1);
      ring[i] = prev * 1.6;
    }
    let idx = 0;
    const damping = 0.996;
    for (let i = 0; i < length; i++) {
      const next = (idx + 1) % period;
      const value = ring[idx]!;
      ring[idx] = damping * 0.5 * (value + ring[next]!);
      out[i] = value * Math.min(1, (length - i) / (rate * 0.05));
      idx = next;
    }
    this.strings.set(key, buffer);
    return buffer;
  }
}
