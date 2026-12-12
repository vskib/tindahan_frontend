import { BarcodeFormat, BrowserMultiFormatReader } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';

const NATIVE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'codabar', 'itf', 'qr_code'];
const ZXING_FORMATS = ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'CODE_93', 'CODABAR', 'ITF', 'QR_CODE'].map((name) => BarcodeFormat[name]);

/** The aiming box, as a share of the picture on screen. The overlay is drawn from the same numbers. */
export const AIM = { width: 0.86, height: 0.42 };

// Tried in turn, one per camera frame. Small barcodes need enlarging; the last pass reads the whole picture, so a
// large or sideways barcode outside the box is still found.
export const PASSES = [
  { width: AIM.width, height: AIM.height, enlarge: 2 },
  { width: AIM.width * 0.6, height: AIM.height * 0.6, enlarge: 3 },
  { width: AIM.width, height: AIM.height, enlarge: 1 },
  { width: 1, height: 1, enlarge: 1 },
];
const MAX_WIDTH = 1800;

/** Finds the part of the camera frame that a pass covers. The video fills its box (object-fit: cover), scaled by zoom. */
export function frameRegion(video, box, zoom, pass) {
  const scale = Math.max(box.width / video.width, box.height / video.height) * zoom;
  const width = Math.min(video.width, (box.width / scale) * pass.width);
  const height = Math.min(video.height, (box.height / scale) * pass.height);
  const enlarge = Math.min(pass.enlarge, MAX_WIDTH / width);
  return {
    x: (video.width - width) / 2, y: (video.height - height) / 2, width, height,
    outWidth: Math.round(width * enlarge), outHeight: Math.round(height * enlarge),
  };
}

/** A 12-digit UPC code read as EAN-13 gets a leading zero; USB scanners leave it out, so leave it out here too. */
export const cleanCode = (text, format) => (format === 'ean_13' && /^0\d{12}$/.test(text) ? text.slice(1) : text);

function zxingDecoder() {
  const reader = new BrowserMultiFormatReader(new Map([
    [DecodeHintType.POSSIBLE_FORMATS, ZXING_FORMATS],
    [DecodeHintType.TRY_HARDER, true],
  ]));
  return async (canvas) => {
    try { return reader.decodeFromCanvas(canvas).getText(); } catch { return null; }   // nothing readable in this frame
  };
}

/** Uses the phone's own barcode reader where the browser has one (it is faster), otherwise ZXing. */
export async function createDecoder() {
  const fallback = zxingDecoder();
  const formats = await window.BarcodeDetector?.getSupportedFormats().catch(() => []) ?? [];
  if (!formats.includes('ean_13')) return fallback;
  const detector = new window.BarcodeDetector({ formats: NATIVE_FORMATS.filter((format) => formats.includes(format)) });
  let broken = false;
  return async (canvas) => {
    if (broken) return fallback(canvas);
    try {
      const [found] = await detector.detect(canvas);
      return found ? cleanCode(found.rawValue, found.format) : null;
    } catch {
      broken = true;
      return fallback(canvas);
    }
  };
}
