/**
 * Cryptographic PDF signing.
 *
 * This is a different thing from the drawn or typed signature in `addSignature`, which only paints a picture
 * on the page. A signature made here is checked by the reader: it covers the file's bytes, so any later change
 * to the document shows up as "the document has been altered", and it names the certificate that made it.
 *
 * The certificate (.p12 / .pfx) and its password belong to the person and never leave their browser — the
 * signing happens here, in the page, like every other tool on this site.
 *
 * What it cannot do: make a signature that a reader trusts on its own. A reader trusts a signature when the
 * certificate chains up to an authority it already knows. A certificate you make yourself ("self-signed")
 * produces a valid signature with an unknown signer, which readers show as "validity unknown". Only a
 * certificate from a recognised authority gets the green tick.
 */
import { PDFDocument } from 'pdf-lib';

export interface CertificateInfo {
  /** Who the certificate belongs to. */
  subject: string;
  /** Who issued it. */
  issuer: string;
  validFrom: string;
  validTo: string;
  /** True when the certificate issued itself, so no reader will recognise the signer. */
  selfSigned: boolean;
  /** True when today is outside the certificate's own dates. */
  expired: boolean;
}

export interface DigitalSignOptions {
  /** The .p12 / .pfx file's bytes. */
  p12: Uint8Array;
  /** Its password, as typed by the person. Never stored, never sent anywhere. */
  passphrase: string;
  reason?: string;
  location?: string;
  contactInfo?: string;
  signerName?: string;
}

export interface ExistingSignature {
  name: string;
  reason: string;
  location: string;
  /** What the file says about when it was signed, as it says it. */
  signedAt: string;
  /** True when the signature covers the whole file, so nothing was appended after it. */
  coversWholeFile: boolean;
}


/** Make Buffer available for the signing libraries, in the browser only and only when signing. */
async function ensureBuffer(): Promise<void> {
  const g = globalThis as unknown as { Buffer?: unknown };
  if (g.Buffer) return;
  const { Buffer } = await import('buffer');
  g.Buffer = Buffer;
}

function textOf(v: unknown): string {
  const d = (v as { decodeText?: () => string } | undefined)?.decodeText?.();
  return typeof d === 'string' ? d : '';
}

/** Turn node-forge's name object into something a person can read. */
function nameOf(attrs: { shortName?: string; name?: string; value?: string }[]): string {
  const want = ['CN', 'O', 'OU', 'C'];
  const parts = want
    .map((k) => attrs.find((a) => a.shortName === k))
    .filter(Boolean)
    .map((a) => `${a!.shortName}=${a!.value}`);
  return parts.join(', ') || '(unnamed)';
}

/**
 * Read a certificate so the person can see whose it is before signing anything with it, and be told plainly
 * when it is self-signed or out of date. A wrong password is reported as a wrong password.
 */
export async function readCertificateInfo(p12: Uint8Array, passphrase: string): Promise<CertificateInfo> {
  const forge = (await import('node-forge')).default;
  let bags;
  try {
    const der = forge.util.createBuffer(
      // forge wants a binary string
      Array.from(p12, (b) => String.fromCharCode(b)).join(''),
    );
    const asn1 = forge.asn1.fromDer(der);
    const p12Obj = forge.pkcs12.pkcs12FromAsn1(asn1, passphrase);
    bags = p12Obj.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag];
  } catch (e) {
    const msg = String((e as Error).message || e);
    if (/mac could not be verified|Invalid password|PKCS#12 MAC/i.test(msg)) {
      throw new Error('That password does not open this certificate file.');
    }
    throw new Error(`This does not look like a .p12 / .pfx certificate file (${msg}).`);
  }

  const cert = bags?.[0]?.cert;
  if (!cert) throw new Error('No certificate was found inside that file.');

  const subject = nameOf(cert.subject.attributes as never);
  const issuer = nameOf(cert.issuer.attributes as never);
  const now = Date.now();
  return {
    subject,
    issuer,
    validFrom: cert.validity.notBefore.toISOString().slice(0, 10),
    validTo: cert.validity.notAfter.toISOString().slice(0, 10),
    selfSigned: subject === issuer,
    expired: now < cert.validity.notBefore.getTime() || now > cert.validity.notAfter.getTime(),
  };
}

/**
 * Sign a PDF with the given certificate. The result carries one signature covering the whole file.
 * A file that already holds a signature is refused, because adding a second one here would break the first.
 */
export async function digitallySignPdf(bytes: Uint8Array, opts: DigitalSignOptions): Promise<Uint8Array> {
  if (!opts.p12 || opts.p12.length === 0) throw new Error('Choose your certificate file (.p12 or .pfx) first.');
  if (!opts.passphrase) throw new Error('Type the password of your certificate file.');

  if ((await readSignatures(bytes)).length > 0) {
    throw new Error('This PDF is already signed. Signing it again here would break the signature it has.');
  }

  // Fail early and clearly on a wrong password, before touching the document.
  await readCertificateInfo(opts.p12, opts.passphrase);

  // signpdf is written for Node and works with Buffer, which browsers do not have. The polyfill is loaded
  // here rather than globally, so only this tool pays for it.
  await ensureBuffer();

  const { pdflibAddPlaceholder } = await import('@signpdf/placeholder-pdf-lib');
  const { P12Signer } = await import('@signpdf/signer-p12');
  // The package ships both a ready-made instance as the default export and the class. Bundlers disagree about
  // what the default import ends up being, so the class is used directly and an instance made here.
  const { SignPdf } = await import('@signpdf/signpdf');

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  pdflibAddPlaceholder({
    pdfDoc: doc as never,
    reason: opts.reason || 'Signed',
    contactInfo: opts.contactInfo || '',
    name: opts.signerName || '',
    location: opts.location || '',
  });
  const withPlaceholder = await doc.save({ useObjectStreams: false });

  const signer = new P12Signer(opts.p12 as never, { passphrase: opts.passphrase });
  const signed = await new SignPdf().sign(Buffer.from(withPlaceholder), signer);
  return new Uint8Array(signed);
}

/**
 * The signatures a PDF already carries. Used to tell the person what is on a file before they change it —
 * any edit to a signed PDF invalidates the signature, which is worth knowing beforehand.
 */
export async function readSignatures(bytes: Uint8Array): Promise<ExistingSignature[]> {
  const { PDFName, PDFDocument: Doc } = await import('pdf-lib');
  const doc = await Doc.load(bytes, { ignoreEncryption: true });
  const out: ExistingSignature[] = [];

  for (const page of doc.getPages()) {
    const annots = page.node.lookup(PDFName.of('Annots')) as { asArray?: () => unknown[] } | undefined;
    for (const ref of annots?.asArray?.() ?? []) {
      const widget = doc.context.lookup(ref as never) as { get?: (k: unknown) => unknown } | undefined;
      const ft = (widget?.get?.(PDFName.of('FT')) as { asString?: () => string } | undefined)?.asString?.();
      if (ft !== '/Sig') continue;
      const v = doc.context.lookup(widget!.get!(PDFName.of('V')) as never) as
        | { get?: (k: unknown) => unknown } | undefined;
      if (!v?.get) continue;
      const byteRange = v.get(PDFName.of('ByteRange')) as { asArray?: () => { asNumber?: () => number }[] } | undefined;
      const nums = byteRange?.asArray?.()?.map((n) => n.asNumber?.() ?? 0) ?? [];
      // The two ranges must between them reach the last byte of the file, exactly. Any slack here would call
      // a file that had bytes appended to it intact, which is the opposite of what this field is for.
      const covered = nums.length === 4 ? nums[2] + nums[3] : 0;
      out.push({
        name: textOf(v.get(PDFName.of('Name'))),
        reason: textOf(v.get(PDFName.of('Reason'))),
        location: textOf(v.get(PDFName.of('Location'))),
        signedAt: textOf(v.get(PDFName.of('M'))),
        coversWholeFile: covered === bytes.length,
      });
    }
  }
  return out;
}
