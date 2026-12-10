import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { buildSearchablePdfFromPages } from '../services/ocrService';

// 1x1 white PNG
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

describe('buildSearchablePdfFromPages', () => {
  it('makes one page per image sized from pixels, with words placed on top', async () => {
    const bytes = await buildSearchablePdfFromPages(
      [
        { imageBytes: PNG, mime: 'image/png', width: 1200, height: 1600, words: [
          { text: 'Invoice', x0: 100, y0: 100, x1: 400, y1: 160 },
          { text: 'মাইশা', x0: 450, y0: 100, x1: 700, y1: 160 },
        ] },
        { imageBytes: PNG, mime: 'image/png', width: 1200, height: 1600, words: [] },
      ],
      { pixelsPerPoint: 2 }
    );
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getWidth()).toBeCloseTo(600);
    expect(doc.getPage(0).getHeight()).toBeCloseTo(800);
    // the text layer is really in the content stream
    const raw = Buffer.from(bytes).toString('latin1');
    expect(raw).toContain('Tj');
  });

  it('skips empty or zero-size words without failing', async () => {
    const bytes = await buildSearchablePdfFromPages([
      { imageBytes: PNG, mime: 'image/png', width: 400, height: 400, words: [
        { text: '  ', x0: 0, y0: 0, x1: 10, y1: 10 },
        { text: 'x', x0: 5, y0: 5, x1: 5, y1: 5 },
      ] },
    ]);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
