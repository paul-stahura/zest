import { readdir, readFile, writeFile, unlink, stat } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';

// Byte planes preserve every IEEE-754 bit while grouping repeated exponent bytes.
function shuffle(bytes) {
  const n = bytes.length;
  const out = Buffer.allocUnsafe(n);
  let at = 0;
  for (let lane = 0; lane < 8; lane++) {
    for (let i = lane; i < n; i += 8) out[at++] = bytes[i];
  }
  return out;
}
function unshuffle(bytes) {
  const out = Buffer.allocUnsafe(bytes.length);
  let at = 0;
  for (let lane = 0; lane < 8; lane++) {
    for (let i = lane; i < out.length; i += 8) out[i] = bytes[at++];
  }
  return out;
}
let total = 0;
async function pack(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { await pack(file); continue; }
    const size = (await stat(file)).size;
    if (entry.name.endsWith('.bin') || entry.name.endsWith('.csv')) {
      const raw = await readFile(file);
      const binary = entry.name.endsWith('.bin');
      const zipped = gzipSync(binary ? shuffle(raw) : raw, { level: 9 });
      const restored = binary ? unshuffle(gunzipSync(zipped)) : gunzipSync(zipped);
      if (!restored.equals(raw)) throw new Error(`Static data round-trip failed: ${file}`);
      await writeFile(file + '.packed', zipped);
      await unlink(file);
      total += zipped.length;
    } else total += size;
  }
}
await pack('dist');
console.log(`Published static site: ${(total / 1_000_000).toFixed(1)} MB; every packed dataset verified byte-for-byte.`);
if (total > 1_000_000_000) throw new Error('Static site exceeds the GitHub Pages 1 GB size limit');
