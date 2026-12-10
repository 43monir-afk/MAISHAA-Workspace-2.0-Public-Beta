// @vitest-environment node
//
// A cryptographic signature is only worth having if it really covers the file and really fails when the file
// changes. These tests check both, and that the person is told plainly what their certificate is.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { digitallySignPdf, readCertificateInfo, readSignatures } from '../services/pdfDigitalSignService';

let p12: Uint8Array;
const PASS = 'test1234';

async function contract(): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([400, 300]);
  p.drawText('Agreement between two parties', { x: 20, y: 250, size: 12, font: f });
  return d.save();
}

beforeAll(() => {
  p12 = new Uint8Array(fs.readFileSync('/tmp/t1/test.p12'));
});

describe('reading a certificate before using it', () => {
  it('names who it belongs to and who issued it', async () => {
    const info = await readCertificateInfo(p12, PASS);
    expect(info.subject).toContain('MAISHAA Test Signer');
    expect(info.issuer).toContain('MAISHAA Test Signer');
    expect(info.expired).toBe(false);
  }, 60000);

  it('says when a certificate issued itself, because no reader will trust it', async () => {
    expect((await readCertificateInfo(p12, PASS)).selfSigned).toBe(true);
  }, 60000);

  it('reports a wrong password as a wrong password', async () => {
    await expect(readCertificateInfo(p12, 'not-the-password')).rejects.toThrow(/password does not open/i);
  }, 60000);

  it('refuses a file that is not a certificate', async () => {
    await expect(readCertificateInfo(new Uint8Array([1, 2, 3, 4]), PASS)).rejects.toThrow(/does not look like/i);
  }, 60000);
});

describe('signing a PDF', () => {
  it('produces one signature that covers the whole file', async () => {
    const signed = await digitallySignPdf(await contract(), {
      p12, passphrase: PASS, reason: 'I agree', location: 'Dhaka', signerName: 'Rafiqul Islam',
    });
    const sigs = await readSignatures(signed);
    expect(sigs).toHaveLength(1);
    expect(sigs[0].reason).toBe('I agree');
    expect(sigs[0].location).toBe('Dhaka');
    expect(sigs[0].name).toBe('Rafiqul Islam');
    expect(sigs[0].coversWholeFile).toBe(true);
  }, 120000);

  it('leaves the page itself readable', async () => {
    const signed = await digitallySignPdf(await contract(), { p12, passphrase: PASS });
    const re = await PDFDocument.load(signed);
    expect(re.getPageCount()).toBe(1);
  }, 120000);

  it('shows up as no longer covering the file once something is appended', async () => {
    const signed = await digitallySignPdf(await contract(), { p12, passphrase: PASS });
    const tampered = new Uint8Array(signed.length + 32);
    tampered.set(signed, 0);
    tampered.set(new TextEncoder().encode('\n% quietly added afterwards\n'), signed.length);
    const sigs = await readSignatures(tampered);
    expect(sigs[0].coversWholeFile).toBe(false);
  }, 120000);

  it('refuses to sign a file that is already signed', async () => {
    const signed = await digitallySignPdf(await contract(), { p12, passphrase: PASS });
    await expect(digitallySignPdf(signed, { p12, passphrase: PASS })).rejects.toThrow(/already signed/i);
  }, 120000);

  it('asks for the password instead of signing without one', async () => {
    await expect(digitallySignPdf(await contract(), { p12, passphrase: '' })).rejects.toThrow(/password/i);
  }, 60000);

  it('reports no signatures on a plain PDF', async () => {
    expect(await readSignatures(await contract())).toHaveLength(0);
  }, 60000);
});

describe('the coverage check is strict enough to be worth trusting', () => {
  it('notices even a single byte added after the signature', async () => {
    const signed = await digitallySignPdf(await contract(), { p12, passphrase: PASS });
    const plusOne = new Uint8Array(signed.length + 1);
    plusOne.set(signed, 0);
    plusOne[signed.length] = 0x20;
    expect((await readSignatures(plusOne))[0].coversWholeFile).toBe(false);
  }, 120000);
});
