// Copies Tesseract worker, WASM core and language data into public/tesseract so OCR works offline / without CDN.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const dest = path.join(root, 'public', 'tesseract');
const lang = path.join(dest, 'lang');
fs.mkdirSync(lang, { recursive: true });
const cp = (from, to) => { if (fs.existsSync(from)) fs.copyFileSync(from, to); };
cp(path.join(root, 'node_modules/tesseract.js/dist/worker.min.js'), path.join(dest, 'worker.min.js'));
const core = path.join(root, 'node_modules/tesseract.js-core');
if (fs.existsSync(core)) {
  for (const f of fs.readdirSync(core)) {
    if (/^tesseract-core.*lstm\.wasm\.js$/.test(f)) cp(path.join(core, f), path.join(dest, f));
  }
}
for (const l of ['eng', 'ben']) {
  cp(path.join(root, `node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`), path.join(lang, `${l}.traineddata.gz`));
}
console.log('[ocr-assets] copied to public/tesseract');
