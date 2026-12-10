#!/usr/bin/env node
/*
 * Optional: download the background-removal model (IS-Net, quantized) and the ONNX runtime files
 * into public/imgly so the app serves them itself instead of calling staticimgly.com.
 * Run once:  node scripts/fetch-bg-model.cjs
 * Needs internet access to staticimgly.com. Safe to re-run; existing files are skipped.
 * The app falls back to the CDN automatically when public/imgly/resources.json is missing.
 */
const fs = require('fs');
const path = require('path');

const VERSION = '1.7.0';
const BASE = `https://staticimgly.com/@imgly/background-removal-data/${VERSION}/dist/`;
const OUT = path.join(__dirname, '..', 'public', 'imgly');
const KEEP_MODEL = '/models/isnet_quint8';

function keep(key) {
  return !key.startsWith('/models/') || key === KEEP_MODEL;
}

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const resources = JSON.parse((await get(BASE + 'resources.json')).toString('utf8'));
  const filtered = {};
  const hashes = new Set();
  for (const [key, entry] of Object.entries(resources)) {
    if (!keep(key)) continue;
    filtered[key] = entry;
    for (const c of entry.chunks || []) hashes.add(c.name || c.hash);
  }
  let done = 0;
  for (const name of hashes) {
    const file = path.join(OUT, name);
    if (fs.existsSync(file)) { done++; continue; }
    fs.writeFileSync(file, await get(BASE + name));
    done++;
    process.stdout.write(`\r${done}/${hashes.size} files`);
  }
  fs.writeFileSync(path.join(OUT, 'resources.json'), JSON.stringify(filtered));
  console.log(`\nDone: ${hashes.size} files in public/imgly`);
}

main().catch((e) => { console.error('Download failed:', e.message); process.exit(1); });
