import { describe, expect, it } from 'vitest';
import { cleanCode, frameRegion } from './barcodeReader.js';

describe('frameRegion', () => {
  const whole = { width: 1, height: 1, enlarge: 1 };
  it('reads only the part of the frame that is on screen', () => {
    expect(frameRegion({ width: 1920, height: 1080 }, { width: 400, height: 300 }, 1, whole))
      .toEqual({ x: 240, y: 0, width: 1440, height: 1080, outWidth: 1440, outHeight: 1080 });
    expect(frameRegion({ width: 1080, height: 1920 }, { width: 400, height: 300 }, 1, whole))
      .toMatchObject({ x: 0, y: 555, width: 1080, height: 810 });
  });
  it('reads a smaller part when zoomed in, and enlarges it', () => {
    expect(frameRegion({ width: 1920, height: 1080 }, { width: 400, height: 300 }, 2, { width: 0.5, height: 0.5, enlarge: 3 }))
      .toEqual({ x: 780, y: 405, width: 360, height: 270, outWidth: 1080, outHeight: 810 });
  });
});

describe('cleanCode', () => {
  it('matches USB scanners for UPC codes and leaves others alone', () => {
    expect(cleanCode('0012345678905', 'ean_13')).toBe('012345678905');
    expect(cleanCode('4800016644290', 'ean_13')).toBe('4800016644290');
    expect(cleanCode('0012345678905', 'code_128')).toBe('0012345678905');
  });
});
