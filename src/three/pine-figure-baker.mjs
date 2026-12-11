// Offline & runtime-compatible PLSF v1 baker/decoder for genuine pixel-layer-studio "figure" detail mode.
// Encodes real motion.figureLayers() (high-density body + ultra-fine sculpted face/head/hair) and
// figure-density sculpted PineAnimals with per-voxel anatomical part IDs (0..11) for WebGL2 GPU skinning.

const MAGIC = 0x46534c50; // 'PLSF' little-endian
const VERSION = 1;
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

export const DEFAULT_FIGURE_HUMANS = [
  { id: 'tea_host', preset: 'look_tea_host', role: 'east_asian' },
  { id: 'woodblock_printer', preset: 'look_woodblock_printer', role: 'east_asian' },
  { id: 'trench_walker', preset: 'look_style_walker', role: 'commuter' },
  { id: 'knit_reader', preset: 'look_style_reader', role: 'casual' },
  { id: 'barista_apron', preset: 'look_barista', role: 'casual' },
  { id: 'teacher_vest', preset: 'look_teacher', role: 'commuter' },
  { id: 'trail_hiker', preset: 'look_workshop_hiker', role: 'outdoor' },
  { id: 'denim_painter', preset: 'look_painter', role: 'casual' },
  { id: 'night_conductor', preset: 'look_night_conductor', role: 'uniform' },
  { id: 'reading_grandma', preset: 'look_reading_grandma', role: 'elder' },
  { id: 'school_fern', preset: 'look_fern', role: 'child' },
  { id: 'rain_pupil', preset: 'look_rain_pupil', role: 'child' },
  { id: 'city_cyclist', preset: 'look_veloclub_courier', role: 'cyclist', bicycle: true }
];

export const DEFAULT_FIGURE_ANIMALS = [
  { id: 'deer', density: 2.0 },
  { id: 'horse', density: 2.0 },
  { id: 'sheep', density: 2.2 },
  { id: 'giraffe', density: 1.75 },
  { id: 'elephant', density: 1.75 },
  { id: 'zebra', density: 2.0 },
  { id: 'bear', density: 2.0 },
  { id: 'flamingo', density: 2.2 }
];

/**
 * Part-preserving greedy surface rectangle extraction for a single slice band.
 * Coplanar exposed voxel faces are merged ONLY when (rgb, outwardDir, partId) match.
 */
export function extractPartQuads(model, dims, paletteMap, paletteRgb, defaultPart = 0) {
  const { colors, parts, bounds } = model;
  const stride = [1, dims[0], dims[0] * dims[1]];
  const axisDirPart = [];
  const planeArr = [];
  const uArr = [];
  const vArr = [];
  const wArr = [];
  const hArr = [];
  const colorArr = [];

  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const cols = bounds[u + 3] - bounds[u];
    const rows = bounds[v + 3] - bounds[v];
    if (cols <= 0 || rows <= 0) continue;
    const mask = new Int32Array(cols * rows);
    for (let plane = bounds[axis]; plane <= bounds[axis + 3]; plane++) {
      const hasBefore = plane > bounds[axis];
      const hasAfter = plane < bounds[axis + 3];
      const origin = plane * stride[axis] + bounds[u] * stride[u] + bounds[v] * stride[v];
      let count = 0;
      for (let row = 0; row < rows; row++) {
        let cell = origin + row * stride[v];
        for (let col = 0; col < cols; col++, cell += stride[u]) {
          const before = hasBefore ? colors[cell - stride[axis]] : 0;
          const after = hasAfter ? colors[cell] : 0;
          let key = 0;
          if (Boolean(before) !== Boolean(after)) {
            const srcIndex = before ? cell - stride[axis] : cell;
            const col32 = before || after;
            const r = littleEndian ? col32 & 255 : (col32 >>> 24) & 255;
            const g = littleEndian ? (col32 >>> 8) & 255 : (col32 >>> 16) & 255;
            const b = littleEndian ? (col32 >>> 16) & 255 : (col32 >>> 8) & 255;
            const rgb24 = (r << 16) | (g << 8) | b;
            let ci = paletteMap.get(rgb24);
            if (ci === undefined) {
              ci = paletteRgb.length / 3;
              paletteMap.set(rgb24, ci);
              paletteRgb.push(r, g, b);
            }
            const partId = parts ? parts[srcIndex] & 15 : defaultPart & 15;
            // Pack (ci + 1) in bits 0..19, partId in bits 20..23; sign encodes outward direction.
            key = (ci + 1) | (partId << 20);
            if (after) key = -key;
            count++;
          }
          mask[row * cols + col] = key;
        }
      }
      if (!count) continue;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; ) {
          const at = row * cols + col;
          const key = mask[at];
          if (!key) {
            col++;
            continue;
          }
          let width = 1;
          let height = 1;
          while (col + width < cols && mask[at + width] === key) width++;
          while (row + height < rows) {
            const next = at + height * cols;
            let match = 0;
            while (match < width && mask[next + match] === key) match++;
            if (match !== width) break;
            height++;
          }
          const front = key > 0 ? 1 : 0;
          const absKey = Math.abs(key);
          const ci = (absKey & 0xfffff) - 1;
          const partId = (absKey >>> 20) & 15;
          axisDirPart.push((axis & 3) | (front << 2) | (partId << 4));
          planeArr.push(plane);
          uArr.push(bounds[u] + col);
          vArr.push(bounds[v] + row);
          wArr.push(width);
          hArr.push(height);
          colorArr.push(ci);
          for (let r = 0; r < height; r++) {
            const start = at + r * cols;
            mask.fill(0, start, start + width);
          }
          col += width;
        }
      }
    }
  }

  return {
    quadCount: axisDirPart.length,
    axisDirPart,
    plane: planeArr,
    u: uArr,
    v: vArr,
    w: wArr,
    h: hArr,
    color: colorArr
  };
}

function buildCyclistPose(motion, rig) {
  // Position rider naturally on PineWorld's 1.28-scaled city bicycle (saddle ~[-2.56, 0, 23.04], bar ~[11.52, +-6.4, 26.2]).
  const s = rig.height / 50;
  return motion.rig.pose(rig, {
    hipOffset: [-2.4 * s, 0, 1.3 * s],
    pitch: 0.24,
    headPitch: -0.2,
    hands: [
      [11.0 * s, -6.1 * s, 26.0 * s],
      [11.0 * s, 6.1 * s, 26.0 * s]
    ],
    feet: [
      [1.8 * s, -3.7 * s, 9.5 * s],
      [-0.8 * s, 3.7 * s, 12.2 * s]
    ]
  });
}

function extractHumanPivots(actor, pose) {
  const rig = actor.rig;
  const rArm = pose.arms.find((a) => a.side === -1) || pose.arms[0];
  const lArm = pose.arms.find((a) => a.side === 1) || pose.arms[1];
  const rLeg = pose.legs[0];
  const lLeg = pose.legs[1];
  const pelvis = [rig.pelvis[0], 0, (rLeg.hip[2] + lLeg.hip[2]) * 0.5];
  const torsoMid = [
    (pelvis[0] + rig.shoulder[0]) * 0.5,
    0,
    (pelvis[2] + (rArm.shoulder[2] + lArm.shoulder[2]) * 0.5) * 0.5
  ];
  const neck = [
    pose.head[3] !== undefined ? pose.head[3] : rig.neck[0],
    0,
    pose.head[11] !== undefined ? pose.head[11] : rig.neck[2]
  ];
  // Compute world-space neck point from pose.torso & rig.neck
  const neckWorld = [
    pose.torso[0] * rig.neck[0] + pose.torso[1] * rig.neck[1] + pose.torso[2] * rig.neck[2] + pose.torso[3],
    pose.torso[4] * rig.neck[0] + pose.torso[5] * rig.neck[1] + pose.torso[6] * rig.neck[2] + pose.torso[7],
    pose.torso[8] * rig.neck[0] + pose.torso[9] * rig.neck[1] + pose.torso[10] * rig.neck[2] + pose.torso[11]
  ];
  return [
    pelvis,          // 0 pelvis/skirt
    torsoMid,        // 1 torso/chest
    neckWorld || neck, // 2 neck/head
    lArm.shoulder,   // 3 L upper arm
    lArm.elbow,      // 4 L forearm + hand
    rArm.shoulder,   // 5 R upper arm
    rArm.elbow,      // 6 R forearm + hand
    lLeg.hip,        // 7 L thigh
    lLeg.knee,       // 8 L shin + shoe
    rLeg.hip,        // 9 R thigh
    rLeg.knee,       // 10 R shin + shoe
    [0, 0, 0]        // 11 stationary prop (e.g. bicycle frame)
  ];
}

/**
 * Bake a genuine pixel-layer-studio "figure" mode character (lower body + ultra-fine sculpted face/head).
 */
export function bakeFigureCharacter(ctx, { id, preset, bicycle = false }) {
  const { PineMotion: motion, PineWorld: world } = ctx;
  const actor = motion.characters.get(preset);
  if (!actor) throw new Error(`Unknown pixel-layer-studio preset: ${preset}`);

  const pose = bicycle ? buildCyclistPose(motion, actor.rig) : motion.rig.pose(actor.rig, {});
  const baseModel = actor.body.makePose(pose, { trackParts: true });
  const layers = motion.figureLayers(actor, pose, baseModel, { trackParts: true });
  if (!layers || layers.length < 2) throw new Error(`figureLayers failed for ${preset}`);

  const paletteMap = new Map();
  const paletteRgb = [];
  const bakedLayers = [];

  for (const band of layers) {
    const q = extractPartQuads(band.model, [band.body.nx, band.body.ny, band.body.nz], paletteMap, paletteRgb, 1);
    bakedLayers.push({
      nx: band.body.nx,
      ny: band.body.ny,
      nz: band.body.nz,
      density: band.body.density,
      ox: band.x || 0,
      oy: band.y || 0,
      oz: band.z || 0,
      ...q
    });
  }

  if (bicycle) {
    const bike = world.geometry('bicycle', 'figure');
    const qBike = extractPartQuads(bike.model, [bike.body.nx, bike.body.ny, bike.body.nz], paletteMap, paletteRgb, 11);
    bakedLayers.push({
      nx: bike.body.nx,
      ny: bike.body.ny,
      nz: bike.body.nz,
      density: bike.body.density,
      ox: 0,
      oy: 0,
      oz: 0,
      ...qBike
    });
  }

  const metersPerUnit = (motion.rig.centimetersPerUnit ?? 3.4) / 100;
  return {
    id,
    kind: 0, // human
    flags: bicycle ? 2 : 0, // bit 1 = isCyclist
    metersPerUnit,
    rigHeight: actor.rig.height,
    pivots: extractHumanPivots(actor, pose),
    paletteRgb,
    layers: bakedLayers
  };
}

/**
 * Bake a figure-detail articulated PineAnimal (parts 0..11) at high voxel density.
 */
export function bakeFigureAnimal(ctx, { id, density = 2.0 }) {
  const { PineAnimals: animals, PineWorld: world, createSliceActor, studioProps, activityMotion } = ctx;
  const spec = animals.SPECIES[id];
  if (!spec) throw new Error(`Unknown PineAnimals species: ${id}`);

  // Clamp density so every grid dimension stays <= 250 (fits compactly in 1-byte PLSF coordinates).
  const maxDim = Math.max(...spec.box);
  const clampedDensity = Math.min(density, Math.floor((248 / maxDim) * 4) / 4);
  const body = createSliceActor({ materials: {}, paint() {} }, clampedDensity, studioProps, spec.box);
  const prop = activityMotion.prop(id, [0, 0, 0], 1);
  const model = body.makePose({ arms: [], props: [prop] }, { trackParts: true });

  const paletteMap = new Map();
  const paletteRgb = [];
  const q = extractPartQuads(model, [body.nx, body.ny, body.nz], paletteMap, paletteRgb, 0);
  const def = world.items.get(id);
  const effDensity = def?.scale && def.scale !== 1 ? body.density / def.scale : body.density;

  return {
    id,
    kind: 1, // animal
    flags: spec.isBiped ? 1 : 0, // bit 0 = isBiped
    metersPerUnit: spec.metersPerUnit,
    rigHeight: spec.box[2],
    pivots: spec.pivots,
    paletteRgb,
    layers: [
      {
        nx: body.nx,
        ny: body.ny,
        nz: body.nz,
        density: effDensity,
        ox: 0,
        oy: 0,
        oz: 0,
        ...q
      }
    ]
  };
}

/**
 * Bake a high-resolution figure-mode hollow rain umbrella prop (positioned above adult head, held by right hand).
 * Canopy uses pure white/light-grey shading ramps so per-instance vertex tint gives vivid custom umbrella colors!
 */
export function bakeFigureUmbrella(ctx) {
  const { createSliceActor } = ctx;
  const materials = {
    canopyHi: 'ffffff',
    canopyMid: 'e8ecf0',
    canopyShade: 'c9d0d8',
    ribDark: '525b64',
    shaft: '7f8a94',
    handle: '4e3528',
    tip: '3e464e'
  };
  const art = {
    materials,
    paint(_pose, b, k) {
      b.frame(null);
      b.part?.(0);
      // Hollow arched 8-rib rain canopy cleanly above head (z = 54.6..60.4) — open underneath!
      const hx = 4.6;
      const hy = -5.6;
      b.stamp(hx - 15.8, hx + 15.8, hy - 15.8, hy + 15.8, 53.5, 61.8, (x, y, z) => {
        const dx = x - hx;
        const dy = y - hy;
        const r = Math.hypot(dx, dy);
        if (r > 15.2) return 0;
        const rn = r / 15.2;
        const domeZ = 59.8 - 4.7 * rn * rn;
        const dz = z - domeZ;
        if (dz < -0.52 || dz > 0.68) return 0;
        const angle = Math.atan2(dy, dx);
        const rib = Math.abs(Math.sin(angle * 4));
        if (rn > 0.94 && dz < 0.25) return k.canopyShade;
        if (rib < 0.085 && rn > 0.08) return k.ribDark;
        return rn < 0.42 ? k.canopyHi : rn < 0.78 ? k.canopyMid : k.canopyShade;
      });
      // Finial ferrule tip
      b.link([hx, hy, 59.7], [hx, hy, 61.5], 0.55, 0.32, 1, () => k.tip);
      // Slim metallic shaft straight down to right hand height
      b.link([hx, hy, 35.8], [hx, hy, 59.7], 0.44, 0.44, 1, () => k.shaft);
      // Curved wooden J-handle
      b.link([hx, hy, 33.4], [hx, hy, 36.2], 0.72, 0.65, 1, () => k.handle);
      b.link([hx, hy, 33.4], [hx - 1.8, hy, 32.8], 0.66, 0.62, 1, () => k.handle);
      b.link([hx - 1.8, hy, 32.8], [hx - 2.3, hy, 34.4], 0.62, 0.54, 1, () => k.handle);
    }
  };
  const body = createSliceActor(art, 2.2, null, [44, 44, 66]);
  const model = body.makePose({ arms: [], props: [] }, { trackParts: true });
  const paletteMap = new Map();
  const paletteRgb = [];
  const q = extractPartQuads(model, [body.nx, body.ny, body.nz], paletteMap, paletteRgb, 0);
  return {
    id: 'umbrella',
    kind: 2, // prop
    flags: 0,
    metersPerUnit: 0.034,
    rigHeight: 62,
    pivots: Array.from({ length: 12 }, () => [0, 0, 0]),
    paletteRgb,
    layers: [
      {
        nx: body.nx,
        ny: body.ny,
        nz: body.nz,
        density: body.density,
        ox: 0,
        oy: 0,
        oz: 0,
        ...q
      }
    ]
  };
}

/**
 * Encode an array of baked PLSF mesh entries into a compact uncompressed binary buffer (gzip-friendly SoA layout).
 */
export function encodePlsfPack(entries) {
  const chunks = [];
  let totalBytes = 0;
  const push = (u8) => {
    chunks.push(u8);
    totalBytes += u8.byteLength;
  };
  const pushHeader = (byteLen, writer) => {
    const buf = new ArrayBuffer(byteLen);
    writer(new DataView(buf), new Uint8Array(buf));
    push(new Uint8Array(buf));
  };

  pushHeader(8, (dv) => {
    dv.setUint32(0, MAGIC, true);
    dv.setUint16(4, VERSION, true);
    dv.setUint16(6, entries.length, true);
  });

  for (const e of entries) {
    const idBytes = new TextEncoder().encode(e.id);
    const palCount = e.paletteRgb.length / 3;
    const widePal = palCount > 256 ? 1 : 0;
    const headerLen = 2 + idBytes.length + 2 + 8 + 12 * 12 + 2 + e.paletteRgb.length + 1;
    pushHeader(headerLen, (dv, u8) => {
      let o = 0;
      dv.setUint16(o, idBytes.length, true);
      o += 2;
      u8.set(idBytes, o);
      o += idBytes.length;
      u8[o++] = e.kind & 255;
      u8[o++] = (e.flags & 127) | (widePal << 7);
      dv.setFloat32(o, e.metersPerUnit, true);
      o += 4;
      dv.setFloat32(o, e.rigHeight, true);
      o += 4;
      for (let p = 0; p < 12; p++) {
        const pv = e.pivots[p] || [0, 0, 0];
        dv.setFloat32(o, pv[0], true);
        dv.setFloat32(o + 4, pv[1], true);
        dv.setFloat32(o + 8, pv[2], true);
        o += 12;
      }
      dv.setUint16(o, palCount, true);
      o += 2;
      for (let i = 0; i < e.paletteRgb.length; i++) u8[o++] = e.paletteRgb[i];
      u8[o++] = e.layers.length;
    });

    for (const layer of e.layers) {
      const q = layer.quadCount;
      const wideDim = Math.max(layer.nx, layer.ny, layer.nz) > 255 ? 1 : 0;
      pushHeader(27, (dv, u8) => {
        dv.setUint16(0, layer.nx, true);
        dv.setUint16(2, layer.ny, true);
        dv.setUint16(4, layer.nz, true);
        dv.setFloat32(6, layer.density, true);
        dv.setFloat32(10, layer.ox, true);
        dv.setFloat32(14, layer.oy, true);
        dv.setFloat32(18, layer.oz, true);
        dv.setUint32(22, q, true);
        u8[26] = wideDim;
      });
      // Structure-of-Arrays (SoA) per-field byte planes -> compresses 4x better under gzip!
      push(Uint8Array.from(layer.axisDirPart));
      if (wideDim) {
        for (const arr of [layer.plane, layer.u, layer.v, layer.w, layer.h]) {
          const lo = new Uint8Array(q);
          const hi = new Uint8Array(q);
          for (let i = 0; i < q; i++) {
            lo[i] = arr[i] & 255;
            hi[i] = (arr[i] >>> 8) & 255;
          }
          push(lo);
          push(hi);
        }
      } else {
        push(Uint8Array.from(layer.plane));
        push(Uint8Array.from(layer.u));
        push(Uint8Array.from(layer.v));
        push(Uint8Array.from(layer.w));
        push(Uint8Array.from(layer.h));
      }
      if (widePal) {
        const lo = new Uint8Array(q);
        const hi = new Uint8Array(q);
        for (let i = 0; i < q; i++) {
          lo[i] = layer.color[i] & 255;
          hi[i] = (layer.color[i] >>> 8) & 255;
        }
        push(lo);
        push(hi);
      } else {
        push(Uint8Array.from(layer.color));
      }
    }
  }

  const out = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Fast zero-allocation-heavy browser/Node decoder for PLSF v1 binary packs.
 */
export function decodePlsfPack(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('Invalid PLSF magic header');
  const version = dv.getUint16(4, true);
  if (version !== VERSION) throw new Error(`Unsupported PLSF version: ${version}`);
  const count = dv.getUint16(6, true);
  let o = 8;
  const decoder = new TextDecoder();
  const entries = new Map();

  for (let i = 0; i < count; i++) {
    const idLen = dv.getUint16(o, true);
    o += 2;
    const id = decoder.decode(u8.subarray(o, o + idLen));
    o += idLen;
    const kind = u8[o++];
    const rawFlags = u8[o++];
    const widePal = (rawFlags & 128) !== 0;
    const flags = rawFlags & 127;
    const metersPerUnit = dv.getFloat32(o, true);
    o += 4;
    const rigHeight = dv.getFloat32(o, true);
    o += 4;
    const pivots = [];
    for (let p = 0; p < 12; p++) {
      pivots.push([dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true)]);
      o += 12;
    }
    const palCount = dv.getUint16(o, true);
    o += 2;
    const paletteRgb = u8.subarray(o, o + palCount * 3);
    o += palCount * 3;
    const layerCount = u8[o++];
    const layers = [];
    for (let l = 0; l < layerCount; l++) {
      const nx = dv.getUint16(o, true);
      const ny = dv.getUint16(o + 2, true);
      const nz = dv.getUint16(o + 4, true);
      const density = dv.getFloat32(o + 6, true);
      const ox = dv.getFloat32(o + 10, true);
      const oy = dv.getFloat32(o + 14, true);
      const oz = dv.getFloat32(o + 18, true);
      const quadCount = dv.getUint32(o + 22, true);
      const wideDim = u8[o + 26] !== 0;
      o += 27;
      const take = (len) => {
        const s = u8.subarray(o, o + len);
        o += len;
        return s;
      };
      const axisDirPart = take(quadCount);
      const planeLo = take(quadCount);
      const planeHi = wideDim ? take(quadCount) : null;
      const uLo = take(quadCount);
      const uHi = wideDim ? take(quadCount) : null;
      const vLo = take(quadCount);
      const vHi = wideDim ? take(quadCount) : null;
      const wLo = take(quadCount);
      const wHi = wideDim ? take(quadCount) : null;
      const hLo = take(quadCount);
      const hHi = wideDim ? take(quadCount) : null;
      const colorLo = take(quadCount);
      const colorHi = widePal ? take(quadCount) : null;
      layers.push({
        nx,
        ny,
        nz,
        density,
        ox,
        oy,
        oz,
        quadCount,
        wideDim,
        axisDirPart,
        planeLo,
        planeHi,
        uLo,
        uHi,
        vLo,
        vHi,
        wLo,
        wHi,
        hLo,
        hHi,
        colorLo,
        colorHi
      });
    }
    entries.set(id, { id, kind, flags, metersPerUnit, rigHeight, pivots, paletteRgb, layers });
  }
  return entries;
}
