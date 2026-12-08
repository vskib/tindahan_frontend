import { beforeEach, describe, expect, it, vi } from 'vitest';

const pdfState = vi.hoisted(() => ({ pages: 1, textCalls: [] }));

vi.mock('jspdf', () => ({
  jsPDF: vi.fn(function () {
    pdfState.pages = 1;
    pdfState.textCalls = [];
    return {
      addPage: vi.fn(() => { pdfState.pages += 1; }),
      circle: vi.fn(),
      getNumberOfPages: vi.fn(() => pdfState.pages),
      line: vi.fn(),
      rect: vi.fn(),
      roundedRect: vi.fn(),
      save: vi.fn(),
      setDrawColor: vi.fn(),
      setFillColor: vi.fn(),
      setFont: vi.fn(),
      setFontSize: vi.fn(),
      setLineWidth: vi.fn(),
      setPage: vi.fn(),
      setTextColor: vi.fn(),
      splitTextToSize: vi.fn((text) => [text]),
      text: vi.fn((text) => { pdfState.textCalls.push(text); }),
      internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
    };
  }),
}));

import { generateUserGuidePdf } from './generateUserGuidePdf.js';

describe('generateUserGuidePdf', () => {
  beforeEach(() => {
    pdfState.pages = 1;
    pdfState.textCalls = [];
  });

  it('downloads the guide with the requested filename and key POS guidance', async () => {
    const { jsPDF } = await import('jspdf');

    await generateUserGuidePdf();

    const doc = jsPDF.mock.results[0].value;
    const text = pdfState.textCalls.flatMap((entry) => Array.isArray(entry) ? entry : [entry]).join('\n');
    expect(doc.save).toHaveBeenCalledWith('TindaFlow-User-Guide.pdf');
    expect(text).toContain('TindaFlow | POS & Inventory User Guide');
    expect(text).not.toContain("Che's Tindahan");
    expect(text).toContain('POS & Inventory User Guide');
    expect(text).toContain('Mga paborito');
    expect(text).toContain('Sukli');
    expect(text).toContain('Hulog');
    expect(text).toContain('Page 1 of 2');
    expect(text).toContain('Page 2 of 2');
  });
});
