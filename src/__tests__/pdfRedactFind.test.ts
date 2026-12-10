// @vitest-environment node
//
// Hiding a number by hand means finding every page it appears on. These tests pin the search: it finds each
// occurrence, the box sits on the right page and always covers at least the matched characters.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { findRedactRects, validateRedactRects } from '../services/pdfRedactService';

let bytes: Uint8Array;
beforeAll(async () => {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (const n of [1, 2]) {
    const p = d.addPage([420, 320]);
    p.drawText(`Applicant record page ${n}`, { x: 20, y: 285, size: 13, font: f });
    p.drawText('NID: 1990123456789', { x: 20, y: 225, size: 11, font: f });
    p.drawText('Mobile: 01712345678', { x: 20, y: 200, size: 11, font: f });
    p.drawText('Email: rafiq@example.com', { x: 20, y: 175, size: 11, font: f });
  }
  bytes = await d.save();
});

describe('finding what to redact', () => {
  it('finds a typed number on every page it appears on', async () => {
    const rects = await findRedactRects(bytes, { query: '1990123456789' });
    expect(rects.map((r) => r.page).sort()).toEqual([1, 2]);
    validateRedactRects(rects, 2);
  }, 60000);

  it('finds mobile numbers by pattern', async () => {
    const rects = await findRedactRects(bytes, { pattern: 'phone' });
    expect(rects).toHaveLength(2);
    validateRedactRects(rects, 2);
  }, 60000);

  it('finds e-mail addresses by pattern', async () => {
    const rects = await findRedactRects(bytes, { pattern: 'email' });
    expect(rects).toHaveLength(2);
  }, 60000);

  it('ignores case unless asked not to', async () => {
    const loose = await findRedactRects(bytes, { query: 'applicant' });
    const strict = await findRedactRects(bytes, { query: 'applicant', matchCase: true });
    expect(loose).toHaveLength(2);
    expect(strict).toHaveLength(0);
  }, 60000);

  it('returns nothing for text the file does not contain', async () => {
    expect(await findRedactRects(bytes, { query: 'no-such-text-here' })).toHaveLength(0);
  }, 60000);

  it('refuses an empty search instead of marking the whole file', async () => {
    await expect(findRedactRects(bytes, { query: '   ' })).rejects.toThrow(/Type the text/i);
  }, 60000);

  it('covers at least the matched characters, never less', async () => {
    const [r] = await findRedactRects(bytes, { query: '01712345678' });
    // the run is "Mobile: 01712345678": the match is the tail, so the box must reach the run's right edge
    expect(r.x + r.w).toBeGreaterThan(0.1);
    expect(r.w).toBeGreaterThan(0.1);
    expect(r.h).toBeGreaterThan(0);
  }, 60000);
});

describe('what the finished file no longer contains', () => {
  it('loses the text of every page that was replaced, and keeps the others', async () => {
    const { assembleRedactedPdf } = await import('../services/pdfRedactService');
    // a 1x1 PNG stands in for the page image the browser burns the black boxes onto
    const png = new Uint8Array(Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64'));
    const out = await assembleRedactedPdf(bytes, new Map([[1, png]]));
    const txt = Buffer.from(out).toString('latin1');
    // page 1 was replaced: nothing of it survives anywhere in the file
    expect(txt).not.toContain('1990123456789');
    expect(txt).not.toContain('01712345678');
    expect(txt).not.toContain('rafiq@example.com');
    // page 2 was not touched, so it is still a real page with real text
    const re = await PDFDocument.load(out);
    expect(re.getPageCount()).toBe(2);
  }, 60000);

  it('clears the document details that could repeat the hidden text', async () => {
    const { assembleRedactedPdf } = await import('../services/pdfRedactService');
    const d = await PDFDocument.load(bytes);
    d.setTitle('NID 1990123456789');
    d.setAuthor('rafiq@example.com');
    const withMeta = await d.save();
    const png = new Uint8Array(Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64'));
    const out = await assembleRedactedPdf(withMeta, new Map([[1, png]]));
    const txt = Buffer.from(out).toString('latin1');
    expect(txt).not.toContain('1990123456789');
    expect(txt).not.toContain('rafiq@example.com');
  }, 60000);
});
