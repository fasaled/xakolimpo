/** Compact binary writing and reading for the pairing codes, which must fit a small QR code. */

export class ByteWriter {
  private bytes: number[] = [];

  u8(value: number): this {
    if (!Number.isInteger(value) || value < 0 || value > 0xff) throw new RangeError(`u8: ${value}`);
    this.bytes.push(value);
    return this;
  }

  u16(value: number): this {
    if (!Number.isInteger(value) || value < 0 || value > 0xffff) throw new RangeError(`u16: ${value}`);
    this.bytes.push(value >> 8, value & 0xff);
    return this;
  }

  raw(data: Uint8Array): this {
    for (const b of data) this.bytes.push(b);
    return this;
  }

  /** Bytes with a one-byte length in front. */
  chunk(data: Uint8Array): this {
    return this.u8(data.length).raw(data);
  }

  /** ASCII text with a one-byte length in front. */
  text(value: string): this {
    const data = new Uint8Array(value.length);
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code > 0x7e || code < 0x20) throw new RangeError('text: ASCII only');
      data[i] = code;
    }
    return this.chunk(data);
  }

  done(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

export class ByteReader {
  private at = 0;

  constructor(private readonly data: Uint8Array) {}

  private need(n: number): void {
    if (this.at + n > this.data.length) throw new RangeError('truncated');
  }

  u8(): number {
    this.need(1);
    return this.data[this.at++]!;
  }

  u16(): number {
    return (this.u8() << 8) | this.u8();
  }

  raw(n: number): Uint8Array {
    this.need(n);
    const out = this.data.slice(this.at, this.at + n);
    this.at += n;
    return out;
  }

  chunk(): Uint8Array {
    return this.raw(this.u8());
  }

  text(): string {
    return String.fromCharCode(...this.chunk());
  }

  get finished(): boolean {
    return this.at === this.data.length;
  }
}

/** URL-safe Base64 without padding: survives copy and paste, links and QR byte mode. */
export function toBase64Url(data: Uint8Array): string {
  let s = '';
  for (const b of data) s += String.fromCharCode(b);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const clean = text.trim().replaceAll('-', '+').replaceAll('_', '/');
  if (!/^[A-Za-z0-9+/]*$/.test(clean)) throw new RangeError('not base64url');
  const s = atob(clean + '='.repeat((4 - (clean.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export function toHex(data: Uint8Array): string {
  return Array.from(data, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function fromHex(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) throw new RangeError('not hex');
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
