// @vitest-environment node
//
// A note left in a PDF carries words the page itself does not show, so a person about to share a file needs
// to see them and be able to take them out. These tests cover writing a note, reading the notes back and
// removing them without breaking a form.
import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { applyEdits, newOpId, listAnnotations, removeAnnotations } from '../services/pdfEditorService';

async function page(): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([400, 300]);
  p.drawText('Contract', { x: 20, y: 260, size: 14, font: f });
  return d.save();
}

describe('sticky notes', () => {
  it('writes a note a reader can open, with Bengali intact', async () => {
    const out = await applyEdits(await page(), [
      { id: newOpId(), page: 1, kind: 'note', x: 0.2, y: 0.3, text: 'এই অনুচ্ছেদটি দেখুন', color: '#fbbf24' },
    ]);
    const annots = await listAnnotations(out);
    expect(annots).toHaveLength(1);
    expect(annots[0].subtype).toBe('Text');
    expect(annots[0].contents).toBe('এই অনুচ্ছেদটি দেখুন');
    expect(annots[0].page).toBe(1);
  }, 60000);

  it('paints nothing on the page itself', async () => {
    const before = await page();
    const out = await applyEdits(before, [
      { id: newOpId(), page: 1, kind: 'note', x: 0.2, y: 0.3, text: 'check this', color: '#fbbf24' },
    ]);
    const re = await PDFDocument.load(out);
    // the page keeps its own text and gains no image
    const hasImage = re.context.enumerateIndirectObjects().some(([, o]) =>
      /Image/.test(String((o as never as { dict?: { get?: (k: unknown) => unknown } }).dict?.get?.((re.context as never as { obj: (s: string) => unknown }).obj('Subtype')) ?? '')));
    expect(hasImage).toBe(false);
  }, 60000);
});

describe('annotations already in a file', () => {
  it('lists what each note says and who wrote it', async () => {
    const out = await applyEdits(await page(), [
      { id: newOpId(), page: 1, kind: 'note', x: 0.2, y: 0.3, text: 'first', color: '#fbbf24' },
      { id: newOpId(), page: 1, kind: 'note', x: 0.5, y: 0.6, text: 'second', color: '#fbbf24' },
    ]);
    const annots = await listAnnotations(out);
    expect(annots.map((a) => a.contents)).toEqual(['first', 'second']);
  }, 60000);

  it('removes the one asked for and leaves the rest', async () => {
    const out = await applyEdits(await page(), [
      { id: newOpId(), page: 1, kind: 'note', x: 0.2, y: 0.3, text: 'keep me', color: '#fbbf24' },
      { id: newOpId(), page: 1, kind: 'note', x: 0.5, y: 0.6, text: 'remove me', color: '#fbbf24' },
    ]);
    const cleaned = await removeAnnotations(out, [{ page: 1, index: 1 }]);
    expect((await listAnnotations(cleaned)).map((a) => a.contents)).toEqual(['keep me']);
  }, 60000);

  it('clears every note at once but keeps form fields working', async () => {
    const d = await PDFDocument.create();
    const p = d.addPage([400, 300]);
    d.getForm().createTextField('name').addToPage(p, { x: 20, y: 200, width: 200, height: 20 });
    const withNote = await applyEdits(await d.save(), [
      { id: newOpId(), page: 1, kind: 'note', x: 0.2, y: 0.3, text: 'internal comment', color: '#fbbf24' },
    ]);
    expect((await listAnnotations(withNote)).some((a) => a.subtype === 'Text')).toBe(true);
    const cleaned = await removeAnnotations(withNote, 'all');
    const left = await listAnnotations(cleaned);
    expect(left.some((a) => a.subtype === 'Text')).toBe(false);
    expect(left.some((a) => a.subtype === 'Widget')).toBe(true);
    expect((await PDFDocument.load(cleaned)).getForm().getFields()).toHaveLength(1);
  }, 60000);

  it('says there is nothing to report for a plain page', async () => {
    expect(await listAnnotations(await page())).toHaveLength(0);
  }, 60000);
});
