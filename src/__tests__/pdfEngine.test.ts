// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { PdfEngineDoc, initPdfEngine } from '../services/pdfEngine';

let wasm: ArrayBuffer;
beforeAll(async () => {
  const b = fs.readFileSync('public/pdfium.wasm');
  wasm = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  await initPdfEngine(wasm);
});

async function sample(): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([400, 200]);
  p.drawText('Invoice total is 100 dollars', { x: 20, y: 150, size: 14, font: f });
  p.drawText('Second line stays same', { x: 20, y: 100, size: 14, font: f });
  return d.save();
}

describe('pdf-engine capability tests', () => {
  it('1. replaces one English text run and leaves the other line unchanged', async () => {
    const doc = await PdfEngineDoc.open(await sample(), wasm);
    const target = doc.listText(0).find((t) => t.text.includes('Invoice'))!;
    doc.replaceText(0, target.index, 'Invoice total is 250 dollars');
    const saved = doc.save();
    doc.close();
    const re = await PdfEngineDoc.open(saved, wasm);
    const texts = re.listText(0).map((t) => t.text);
    re.close();
    expect(texts).toContain('Invoice total is 250 dollars');
    expect(texts).toContain('Second line stays same');
    expect(texts.join('|')).not.toContain('100 dollars');
  });

  it('2. refuses Bengali in a Latin font instead of drawing wrong glyphs', async () => {
    const doc = await PdfEngineDoc.open(await sample(), wasm);
    const t = doc.listText(0)[0];
    expect(() => doc.replaceText(0, t.index, 'বাংলা')).toThrow(/addBengaliText/);
    doc.close();
  });

  it('3. Bengali text keeps correct Unicode for search and copy (conjuncts, reph, ra-phala)', async () => {
    const text = 'বাংলা ক্ষমা র্ক্য প্র';
    const doc = await PdfEngineDoc.open(await sample(), wasm);
    await doc.addBengaliText(0, { text, x: 20, y: 50, size: 18 });
    const saved = doc.save();
    doc.close();
    const re = await PdfEngineDoc.open(saved, wasm);
    const texts = re.listText(0).map((t) => t.text);
    re.close();
    expect(texts).toContain(text);
    // the visible glyphs are vector paths, so no wrong characters are added next to the real text
    expect(texts.filter((t) => /[ঀ-৿]/.test(t))).toEqual([text]);
  });

  it('4. a damaged file gives a clear error', async () => {
    await expect(PdfEngineDoc.open(new Uint8Array([1, 2, 3, 4]), wasm)).rejects.toThrow(/could not be opened/);
  });

  it('5. an out-of-range page is refused', async () => {
    const doc = await PdfEngineDoc.open(await sample(), wasm);
    expect(() => doc.listText(5)).toThrow(/does not exist/);
    doc.close();
  });

  it('6. true redaction removes the hidden text and keeps the other line', async () => {
    const d = await PDFDocument.create();
    const f = await d.embedFont(StandardFonts.Helvetica);
    const p = d.addPage([400, 200]);
    p.drawText('Secret 12345 here', { x: 20, y: 150, size: 14, font: f });
    p.drawText('Public line stays', { x: 20, y: 100, size: 14, font: f });
    const doc = await PdfEngineDoc.open(await d.save(), wasm);
    doc.redactRect(0, { left: 15, bottom: 140, right: 300, top: 170 });
    const saved = doc.save();
    doc.close();
    const re = await PdfEngineDoc.open(saved, wasm);
    const texts = re.listText(0).map((t) => t.text).join('|');
    re.close();
    expect(texts).not.toContain('Secret');
    expect(texts).not.toContain('12345');
    expect(texts).toContain('Public line stays');
    expect(Buffer.from(saved).includes(Buffer.from('12345'))).toBe(false);
  });

  it('7. an empty redaction box is refused', async () => {
    const doc = await PdfEngineDoc.open(await sample(), wasm);
    expect(() => doc.redactRect(0, { left: 10, bottom: 10, right: 10, top: 10 })).toThrow(/empty/);
    doc.close();
  });
});
