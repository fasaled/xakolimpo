/**
 * Reads QR codes from the camera: the browser's BarcodeDetector where there is one (Chromium on
 * Android), jsQR otherwise (Safari on iOS), loaded only when needed. Frames are read a few times a
 * second, never in a busy loop, and the camera is released as soon as a code is found or the
 * reader stops.
 */

interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}

type DetectorCtor = new (options: { formats: string[] }) => Detector;

export type ScanFailure = 'denied' | 'unavailable';

const INTERVAL_MS = 180;

async function makeDecoder(): Promise<
  (video: HTMLVideoElement, canvas: HTMLCanvasElement) => Promise<string | null>
> {
  const Native = (
    window as unknown as {
      BarcodeDetector?: DetectorCtor & { getSupportedFormats?: () => Promise<string[]> };
    }
  ).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats?.())?.includes('qr_code')) {
    const detector = new Native({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import('jsqr');
  return (video, canvas) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return Promise.resolve(null);
    // A centred square, scaled down: enough for a code held up to the camera, and fast.
    const side = Math.min(w, h);
    const out = Math.min(side, 640);
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return Promise.resolve(null);
    ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, out, out);
    const image = ctx.getImageData(0, 0, out, out);
    return Promise.resolve(jsQR(image.data, out, out, { inversionAttempts: 'dontInvert' })?.data ?? null);
  };
}

/** Starts the camera into `video` and calls `found` with each code read until stopped. */
export async function startScanner(
  video: HTMLVideoElement,
  found: (text: string) => void,
): Promise<{ stop: () => void } | ScanFailure> {
  if (!navigator.mediaDevices?.getUserMedia) return 'unavailable';
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
  } catch (error) {
    return error instanceof DOMException && error.name === 'NotAllowedError' ? 'denied' : 'unavailable';
  }
  let stopped = false;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  video.srcObject = stream;
  video.muted = true;
  video.setAttribute('playsinline', '');
  await video.play().catch(() => undefined);
  const decode = await makeDecoder();
  const canvas = document.createElement('canvas');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = async () => {
    if (stopped) return;
    const text = await decode(video, canvas).catch(() => null);
    if (stopped) return;
    if (text) found(text);
    timer = setTimeout(() => void tick(), INTERVAL_MS);
  };
  void tick();
  return { stop };
}
