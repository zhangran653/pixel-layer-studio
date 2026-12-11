#!/usr/bin/env node
// Bake genuine pixel-layer-studio "figure" detail mode characters + figure-density animals + rain umbrella
// into a compact gzip-compressed PLSF v1 binary asset for mobile WebGL2 crowd rendering.
//
// Usage:
//   node tools/bake-figure-pack.mjs --out /path/to/nearfield-figures.riv
import { webcrypto } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {
  DEFAULT_FIGURE_ANIMALS,
  DEFAULT_FIGURE_HUMANS,
  bakeFigureAnimal,
  bakeFigureCharacter,
  bakeFigureUmbrella,
  encodePlsfPack
} from '../src/three/pine-figure-baker.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

function parseArgs(argv) {
  let out = path.join(root, 'dist/nearfield-figures.riv');
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out' && argv[i + 1]) out = path.resolve(argv[++i]);
  }
  return { out };
}

function loadStudioContext() {
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const ctx = vm.createContext({ structuredClone, crypto: webcrypto });
  for (const [, src] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)) {
    if (src === 'src/studio/preset-browser.js') break;
    vm.runInContext(read(src), ctx, { filename: src });
  }
  Object.assign(ctx, vm.runInContext('({ createSliceActor, studioProps, activityMotion })', ctx));
  return ctx;
}

const { out } = parseArgs(process.argv.slice(2));
const tStart = performance.now();
const ctx = loadStudioContext();
const entries = [];

console.log('Baking genuine pixel-layer-studio FIGURE mode characters...');
for (const spec of DEFAULT_FIGURE_HUMANS) {
  const t0 = performance.now();
  const entry = bakeFigureCharacter(ctx, spec);
  const quads = entry.layers.reduce((sum, l) => sum + l.quadCount, 0);
  const dims = entry.layers.map((l) => `${l.nx}x${l.ny}x${l.nz}@d${l.density}`).join(' + ');
  console.log(
    `  [human]  ${spec.id.padEnd(18)} (${spec.preset.padEnd(22)}) ${String(quads).padStart(6)} quads | ${String(entry.paletteRgb.length / 3).padStart(3)} cols | ${dims} (${(performance.now() - t0).toFixed(0)}ms)`
  );
  entries.push(entry);
}

console.log('Baking figure-detail PineAnimals...');
for (const spec of DEFAULT_FIGURE_ANIMALS) {
  const t0 = performance.now();
  const entry = bakeFigureAnimal(ctx, spec);
  const l = entry.layers[0];
  console.log(
    `  [animal] ${spec.id.padEnd(18)} ${String(l.quadCount).padStart(6)} quads | ${String(entry.paletteRgb.length / 3).padStart(3)} cols | ${l.nx}x${l.ny}x${l.nz}@d${l.density} (${(performance.now() - t0).toFixed(0)}ms)`
  );
  entries.push(entry);
}

const umb = bakeFigureUmbrella(ctx);
console.log(
  `  [prop]   ${umb.id.padEnd(18)} ${String(umb.layers[0].quadCount).padStart(6)} quads | ${String(umb.paletteRgb.length / 3).padStart(3)} cols`
);
entries.push(umb);

const raw = encodePlsfPack(entries);
const gz = zlib.gzipSync(raw, { level: 9 });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, gz);

const totalQuads = entries.reduce((sum, e) => sum + e.layers.reduce((s, l) => s + l.quadCount, 0), 0);
console.log(
  `\nBaked ${entries.length} figure-mode meshes (${totalQuads.toLocaleString()} quads) in ${((performance.now() - tStart) / 1000).toFixed(1)}s`
);
console.log(`Raw PLSF: ${(raw.byteLength / 1024).toFixed(1)} KB -> Gzipped: ${(gz.byteLength / 1024).toFixed(1)} KB -> ${out}`);
