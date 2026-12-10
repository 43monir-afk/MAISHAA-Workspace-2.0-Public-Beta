// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { applyEdits, newOpId } from '../services/pdfEditorService';
import { PdfEngineDoc, initPdfEngine } from '../services/pdfEngine';

let wasm: ArrayBuffer;
beforeAll(async () => {
  const b = fs.readFileSync('public/pdfium.wasm');
  wasm = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  await initPdfEngine(wasm);
});

describe('editor: Bengali text goes through the PDFium + HarfBuzz engine', () => {
  it('keeps searchable Bengali Unicode and does not embed a picture of the text', async () => {
    const d = await PDFDocument.create();
    d.addPage([400, 300]);
    const out = await applyEdits(await d.save(), [
      { id: newOpId(), page: 1, kind: 'text', x: 0.1, y: 0.2, text: 'বাংলা ক্ষমা\nর্ক্য প্র', size: 18, color: '#000000' },
    ]);
    const eng = await PdfEngineDoc.open(out, wasm);
    const texts = eng.listText(0).map((t) => t.text);
    eng.close();
    expect(texts).toContain('বাংলা ক্ষমা');
    expect(texts).toContain('র্ক্য প্র');
    const re = await PDFDocument.load(out);
    const hasImage = re.context.enumerateIndirectObjects().some(([, o]) => /Image/.test(String((o as any).dict?.get?.((re.context as any).obj('Subtype')) ?? '')));
    expect(hasImage).toBe(false);
  });
});

describe('editor: Latin text edit changes the original run in place', () => {
  it('replaces the word, keeps other text, and does not add a white cover box', async () => {
    const { StandardFonts } = await import('pdf-lib');
    const d = await PDFDocument.create();
    const f = await d.embedFont(StandardFonts.Helvetica);
    const p = d.addPage([400, 200]);
    p.drawText('Invoice total is 100 dollars', { x: 20, y: 150, size: 14, font: f });
    p.drawText('Second line stays same', { x: 20, y: 100, size: 14, font: f });
    const out = await applyEdits(await d.save(), [
      {
        id: newOpId(), page: 1, kind: 'textEdit', srcId: 's1', original: 'Invoice total is 100 dollars',
        origSize: 14, origFamily: 'sans', x: 0.05, y: 0.2, w: 0.5, h: 0.1, baseline: 0.27,
        text: 'Invoice total is 250 dollars', size: 14, color: '#000000', family: 'sans',
      },
    ]);
    const eng = await PdfEngineDoc.open(out, wasm);
    const texts = eng.listText(0).map((t) => t.text);
    eng.close();
    expect(texts).toContain('Invoice total is 250 dollars');
    expect(texts).toContain('Second line stays same');
    expect(texts.join('|')).not.toContain('100 dollars');
    // in-place: exactly two text runs remain (the old method would have added a third)
    expect(texts.length).toBe(2);
  });

  it('falls back to the cover-and-redraw method when the original run is not found', async () => {
    const { StandardFonts } = await import('pdf-lib');
    const d = await PDFDocument.create();
    const f = await d.embedFont(StandardFonts.Helvetica);
    d.addPage([400, 200]).drawText('Hello world', { x: 20, y: 150, size: 14, font: f });
    const out = await applyEdits(await d.save(), [
      {
        id: newOpId(), page: 1, kind: 'textEdit', srcId: 's1', original: 'Not in file',
        origSize: 14, origFamily: 'sans', x: 0.05, y: 0.2, w: 0.5, h: 0.1, baseline: 0.27,
        text: 'Changed', size: 14, color: '#000000', family: 'sans',
      },
    ]);
    const eng = await PdfEngineDoc.open(out, wasm);
    const texts = eng.listText(0).map((t) => t.text);
    eng.close();
    expect(texts).toContain('Changed'); // drawn by the old method
    expect(texts.map((t) => t.trim())).toContain('Hello world'); // untouched, as before
  });
});
