import { describe, it, expect } from 'vitest';
import { PDFDocument, PDFName, PDFDict, PDFArray } from 'pdf-lib';
import { applyEdits, createBlankPdf, safeLinkUrl, newOpId, type EditOp } from '../services/pdfEditorService';

describe('PDF editor: link and check/cross stamps', () => {
  it('safeLinkUrl accepts only http(s), mailto and tel', () => {
    expect(safeLinkUrl('https://maishaa.bd/x?y=1')).toBe('https://maishaa.bd/x?y=1');
    expect(safeLinkUrl('mailto:hello@maishaa.bd')).toBeTruthy();
    expect(safeLinkUrl('tel:+8801700000000')).toBeTruthy();
    expect(safeLinkUrl('javascript:alert(1)')).toBeNull();
    expect(safeLinkUrl('file:///etc/passwd')).toBeNull();
    expect(safeLinkUrl('https://a b.com')).toBeNull();
    expect(safeLinkUrl('')).toBeNull();
  });

  it('writes a real clickable URI link annotation', async () => {
    const blank = await createBlankPdf();
    const op: EditOp = { id: newOpId(), kind: 'link', page: 1, x: 0.1, y: 0.1, w: 0.3, h: 0.05, url: 'https://maishaa.bd' };
    const out = await applyEdits(blank, [op]);
    const doc = await PDFDocument.load(out);
    const annots = doc.getPage(0).node.lookup(PDFName.of('Annots'), PDFArray);
    expect(annots.size()).toBe(1);
    const a = annots.lookup(0, PDFDict);
    expect(a.get(PDFName.of('Subtype'))?.toString()).toBe('/Link');
    const action = a.lookup(PDFName.of('A'), PDFDict);
    expect(action.get(PDFName.of('S'))?.toString()).toBe('/URI');
    expect(action.get(PDFName.of('URI'))?.toString()).toContain('https://maishaa.bd');
  });

  it('refuses to write an unsafe link', async () => {
    const blank = await createBlankPdf();
    const op: EditOp = { id: newOpId(), kind: 'link', page: 1, x: 0.1, y: 0.1, w: 0.3, h: 0.05, url: 'javascript:alert(1)' };
    const out = await applyEdits(blank, [op]);
    const doc = await PDFDocument.load(out);
    expect(doc.getPage(0).node.lookup(PDFName.of('Annots'))).toBeUndefined();
  });

  it('draws check and cross stamps without error', async () => {
    const blank = await createBlankPdf();
    const ops: EditOp[] = [
      { id: newOpId(), kind: 'stamp', stamp: 'check', page: 1, x: 0.1, y: 0.1, w: 0.05, h: 0.05, color: '#16a34a' },
      { id: newOpId(), kind: 'stamp', stamp: 'cross', page: 1, x: 0.2, y: 0.1, w: 0.05, h: 0.05, color: '#dc2626' },
    ];
    const out = await applyEdits(blank, ops);
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(1);
    expect(out.length).toBeGreaterThan(blank.length);
  });
});
