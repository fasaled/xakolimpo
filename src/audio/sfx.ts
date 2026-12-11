/**
 * Procedural sound effects with the Web Audio API: no audio files, so no
 * licensing questions and almost no download size.
 *  - Stone "clacks" for moves and captures (filtered noise + a low thump).
 *  - Lyre-like plucked strings (Karplus–Strong) for check and game end.
 *  - A soft wooden tick for buttons, like a small piece set down (lower for back and close).
 *  - The bots' voices: a few sung vowels, no words, pitched for each figure of the ladder.
 */
import type { BotReaction } from '../app/reaction';
import type { LevelId } from '../core/levels';

/** Each bot's voice: its pitch (Hz) and how far its vowels sit up the scale (formant shift). */
const VOICES: Record<LevelId, { pitch: number; shift: number }> = {
  1: { pitch: 330, shift: 1.15 },
  2: { pitch: 262, shift: 1.05 },
  3: { pitch: 165, shift: 0.92 },
  4: { pitch: 220, shift: 1 },
  5: { pitch: 131, shift: 0.88 },
  6: { pitch: 196, shift: 0.97 },
  7: { pitch: 98, shift: 0.82 },
  8: { pitch: 392, shift: 1.2 },
  9: { pitch: 247, shift: 1.05 },
  10: { pitch: 110, shift: 0.85 },
};

/** The two lowest formants of a few vowels, in Hz. */
/** What a mated bot lets fall sounds like (BOT_DROPS in ui/bots.ts). */
export type DropSound = 'soft' | 'wood' | 'bronze' | 'stone' | 'strings' | 'hiss';

const VOWELS = { a: [800, 1250], i: [320, 2250], o: [500, 900], u: [350, 700] } as const;
type Vowel = keyof typeof VOWELS;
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

  /**
   * A bot's figure reacting: «¡ay!» when it loses a piece, «uh-oh» at a check, a long «ooh…» when
   * it is mated. Zeus's frights come with a roll of thunder.
   */
  voice(kind: BotReaction, level: LevelId): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    const v = VOICES[level];
    switch (kind) {
      case 'ouch':
        this.sing(t, v, [1.45, 1], ['a', 'i'], 0.26, 0.3);
        break;
      case 'gasp':
        // A sharp intake of breath, then «uh-oh», falling: alarm, not delight.
        this.breath(t, 0.1, 0.1);
        this.sing(t + 0.1, v, [1.3, 1.22], ['a', 'o'], 0.16, 0.3);
        this.sing(t + 0.3, v, [1.02, 0.86], ['o', 'u'], 0.3, 0.28);
        break;
      case 'defeat':
        this.sing(t, v, [1.25, 1.1], ['o', 'o'], 0.32, 0.28);
        this.sing(t + 0.36, v, [1.05, 0.62], ['o', 'u'], 0.85, 0.28);
        break;
    }
    if (level === 10 && kind !== 'ouch') this.rumble(t + 0.05, kind === 'defeat' ? 1.4 : 0.9);
  }

  /**
   * What a mated bot lets fall, as it starts to fall: the sound lands with it, a little later.
   * A flattened cowlick or a crest flops softly; smoke goes out with a hiss.
   */
  drop(kind: DropSound): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    const land = t + 0.42;
    switch (kind) {
      case 'soft':
        this.slide(t + 0.05, 520, 240, 0.22, 0.25);
        break;
      case 'wood':
        this.clack(land, 900, 0.45);
        this.thump(land, 150, 0.55, 0.22);
        this.clack(land + 0.13, 1100, 0.2);
        this.thump(land + 0.13, 170, 0.25, 0.12);
        break;
      case 'bronze':
        this.ring(land, [523, 1307, 2153, 3011], 0.3, 0.8);
        this.thump(land, 140, 0.4, 0.15);
        break;
      case 'stone':
        this.thump(land, 75, 0.75, 0.45);
        this.crumble(land + 0.02);
        this.crumble(land + 0.12);
        break;
      case 'strings':
        // The lyre strings jangle as it hits the ground.
        [784, 698.46, 622.25, 554.37].forEach((f, i) => this.pluck(land + i * 0.045, f, 0.22, 0.9));
        this.thump(land, 160, 0.35, 0.14);
        break;
      case 'hiss':
        this.hiss(t + 0.05, 0.6, 0.12);
        break;
    }
  }

  /** One sung syllable: a buzz through two formant filters, gliding in pitch and vowel. */
  private sing(
    t: number,
    voice: { pitch: number; shift: number },
    [from, to]: [number, number],
    [v1, v2]: [Vowel, Vowel],
    seconds: number,
    gain: number,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(voice.pitch * from, t);
    osc.frequency.exponentialRampToValueAtTime(voice.pitch * to, t + seconds);
    // A little vibrato, so it sounds sung rather than played.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 6;
    const depth = ctx.createGain();
    depth.gain.value = voice.pitch * 0.02;
    wobble.connect(depth).connect(osc.frequency);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.03);
    env.gain.setValueAtTime(gain, t + seconds * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    VOWELS[v1].forEach((f, i) => {
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.Q.value = 6;
      formant.frequency.setValueAtTime(f * voice.shift, t);
      formant.frequency.linearRampToValueAtTime(VOWELS[v2][i]! * voice.shift, t + seconds);
      const level = ctx.createGain();
      level.gain.value = i === 0 ? 1 : 0.5;
      osc.connect(formant).connect(level).connect(env);
    });
    env.connect(this.master!);
    osc.start(t);
    wobble.start(t);
    osc.stop(t + seconds + 0.02);
    wobble.stop(t + seconds + 0.02);
  }

  /** A short intake of breath. */
  private breath(t: number, seconds: number, gain: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 1;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + seconds * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(filter).connect(env).connect(this.master!);
    src.start(t);
    src.stop(t + seconds + 0.02);
  }

  /** A sliding tone: a soft cartoon flop. */
  private slide(t: number, from: number, to: number, seconds: number, gain: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(env).connect(this.master!);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** Struck metal: a few inharmonic partials, ringing out. */
  private ring(t: number, freqs: number[], gain: number, seconds: number): void {
    const ctx = this.ctx!;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = f;
      const env = ctx.createGain();
      env.gain.setValueAtTime(gain / (i + 1), t);
      env.gain.exponentialRampToValueAtTime(0.001, t + seconds / (1 + i * 0.4));
      osc.connect(env).connect(this.master!);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    });
  }

  /** Smoke going out: a high hiss fading away. */
  private hiss(t: number, seconds: number, gain: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2500;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(env).connect(this.master!);
    src.start(t);
    src.stop(t + seconds + 0.02);
  }

  /** Distant thunder: low noise swelling and fading. */
  private rumble(t: number, seconds: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 160;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.9, t + 0.12);
    env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(filter).connect(env).connect(this.master!);
    src.start(t);
    src.stop(t + seconds + 0.02);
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
