/**
 * pdf-engine — PDFium (WebAssembly) based PDF editing, kept separate from the older pdf-lib editor.
 *
 *  - Real text edit: replaces the text of an existing text object (font, position and the rest of the page stay).
 *  - Bengali text: shaped with HarfBuzz (reph, conjuncts, ya-phala, ra-phala), drawn as vector outlines,
 *    plus an invisible Unicode text layer so search and copy return correct Bengali.
 *  - True redaction: delegated to PDFium's own redaction (removes the content, not just covers it).
 *
 * Licences: @embedpdf/pdfium (MIT, bundles PDFium under Apache-2.0), harfbuzzjs (MIT).
 */
import { init } from '@embedpdf/pdfium';
import { NOTO_SANS_BENGALI_BASE64 } from '../../assets/fonts/notoSansBengaliBase64';

type Pdfium = Awaited<ReturnType<typeof init>>;

/** Emscripten runtime helpers that the package's types do not describe. */
interface Runtime {
  HEAPU8: Uint8Array;
  stringToUTF16(s: string, ptr: number, maxBytes: number): void;
  UTF16ToString(ptr: number): string;
}
const rt = (m: Pdfium): Runtime => m.pdfium as unknown as Runtime;

let enginePromise: Promise<Pdfium> | null = null;

/** Start the engine once. In the browser the wasm is fetched from /pdfium.wasm; in Node pass the bytes. */
export function initPdfEngine(wasmBinary?: ArrayBuffer): Promise<Pdfium> {
  if (!enginePromise) {
    enginePromise = (async () => {
      let bin = wasmBinary;
      if (!bin) {
        const res = await fetch('/pdfium.wasm');
        if (!res.ok) throw new Error('PDF engine file (pdfium.wasm) could not be loaded.');
        bin = await res.arrayBuffer();
      }
      const m = await init({ wasmBinary: bin });
      m.PDFiumExt_Init();
      return m;
    })();
    enginePromise.catch(() => { enginePromise = null; });
  }
  return enginePromise;
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface TextObjectInfo {
  /** Index of the object on the page (stable until the page is changed). */
  index: number;
  text: string;
  /** PDF points, origin bottom-left. */
  left: number;
  bottom: number;
  right: number;
  top: number;
}

export class PdfEngineDoc {
  private bengaliFont = 0;
  private constructor(
    private m: Pdfium,
    private doc: number,
    private keep: number[],
  ) {}

  static async open(bytes: Uint8Array, wasmBinary?: ArrayBuffer): Promise<PdfEngineDoc> {
    const m = await initPdfEngine(wasmBinary);
    const W = m.pdfium.wasmExports;
    const p = W.malloc(bytes.length);
    rt(m).HEAPU8.set(bytes, p);
    const doc = m.FPDF_LoadMemDocument(p, bytes.length, "");
    if (!doc) throw new Error('This PDF could not be opened (it may be damaged or password-protected).');
    // the document memory must stay alive while the document is open
    return new PdfEngineDoc(m, doc, [p]);
  }

  get pageCount(): number {
    return this.m.FPDF_GetPageCount(this.doc);
  }

  private withPage<T>(pageIndex: number, fn: (page: number) => T): T {
    if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= this.pageCount) {
      throw new Error(`Page ${pageIndex + 1} does not exist.`);
    }
    const page = this.m.FPDF_LoadPage(this.doc, pageIndex);
    try {
      return fn(page);
    } finally {
      this.m.FPDF_ClosePage(page);
    }
  }

  private utf16(s: string): number {
    const len = (s.length + 1) * 2;
    const p = this.m.pdfium.wasmExports.malloc(len);
    rt(this.m).stringToUTF16(s, p, len);
    this.keep.push(p);
    return p;
  }

  /** Text objects on a page (each is one run of text as stored in the file). */
  listText(pageIndex: number): TextObjectInfo[] {
    const m = this.m, W = m.pdfium.wasmExports;
    return this.withPage(pageIndex, (page) => {
      const tp = m.FPDFText_LoadPage(page);
      const out: TextObjectInfo[] = [];
      const box = W.malloc(16);
      try {
        const n = m.FPDFPage_CountObjects(page);
        for (let i = 0; i < n; i++) {
          const o = m.FPDFPage_GetObject(page, i);
          if (m.FPDFPageObj_GetType(o) !== 1) continue; // 1 = text
          const need = m.FPDFTextObj_GetText(o, tp, 0, 0);
          const buf = W.malloc(need + 2);
          m.FPDFTextObj_GetText(o, tp, buf, need);
          const text = rt(m).UTF16ToString(buf);
          W.free(buf);
          m.FPDFPageObj_GetBounds(o, box, box + 4, box + 8, box + 12);
          const f = new Float32Array(rt(m).HEAPU8.buffer, box, 4);
          out.push({ index: i, text, left: f[0], bottom: f[1], right: f[2], top: f[3] });
        }
      } finally {
        W.free(box);
        m.FPDFText_ClosePage(tp);
      }
      return out;
    });
  }

  /**
   * Replace the text of an existing text object. The old font keeps being used, so characters that font
   * does not contain (for example Bengali in a Latin font) are refused instead of drawn wrongly.
   */
  replaceText(pageIndex: number, objectIndex: number, newText: string): void {
    const m = this.m;
    this.withPage(pageIndex, (page) => {
      const o = m.FPDFPage_GetObject(page, objectIndex);
      if (!o || m.FPDFPageObj_GetType(o) !== 1) throw new Error('That item is not a text object.');
      if (/[ঀ-৿]/.test(newText)) {
        throw new Error('Use addBengaliText for Bengali: the existing font cannot draw Bengali correctly.');
      }
      if (!m.FPDFText_SetText(o, this.utf16(newText))) throw new Error('The text could not be changed.');
      m.FPDFPage_GenerateContent(page);
    });
  }

  /**
   * Replace the text of the run that matches `original` and sits closest to the given box (fractions of the page,
   * from the top-left). Returns false when no safe match exists, so the caller can use another method.
   * When the run's font is embedded (usually a subset), only characters already present in the original text
   * are allowed, because other glyphs may not exist in the file.
   */
  replaceNear(
    pageIndex: number,
    original: string,
    newText: string,
    near: { x: number; y: number; w: number; h: number },
  ): boolean {
    const m = this.m;
    if (/[\u0980-\u09FF]/.test(newText)) return false;
    const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
    const target = norm(original);
    if (!target) return false;
    return this.withPage(pageIndex, (page) => {
      const W = m.FPDF_GetPageWidthF(page), Hh = m.FPDF_GetPageHeightF(page);
      const cx = (near.x + near.w / 2) * W, cy = (1 - (near.y + near.h / 2)) * Hh;
      let best: { index: number; dist: number } | null = null;
      for (const t of this.listText(pageIndex)) {
        if (norm(t.text) !== target) continue;
        const dist = Math.hypot((t.left + t.right) / 2 - cx, (t.bottom + t.top) / 2 - cy);
        if (!best || dist < best.dist) best = { index: t.index, dist };
      }
      if (!best || best.dist > 0.1 * Math.max(W, Hh)) return false;
      const o = m.FPDFPage_GetObject(page, best.index);
      const font = m.FPDFTextObj_GetFont(o);
      if (font && m.FPDFFont_GetIsEmbedded(font)) {
        const have = new Set(original);
        for (const ch of newText) if (!have.has(ch)) return false;
      }
      if (!m.FPDFText_SetText(o, this.utf16(newText))) return false;
      m.FPDFPage_GenerateContent(page);
      return true;
    });
  }

  private async getBengaliFont(): Promise<number> {
    if (!this.bengaliFont) {
      const ttf = base64ToBytes(NOTO_SANS_BENGALI_BASE64);
      const p = this.m.pdfium.wasmExports.malloc(ttf.length);
      rt(this.m).HEAPU8.set(ttf, p);
      this.keep.push(p);
      this.bengaliFont = this.m.FPDFText_LoadFont(this.doc, p, ttf.length, 1, true);
      if (!this.bengaliFont) throw new Error('The Bengali font could not be loaded.');
    }
    return this.bengaliFont;
  }

  /** Add Bengali (or mixed) text: shaped glyph outlines for the eye, invisible Unicode text for search/copy. */
  async addBengaliText(
    pageIndex: number,
    opts: { text: string; x: number; y: number; size: number; color?: [number, number, number] },
  ): Promise<void> {
    const m = this.m;
    const hb = await import('harfbuzzjs');
    const ttf = base64ToBytes(NOTO_SANS_BENGALI_BASE64);
    const face = new hb.Face(new hb.Blob(ttf));
    const hfont = new hb.Font(face);
    const upem = face.upem;
    const buf = new hb.Buffer();
    buf.addText(opts.text);
    buf.guessSegmentProperties();
    hb.shape(hfont, buf);
    const infos = buf.getGlyphInfos();
    const pos = buf.getGlyphPositions();
    const k = opts.size / upem;
    const [r, g, b] = opts.color ?? [0, 0, 0];
    const font = await this.getBengaliFont();

    this.withPage(pageIndex, (page) => {
      let x = opts.x;
      for (let i = 0; i < infos.length; i++) {
        const d = hfont.glyphToPath(infos[i].codepoint);
        if (d) {
          const path = m.FPDFPageObj_CreateNewPath(0, 0);
          this.tracePath(path, d, x + pos[i].xOffset * k, opts.y + pos[i].yOffset * k, k);
          m.FPDFPath_SetDrawMode(path, 2, false);
          m.FPDFPageObj_SetFillColor(path, Math.round(r * 255), Math.round(g * 255), Math.round(b * 255), 255);
          m.FPDFPage_InsertObject(page, path);
        }
        x += pos[i].xAdvance * k;
      }
      const inv = m.FPDFPageObj_CreateTextObj(this.doc, font, opts.size);
      m.FPDFText_SetText(inv, this.utf16(opts.text));
      m.FPDFTextObj_SetTextRenderMode(inv, 3); // invisible
      m.FPDFPageObj_Transform(inv, 1, 0, 0, 1, opts.x, opts.y);
      m.FPDFPage_InsertObject(page, inv);
      m.FPDFPage_GenerateContent(page);
    });
  }

  /** Convert an SVG-style glyph path (absolute M L Q C Z) into PDFium path segments. */
  private tracePath(path: number, d: string, ox: number, oy: number, k: number): void {
    const m = this.m;
    const tokens = d.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
    let i = 0;
    let cx = 0, cy = 0;
    const num = () => parseFloat(tokens[i++]);
    const X = (v: number) => ox + v * k;
    const Y = (v: number) => oy + v * k;
    while (i < tokens.length) {
      const c = tokens[i++].toUpperCase();
      if (c === 'M') { cx = num(); cy = num(); m.FPDFPath_MoveTo(path, X(cx), Y(cy)); }
      else if (c === 'L') { cx = num(); cy = num(); m.FPDFPath_LineTo(path, X(cx), Y(cy)); }
      else if (c === 'Q') {
        const x1 = num(), y1 = num(), x2 = num(), y2 = num();
        // quadratic → cubic
        m.FPDFPath_BezierTo(
          path,
          X(cx + (2 / 3) * (x1 - cx)), Y(cy + (2 / 3) * (y1 - cy)),
          X(x2 + (2 / 3) * (x1 - x2)), Y(y2 + (2 / 3) * (y1 - y2)),
          X(x2), Y(y2),
        );
        cx = x2; cy = y2;
      } else if (c === 'C') {
        const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
        m.FPDFPath_BezierTo(path, X(x1), Y(y1), X(x2), Y(y2), X(x3), Y(y3));
        cx = x3; cy = y3;
      } else if (c === 'Z') m.FPDFPath_Close(path);
    }
  }

  /**
   * True redaction: text and graphics under the box are removed from the file (not just covered)
   * and a black box is drawn. Coordinates are PDF points, origin bottom-left.
   */
  redactRect(pageIndex: number, box: { left: number; bottom: number; right: number; top: number }): void {
    const m = this.m, W = m.pdfium.wasmExports;
    if (!(box.right > box.left && box.top > box.bottom)) throw new Error('The redaction box is empty.');
    this.withPage(pageIndex, (page) => {
      const r = W.malloc(16);
      try {
        // FS_RECTF order: left, top, right, bottom
        new Float32Array(rt(m).HEAPU8.buffer, r, 4).set([box.left, box.top, box.right, box.bottom]);
        if (!m.EPDFText_RedactInRect(page, r, true, true)) throw new Error('The redaction could not be applied.');
        m.FPDFPage_GenerateContent(page);
      } finally {
        W.free(r);
      }
    });
  }

  /** Save to a new PDF file. */
  save(): Uint8Array {
    const m = this.m, W = m.pdfium.wasmExports;
    const w = m.PDFiumExt_OpenFileWriter();
    try {
      if (!m.PDFiumExt_SaveAsCopy(this.doc, w)) throw new Error('The PDF could not be saved.');
      const sz = m.PDFiumExt_GetFileWriterSize(w);
      const p = W.malloc(sz);
      m.PDFiumExt_GetFileWriterData(w, p, sz);
      const out = rt(m).HEAPU8.slice(p, p + sz);
      W.free(p);
      return out;
    } finally {
      m.PDFiumExt_CloseFileWriter(w);
    }
  }

  close(): void {
    this.m.FPDF_CloseDocument(this.doc);
    for (const p of this.keep) this.m.pdfium.wasmExports.free(p);
    this.keep = [];
  }
}
