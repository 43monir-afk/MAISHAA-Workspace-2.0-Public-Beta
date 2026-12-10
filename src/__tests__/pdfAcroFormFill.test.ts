// @vitest-environment node
//
// Filling a Bengali value used to store the text while leaving the field blank on screen, and flattening
// failed silently. These tests pin the fixed behaviour: the value is drawn, flattening works, and the report
// says what really happened.
import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { fillPdfAcroForm } from '../services/pdfService';

async function formFile(name = 'form.pdf'): Promise<File> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([400, 300]);
  p.drawText('Application form', { x: 20, y: 260, size: 14, font: f });
  const form = d.getForm();
  form.createTextField('name').addToPage(p, { x: 20, y: 200, width: 300, height: 24 });
  form.createCheckBox('agree').addToPage(p, { x: 20, y: 150, width: 16, height: 16 });
  const bytes = await d.save();
  return new File([bytes as unknown as BlobPart], name, { type: 'application/pdf' });
}

async function plainFile(): Promise<File> {
  const d = await PDFDocument.create();
  d.addPage([200, 200]);
  const bytes = await d.save();
  return new File([bytes as unknown as BlobPart], 'plain.pdf', { type: 'application/pdf' });
}

describe('filling an interactive PDF form', () => {
  it('draws a Bengali value, not just stores it', async () => {
    const res = await fillPdfAcroForm(await formFile(), { name: 'রফিকুল ইসলাম' }, false);
    expect(res.report.filled).toEqual(['name']);
    expect(res.report.embeddedBengaliFont).toBe(true);
    const out = await PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
    const field = out.getForm().getTextField('name');
    expect(field.getText()).toBe('রফিকুল ইসলাম');
    // an appearance stream means the value is painted, which is what was missing before
    expect(field.acroField.getWidgets()[0].getNormalAppearance()).toBeTruthy();
  }, 60000);

  it('flattens a Bengali form instead of failing quietly', async () => {
    const res = await fillPdfAcroForm(await formFile(), { name: 'রফিকুল ইসলাম' }, true);
    expect(res.report.flattened).toBe(true);
    const out = await PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
    expect(out.getForm().getFields()).toHaveLength(0);
  }, 60000);

  it('needs no embedded font for plain Latin values', async () => {
    const res = await fillPdfAcroForm(await formFile(), { name: 'Rafiqul Islam' }, false);
    expect(res.report.embeddedBengaliFont).toBe(false);
    expect(res.report.filled).toEqual(['name']);
  }, 60000);

  it('ticks a checkbox and says so', async () => {
    const res = await fillPdfAcroForm(await formFile(), { agree: true }, false);
    expect(res.report.filled).toEqual(['agree']);
    const out = await PDFDocument.load(new Uint8Array(await res.blob.arrayBuffer()));
    expect(out.getForm().getCheckBox('agree').isChecked()).toBe(true);
  }, 60000);

  it('names a field the file does not have instead of claiming success', async () => {
    const res = await fillPdfAcroForm(await formFile(), { nid: '12345' }, false);
    expect(res.report.filled).toEqual([]);
    expect(res.report.missing).toEqual(['nid']);
  }, 60000);

  it('refuses a PDF that has no form at all', async () => {
    await expect(fillPdfAcroForm(await plainFile(), { name: 'x' }, false)).rejects.toThrow(/no interactive form/i);
  }, 60000);
});
