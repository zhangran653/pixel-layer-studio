// High-throughput WebGL2 GPU Articulated 3D Pixel Crowd & Wildlife Renderer for Pixel Layer Studio.
// Compiles 13-part voxel-sliced humans (8 archetypes + rain umbrella + spoked bicycle) and 8 wildlife species
// into greedy-meshed BufferGeometries driven entirely on the GPU via analytical multi-joint forward kinematics
// and 5-slot dynamic vertex palette recoloring (1 draw call per active archetype, animated real-time shadows).

const srgbToLinearLUT = Float32Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
});

function parseHexLinear(hex, out = [1, 1, 1]) {
  const clean = typeof hex === 'string' && hex.startsWith('#') ? hex.slice(1) : String(hex || 'ffffff');
  const n = parseInt(clean, 16);
  if (!Number.isFinite(n)) {
    out[0] = out[1] = out[2] = 1;
    return out;
  }
  out[0] = srgbToLinearLUT[(n >> 16) & 255];
  out[1] = srgbToLinearLUT[(n >> 8) & 255];
  out[2] = srgbToLinearLUT[n & 255];
  return out;
}

// Token encoding in Uint32 voxel grid:
// bits 0..23  : RGB24 (either fixed literal RGB when slot===0, or shading tint RGB around 0xd8d8d8 when slot>0)
// bits 24..27 : Palette slot (0=fixed literal, 1=coat/fur, 2=pants/sub, 3=skin/muzzle, 4=hair/mane, 5=accent/hat/umbrella)
// bit  28     : Occupancy flag (1 = solid voxel)
function tokenFixed(hex) {
  return 0x10000000 | (parseInt(hex, 16) & 0xffffff);
}

function tokenSlot(slot, shade = 1.0) {
  // Encode shade multiplier where 200 = 1.0x so highlights up to 1.275x (255) work cleanly!
  const v = Math.max(20, Math.min(255, Math.round(shade * 200)));
  const rgb = (v << 16) | (v << 8) | v;
  return 0x10000000 | ((slot & 15) << 24) | rgb;
}

const INK = {
  // Dynamic semantic palette slots (recolored per instance on GPU!)
  coat: tokenSlot(1, 1.0),
  coatLight: tokenSlot(1, 1.13),
  coatDark: tokenSlot(1, 0.80),
  coatHem: tokenSlot(1, 0.68),

  pants: tokenSlot(2, 1.0),
  pantsLight: tokenSlot(2, 1.10),
  pantsDark: tokenSlot(2, 0.78),

  skin: tokenSlot(3, 1.0),
  skinLight: tokenSlot(3, 1.10),
  skinShade: tokenSlot(3, 0.86),
  cheek: tokenSlot(3, 0.92),

  hair: tokenSlot(4, 1.0),
  hairLight: tokenSlot(4, 1.15),
  hairDark: tokenSlot(4, 0.78),

  accent: tokenSlot(5, 1.0),
  accentLight: tokenSlot(5, 1.14),
  accentDark: tokenSlot(5, 0.78),

  // Crisp fixed pixel details (slot 0)
  eye: tokenFixed('232b32'),
  eyeGlint: tokenFixed('f7f9fa'),
  mouth: tokenFixed('9e5b4d'),
  ivory: tokenFixed('f7f3e6'),
  linen: tokenFixed('e9dec3'),
  sole: tokenFixed('3b322e'),
  leather: tokenFixed('6e4733'),
  leatherLight: tokenFixed('916146'),
  brass: tokenFixed('e6be6a'),
  steel: tokenFixed('9fb2ba'),
  iron: tokenFixed('3b4c54'),
  tire: tokenFixed('1f2729'),
  bikeTeal: tokenFixed('438982'),
  wood: tokenFixed('8f5e3e'),
  espresso: tokenFixed('2b211d'),
  amber: tokenFixed('eab24e'),
  chestnut: tokenFixed('8b4b2b'),
  coral: tokenFixed('e77d72'),
  rose: tokenFixed('c96573'),
  slate: tokenFixed('6f7a80')
};

// Collects primitive draw commands for a single articulated part, computes their exact tight AABB,
// rasterizes only occupied bounds, and 3-axis greedy-meshes exposed rectangles into Three.js (+X left, +Y up, +Z forward) space!
function rasterizeAndGreedyMeshPart(density, metersPerUnit, paintFn, partId, out) {
  const ops = [];
  let uMinX = Infinity, uMaxX = -Infinity, uMinY = Infinity, uMaxY = -Infinity, uMinZ = Infinity, uMaxZ = -Infinity;

  function addOp(sx0, sx1, sy0, sy1, sz0, sz1, fn) {
    if (sx0 >= sx1 || sy0 >= sy1 || sz0 >= sz1) return;
    if (sx0 < uMinX) uMinX = sx0;
    if (sx1 > uMaxX) uMaxX = sx1;
    if (sy0 < uMinY) uMinY = sy0;
    if (sy1 > uMaxY) uMaxY = sy1;
    if (sz0 < uMinZ) uMinZ = sz0;
    if (sz1 > uMaxZ) uMaxZ = sz1;
    ops.push({ sx0, sx1, sy0, sy1, sz0, sz1, fn });
  }

  const brush = {
    box(center, half, color) {
      const [cx, cy, cz] = center, [hx, hy, hz] = half;
      const isFn = typeof color === 'function';
      addOp(cx - hx, cx + hx, cy - hy, cy + hy, cz - hz, cz + hz, (x, y, z) =>
        Math.abs(x - cx) <= hx && Math.abs(y - cy) <= hy && Math.abs(z - cz) <= hz
          ? (isFn ? color(x, y, z) : color)
          : 0
      );
    },
    oval(center, radii, color, power = 2.2) {
      const [cx, cy, cz] = center, [rx, ry, rz] = radii;
      const isFn = typeof color === 'function';
      addOp(cx - rx, cx + rx, cy - ry, cy + ry, cz - rz, cz + rz, (x, y, z) => {
        const dx = Math.abs((x - cx) / rx);
        const dy = Math.abs((y - cy) / ry);
        const dz = Math.abs((z - cz) / rz);
        if (dx > 1 || dy > 1 || dz > 1) return 0;
        const sum = power === 2 ? dx * dx + dy * dy + dz * dz : dx ** power + dy ** power + dz ** power;
        if (sum > 1) return 0;
        return isFn ? color(x, y, z) : color;
      });
    },
    line(a, b, r0, color, r1 = r0) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const lenSq = dx * dx + dy * dy + dz * dz;
      const maxR = Math.max(r0, r1);
      const isFn = typeof color === 'function';
      addOp(
        Math.min(a[0], b[0]) - maxR, Math.max(a[0], b[0]) + maxR,
        Math.min(a[1], b[1]) - maxR, Math.max(a[1], b[1]) + maxR,
        Math.min(a[2], b[2]) - maxR, Math.max(a[2], b[2]) + maxR,
        (x, y, z) => {
          const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / lenSq)) : 0;
          const px = a[0] + dx * t, py = a[1] + dy * t, pz = a[2] + dz * t;
          const r = r0 + (r1 - r0) * t;
          if ((x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2 > r * r) return 0;
          return isFn ? color(x, y, z, t) : color;
        }
      );
    }
  };

  paintFn(brush);
  if (ops.length === 0 || !Number.isFinite(uMinX)) return;

  const pad = 1 / density;
  const x0 = uMinX - pad, x1 = uMaxX + pad;
  const y0 = uMinY - pad, y1 = uMaxY + pad;
  const z0 = Math.max(0, uMinZ - pad), z1 = uMaxZ + pad;

  const nx = Math.max(2, Math.ceil((x1 - x0) * density));
  const ny = Math.max(2, Math.ceil((y1 - y0) * density));
  const nz = Math.max(2, Math.ceil((z1 - z0) * density));
  const pitch = nx * ny;
  const cells = new Uint32Array(pitch * nz);
  const xs = Float64Array.from({ length: nx }, (_, i) => x0 + (i + 0.5) / density);
  const ys = Float64Array.from({ length: ny }, (_, i) => y0 + (i + 0.5) / density);
  const zs = Float64Array.from({ length: nz }, (_, i) => z0 + (i + 0.5) / density);

  let bMinX = nx, bMinY = ny, bMinZ = nz, bMaxX = 0, bMaxY = 0, bMaxZ = 0;

  for (let opIdx = 0; opIdx < ops.length; opIdx++) {
    const { sx0, sx1, sy0, sy1, sz0, sz1, fn } = ops[opIdx];
    const i0 = Math.max(0, Math.floor((sx0 - x0) * density));
    const i1 = Math.min(nx, Math.ceil((sx1 - x0) * density));
    const j0 = Math.max(0, Math.floor((sy0 - y0) * density));
    const j1 = Math.min(ny, Math.ceil((sy1 - y0) * density));
    const k0 = Math.max(0, Math.floor((sz0 - z0) * density));
    const k1 = Math.min(nz, Math.ceil((sz1 - z0) * density));
    if (i0 >= i1 || j0 >= j1 || k0 >= k1) continue;
    for (let k = k0; k < k1; k++) {
      const pz = zs[k];
      for (let j = j0; j < j1; j++) {
        const py = ys[j];
        const row = k * pitch + j * nx;
        for (let i = i0; i < i1; i++) {
          const tok = fn(xs[i], py, pz);
          if (tok) {
            cells[row + i] = tok;
            if (i < bMinX) bMinX = i;
            if (i + 1 > bMaxX) bMaxX = i + 1;
            if (j < bMinY) bMinY = j;
            if (j + 1 > bMaxY) bMaxY = j + 1;
            if (k < bMinZ) bMinZ = k;
            if (k + 1 > bMaxZ) bMaxZ = k + 1;
          }
        }
      }
    }
  }
  if (bMinX >= bMaxX || bMinY >= bMaxY || bMinZ >= bMaxZ) return;

  // 3-Axis Greedy Meshing over [bMin..bMax]
  const bounds = [bMinX, bMinY, bMinZ, bMaxX, bMaxY, bMaxZ];
  const origins = [x0, y0, z0];
  const stride = [1, nx, pitch];
  const mask = new Int32Array(Math.max(nx * ny, ny * nz, nx * nz));

  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const cols = bounds[u + 3] - bounds[u];
    const rows = bounds[v + 3] - bounds[v];
    if (cols <= 0 || rows <= 0) continue;

    for (let plane = bounds[axis]; plane <= bounds[axis + 3]; plane++) {
      const hasBefore = plane > bounds[axis];
      const hasAfter = plane < bounds[axis + 3];
      const baseCell = plane * stride[axis] + bounds[u] * stride[u] + bounds[v] * stride[v];
      let exposed = 0;

      for (let r = 0; r < rows; r++) {
        let cell = baseCell + r * stride[v];
        for (let c = 0; c < cols; c++, cell += stride[u]) {
          const before = hasBefore ? cells[cell - stride[axis]] : 0;
          const after = hasAfter ? cells[cell] : 0;
          let key = 0;
          if (Boolean(before) !== Boolean(after)) {
            const tok = (before || after) & 0x1fffffff;
            key = after ? -tok : tok;
            exposed++;
          }
          mask[r * cols + c] = key;
        }
      }
      if (!exposed) continue;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; ) {
          const at = r * cols + c;
          const key = mask[at];
          if (!key) {
            c++;
            continue;
          }
          let w = 1, h = 1;
          while (c + w < cols && mask[at + w] === key) w++;
          while (r + h < rows) {
            const next = at + h * cols;
            let m = 0;
            while (m < w && mask[next + m] === key) m++;
            if (m !== w) break;
            h++;
          }
          for (let rr = 0; rr < h; rr++) {
            mask.fill(0, at + rr * cols, at + rr * cols + w);
          }

          const front = key > 0;
          const tok = Math.abs(key);
          const slot = (tok >>> 24) & 15;
          const rgb = tok & 0xffffff;
          let cr, cg, cb;
          if (slot === 0) {
            cr = srgbToLinearLUT[(rgb >> 16) & 255];
            cg = srgbToLinearLUT[(rgb >> 8) & 255];
            cb = srgbToLinearLUT[rgb & 255];
          } else {
            // Slot > 0 stores shade factor around 200 === 1.0x
            const shade = ((rgb & 255) / 200);
            cr = cg = cb = shade;
          }

          const planeCoord = origins[axis] + plane / density;
          const loU = origins[u] + (bounds[u] + c) / density;
          const hiU = loU + w / density;
          const loV = origins[v] + (bounds[v] + r) / density;
          const hiV = loV + h / density;

          const pPine = [0, 0, 0];
          const nPine = [0, 0, 0];
          nPine[axis] = front ? 1 : -1;
          // Cyclic right-handed mapping: Pine (+X fwd, +Y left, +Z up) -> Three (+X left, +Y up, +Z fwd)
          const nx3 = nPine[1], ny3 = nPine[2], nz3 = nPine[0];

          const baseVert = out.positions.length / 3;
          for (let corner = 0; corner < 4; corner++) {
            pPine[axis] = planeCoord;
            pPine[u] = corner === 2 || corner === (front ? 1 : 3) ? hiU : loU;
            pPine[v] = corner === 2 || corner === (front ? 3 : 1) ? hiV : loV;
            out.positions.push(
              pPine[1] * metersPerUnit,
              pPine[2] * metersPerUnit,
              pPine[0] * metersPerUnit
            );
            out.normals.push(nx3, ny3, nz3);
            out.colors.push(cr, cg, cb);
            out.parts.push(partId);
            out.slots.push(slot);
          }
          out.indices.push(
            baseVert, baseVert + 1, baseVert + 2,
            baseVert, baseVert + 2, baseVert + 3
          );

          c += w;
        }
      }
    }
  }
}

function buildGeometryFromParts(THREE, spec) {
  const out = { positions: [], normals: [], colors: [], parts: [], slots: [], indices: [] };
  const density = spec.density ?? 1.25;
  const mpu = spec.metersPerUnit ?? 0.034;
  const partCount = spec.partCount ?? 13;

  for (let partId = 0; partId < partCount; partId++) {
    rasterizeAndGreedyMeshPart(density, mpu, (brush) => spec.paintPart(partId, brush), partId, out);
  }

  const geo = new THREE.BufferGeometry();
  const vertCount = out.positions.length / 3;
  const IndexArray = vertCount > 65535 ? Uint32Array : Uint16Array;
  geo.setIndex(new THREE.BufferAttribute(new IndexArray(out.indices), 1));
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out.positions), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(out.normals), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(out.colors), 3));
  geo.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(out.parts), 1));
  geo.setAttribute('aSlot', new THREE.BufferAttribute(new Float32Array(out.slots), 1));
  geo.computeBoundingSphere();

  const pivots3 = [];
  for (let i = 0; i < 13; i++) {
    const pv = spec.pivots[i] || [0, 0, 0];
    pivots3.push(new THREE.Vector3(pv[1] * mpu, pv[2] * mpu, pv[0] * mpu));
  }
  return { geometry: geo, pivots: pivots3, triangleCount: out.indices.length / 3 };
}

// ============================================================================
// 1. EIGHT 3D PIXEL HUMAN ARCHETYPES (Pixel Layer Studio Anatomy & Wardrobe)
//    Parts: 0=pelvis/bikeFrame, 1=torso, 2=head, 3=armLU, 4=armLL, 5=armRU, 6=armRL,
//           7=legLU, 8=legLL, 9=legRU, 10=legRL, 11=umbrella/rearWheel, 12=frontWheel
// ============================================================================

function paintPixelFaceAndHead(brush, opts = {}) {
  const {
    zBase = 39.6,
    hairStyle = 'parted',
    hatStyle = 'none',
    childScale = 1.0
  } = opts;
  const rScale = childScale;

  // Neck
  brush.line([0.2, 0, zBase - 5.2], [0.5, 0, zBase - 2.2], 2.1 * rScale, INK.skinShade);

  // Sculpted skull + jawline + facial pixel planes
  brush.oval([0.75, 0, zBase], [4.85 * rScale, 5.45 * rScale, 5.65 * rScale], (x, y, z) => {
    const ay = Math.abs(y);
    // Back & side hair base
    if (x < -0.6 * rScale || (ay > 4.0 * rScale && x < 1.9 * rScale && z > zBase - 0.3)) {
      return z > zBase + 1.8 ? INK.hairLight : INK.hair;
    }
    // 2-pixel eyes + upper brow
    if (x > 3.1 * rScale && Math.abs(ay - 2.35 * rScale) < 0.78) {
      if (z > zBase + 0.25 && z < zBase + 1.85) {
        return z > zBase + 1.25 && ay > 2.4 * rScale ? INK.eyeGlint : INK.eye;
      }
      if (z >= zBase + 2.05 && z < zBase + 2.95) return INK.hairDark;
    }
    // Warm pixel cheeks & mouth
    if (x > 3.2 * rScale && z > zBase - 2.55 && z < zBase - 1.65 && ay < 1.65 * rScale) return INK.mouth;
    if (x > 2.4 * rScale && ay > 2.9 * rScale && z > zBase - 1.3 && z < zBase + 0.1) return INK.cheek;
    return x > 2.2 * rScale ? INK.skinLight : INK.skin;
  }, 2.9);

  // Distinct pixel nose bridge & ears
  brush.oval([5.45 * rScale, 0, zBase - 0.05], [1.35 * rScale, 1.05 * rScale, 1.25 * rScale], INK.skinLight, 2.4);
  for (const s of [-1, 1]) {
    brush.oval([0.5, s * 5.35 * rScale, zBase - 0.1], [1.25, 0.95, 1.55], INK.skinShade, 2.4);
  }

  // Hairstyles & Headwear
  if (hatStyle === 'visor_cap') {
    brush.oval([-0.1, 0, zBase + 4.4], [5.5, 5.9, 3.3], (_x, _y, z) => (z < zBase + 3.4 ? INK.accentDark : INK.accent), 2.5);
    brush.oval([4.5, 0, zBase + 3.2], [3.8, 5.4, 0.95], INK.accentLight, 2.8);
  } else if (hatStyle === 'officer_cap') {
    brush.oval([0.1, 0, zBase + 4.2], [5.4, 5.8, 2.4], INK.coatDark, 2.6);
    brush.oval([0.3, 0, zBase + 5.8], [6.1, 6.4, 1.35], INK.coat, 2.6);
    brush.oval([4.6, 0, zBase + 3.3], [3.4, 5.2, 0.85], INK.sole, 2.8);
    brush.box([5.5, 0, zBase + 4.8], [0.55, 0.95, 0.95], INK.brass);
  } else if (hatStyle === 'school_hat') {
    brush.oval([0.2, 0, zBase + 4.0], [5.5, 5.9, 3.1], INK.accent, 2.5);
    brush.oval([0.4, 0, zBase + 2.9], [7.2, 7.4, 0.8], INK.accentLight, 2.7);
  } else if (hatStyle === 'flat_cap') {
    brush.oval([0.8, 0, zBase + 4.0], [5.9, 5.7, 2.2], INK.accent, 2.6);
    brush.oval([4.4, 0, zBase + 3.2], [2.9, 4.9, 0.8], INK.accentDark, 2.7);
  } else if (hairStyle === 'crown_braid') {
    // Silkloom braided crown chignon (环绕冠辫)
    brush.oval([0.2, 0, zBase + 3.9], [5.3, 5.8, 2.8], INK.hair, 2.5);
    brush.oval([-1.2, 0, zBase + 5.6], [4.1, 4.8, 1.9], INK.hairLight, 2.6);
    brush.box([-1.0, 0, zBase + 5.8], [1.4, 5.1, 0.9], INK.accent);
  } else if (hairStyle === 'bob') {
    brush.oval([0.3, 0, zBase + 3.8], [5.4, 6.0, 3.0], INK.hair, 2.5);
    for (const s of [-1, 1]) {
      brush.oval([1.4, s * 5.2, zBase + 0.4], [3.6, 1.4, 4.4], INK.hairDark, 2.5);
    }
  } else {
    // Layered side-parted crop
    brush.oval([0.4, 0, zBase + 4.0], [5.4, 5.85, 2.9], (x, y) => (y > 1.2 && x > 1.0 ? INK.hairLight : INK.hair), 2.5);
  }
}

function paintRainUmbrella(brush) {
  // Canopy centered above right shoulder, crook handle meeting raised right hand at [4.2, -5.8, 28.5]
  brush.line([4.2, -5.8, 27.2], [4.2, -5.8, 53.5], 0.55, INK.wood);
  brush.box([3.4, -5.8, 27.0], [1.1, 0.6, 0.7], INK.wood);
  brush.oval([4.2, -5.8, 52.8], [13.2, 13.2, 4.2], (x, y, z) => {
    if (z < 51.0) return 0;
    const rib = Math.abs(Math.sin(Math.atan2(y + 5.8, x - 4.2) * 4));
    return rib > 0.92 ? INK.accentDark : z > 54.6 ? INK.accentLight : INK.accent;
  }, 2.3);
  brush.line([4.2, -5.8, 55.0], [4.2, -5.8, 57.4], 0.55, INK.steel);
}

function makeWalkingHumanSpec(id, variant) {
  const isChild = variant === 'school_child';
  const mpu = isChild ? 0.0255 : 0.0338;
  const pivots = [
    [0, 0, 19.2],      // 0 pelvis
    [0, 0, 21.2],      // 1 torso
    [0.5, 0, 35.2],    // 2 head
    [0.2, 6.4, 32.2],  // 3 L upper arm
    [0.4, 6.8, 25.4],  // 4 L forearm
    [0.2, -6.4, 32.2], // 5 R upper arm
    [0.4, -6.8, 25.4], // 6 R forearm
    [0, 3.0, 18.6],    // 7 L thigh
    [0, 3.0, 9.8],     // 8 L shin + shoe
    [0, -3.0, 18.6],   // 9 R thigh
    [0, -3.0, 9.8],    // 10 R shin + shoe
    [4.2, -5.8, 28.0], // 11 umbrella
    [0, 0, 0]          // 12 unused
  ];
  const partBoxes = [
    [-6, 6, -7, 7, 16, 22.5],     // 0 pelvis
    [-9.5, 7, -8, 8, 19.5, 36.2], // 1 torso + backpack/coat
    [-8, 10, -8.5, 8.5, 34, 51],  // 2 head + hat/hair
    [-4, 5, 3.8, 9.5, 24.5, 34],  // 3 L upper arm
    [-4, 6, 4.0, 9.6, 17.5, 26.5],// 4 L forearm + hand
    [-4, 5, -9.5, -3.8, 24.5, 34],// 5 R upper arm
    [-4, 6, -9.6, -4.0, 17.5, 26.5],// 6 R forearm + hand
    [-4.5, 4.5, 0.2, 6.2, 9.2, 19.5], // 7 L thigh
    [-4.5, 6.8, 0.2, 6.2, 0, 10.6],   // 8 L shin + shoe
    [-4.5, 4.5, -6.2, -0.2, 9.2, 19.5],// 9 R thigh
    [-4.5, 6.8, -6.2, -0.2, 0, 10.6],  // 10 R shin + shoe
    [-10, 18.5, -20, 8.5, 26, 58],     // 11 umbrella
    null
  ];

  return {
    id,
    rigKind: 0,
    density: 1.08,
    metersPerUnit: mpu,
    pivots,
    partBoxes,
    paintPart(part, brush) {
      if (part === 0) {
        const isCoatSkirt = variant === 'trench_commuter' || variant === 'school_child';
        brush.oval([0, 0, 19.4], [4.2, 5.7, 3.2], isCoatSkirt ? INK.coatDark : INK.pants, 2.8);
      } else if (part === 1) {
        if (variant === 'silkloom_tunic') {
          // Stand-collar Chinese frog-button tunic (盘扣对襟衫)
          brush.oval([0.2, 0, 27.2], [4.4, 6.2, 7.9], (x, y, z) => {
            const ay = Math.abs(y);
            if (z < 20.6) return INK.coatHem;
            if (x > 2.2 && ay < 0.55) return INK.coatDark;
            // 3 contrasting horizontal frog-button knots (盘扣)
            if (x > 2.4 && ay < 2.2 && (Math.abs(z - 31.2) < 0.48 || Math.abs(z - 28.0) < 0.48 || Math.abs(z - 24.8) < 0.48)) {
              return INK.accentLight;
            }
            return x < -1.0 ? INK.coatDark : z > 31.0 ? INK.coatLight : INK.coat;
          }, 3.0);
          brush.oval([0.5, 0, 34.4], [3.3, 4.2, 1.5], INK.accent, 2.8);
        } else if (variant === 'trench_commuter') {
          // Double-breasted lapel trench coat
          brush.oval([0.2, 0, 27.0], [4.55, 6.35, 8.2], (x, y, z) => {
            const ay = Math.abs(y);
            if (x > 2.2 && z > 29.8 && ay < (z - 29.0) * 0.58) return INK.ivory; // Shirt V-neck
            if (x > 2.0 && z > 29.2 && Math.abs(ay - (z - 28.6) * 0.62) < 0.85) return INK.coatLight; // Lapel
            if (Math.abs(z - 24.2) < 0.7) return INK.coatHem; // Waist belt
            if (x > 2.4 && Math.abs(ay - 1.55) < 0.48 && (Math.abs(z - 28.2) < 0.48 || Math.abs(z - 25.8) < 0.48)) return INK.sole;
            return x < -1.0 ? INK.coatDark : INK.coat;
          }, 3.1);
        } else if (variant === 'knit_sweater') {
          // Ribbed sweater + warm draped scarf
          brush.oval([0.2, 0, 27.2], [4.45, 6.2, 7.8], (x, y, z) => {
            const rib = Math.sin(y * 2.4) > 0.45;
            if (z < 20.8) return INK.coatHem;
            return x < -1.0 ? INK.coatDark : rib ? INK.coatLight : INK.coat;
          }, 2.9);
          brush.oval([0.5, 0, 34.2], [3.8, 4.8, 1.75], INK.accent, 2.8);
          brush.box([3.6, -1.5, 30.2], [0.95, 1.35, 3.4], INK.accentLight);
        } else if (variant === 'trail_hiker') {
          // Field jacket + buckled backpack + top bedroll
          brush.oval([0.2, 0, 27.2], [4.4, 6.15, 7.9], (x, y, z) => {
            const ay = Math.abs(y);
            if (x > 1.2 && Math.abs(ay - 3.0) < 0.65 && z > 22) return INK.leather;
            if (x > 2.2 && ay < 0.55) return INK.steel;
            return x < -1.0 ? INK.coatDark : z > 30.8 ? INK.coatLight : INK.coat;
          }, 3.0);
          brush.oval([-4.7, 0, 27.2], [3.1, 4.9, 6.1], (x, y, z) => {
            if (x < -5.8 && Math.abs(y) < 0.75 && Math.abs(z - 27.0) < 0.9) return INK.brass;
            return z > 28 ? INK.accentLight : INK.accent;
          }, 3.5);
          brush.oval([-5.1, 0, 32.8], [2.0, 5.8, 1.8], INK.linen, 3.2);
        } else if (variant === 'school_child') {
          // Sailor/collared jacket + structured school satchel (书包)
          brush.oval([0.2, 0, 27.2], [4.3, 6.0, 7.6], (x, y, z) => {
            if (z > 31.4 && x > 1.2 && Math.abs(y) < 3.6) return INK.ivory;
            return x < -0.8 ? INK.coatDark : INK.coat;
          }, 2.9);
          brush.box([-4.4, 0, 27.4], [2.4, 4.3, 4.8], (x, y, z) =>
            z > 28.5 ? INK.accentLight : Math.abs(y) < 0.7 && x < -5.8 ? INK.brass : INK.accent
          );
        } else if (variant === 'cardigan_elder') {
          // Shawl-collar cardigan over ivory shirt
          brush.oval([0.2, 0, 27.0], [4.5, 6.2, 7.8], (x, y, z) => {
            const ay = Math.abs(y);
            if (x > 2.0 && ay < 1.35 && z > 23.5) return INK.linen;
            if (x > 1.9 && Math.abs(ay - 1.8) < 0.65 && z > 23.0) return INK.coatLight;
            return x < -0.8 ? INK.coatDark : INK.coat;
          }, 2.9);
        } else {
          // Uniform officer with epaulets, chest pockets & brass belt buckle
          brush.oval([0.2, 0, 27.2], [4.45, 6.25, 7.9], (x, y, z) => {
            const ay = Math.abs(y);
            if (Math.abs(z - 21.6) < 0.85) return x > 2.6 && ay < 1.1 ? INK.brass : INK.sole;
            if (z > 33.4 && ay > 2.6) return INK.accentLight; // Epaulets
            if (x > 2.3 && ay > 1.4 && ay < 4.0 && Math.abs(z - 29.8) < 0.65) return INK.coatLight;
            if (x > 2.4 && ay < 0.45) return INK.brass;
            return x < -1.0 ? INK.coatDark : INK.coat;
          }, 3.1);
        }
      } else if (part === 2) {
        if (variant === 'silkloom_tunic') paintPixelFaceAndHead(brush, { hairStyle: 'crown_braid' });
        else if (variant === 'knit_sweater') paintPixelFaceAndHead(brush, { hairStyle: 'bob' });
        else if (variant === 'trail_hiker') paintPixelFaceAndHead(brush, { hatStyle: 'visor_cap' });
        else if (variant === 'school_child') paintPixelFaceAndHead(brush, { hatStyle: 'school_hat', childScale: 1.05 });
        else if (variant === 'cardigan_elder') paintPixelFaceAndHead(brush, { hatStyle: 'flat_cap' });
        else if (variant === 'uniform_officer') paintPixelFaceAndHead(brush, { hatStyle: 'officer_cap' });
        else paintPixelFaceAndHead(brush, { hairStyle: 'parted' });
      } else if (part === 3 || part === 5) {
        const y = part === 3 ? 6.4 : -6.4;
        brush.line([0.2, y, 32.2], [0.4, y * 1.06, 25.4], 2.25, INK.coat, 1.95);
      } else if (part === 4 || part === 6) {
        const y = part === 4 ? 6.8 : -6.8;
        brush.line([0.4, y, 25.4], [0.9, y, 20.4], 1.85, (_x, _y, z) => (z < 21.4 ? INK.coatHem : INK.coat), 1.55);
        brush.oval([1.1, y, 19.2], [1.55, 1.35, 1.85], INK.skinLight, 2.5);
      } else if (part === 7 || part === 9) {
        const y = part === 7 ? 3.0 : -3.0;
        const col = isChild ? INK.coatDark : INK.pants;
        brush.line([0, y, 18.6], [0.2, y, 9.8], 2.45, col, 2.05);
      } else if (part === 8 || part === 10) {
        const y = part === 8 ? 3.0 : -3.0;
        const shinCol = isChild ? INK.ivory : INK.pantsDark;
        brush.line([0.2, y, 9.8], [0.1, y, 2.8], 1.95, shinCol, 1.65);
        const shoeUpper = variant === 'knit_sweater' || isChild ? INK.accent : INK.leather;
        brush.oval([1.25, y, 1.65], [3.4, 2.05, 1.65], (x, _yy, z) =>
          z < 0.85 ? INK.sole : x > 3.1 && (variant === 'knit_sweater' || isChild) ? INK.ivory : shoeUpper
        , 3.0);
      } else if (part === 11) {
        paintRainUmbrella(brush);
      }
    }
  };
}

function makeCyclistHumanSpec() {
  const mpu = 0.0338;
  // Bicycle rear axle at [-15, 0, 9.6], front axle at [15, 0, 9.6], crank at [-1, 0, 9.8], saddle at [-6, 0, 22.8]
  const pivots = [
    [-3, 0, 21.0],     // 0 bike diamond frame + handlebars + rider pelvis
    [-4.5, 0, 23.6],   // 1 forward-leaning rider torso
    [1.8, 0, 36.8],    // 2 rider head + helmet
    [0.5, 6.2, 34.0],  // 3 L upper arm reaching to handlebar
    [5.2, 5.8, 28.5],  // 4 L forearm gripping handlebar
    [0.5, -6.2, 34.0], // 5 R upper arm
    [5.2, -5.8, 28.5], // 6 R forearm
    [-4.8, 3.2, 22.2], // 7 L thigh pedaling
    [1.2, 3.2, 15.2],  // 8 L shin + sneaker
    [-4.8, -3.2, 22.2],// 9 R thigh pedaling
    [1.2, -3.2, 15.2], // 10 R shin + sneaker
    [-15.0, 0, 9.6],   // 11 spinning rear spoked wheel!
    [15.0, 0, 9.6]     // 12 spinning front spoked wheel!
  ];
  const partBoxes = [
    [-18, 18, -7.5, 7.5, 7, 29],   // 0 frame + handlebars + pelvis
    [-11, 7, -7.8, 7.8, 21, 37.5], // 1 torso
    [-6, 12, -8, 8, 34, 50],       // 2 head
    [-3, 8, 3.5, 9, 27, 36],       // 3 L upper arm
    [3, 12.5, 3.2, 8.5, 24, 30.5], // 4 L forearm
    [-3, 8, -9, -3.5, 27, 36],     // 5 R upper arm
    [3, 12.5, -8.5, -3.2, 24, 30.5],// 6 R forearm
    [-8, 5, 0.5, 6.2, 13, 24.5],   // 7 L thigh
    [-4, 7.5, 0.5, 6.2, 4, 17],    // 8 L shin
    [-8, 5, -6.2, -0.5, 13, 24.5], // 9 R thigh
    [-4, 7.5, -6.2, -0.5, 4, 17],  // 10 R shin
    [-25.5, -4.5, -2.2, 2.2, 0, 19.6], // 11 rear wheel
    [4.5, 25.5, -2.2, 2.2, 0, 19.6]    // 12 front wheel
  ];

  function paintWheel(brush, cx) {
    const cz = 9.6, r = 8.6;
    for (let i = 0; i < 20; i++) {
      const a0 = (i * Math.PI * 2) / 20;
      const a1 = ((i + 1) * Math.PI * 2) / 20;
      brush.line(
        [cx + Math.cos(a0) * r, 0, cz + Math.sin(a0) * r],
        [cx + Math.cos(a1) * r, 0, cz + Math.sin(a1) * r],
        1.05,
        INK.tire
      );
      if (i % 5 === 0) {
        brush.line([cx, 0, cz], [cx + Math.cos(a0) * (r - 0.8), 0, cz + Math.sin(a0) * (r - 0.8)], 0.55, INK.steel);
      }
    }
    brush.oval([cx, 0, cz], [1.6, 1.5, 1.6], INK.steel);
  }

  return {
    id: 'city_cyclist',
    rigKind: 2,
    density: 1.08,
    metersPerUnit: mpu,
    pivots,
    partBoxes,
    paintPart(part, brush) {
      if (part === 0) {
        // Diamond bicycle frame + saddle + handlebars + rider pelvis
        const tubes = [
          [[-15, 0, 9.6], [-5.6, 0, 21.6]],
          [[-5.6, 0, 21.6], [-1.0, 0, 9.8]],
          [[-1.0, 0, 9.8], [-15, 0, 9.6]],
          [[-1.0, 0, 9.8], [10.4, 0, 22.0]],
          [[-5.6, 0, 21.6], [10.4, 0, 22.0]],
          [[15.0, 0, 9.6], [9.6, 0, 26.2]]
        ];
        for (const [a, b] of tubes) brush.line(a, b, 0.92, INK.bikeTeal);
        brush.oval([-6.0, 0, 22.5], [2.9, 1.9, 1.1], INK.leather);
        brush.line([9.6, -5.8, 26.4], [9.6, 5.8, 26.4], 0.82, INK.iron);
        brush.oval([-4.8, 0, 23.4], [4.1, 5.4, 2.9], INK.pants, 2.7);
      } else if (part === 1) {
        brush.line([-4.8, 0, 23.8], [0.2, 0, 34.8], 4.8, INK.coat, 4.4);
        brush.oval([-5.8, 0, 29.6], [2.6, 4.4, 4.9], INK.accent, 3.1); // Cycling daypack
      } else if (part === 2) {
        paintPixelFaceAndHead(brush, { zBase: 39.2, hatStyle: 'visor_cap' });
      } else if (part === 3 || part === 5) {
        const y = part === 3 ? 6.0 : -6.0;
        brush.line([0.5, y, 34.0], [5.2, y * 0.96, 28.5], 2.05, INK.coat, 1.8);
      } else if (part === 4 || part === 6) {
        const y = part === 4 ? 5.8 : -5.8;
        brush.line([5.2, y, 28.5], [9.4, y, 26.4], 1.7, INK.coatLight, 1.45);
        brush.oval([9.6, y, 26.4], [1.45, 1.35, 1.45], INK.skinLight);
      } else if (part === 7 || part === 9) {
        const y = part === 7 ? 3.2 : -3.2;
        brush.line([-4.8, y, 22.2], [1.2, y, 15.2], 2.35, INK.pants, 1.95);
      } else if (part === 8 || part === 10) {
        const y = part === 8 ? 3.2 : -3.2;
        brush.line([1.2, y, 15.2], [-0.4, y, 7.6], 1.85, INK.pantsDark, 1.55);
        brush.oval([0.9, y, 6.8], [3.1, 1.9, 1.45], (x, _yy, z) => (z < 6.1 ? INK.sole : x > 2.4 ? INK.ivory : INK.accent), 2.8);
      } else if (part === 11) {
        paintWheel(brush, -15.0);
      } else if (part === 12) {
        paintWheel(brush, 15.0);
      }
    }
  };
}

export const PINE_HUMAN_ARCHETYPES = [
  'trench_commuter',
  'silkloom_tunic',
  'knit_sweater',
  'trail_hiker',
  'school_child',
  'cardigan_elder',
  'uniform_officer',
  'city_cyclist'
];

// ============================================================================
// 2. EIGHT 3D PIXEL WILDLIFE SPECIES (Shared Articulated Anatomy)
// ============================================================================

const ANIMAL_INK = {
  fawn: INK.coat,
  chestnut: INK.coat,
  bark: INK.coatDark,
  timber: INK.coatLight,
  amber: INK.coat,
  coral: INK.coat,
  rose: INK.accent,
  slate: INK.coat,
  iron: INK.coatDark,
  ivory: INK.ivory,
  linen: INK.linen,
  espresso: INK.espresso,
  night: INK.tire
};

function buildAnimalGpuSpec(speciesId) {
  const hostAnimals = globalThis.PineAnimals?.SPECIES;
  const src = hostAnimals?.[speciesId] || EMBEDDED_ANIMALS[speciesId];
  if (!src) throw new Error('未知像素动物物种: ' + speciesId);
  const [bx, by, bz] = src.box;
  const halfX = bx * 0.5 + 4, halfY = by * 0.5 + 3;
  const fullBox = [-halfX, halfX, -halfY, halfY, 0, bz + 2];
  const partBoxes = Array.from({ length: 12 }, (_, i) => (src.isBiped && i >= 7 && i <= 10 ? null : fullBox));
  partBoxes.push(null); // 12 unused
  return {
    id: speciesId,
    rigKind: src.isBiped ? 3 : 1,
    density: speciesId === 'giraffe' || speciesId === 'elephant' ? 0.88 : 1.02,
    metersPerUnit: src.metersPerUnit,
    pivots: src.pivots,
    partBoxes,
    paintPart(part, brush) {
      src.paintPart(part, { ...brush, k: ANIMAL_INK });
    }
  };
}

// Self-contained fallback animal descriptors when imported as a standalone ESM module without window.PineAnimals
const EMBEDDED_ANIMALS = (() => {
  function deerSpots(x, y, z, fawn, ivory, linen) {
    if (z < 18.2 || (x > 8.5 && z < 21)) return linen;
    const gx = Math.sin(x * 0.92 + z * 0.35) * Math.cos(y * 1.15 - z * 0.48);
    if (z > 20.2 && Math.abs(y) > 2.1 && gx > 0.62) return ivory;
    return fawn;
  }
  function giraffePatches(x, y, z, amber, chestnut, linen) {
    if (z < 29.5 && Math.abs(x) < 11) return linen;
    const u = x * 0.36 + Math.sin(z * 0.25) * 0.7;
    const v = z * 0.34 + Math.cos(y * 0.42) * 0.6;
    const edge = Math.min(0.5 - Math.abs(u - Math.round(u)), 0.5 - Math.abs(v - Math.round(v)));
    return edge < 0.12 ? amber : INK.chestnut;
  }
  function zebraStripes(x, _y, z, ivory, espresso) {
    return Math.sin(x * 1.05 + z * 0.24 + Math.sin(z * 0.3) * 0.5) > 0.08 ? ivory : espresso;
  }
  return {
    deer: {
      box: [46, 20, 48], isBiped: false, metersPerUnit: 0.035,
      pivots: [[0,0,21.5],[10.2,0,24.2],[14.6,0,34.4],[8.6,3.6,18.5],[8.8,3.6,10.0],[8.6,-3.6,18.5],[8.8,-3.6,10.0],[-9.2,3.8,19.2],[-9.8,3.8,10.2],[-9.2,-3.8,19.2],[-9.8,-3.8,10.2],[-13.4,0,23.2]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([0, 0, 21.6], [13.2, 5.4, 5.6], (x, y, z) => deerSpots(x, y, z, k.fawn, k.ivory, k.linen), 2.5);
          oval([8.4, 0, 21.4], [5.4, 4.9, 5.2], (x, _y, z) => (z < 19.4 && x > 10 ? k.ivory : k.fawn), 2.4);
        } else if (part === 1) {
          line([10.2, 0, 23.8], [14.6, 0, 34.6], 2.95, k.fawn);
          line([11.4, 0, 23.2], [15.3, 0, 33.8], 1.85, k.ivory);
        } else if (part === 2) {
          oval([16.8, 0, 35.8], [4.2, 2.9, 2.8], k.fawn, 2.3);
          oval([20.2, 0, 34.9], [2.6, 1.75, 1.65], k.linen, 2.3);
          oval([22.3, 0, 35.1], [0.9, 1.05, 0.9], k.espresso);
          for (const s of [-1, 1]) {
            box([17.8, s * 2.55, 36.4], [0.65, 0.45, 0.65], k.espresso);
            line([14.5, s * 2.1, 37.2], [12.4, s * 5.2, 39.6], 1.05, k.fawn);
            line([15.2, s * 1.5, 37.8], [13.6, s * 3.2, 43.2], 0.68, k.timber);
            line([13.6, s * 3.2, 43.2], [15.4, s * 3.8, 46.4], 0.58, k.ivory);
            line([14.2, s * 2.5, 40.8], [16.5, s * 2.8, 42.6], 0.54, k.ivory);
            line([13.9, s * 3.4, 43.6], [11.8, s * 4.3, 45.8], 0.54, k.ivory);
          }
        } else if (part === 3 || part === 5) { const y = part === 3 ? 3.6 : -3.6; line([8.6, y, 18.8], [8.8, y, 10.0], 1.75, k.fawn); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 3.6 : -3.6; line([8.8, y, 10.0], [9.0, y, 1.8], 1.25, k.timber); box([9.2, y, 0.95], [1.35, 1.15, 0.95], k.espresso); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 3.8 : -3.8; line([-8.8, y, 19.6], [-9.8, y, 10.2], 2.05, k.fawn); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 3.8 : -3.8; line([-9.8, y, 10.2], [-9.2, y, 1.8], 1.3, k.timber); box([-9.0, y, 0.95], [1.35, 1.15, 0.95], k.espresso); }
        else if (part === 11) { line([-13.0, 0, 23.2], [-15.8, 0, 25.4], 1.45, k.ivory); oval([-15.2, 0, 25.8], [1.5, 1.2, 1.3], k.fawn); }
      }
    },
    horse: {
      box: [58, 22, 52], isBiped: false, metersPerUnit: 0.036,
      pivots: [[0,0,26.5],[12.2,0,29.0],[18.8,0,41.2],[10.4,4.1,22.5],[10.6,4.1,11.4],[10.4,-4.1,22.5],[10.6,-4.1,11.4],[-11.2,4.3,23.5],[-12.2,4.3,11.8],[-11.2,-4.3,23.5],[-12.2,-4.3,11.8],[-16.2,0,28.0]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([0, 0, 26.8], [16.2, 6.4, 6.8], (x, _y, z) => (z > 31.2 && Math.abs(x) < 5 ? k.bark : k.chestnut), 2.5);
          oval([10.5, 0, 26.5], [6.4, 5.9, 6.5], k.chestnut, 2.4);
          oval([-10.8, 0, 27.4], [6.5, 6.1, 6.4], k.chestnut, 2.4);
        } else if (part === 1) {
          line([11.8, 0, 28.5], [18.8, 0, 41.4], 3.9, k.chestnut);
          for (let i = 0; i < 6; i++) { const t = i / 5; box([10.2 + t * 6.8, 0, 31.2 + t * 10.6], [1.5, 1.05, 1.8], k.espresso); }
        } else if (part === 2) {
          oval([20.4, 0, 41.2], [4.2, 3.2, 3.3], k.chestnut, 2.4);
          line([20.6, 0, 41.0], [25.8, 0, 36.8], 2.35, k.chestnut);
          line([21.4, 0, 42.4], [25.8, 0, 38.0], 0.85, k.ivory);
          oval([26.2, 0, 36.5], [1.7, 1.9, 1.7], k.bark);
          for (const s of [-1, 1]) { box([21.2, s * 2.95, 41.6], [0.75, 0.45, 0.75], k.espresso); line([18.4, s * 1.9, 43.4], [17.8, s * 2.6, 47.4], 0.95, k.chestnut); }
        } else if (part === 3 || part === 5) { const y = part === 3 ? 4.1 : -4.1; line([10.4, y, 22.8], [10.6, y, 11.4], 2.25, k.chestnut); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 4.1 : -4.1; line([10.6, y, 11.4], [10.8, y, 2.2], 1.55, k.bark); box([11.1, y, 1.15], [1.65, 1.45, 1.15], k.espresso); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 4.3 : -4.3; line([-10.8, y, 23.8], [-12.2, y, 11.8], 2.55, k.chestnut); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 4.3 : -4.3; line([-12.2, y, 11.8], [-11.4, y, 2.2], 1.6, k.bark); box([-11.1, y, 1.15], [1.65, 1.45, 1.15], k.espresso); }
        else if (part === 11) { line([-16.0, 0, 28.0], [-20.8, 0, 19.5], 1.85, k.espresso); line([-20.8, 0, 19.5], [-22.4, 0, 10.5], 1.55, k.espresso); }
      }
    },
    sheep: {
      box: [38, 24, 32], isBiped: false, metersPerUnit: 0.034,
      pivots: [[-1,0,15.5],[8.4,0,17.5],[11.6,0,20.6],[6.2,4.0,11.5],[6.2,4.0,6.0],[6.2,-4.0,11.5],[6.2,-4.0,6.0],[-7.2,4.2,11.5],[-7.4,4.2,6.0],[-7.2,-4.2,11.5],[-7.4,-4.2,6.0],[-11.8,0,16.5]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-0.6, 0, 16.2], [11.2, 8.2, 6.8], (_x, _y, z) => (z < 12.2 ? k.linen : k.fawn), 2.8);
          for (const [ox, oy, oz, r] of [[4.5,4.2,18.2,4.4],[4.5,-4.2,18.2,4.4],[-4.8,4.4,18.0,4.6],[-4.8,-4.4,18.0,4.6],[0,0,20.4,5.2]]) oval([ox, oy, oz], [r * 1.15, r, r * 0.9], k.timber, 2.6);
        } else if (part === 1) { oval([8.8, 0, 18.2], [3.8, 4.6, 4.2], k.fawn, 2.6); }
        else if (part === 2) {
          oval([12.6, 0, 20.4], [3.8, 2.8, 2.9], k.espresso, 2.4);
          oval([15.2, 0, 19.3], [2.1, 1.9, 1.8], k.espresso, 2.3);
          oval([11.8, 0, 23.2], [2.8, 2.9, 1.8], k.timber, 2.6);
          for (const s of [-1, 1]) { box([13.2, s * 2.5, 21.0], [0.55, 0.45, 0.55], INK.amber); line([11.4, s * 2.4, 21.2], [10.4, s * 5.2, 19.8], 1.05, k.espresso); }
        } else if (part === 3 || part === 5) { const y = part === 3 ? 4.0 : -4.0; line([6.2, y, 12.0], [6.2, y, 6.0], 1.75, k.linen); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 4.0 : -4.0; line([6.2, y, 6.0], [6.3, y, 1.4], 1.2, k.espresso); box([6.5, y, 0.8], [1.2, 1.05, 0.8], k.night); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 4.2 : -4.2; line([-7.2, y, 12.0], [-7.4, y, 6.0], 1.85, k.linen); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 4.2 : -4.2; line([-7.4, y, 6.0], [-7.2, y, 1.4], 1.2, k.espresso); box([-7.0, y, 0.8], [1.2, 1.05, 0.8], k.night); }
        else if (part === 11) { oval([-12.4, 0, 16.0], [2.4, 2.1, 2.2], k.fawn, 2.5); }
      }
    },
    giraffe: {
      box: [56, 24, 88], isBiped: false, metersPerUnit: 0.042,
      pivots: [[-1,0,36.0],[9.5,0,41.0],[18.8,0,74.5],[8.4,4.2,31.0],[8.6,4.2,16.0],[8.4,-4.2,31.0],[8.6,-4.2,16.0],[-10.2,4.3,29.0],[-10.8,4.3,15.0],[-10.2,-4.3,29.0],[-10.8,-4.3,15.0],[-14.5,0,34.5]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-1.5, 0, 35.5], [13.8, 6.2, 7.2], (x, y, z) => giraffePatches(x, y, z, k.amber, k.chestnut, k.linen), 2.4);
          oval([7.6, 0, 38.4], [6.6, 5.8, 7.4], (x, y, z) => giraffePatches(x, y, z, k.amber, k.chestnut, k.linen), 2.4);
        } else if (part === 1) {
          for (let i = 0; i < 9; i++) {
            const t = i / 8, nx = 9.5 + t * 9.3, nz = 41.0 + t * 33.8, r = 3.9 - t * 1.45;
            oval([nx, 0, nz], [r * 1.15, r * 0.95, 3.1], (x, y, z) => giraffePatches(x, y, z, k.amber, k.chestnut, k.linen), 2.4);
            box([nx - r * 0.95, 0, nz + 0.4], [0.95, 0.65, 1.9], INK.chestnut);
          }
        } else if (part === 2) {
          oval([20.8, 0, 75.6], [4.2, 2.8, 2.9], k.amber, 2.4);
          oval([24.2, 0, 74.4], [2.4, 1.9, 1.8], k.linen, 2.3);
          for (const s of [-1, 1]) {
            box([21.4, s * 2.55, 76.2], [0.7, 0.45, 0.7], k.espresso);
            line([18.4, s * 2.1, 77.0], [17.2, s * 4.9, 78.2], 0.9, k.amber);
            line([19.4, s * 1.25, 78.0], [19.0, s * 1.35, 82.4], 0.68, k.amber);
            oval([19.0, s * 1.35, 82.8], [0.95, 0.95, 0.95], k.espresso);
          }
        } else if (part === 3 || part === 5) { const y = part === 3 ? 4.2 : -4.2; line([8.4, y, 31.5], [8.6, y, 16.0], 2.1, k.amber); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 4.2 : -4.2; line([8.6, y, 16.0], [8.8, y, 2.2], 1.45, k.linen); box([9.1, y, 1.15], [1.65, 1.4, 1.15], k.espresso); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 4.3 : -4.3; line([-10.2, y, 29.8], [-10.8, y, 15.0], 2.25, k.amber); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 4.3 : -4.3; line([-10.8, y, 15.0], [-10.4, y, 2.2], 1.45, k.linen); box([-10.1, y, 1.15], [1.65, 1.4, 1.15], k.espresso); }
        else if (part === 11) { line([-14.4, 0, 34.5], [-16.6, 0, 19.5], 0.85, k.amber); oval([-16.8, 0, 18.2], [1.2, 1.0, 2.1], k.espresso); }
      }
    },
    elephant: {
      box: [68, 38, 60], isBiped: false, metersPerUnit: 0.044,
      pivots: [[-3,0,29.0],[12.0,0,32.0],[17.5,0,34.5],[10.2,6.4,21.5],[10.2,6.4,10.5],[10.2,-6.4,21.5],[10.2,-6.4,10.5],[-13.5,6.4,21.5],[-13.5,6.4,10.5],[-13.5,-6.4,21.5],[-13.5,-6.4,10.5],[-21.5,0,30.0]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) { oval([-3.2, 0, 29.8], [19.2, 10.6, 11.4], (_x, _y, z) => (z > 38.5 ? k.iron : k.slate), 2.5); oval([9.0, 0, 31.0], [8.5, 9.6, 10.4], k.slate, 2.4); }
        else if (part === 1) { oval([13.2, 0, 32.8], [5.8, 7.8, 8.2], k.slate, 2.4); }
        else if (part === 2) {
          oval([19.2, 0, 35.4], [6.8, 6.4, 6.9], k.slate, 2.4);
          for (const s of [-1, 1]) {
            oval([15.2, s * 11.2, 34.8], [2.4, 6.2, 8.6], (_x, y) => (Math.abs(y) > 14.5 ? k.iron : k.slate), 2.6);
            box([22.4, s * 5.3, 36.2], [0.85, 0.55, 0.85], k.espresso);
            line([23.0, s * 4.2, 29.2], [28.4, s * 4.9, 26.8], 1.25, k.ivory);
            line([28.4, s * 4.9, 26.8], [31.6, s * 5.0, 29.2], 0.95, k.ivory);
          }
          line([24.2, 0, 33.2], [27.8, 0, 23.0], 2.55, k.slate);
          line([27.8, 0, 23.0], [29.4, 0, 12.8], 2.0, k.slate);
          line([29.4, 0, 12.8], [27.6, 0, 9.2], 1.55, k.iron);
        } else if (part === 3 || part === 5) { const y = part === 3 ? 6.4 : -6.4; line([10.2, y, 22.0], [10.2, y, 10.5], 3.85, k.slate); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 6.4 : -6.4; line([10.2, y, 10.5], [10.2, y, 2.2], 3.55, k.slate); oval([10.5, y, 1.8], [3.9, 3.8, 1.8], k.iron, 2.8); for (const ny of [-1.6, 0, 1.6]) box([14.0, y + ny, 1.0], [0.55, 0.55, 0.75], k.ivory); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 6.4 : -6.4; line([-13.5, y, 22.0], [-13.5, y, 10.5], 4.05, k.slate); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 6.4 : -6.4; line([-13.5, y, 10.5], [-13.5, y, 2.2], 3.6, k.slate); oval([-13.2, y, 1.8], [3.9, 3.8, 1.8], k.iron, 2.8); for (const ny of [-1.6, 0, 1.6]) box([-9.6, y + ny, 1.0], [0.55, 0.55, 0.75], k.ivory); }
        else if (part === 11) { line([-21.5, 0, 30.0], [-25.0, 0, 17.5], 1.05, k.slate); oval([-25.2, 0, 16.2], [1.2, 1.0, 1.9], k.espresso); }
      }
    },
    zebra: {
      box: [54, 22, 48], isBiped: false, metersPerUnit: 0.035,
      pivots: [[0,0,24.5],[11.2,0,27.0],[17.2,0,37.8],[9.6,3.9,20.8],[9.8,3.9,10.5],[9.6,-3.9,20.8],[9.8,-3.9,10.5],[-10.4,4.1,21.5],[-11.2,4.1,10.8],[-10.4,-4.1,21.5],[-11.2,-4.1,10.8],[-15.0,0,25.8]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) { oval([0, 0, 24.8], [14.8, 6.1, 6.3], (x, y, z) => (z < 20.0 ? k.ivory : zebraStripes(x, y, z, k.ivory, k.espresso)), 2.5); }
        else if (part === 1) {
          oval([14.2, 0, 32.5], [4.4, 3.4, 6.8], (x, y, z) => zebraStripes(x, y, z, k.ivory, k.espresso), 2.4);
          for (let i = 0; i < 7; i++) { const t = i / 6; box([10.4 + t * 5.8, 0, 29.5 + t * 9.5], [1.1, 0.85, 1.5], i % 2 ? k.ivory : k.espresso); }
        } else if (part === 2) {
          oval([19.0, 0, 37.8], [3.9, 3.0, 3.0], (x, y, z) => zebraStripes(x, y, z, k.ivory, k.espresso), 2.4);
          line([19.5, 0, 37.4], [23.8, 0, 34.0], 2.15, k.ivory);
          oval([24.4, 0, 33.6], [1.65, 1.85, 1.65], k.espresso);
          for (const s of [-1, 1]) { box([19.8, s * 2.8, 38.2], [0.7, 0.45, 0.7], k.espresso); line([17.0, s * 1.8, 40.0], [16.5, s * 2.7, 43.6], 0.95, k.espresso); }
        } else if (part === 3 || part === 5) { const y = part === 3 ? 3.9 : -3.9; oval([9.7, y, 15.6], [2.1, 1.9, 5.6], (x, yy, z) => zebraStripes(z, yy, x, k.ivory, k.espresso), 2.4); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 3.9 : -3.9; line([9.8, y, 10.5], [10.0, y, 2.0], 1.45, k.ivory); box([10.2, y, 1.05], [1.55, 1.35, 1.05], k.espresso); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 4.1 : -4.1; oval([-10.8, y, 16.0], [2.4, 2.0, 5.8], (x, yy, z) => zebraStripes(z, yy, x, k.ivory, k.espresso), 2.4); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 4.1 : -4.1; line([-11.2, y, 10.8], [-10.6, y, 2.0], 1.5, k.ivory); box([-10.4, y, 1.05], [1.55, 1.35, 1.05], k.espresso); }
        else if (part === 11) { line([-14.8, 0, 25.8], [-18.2, 0, 16.5], 1.1, k.ivory); oval([-18.5, 0, 14.8], [1.3, 1.1, 2.1], k.espresso); }
      }
    },
    bear: {
      box: [52, 28, 40], isBiped: false, metersPerUnit: 0.038,
      pivots: [[-1,0,19.5],[11.5,0,21.5],[16.8,0,22.8],[9.2,5.4,15.5],[9.4,5.4,7.8],[9.2,-5.4,15.5],[9.4,-5.4,7.8],[-10.5,5.6,16.0],[-10.8,5.6,8.0],[-10.5,-5.6,16.0],[-10.8,-5.6,8.0],[-16.8,0,20.5]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) { oval([-1.5, 0, 19.8], [15.5, 8.6, 8.4], (_x, _y, z) => (z < 14.2 ? k.bark : k.fawn), 2.5); oval([7.8, 0, 23.6], [6.8, 7.6, 6.5], k.timber, 2.5); }
        else if (part === 1) { oval([13.2, 0, 21.8], [4.8, 6.2, 5.8], k.fawn, 2.4); }
        else if (part === 2) {
          oval([17.8, 0, 22.8], [4.8, 4.9, 4.6], k.fawn, 2.4);
          oval([22.2, 0, 21.2], [2.9, 2.4, 2.3], k.linen, 2.4);
          oval([24.6, 0, 21.8], [1.05, 1.25, 1.0], k.espresso);
          for (const s of [-1, 1]) { box([20.2, s * 3.2, 23.6], [0.7, 0.5, 0.7], k.espresso); oval([16.2, s * 4.2, 27.2], [1.45, 1.75, 1.75], k.bark, 2.4); }
        } else if (part === 3 || part === 5) { const y = part === 3 ? 5.4 : -5.4; line([9.2, y, 16.2], [9.4, y, 7.8], 3.25, k.fawn); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 5.4 : -5.4; line([9.4, y, 7.8], [9.8, y, 2.0], 2.75, k.bark); oval([10.5, y, 1.4], [3.3, 2.9, 1.4], k.espresso, 2.6); }
        else if (part === 7 || part === 9) { const y = part === 7 ? 5.6 : -5.6; line([-10.5, y, 16.8], [-10.8, y, 8.0], 3.45, k.fawn); }
        else if (part === 8 || part === 10) { const y = part === 8 ? 5.6 : -5.6; line([-10.8, y, 8.0], [-10.2, y, 2.0], 2.85, k.bark); oval([-9.5, y, 1.4], [3.4, 2.9, 1.4], k.espresso, 2.6); }
        else if (part === 11) { oval([-17.2, 0, 20.8], [2.1, 2.0, 2.0], k.fawn, 2.4); }
      }
    },
    flamingo: {
      box: [34, 18, 46], isBiped: true, metersPerUnit: 0.036,
      pivots: [[-1,0,23.0],[4.8,0,24.5],[7.6,0,40.5],[-0.5,2.3,19.5],[-1.0,2.3,10.2],[-0.5,-2.3,19.5],[-1.0,-2.3,10.2],[-0.5,2.3,19.5],[-1.0,2.3,10.2],[-0.5,-2.3,19.5],[-1.0,-2.3,10.2],[-8.2,0,22.0]],
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-1.2, 0, 23.2], [7.8, 4.6, 4.8], k.coral, 2.4);
          for (const s of [-1, 1]) oval([-1.8, s * 3.9, 23.4], [6.4, 1.45, 3.3], (x, _y, z) => (x < -4.8 && z < 22.6 ? k.espresso : INK.rose), 2.5);
        } else if (part === 1) { line([4.8, 0, 24.2], [2.6, 0, 31.8], 1.45, k.coral); line([2.6, 0, 31.8], [7.6, 0, 40.6], 1.35, k.coral); }
        else if (part === 2) {
          oval([8.4, 0, 41.4], [2.4, 2.0, 2.1], k.coral, 2.4);
          line([10.2, 0, 41.2], [12.4, 0, 40.2], 1.05, k.ivory);
          line([12.4, 0, 40.2], [13.2, 0, 37.8], 0.9, k.espresso);
          for (const s of [-1, 1]) box([9.1, s * 1.7, 41.8], [0.45, 0.35, 0.45], k.espresso);
        } else if (part === 3 || part === 5) { const y = part === 3 ? 2.3 : -2.3; line([-0.5, y, 19.5], [-1.0, y, 10.2], 0.85, INK.coral); oval([-1.0, y, 10.2], [1.05, 0.95, 1.05], INK.rose); }
        else if (part === 4 || part === 6) { const y = part === 4 ? 2.3 : -2.3; line([-1.0, y, 10.2], [-0.4, y, 0.9], 0.72, INK.coral); box([0.6, y, 0.45], [2.1, 1.35, 0.45], INK.coral); }
        else if (part === 11) { line([-7.8, 0, 22.4], [-11.2, 0, 19.8], 1.65, INK.rose); }
      }
    }
  };
})();

export const PINE_ANIMAL_SPECIES = [
  'deer',
  'horse',
  'sheep',
  'giraffe',
  'elephant',
  'zebra',
  'bear',
  'flamingo'
];

// ============================================================================
// 3. WEBGL2 GPU ARTICULATED KINEMATICS & PALETTE SHADER INJECTION
// ============================================================================

const GPU_RIG_GLSL_COMMON = /* glsl */ `
attribute float aPart;
attribute float aSlot;
attribute vec4 iPoseA; // x=phase, y=gaitAmp, z=headYaw, w=headPitchOrGraze
attribute vec4 iPoseB; // x=hasUmbrella, y=breathePhase, z=bodyBob, w=leanPitch
attribute vec3 iCol1;  // slot 1: coat / primary fur
attribute vec3 iCol2;  // slot 2: pants / secondary fur
attribute vec3 iCol3;  // slot 3: skin / muzzle
attribute vec3 iCol4;  // slot 4: hair / mane
attribute vec3 iCol5;  // slot 5: accent / hat / satchel / umbrella
uniform vec3 uPivots[13];
uniform float uRigKind; // 0=walking human, 1=quadruped animal, 2=cyclist+bike, 3=biped bird (flamingo)

vec3 pineRotX(vec3 v, float a) {
  float c = cos(a), s = sin(a);
  return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
}
vec3 pineRotY(vec3 v, float a) {
  float c = cos(a), s = sin(a);
  return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}
vec3 pineRotZ(vec3 v, float a) {
  float c = cos(a), s = sin(a);
  return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
}

void pineEvalPart(in vec3 pos, in vec3 nrm, out vec3 outPos, out vec3 outNrm) {
  int p = int(aPart + 0.5);
  float phase = iPoseA.x;
  float amp = iPoseA.y;
  float headYaw = iPoseA.z;
  float headPitch = iPoseA.w;
  float hasUmb = iPoseB.x;
  float breathe = sin(iPoseB.y) * 0.022;
  float bob = iPoseB.z;
  float lean = iPoseB.w;

  outPos = pos;
  outNrm = nrm;

  if (uRigKind < 0.5) {
    // 0: Walking / Standing 3D Pixel Human
    if (p == 11) {
      if (hasUmb < 0.5) {
        outPos = vec3(0.0);
        return;
      }
      vec3 pv = uPivots[11];
      outPos = pv + pineRotX(pos - pv, -0.06 + breathe * 0.5) + vec3(0.0, bob, 0.0);
      return;
    }
    float swing = sin(phase) * amp;
    float twist = -swing * 0.14;
    if (p == 0) {
      outPos = pos + vec3(0.0, bob, 0.0);
    } else if (p == 1) {
      vec3 pv = uPivots[1];
      vec3 d = pineRotY(pineRotX(pos - pv, lean + breathe), twist);
      outPos = pv + d + vec3(0.0, bob, 0.0);
      outNrm = pineRotY(pineRotX(nrm, lean + breathe), twist);
    } else if (p == 2) {
      vec3 pvT = uPivots[1];
      vec3 pvH = uPivots[2];
      vec3 localH = pineRotY(pineRotX(pos - pvH, headPitch), headYaw);
      vec3 neckFromWaist = pineRotY(pineRotX(pvH - pvT, lean + breathe), twist * 0.4);
      outPos = pvT + neckFromWaist + localH + vec3(0.0, bob, 0.0);
      outNrm = pineRotY(pineRotX(nrm, headPitch), headYaw);
    } else if (p == 3 || p == 4) {
      // Left Arm (counter-swings against left leg: +swing -> backward/forward opposition)
      float shPitch = swing * 0.72;
      float elBend = max(0.08, -swing * 0.55 + abs(swing) * 0.22);
      vec3 pvS = uPivots[3];
      vec3 pvE = uPivots[4];
      if (p == 3) {
        outPos = pvS + pineRotX(pos - pvS, shPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, shPitch);
      } else {
        vec3 low = pineRotX(pos - pvE, -elBend) + (pvE - pvS);
        outPos = pvS + pineRotX(low, shPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, shPitch - elBend);
      }
    } else if (p == 5 || p == 6) {
      // Right Arm (either counter-swinging, or raised steady to hold rain umbrella!)
      float shPitch = hasUmb > 0.5 ? -0.52 : -swing * 0.72;
      float elBend = hasUmb > 0.5 ? 0.92 : max(0.08, swing * 0.55 + abs(swing) * 0.22);
      vec3 pvS = uPivots[5];
      vec3 pvE = uPivots[6];
      if (p == 5) {
        outPos = pvS + pineRotX(pos - pvS, shPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, shPitch);
      } else {
        vec3 low = pineRotX(pos - pvE, -elBend) + (pvE - pvS);
        outPos = pvS + pineRotX(low, shPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, shPitch - elBend);
      }
    } else if (p == 7 || p == 8) {
      // Left Leg: negative pitch swings thigh FORWARD (+Z); positive kneeBend folds shin BACKWARD (-Z)
      float hipPitch = -swing * 0.78;
      float kneeBend = max(0.0, cos(phase) * amp * 0.85 + max(0.0, -swing) * 0.35);
      vec3 pvH = uPivots[7];
      vec3 pvK = uPivots[8];
      if (p == 7) {
        outPos = pvH + pineRotX(pos - pvH, hipPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, hipPitch);
      } else {
        vec3 low = pineRotX(pos - pvK, kneeBend) + (pvK - pvH);
        outPos = pvH + pineRotX(low, hipPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, hipPitch + kneeBend);
      }
    } else if (p == 9 || p == 10) {
      // Right Leg (opposite phase +PI)
      float hipPitch = swing * 0.78;
      float kneeBend = max(0.0, -cos(phase) * amp * 0.85 + max(0.0, swing) * 0.35);
      vec3 pvH = uPivots[9];
      vec3 pvK = uPivots[10];
      if (p == 9) {
        outPos = pvH + pineRotX(pos - pvH, hipPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, hipPitch);
      } else {
        vec3 low = pineRotX(pos - pvK, kneeBend) + (pvK - pvH);
        outPos = pvH + pineRotX(low, hipPitch) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, hipPitch + kneeBend);
      }
    }
  } else if (uRigKind > 1.5 && uRigKind < 2.5) {
    // 2: City Cyclist + Spinning Spoked Bicycle Wheels + Circular Pedaling Legs
    if (p == 11 || p == 12) {
      vec3 axle = uPivots[p];
      float spin = phase * 1.65;
      outPos = axle + pineRotX(pos - axle, spin);
      outNrm = pineRotX(nrm, spin);
      return;
    }
    if (p == 1) {
      vec3 pv = uPivots[1];
      outPos = pv + pineRotX(pos - pv, breathe * 0.8);
      outNrm = pineRotX(nrm, breathe * 0.8);
    } else if (p == 2) {
      vec3 pvH = uPivots[2];
      outPos = pvH + pineRotY(pineRotX(pos - pvH, headPitch), headYaw * 0.65);
      outNrm = pineRotY(pineRotX(nrm, headPitch), headYaw * 0.65);
    } else if (p == 7 || p == 8) {
      float crank = phase * 1.35;
      float hipP = -0.28 - sin(crank) * 0.42 * amp;
      float kneeP = 0.46 + cos(crank) * 0.36 * amp;
      vec3 pvH = uPivots[7], pvK = uPivots[8];
      if (p == 7) { outPos = pvH + pineRotX(pos - pvH, hipP); outNrm = pineRotX(nrm, hipP); }
      else { vec3 low = pineRotX(pos - pvK, kneeP) + (pvK - pvH); outPos = pvH + pineRotX(low, hipP); outNrm = pineRotX(nrm, hipP + kneeP); }
    } else if (p == 9 || p == 10) {
      float crank = phase * 1.35 + 3.14159265;
      float hipP = -0.28 - sin(crank) * 0.42 * amp;
      float kneeP = 0.46 + cos(crank) * 0.36 * amp;
      vec3 pvH = uPivots[9], pvK = uPivots[10];
      if (p == 9) { outPos = pvH + pineRotX(pos - pvH, hipP); outNrm = pineRotX(nrm, hipP); }
      else { vec3 low = pineRotX(pos - pvK, kneeP) + (pvK - pvH); outPos = pvH + pineRotX(low, hipP); outNrm = pineRotX(nrm, hipP + kneeP); }
    }
  } else {
    // 1 = Quadruped Wildlife, 3 = Biped Flamingo
    float grazePitch = headPitch; // 0..0.72 rad forward/downward grazing dip!
    if (p == 0) {
      outPos = pos + vec3(0.0, bob, 0.0);
    } else if (p == 1) {
      vec3 pvN = uPivots[1];
      outPos = pvN + pineRotY(pineRotX(pos - pvN, grazePitch + breathe), headYaw * 0.45) + vec3(0.0, bob, 0.0);
      outNrm = pineRotY(pineRotX(nrm, grazePitch + breathe), headYaw * 0.45);
    } else if (p == 2) {
      vec3 pvN = uPivots[1];
      vec3 pvH = uPivots[2];
      vec3 localH = pineRotY(pineRotX(pos - pvH, grazePitch * 0.38), headYaw * 0.65);
      vec3 neckDelta = pineRotY(pineRotX(pvH - pvN, grazePitch + breathe), headYaw * 0.45);
      outPos = pvN + neckDelta + localH + vec3(0.0, bob, 0.0);
      outNrm = pineRotY(pineRotX(nrm, grazePitch * 1.38 + breathe), headYaw);
    } else if (p == 11) {
      vec3 pvT = uPivots[11];
      float wag = sin(iPoseB.y * 2.3 + phase * 0.5) * 0.28;
      outPos = pvT + pineRotY(pineRotX(pos - pvT, 0.08 + abs(wag) * 0.2), wag) + vec3(0.0, bob, 0.0);
      outNrm = pineRotY(nrm, wag);
    } else if (p >= 3 && p <= 10) {
      int legIdx = (p - 3) / 2; // 0=FL, 1=FR, 2=HL, 3=HR
      bool isLower = (p - 3 - legIdx * 2) == 1;
      float offset = legIdx == 0 ? 0.0 : (legIdx == 1 ? 3.14159 : (legIdx == 2 ? 1.5708 : 4.71239));
      float ph = phase + offset;
      float s = sin(ph) * amp;
      float upP = -s * 0.58;
      float loP = max(0.0, cos(ph) * amp * 0.62);
      int upId = 3 + legIdx * 2;
      vec3 pvU = uPivots[upId];
      vec3 pvL = uPivots[upId + 1];
      if (!isLower) {
        outPos = pvU + pineRotX(pos - pvU, upP) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, upP);
      } else {
        vec3 low = pineRotX(pos - pvL, loP) + (pvL - pvU);
        outPos = pvU + pineRotX(low, upP) + vec3(0.0, bob, 0.0);
        outNrm = pineRotX(nrm, upP + loP);
      }
    }
  }
}

vec3 pineResolvePalette(vec3 shade) {
  if (aSlot < 0.5) return shade;
  vec3 tint = aSlot < 1.5 ? iCol1
            : aSlot < 2.5 ? iCol2
            : aSlot < 3.5 ? iCol3
            : aSlot < 4.5 ? iCol4
            : iCol5;
  return clamp(tint * shade, 0.0, 1.0);
}
vec4 pineResolvePalette(vec4 shade) {
  return vec4(pineResolvePalette(shade.rgb), shade.a);
}
`;

function createArticulatedMaterialPair(THREE, pivots, rigKind) {
  const uniforms = {
    uPivots: { value: pivots },
    uRigKind: { value: rigKind }
  };

  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.customProgramCacheKey = () => 'pine-gpu-crowd-lambert-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPivots = uniforms.uPivots;
    shader.uniforms.uRigKind = uniforms.uRigKind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GPU_RIG_GLSL_COMMON}`)
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
#if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
  vColor = pineResolvePalette( vColor );
#endif`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vec3 _pinePosTmp;
vec3 _pineNrmTmp;
pineEvalPart( vec3( position ), objectNormal, _pinePosTmp, _pineNrmTmp );
objectNormal = _pineNrmTmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
transformed = _pinePosTmp;`
      );
  };

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking
  });
  depthMaterial.customProgramCacheKey = () => 'pine-gpu-crowd-depth-v1';
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uPivots = uniforms.uPivots;
    shader.uniforms.uRigKind = uniforms.uRigKind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GPU_RIG_GLSL_COMMON}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 _pineDepthPos;
vec3 _pineDepthNrm;
pineEvalPart( transformed, vec3( 0.0, 1.0, 0.0 ), _pineDepthPos, _pineDepthNrm );
transformed = _pineDepthPos;`
      );
  };

  return { material, depthMaterial };
}

function createBatchBucket(THREE, compiled, rigKind, capacity) {
  const { material, depthMaterial } = createArticulatedMaterialPair(THREE, compiled.pivots, rigKind);
  const geo = compiled.geometry;

  const poseA = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const poseB = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const col1 = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  const col2 = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  const col3 = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  const col4 = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  const col5 = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);

  for (const attr of [poseA, poseB, col1, col2, col3, col4, col5]) {
    attr.setUsage(THREE.DynamicDrawUsage);
  }
  geo.setAttribute('iPoseA', poseA);
  geo.setAttribute('iPoseB', poseB);
  geo.setAttribute('iCol1', col1);
  geo.setAttribute('iCol2', col2);
  geo.setAttribute('iCol3', col3);
  geo.setAttribute('iCol4', col4);
  geo.setAttribute('iCol5', col5);

  const mesh = new THREE.InstancedMesh(geo, material, capacity);
  mesh.customDepthMaterial = depthMaterial;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;

  return {
    mesh,
    geometry: geo,
    material,
    depthMaterial,
    capacity,
    count: 0,
    triangleCount: compiled.triangleCount,
    poseA,
    poseB,
    col1,
    col2,
    col3,
    col4,
    col5
  };
}

export function createPineGpuCrowd(
  THREE,
  {
    maxHumansPerArchetype = 36,
    maxAnimalsPerSpecies = 28,
    castShadow = true,
    eagerCompile = false,
    maxCompilesPerFrame = 1
  } = {}
) {
  const group = new THREE.Group();
  group.name = 'PineGpuNearFieldCrowd';

  const humanBuckets = new Map();
  const animalBuckets = new Map();
  const rgbScratch = [1, 1, 1];
  let compilesThisFrame = 0;
  let disposed = false;

  function ensureHumanBucket(archId) {
    const key = PINE_HUMAN_ARCHETYPES.includes(archId) ? archId : 'trench_commuter';
    let bucket = humanBuckets.get(key);
    if (bucket) return bucket;
    if (!eagerCompile && compilesThisFrame >= maxCompilesPerFrame) {
      // Fallback to an already-compiled walking archetype on this frame so frame time stays <16ms; compiles next frame!
      for (const [k, existing] of humanBuckets) {
        if ((key === 'city_cyclist') === (k === 'city_cyclist')) return existing;
      }
    }
    compilesThisFrame++;
    const spec = key === 'city_cyclist' ? makeCyclistHumanSpec() : makeWalkingHumanSpec(key, key);
    const compiled = buildGeometryFromParts(THREE, spec);
    bucket = createBatchBucket(THREE, compiled, spec.rigKind, maxHumansPerArchetype);
    bucket.mesh.castShadow = castShadow;
    bucket.mesh.name = 'pine-human/' + key;
    group.add(bucket.mesh);
    humanBuckets.set(key, bucket);
    return bucket;
  }

  function ensureAnimalBucket(spId) {
    const key = PINE_ANIMAL_SPECIES.includes(spId) ? spId : 'deer';
    let bucket = animalBuckets.get(key);
    if (bucket) return bucket;
    if (!eagerCompile && compilesThisFrame >= maxCompilesPerFrame && animalBuckets.size > 0) {
      return null;
    }
    compilesThisFrame++;
    const spec = buildAnimalGpuSpec(key);
    const compiled = buildGeometryFromParts(THREE, spec);
    bucket = createBatchBucket(THREE, compiled, spec.rigKind, maxAnimalsPerSpecies);
    bucket.mesh.castShadow = castShadow;
    bucket.mesh.name = 'pine-animal/' + key;
    group.add(bucket.mesh);
    animalBuckets.set(key, bucket);
    return bucket;
  }

  if (eagerCompile) {
    for (const archId of PINE_HUMAN_ARCHETYPES) ensureHumanBucket(archId);
    for (const spId of PINE_ANIMAL_SPECIES) ensureAnimalBucket(spId);
  }

  function beginFrame() {
    if (disposed) return;
    compilesThisFrame = 0;
    for (const b of humanBuckets.values()) b.count = 0;
    for (const b of animalBuckets.values()) b.count = 0;
  }

  function writeTransform(mesh, idx, x, y, z, yaw, scale) {
    const arr = mesh.instanceMatrix.array;
    const o = idx * 16;
    const c = Math.cos(yaw) * scale;
    const s = Math.sin(yaw) * scale;
    arr[o] = c;      arr[o + 1] = 0;     arr[o + 2] = -s;    arr[o + 3] = 0;
    arr[o + 4] = 0;  arr[o + 5] = scale; arr[o + 6] = 0;     arr[o + 7] = 0;
    arr[o + 8] = s;  arr[o + 9] = 0;     arr[o + 10] = c;    arr[o + 11] = 0;
    arr[o + 12] = x; arr[o + 13] = y;    arr[o + 14] = z;    arr[o + 15] = 1;
  }

  function writeSlotColor(attr, idx, hex) {
    parseHexLinear(hex, rgbScratch);
    const arr = attr.array;
    const o = idx * 3;
    arr[o] = rgbScratch[0];
    arr[o + 1] = rgbScratch[1];
    arr[o + 2] = rgbScratch[2];
  }

  function pushHuman({
    archetype = 'trench_commuter',
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    scale = 1,
    phase = 0,
    strideAmp = 0.65,
    headYaw = 0,
    headPitch = 0,
    hasUmbrella = false,
    breathePhase = 0,
    bob = 0,
    lean = 0,
    coatHex = '#4a6b82',
    pantsHex = '#36414f',
    skinHex = '#e2a67d',
    hairHex = '#3b2e2a',
    accentHex = '#c86d51'
  }) {
    if (disposed) return false;
    const b = ensureHumanBucket(archetype);
    if (!b || b.count >= b.capacity) return false;
    const i = b.count++;
    writeTransform(b.mesh, i, x, y, z, yaw, scale);
    const pa = b.poseA.array, pb = b.poseB.array, o4 = i * 4;
    pa[o4] = phase;
    pa[o4 + 1] = strideAmp;
    pa[o4 + 2] = headYaw;
    pa[o4 + 3] = headPitch;
    pb[o4] = hasUmbrella ? 1 : 0;
    pb[o4 + 1] = breathePhase;
    pb[o4 + 2] = bob;
    pb[o4 + 3] = lean;
    writeSlotColor(b.col1, i, coatHex);
    writeSlotColor(b.col2, i, pantsHex);
    writeSlotColor(b.col3, i, skinHex);
    writeSlotColor(b.col4, i, hairHex);
    writeSlotColor(b.col5, i, accentHex);
    return true;
  }

  function pushAnimal({
    species = 'deer',
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    scale = 1,
    phase = 0,
    gaitAmp = 0.55,
    headYaw = 0,
    grazePitch = 0,
    breathePhase = 0,
    bob = 0,
    coatHex = '#c98349',
    subHex = '#f3dfb2',
    hairHex = '#2e2420',
    accentHex = '#c56c79'
  }) {
    if (disposed) return false;
    const b = ensureAnimalBucket(species);
    if (!b || b.count >= b.capacity) return false;
    const i = b.count++;
    writeTransform(b.mesh, i, x, y, z, yaw, scale);
    const pa = b.poseA.array, pb = b.poseB.array, o4 = i * 4;
    pa[o4] = phase;
    pa[o4 + 1] = gaitAmp;
    pa[o4 + 2] = headYaw;
    pa[o4 + 3] = grazePitch;
    pb[o4] = 0;
    pb[o4 + 1] = breathePhase;
    pb[o4 + 2] = bob;
    pb[o4 + 3] = 0;
    writeSlotColor(b.col1, i, coatHex);
    writeSlotColor(b.col2, i, subHex);
    writeSlotColor(b.col3, i, subHex);
    writeSlotColor(b.col4, i, hairHex);
    writeSlotColor(b.col5, i, accentHex);
    return true;
  }

  function markAttrDirty(attr, elemCount) {
    if (typeof attr.clearUpdateRanges === 'function') {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, elemCount);
    } else if (attr.updateRange) {
      attr.updateRange.offset = 0;
      attr.updateRange.count = elemCount;
    }
    attr.needsUpdate = true;
  }

  function flushBucket(b) {
    b.mesh.count = b.count;
    b.mesh.visible = b.count > 0;
    if (b.count === 0) return 0;
    markAttrDirty(b.mesh.instanceMatrix, b.count * 16);
    for (const [attr, stride] of [
      [b.poseA, 4],
      [b.poseB, 4],
      [b.col1, 3],
      [b.col2, 3],
      [b.col3, 3],
      [b.col4, 3],
      [b.col5, 3]
    ]) {
      markAttrDirty(attr, b.count * stride);
    }
    return b.count;
  }

  function endFrame() {
    if (disposed) return { humans: 0, animals: 0, activeBatches: 0 };
    let humans = 0, animals = 0, activeBatches = 0;
    for (const b of humanBuckets.values()) {
      const n = flushBucket(b);
      if (n > 0) {
        humans += n;
        activeBatches++;
      }
    }
    for (const b of animalBuckets.values()) {
      const n = flushBucket(b);
      if (n > 0) {
        animals += n;
        activeBatches++;
      }
    }
    return { humans, animals, activeBatches };
  }

  function getStats() {
    let humanTrisPerArch = 0, animalTrisPerSp = 0;
    for (const b of humanBuckets.values()) humanTrisPerArch += b.triangleCount;
    for (const b of animalBuckets.values()) animalTrisPerSp += b.triangleCount;
    return {
      humanArchetypes: humanBuckets.size,
      animalSpecies: animalBuckets.size,
      totalTemplateTriangles: humanTrisPerArch + animalTrisPerSp
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const b of [...humanBuckets.values(), ...animalBuckets.values()]) {
      b.geometry.dispose();
      b.material.dispose();
      b.depthMaterial.dispose();
      b.mesh.dispose?.();
    }
    humanBuckets.clear();
    animalBuckets.clear();
    group.clear();
  }

  return {
    group,
    beginFrame,
    pushHuman,
    pushAnimal,
    endFrame,
    getStats,
    dispose
  };
}
