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
