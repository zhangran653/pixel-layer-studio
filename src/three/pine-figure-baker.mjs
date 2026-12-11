// Offline & runtime-compatible PLSF v2 baker/decoder for genuine pixel-layer-studio "figure" detail mode.
// Encodes:
//   1. Real motion.figureLayers() humans (high-density body + ultra-fine sculpted face/head/hair),
//      both procedurally generated via PineLooks.randomCharacter() and curated presets, with per-voxel
//      anatomical partId (0..11) and semantic dyeSlot (0=face/skin preserve, 1=top, 2=bottom, 3=hair, 4=accent, 5=shoes).
//   2. Articulated figure-density PineAnimals (8 species, parts 0..11).
//   3. Real PineWorld figure-mode 3D pixel scenery props (bench, stall, lantern, flowers, blossom/pine trees, handcart, umbrella).
//   4. Quantized GPU Motion Atlas baked directly from pixel-layer-studio's real PineMotion action library
//      (solo locomotion & expressive everyday actions, freestyle/breaststroke swimming, and synchronized 2-person & parent-baby interactions).

const MAGIC = 0x46534c50; // 'PLSF' little-endian
const VERSION = 2;
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

export const DEFAULT_FIGURE_HUMANS = [
  // Curated cultural / elder / cyclist signatures (also backward-compatible test IDs)
  { id: 'tea_host', preset: 'look_tea_host', role: 'east_asian' },
  { id: 'reading_grandma', preset: 'look_reading_grandma', role: 'elder' },
  { id: 'city_cyclist', preset: 'look_veloclub_courier', role: 'cyclist', bicycle: true },
  // 14 diverse procedural PineLooks.randomCharacter() adults (figure-mode painted study)
  { id: 'rand_adult_01', randomSeed: 10103, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_02', randomSeed: 20417, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_03', randomSeed: 30911, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_04', randomSeed: 41233, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_05', randomSeed: 51827, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_06', randomSeed: 62351, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_07', randomSeed: 73121, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_08', randomSeed: 84299, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_09', randomSeed: 95471, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_10', randomSeed: 106721, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_11', randomSeed: 117917, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_12', randomSeed: 128543, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_13', randomSeed: 139703, base: 'adult', role: 'random_adult' },
  { id: 'rand_adult_14', randomSeed: 150989, base: 'adult', role: 'random_adult' },
  // 2 light-clad swimmers for rivers / harbors / pools
  { id: 'swimmer_01', randomSeed: 21107, base: 'adult', role: 'swimmer', swimmer: true },
  { id: 'swimmer_02', randomSeed: 42379, base: 'adult', role: 'swimmer', swimmer: true },
  // 2 children, 1 toddler, 2 babies for family & parent-child interactions
  { id: 'rand_child_01', randomSeed: 314159, base: 'child', role: 'child' },
  { id: 'rand_child_02', randomSeed: 271828, base: 'child', role: 'child' },
  { id: 'rand_toddler_01', randomSeed: 161803, base: 'toddler', role: 'toddler' },
  { id: 'rand_baby_01', randomSeed: 141421, base: 'baby', role: 'baby' },
  { id: 'rand_baby_02', randomSeed: 173205, base: 'baby', role: 'baby' }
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

export const DEFAULT_FIGURE_PROPS = [
  { id: 'bench', windSway: false },
  { id: 'stall', windSway: false },
  { id: 'lantern', windSway: false },
  { id: 'planter-box', windSway: false },
  { id: 'handcart', windSway: false },
  { id: 'daisies', windSway: true },
  { id: 'poppies', windSway: true },
  { id: 'blossom', windSway: true },
  { id: 'pine', windSway: true }
];

export const DEFAULT_MOTION_CLIPS = [
  // Solo locomotion & expressive everyday (0..16)
  { id: 'idle', action: 'idle', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  // Seamless 2-step straight stride windows (j=2..4 where strength==1.0)
  { id: 'walk', action: 'walk', cast: ['look_tea_host'], slot: 0, u0: 2 / 7, u1: 4 / 7, duration: 4.0 * (2 / 7), stripRootXY: true, stripHeading: true, locomotion: true },
  { id: 'run', action: 'run', cast: ['look_tea_host'], slot: 0, u0: 2 / 9, u1: 4 / 9, duration: 2.8 * (2 / 9), stripRootXY: true, stripHeading: true, locomotion: true },
  { id: 'jump', action: 'jump', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'dance-step', action: 'dance-step', cast: ['look_tea_host'], slot: 0, stripRootXY: false, stripHeading: false },
  { id: 'jumping-jack', action: 'jumping-jack', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'wave', action: 'wave', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'phone', action: 'phone', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'drink', action: 'drink', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'read', action: 'read', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'photograph', action: 'photograph', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'sweep', action: 'sweep', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'water-plant', action: 'water-plant', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'bounce-ball', action: 'bounce-ball', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'wake-stretch', action: 'wake-stretch', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'side-stretch', action: 'side-stretch', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  { id: 'sit', action: 'sit', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true },
  // Swimming (17..18)
  { id: 'swim-freestyle', action: 'swim-freestyle', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true, water: true, locomotion: true },
  { id: 'swim-breaststroke', action: 'swim-breaststroke', cast: ['look_tea_host'], slot: 0, stripRootXY: true, stripHeading: true, water: true, locomotion: true },
  // Interactive 2-person & Family / Baby duets (19..40) — both A & B synchronized around shared center!
  { id: 'cradle_a', action: 'cradle', cast: ['look_ridge', 'baby'], slot: 0, pair: true },
  { id: 'cradle_b', action: 'cradle', cast: ['look_ridge', 'baby'], slot: 1, pair: true, childSlot: true },
  { id: 'peekaboo_a', action: 'peekaboo', cast: ['look_ridge', 'baby'], slot: 0, pair: true },
  { id: 'peekaboo_b', action: 'peekaboo', cast: ['look_ridge', 'baby'], slot: 1, pair: true, childSlot: true },
  { id: 'family_lift_a', action: 'family-lift-arms', cast: ['look_ridge', 'toddler'], slot: 0, pair: true },
  { id: 'family_lift_b', action: 'family-lift-arms', cast: ['look_ridge', 'toddler'], slot: 1, pair: true, childSlot: true },
  { id: 'hold_hands_a', action: 'hold-hands', cast: ['look_ridge', 'child'], slot: 0, pair: true, stripRootX: true, locomotion: true },
  { id: 'hold_hands_b', action: 'hold-hands', cast: ['look_ridge', 'child'], slot: 1, pair: true, stripRootX: true, locomotion: true, childSlot: true },
  { id: 'highfive_a', action: 'highfive', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'highfive_b', action: 'highfive', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true },
  { id: 'chat_a', action: 'chat', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'chat_b', action: 'chat', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true },
  { id: 'handshake_a', action: 'handshake', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'handshake_b', action: 'handshake', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true },
  { id: 'fist_bump_a', action: 'fist-bump', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'fist_bump_b', action: 'fist-bump', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true },
  { id: 'joint_selfie_a', action: 'joint-selfie', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'joint_selfie_b', action: 'joint-selfie', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true },
  { id: 'ask_directions_a', action: 'ask-directions', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'ask_directions_b', action: 'ask-directions', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true },
  { id: 'paired_bow_a', action: 'paired-bow', cast: ['look_tea_host', 'look_style_walker'], slot: 0, pair: true },
  { id: 'paired_bow_b', action: 'paired-bow', cast: ['look_tea_host', 'look_style_walker'], slot: 1, pair: true }
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── 3D Math Helpers for Rigid Motion Atlas Baking (Pine coords -> Three.js coords) ──
function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vecDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function vecCross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vecNorm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function mat3FromAffine(m) {
  return [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
}
function mat3Mul(a, b) {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8]
  ];
}
function mat3MulTranspose(a, b) {
  return [
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    a[0] * b[3] + a[1] * b[4] + a[2] * b[5],
    a[0] * b[6] + a[1] * b[7] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[1] + a[5] * b[2],
    a[3] * b[3] + a[4] * b[4] + a[5] * b[5],
    a[3] * b[6] + a[4] * b[7] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[1] + a[8] * b[2],
    a[6] * b[3] + a[7] * b[4] + a[8] * b[5],
    a[6] * b[6] + a[7] * b[7] + a[8] * b[8]
  ];
}
function mat3Vec(m, v) {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2]
  ];
}
function mat3ToQuat(m) {
  const m00 = m[0], m01 = m[1], m02 = m[2];
  const m10 = m[3], m11 = m[4], m12 = m[5];
  const m20 = m[6], m21 = m[7], m22 = m[8];
  const trace = m00 + m11 + m22;
  let x, y, z, w;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    w = 0.25 / s;
    x = (m21 - m12) * s;
    y = (m02 - m20) * s;
    z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(Math.max(1e-8, 1.0 + m00 - m11 - m22));
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(Math.max(1e-8, 1.0 + m11 - m00 - m22));
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(Math.max(1e-8, 1.0 + m22 - m00 - m11));
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  const l = Math.hypot(x, y, z, w) || 1;
  return [x / l, y / l, z / l, w / l];
}
function quatMul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
}
function quatNorm(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
function quatFromTo(u, v, fallbackAxis) {
  const d = vecDot(u, v);
  if (d >= 0.999999) return [0, 0, 0, 1];
  if (d <= -0.999999) {
    const ax = vecNorm(fallbackAxis || (Math.abs(u[0]) < 0.8 ? vecCross([1, 0, 0], u) : vecCross([0, 1, 0], u)));
    return [ax[0], ax[1], ax[2], 0];
  }
  const c = vecCross(u, v);
  return quatNorm([c[0], c[1], c[2], 1 + d]);
}
function quatRotZ(heading) {
  const h = heading * 0.5;
  return [0, 0, Math.sin(h), Math.cos(h)];
}
function rotZVec(heading, v) {
  const c = Math.cos(heading), s = Math.sin(heading);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}
// Even permutation Pine(X=fwd, Y=left, Z=up) -> Three(x=left, y=up, z=fwd), det = +1
function pineVecToThree(v) {
  return [v[1], v[2], v[0]];
}
function pineQuatToThree(q) {
  return [q[1], q[2], q[0], q[3]];
}

/**
 * Part- and dyeSlot-preserving greedy surface rectangle extraction for a single slice band.
 * Coplanar exposed voxel faces are merged ONLY when (rgb, outwardDir, partId, dyeSlot) match.
 */
export function extractPartQuads(model, dims, paletteMap, paletteRgb, defaultPart = 0) {
  const { colors, parts, bounds } = model;
  const stride = [1, dims[0], dims[0] * dims[1]];
  const axisDirPart = [];
  const dyeSlotArr = [];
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
            const rawPart = parts ? parts[srcIndex] : defaultPart & 15;
            const partId = rawPart & 15;
            const dyeSlot = (rawPart >>> 4) & 7;
            // Pack (ci + 1) in bits 0..15, partId in bits 16..19, dyeSlot in bits 20..22; sign encodes outward dir.
            key = (ci + 1) | (partId << 16) | (dyeSlot << 20);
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
          const ci = (absKey & 0xffff) - 1;
          const partId = (absKey >>> 16) & 15;
          const dyeSlot = (absKey >>> 20) & 7;
          axisDirPart.push((axis & 3) | (front << 2) | (partId << 4));
          dyeSlotArr.push(dyeSlot);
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
    dyeSlot: dyeSlotArr,
    plane: planeArr,
    u: uArr,
    v: vArr,
    w: wArr,
    h: hArr,
    color: colorArr
  };
}

function buildCyclistPose(motion, rig) {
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
  const neckWorld = [
    pose.torso[0] * rig.neck[0] + pose.torso[1] * rig.neck[1] + pose.torso[2] * rig.neck[2] + pose.torso[3],
    pose.torso[4] * rig.neck[0] + pose.torso[5] * rig.neck[1] + pose.torso[6] * rig.neck[2] + pose.torso[7],
    pose.torso[8] * rig.neck[0] + pose.torso[9] * rig.neck[1] + pose.torso[10] * rig.neck[2] + pose.torso[11]
  ];
  return [
    pelvis,          // 0 pelvis/skirt
    torsoMid,        // 1 torso/chest
    neckWorld,       // 2 neck/head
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

function extractHumanBones(pose) {
  const rArm = pose.arms.find((a) => a.side === -1) || pose.arms[0];
  const lArm = pose.arms.find((a) => a.side === 1) || pose.arms[1];
  const rLeg = pose.legs[0];
  const lLeg = pose.legs[1];
  const rFoot = pose.feet[0];
  const lFoot = pose.feet[1];
  return {
    3: [lArm.shoulder, lArm.elbow],
    4: [lArm.elbow, lArm.hand || lArm.wrist],
    5: [rArm.shoulder, rArm.elbow],
    6: [rArm.elbow, rArm.hand || rArm.wrist],
    7: [lLeg.hip, lLeg.knee],
    8: [lLeg.knee, lFoot],
    9: [rLeg.hip, rLeg.knee],
    10: [rLeg.knee, rFoot]
  };
}

/**
 * Bake genuine pixel-layer-studio real actions into a compact GPU Motion Atlas.
 * Each frame stores exact (dPosThreeNorm, quatThree) for all 12 anatomical parts.
 */
export function bakeMotionAtlas(ctx, clipSpecs = DEFAULT_MOTION_CLIPS, framesPerClip = 24) {
  const { PineMotion: motion } = ctx;
  const clips = [];
  const totalRecords = clipSpecs.length * framesPerClip * 12;
  const dx = new Int16Array(totalRecords);
  const dy = new Int16Array(totalRecords);
  const dz = new Int16Array(totalRecords);
  const qx = new Int16Array(totalRecords);
  const qy = new Int16Array(totalRecords);
  const qz = new Int16Array(totalRecords);
  const qw = new Int16Array(totalRecords);

  const clampI16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v)));

  for (let c = 0; c < clipSpecs.length; c++) {
    const spec = clipSpecs[c];
    const clipDef = motion.actions.get(spec.action);
    if (!clipDef) throw new Error(`Unknown PineMotion action: ${spec.action}`);
    const castActors = spec.cast.map((cid) => {
      const a = motion.characters.get(cid);
      if (!a) throw new Error(`Unknown cast character for ${spec.id}: ${cid}`);
      return a;
    });
    const sourceActor = castActors[spec.slot];
    const restPose = motion.rig.pose(sourceActor.rig, {});
    const restPivots = extractHumanPivots(sourceActor, restPose);
    const restBones = extractHumanBones(restPose);
    const RRestTorso = mat3FromAffine(restPose.torso);
    const TRestTorso = [restPose.torso[3], restPose.torso[7], restPose.torso[11]];
    const RRestHead = mat3FromAffine(restPose.head);
    const TRestHead = [restPose.head[3], restPose.head[7], restPose.head[11]];
    const invRigH = 1 / sourceActor.rig.height;

    const u0 = spec.u0 ?? 0;
    const u1 = spec.u1 ?? 1;
    const duration = spec.duration ?? clipDef.seconds;
    const flags =
      (spec.pair ? 1 : 0) |
      (spec.locomotion ? 2 : 0) |
      (spec.water ? 4 : 0) |
      (spec.childSlot ? 8 : 0);
    clips.push({ id: spec.id, duration, flags });

    // Track previous frame's quaternion per part for shortest-path sign continuity
    const prevQuat = Array.from({ length: 12 }, () => null);

    for (let f = 0; f < framesPerClip; f++) {
      const u = u0 + (u1 - u0) * (f / framesPerClip);
      const sampled = clipDef.sample(u, ...castActors);
      const entry = sampled[spec.slot];
      const curPose = entry.pose;
      const curBones = extractHumanBones(curPose);

      const heading = spec.stripHeading ? 0 : entry.heading || 0;
      const qActor = quatRotZ(heading);
      const tx = spec.stripRootXY || spec.stripRootX ? 0 : entry.x || 0;
      const ty = spec.stripRootXY ? 0 : entry.y || 0;
      const tz = entry.z || 0;
      const TActor = [tx, ty, tz];

      const RCurTorso = mat3FromAffine(curPose.torso);
      const TCurTorso = [curPose.torso[3], curPose.torso[7], curPose.torso[11]];
      const RDeltaTorso = mat3MulTranspose(RCurTorso, RRestTorso);
      const qDeltaTorso = mat3ToQuat(RDeltaTorso);
      const torsoSideAxis = [RCurTorso[1], RCurTorso[4], RCurTorso[7]];

      const RCurHead = mat3FromAffine(curPose.head);
      const TCurHead = [curPose.head[3], curPose.head[7], curPose.head[11]];
      const RDeltaHead = mat3MulTranspose(RCurHead, RRestHead);
      const qDeltaHead = mat3ToQuat(RDeltaHead);

      for (let p = 0; p < 12; p++) {
        let dPosPine = [0, 0, 0];
        let qPine = [0, 0, 0, 1];
        const piv = restPivots[p];

        if (p === 0 || p === 1) {
          const moved = mat3Vec(RDeltaTorso, vecSub(piv, TRestTorso));
          const posedPiv = [TCurTorso[0] + moved[0], TCurTorso[1] + moved[1], TCurTorso[2] + moved[2]];
          const worldPiv = rotZVec(heading, posedPiv);
          dPosPine = [TActor[0] + worldPiv[0] - piv[0], TActor[1] + worldPiv[1] - piv[1], TActor[2] + worldPiv[2] - piv[2]];
          qPine = quatNorm(quatMul(qActor, qDeltaTorso));
        } else if (p === 2) {
          const moved = mat3Vec(RDeltaHead, vecSub(piv, TRestHead));
          const posedPiv = [TCurHead[0] + moved[0], TCurHead[1] + moved[1], TCurHead[2] + moved[2]];
          const worldPiv = rotZVec(heading, posedPiv);
          dPosPine = [TActor[0] + worldPiv[0] - piv[0], TActor[1] + worldPiv[1] - piv[1], TActor[2] + worldPiv[2] - piv[2]];
          qPine = quatNorm(quatMul(qActor, qDeltaHead));
        } else if (p >= 3 && p <= 10) {
          const [a0, b0] = restBones[p];
          const [a1, b1] = curBones[p];
          const z0 = vecNorm(vecSub(b0, a0));
          const z0Rot = vecNorm(mat3Vec(RDeltaTorso, z0));
          const z1 = vecNorm(vecSub(b1, a1));
          const qBend = quatFromTo(z0Rot, z1, torsoSideAxis);
          const qSeg = quatNorm(quatMul(qBend, qDeltaTorso));
          const worldA1 = rotZVec(heading, a1);
          dPosPine = [TActor[0] + worldA1[0] - a0[0], TActor[1] + worldA1[1] - a0[1], TActor[2] + worldA1[2] - a0[2]];
          qPine = quatNorm(quatMul(qActor, qSeg));
        }

        const dThree = pineVecToThree(dPosPine);
        let qThree = pineQuatToThree(qPine);
        if (prevQuat[p]) {
          const pq = prevQuat[p];
          if (qThree[0] * pq[0] + qThree[1] * pq[1] + qThree[2] * pq[2] + qThree[3] * pq[3] < 0) {
            qThree = [-qThree[0], -qThree[1], -qThree[2], -qThree[3]];
          }
        }
        prevQuat[p] = qThree;

        const idx = (c * framesPerClip + f) * 12 + p;
        dx[idx] = clampI16(dThree[0] * invRigH * 4096);
        dy[idx] = clampI16(dThree[1] * invRigH * 4096);
        dz[idx] = clampI16(dThree[2] * invRigH * 4096);
        qx[idx] = clampI16(qThree[0] * 32767);
        qy[idx] = clampI16(qThree[1] * 32767);
        qz[idx] = clampI16(qThree[2] * 32767);
        qw[idx] = clampI16(qThree[3] * 32767);
      }
    }
  }

  return { framesPerClip, clips, dx, dy, dz, qx, qy, qz, qw };
}

function buildActorFromSpec(ctx, spec) {
  const { PineMotion: motion, PineLooks: looks } = ctx;
  if (spec.preset) {
    const actor = motion.characters.get(spec.preset);
    if (!actor) throw new Error(`Unknown pixel-layer-studio preset: ${spec.preset}`);
    return actor;
  }
  const rng = mulberry32(spec.randomSeed ?? 12345);
  const base = spec.base || 'adult';
  let recipe = looks.randomCharacter({ base, random: rng });
  recipe = looks.withFigureStudy(recipe);
  if (spec.swimmer && recipe.parts) {
    recipe = structuredClone(recipe);
    recipe.parts = {
      hair: recipe.parts.hair,
      top: 'tee',
      bottom: 'shorts',
      shoes: recipe.parts.shoes,
      hat: 'none',
      neck: 'none'
    };
    if (recipe.colors) {
      recipe.colors.top = rng() > 0.5 ? '#2d7fa0' : '#d65d4f';
      recipe.colors.bottom = rng() > 0.5 ? '#1f4f6b' : '#2d7fa0';
    }
  }
  return looks.build(recipe);
}

/**
 * Bake a genuine pixel-layer-studio "figure" mode character (lower body + ultra-fine sculpted face/head).
 * Supports both curated presets and procedural PineLooks.randomCharacter() recipes.
 */
export function bakeFigureCharacter(ctx, spec) {
  const { PineMotion: motion, PineWorld: world } = ctx;
  const { id, bicycle = false } = spec;
  const actor = buildActorFromSpec(ctx, spec);

  const pose = bicycle ? buildCyclistPose(motion, actor.rig) : motion.rig.pose(actor.rig, {});
  const baseModel = actor.body.makePose(pose, { trackParts: true });
  const layers = motion.figureLayers(actor, pose, baseModel, { trackParts: true });
  if (!layers || layers.length < 2) throw new Error(`figureLayers failed for ${id}`);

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
      hasDye: true,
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
      hasDye: false,
      ...qBike
    });
  }

  const metersPerUnit = (motion.rig.centimetersPerUnit ?? 3.4) / 100;
  return {
    id,
    kind: 0, // human
    flags: (bicycle ? 2 : 0) | (spec.swimmer ? 4 : 0),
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
        hasDye: false,
        ...q
      }
    ]
  };
}

/**
 * Bake a real PineWorld figure-mode 3D pixel scenery prop (bench, stall, lantern, blossom tree, flowers, etc.).
 */
export function bakeFigureWorldProp(ctx, { id, windSway = false }) {
  const { PineWorld: world } = ctx;
  const g = world.geometry(id, 'figure');
  if (!g) throw new Error(`Unknown PineWorld prop: ${id}`);
  const paletteMap = new Map();
  const paletteRgb = [];
  const q = extractPartQuads(g.model, [g.body.nx, g.body.ny, g.body.nz], paletteMap, paletteRgb, 0);
  return {
    id,
    kind: 2, // scenery prop
    flags: windSway ? 4 : 0, // bit 2 = gentle wind sway foliage
    metersPerUnit: 0.034,
    rigHeight: g.body.nz / g.body.density,
    pivots: Array.from({ length: 12 }, () => [0, 0, 0]),
    paletteRgb,
    layers: [
      {
        nx: g.body.nx,
        ny: g.body.ny,
        nz: g.body.nz,
        density: g.body.density,
        ox: 0,
        oy: 0,
        oz: 0,
        hasDye: false,
        ...q
      }
    ]
  };
}

/**
 * Bake a high-resolution figure-mode hollow rain umbrella prop (positioned above adult head, held by right hand).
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
      b.link([hx, hy, 59.7], [hx, hy, 61.5], 0.55, 0.32, 1, () => k.tip);
      b.link([hx, hy, 35.8], [hx, hy, 59.7], 0.44, 0.44, 1, () => k.shaft);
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
    flags: 8, // bit 3 = carried umbrella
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
        hasDye: false,
        ...q
      }
    ]
  };
}

/**
 * Encode baked PLSF v2 entries + optional quantized GPU Motion Atlas into a compact SoA binary buffer.
 */
export function encodePlsfPack(entries, motionAtlas = null) {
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

  const clipCount = motionAtlas ? motionAtlas.clips.length : 0;
  const framesPerClip = motionAtlas ? motionAtlas.framesPerClip : 0;

  pushHeader(12, (dv) => {
    dv.setUint32(0, MAGIC, true);
    dv.setUint16(4, VERSION, true);
    dv.setUint16(6, entries.length, true);
    dv.setUint16(8, clipCount, true);
    dv.setUint16(10, framesPerClip, true);
  });

  if (clipCount > 0 && motionAtlas) {
    const encoder = new TextEncoder();
    for (const clip of motionAtlas.clips) {
      const idBytes = encoder.encode(clip.id);
      pushHeader(2 + idBytes.length + 5, (dv, u8) => {
        dv.setUint16(0, idBytes.length, true);
        u8.set(idBytes, 2);
        dv.setFloat32(2 + idBytes.length, clip.duration, true);
        u8[6 + idBytes.length] = clip.flags & 255;
      });
    }
    for (const arr of [motionAtlas.dx, motionAtlas.dy, motionAtlas.dz, motionAtlas.qx, motionAtlas.qy, motionAtlas.qz, motionAtlas.qw]) {
      const lo = new Uint8Array(arr.length);
      const hi = new Uint8Array(arr.length);
      for (let i = 0; i < arr.length; i++) {
        const u = arr[i] & 0xffff;
        lo[i] = u & 255;
        hi[i] = (u >>> 8) & 255;
      }
      push(lo);
      push(hi);
    }
  }

  const encoder = new TextEncoder();
  for (const e of entries) {
    const idBytes = encoder.encode(e.id);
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
      const hasDye = layer.hasDye && layer.dyeSlot && layer.dyeSlot.length === q ? 1 : 0;
      pushHeader(27, (dv, u8) => {
        dv.setUint16(0, layer.nx, true);
        dv.setUint16(2, layer.ny, true);
        dv.setUint16(4, layer.nz, true);
        dv.setFloat32(6, layer.density, true);
        dv.setFloat32(10, layer.ox, true);
        dv.setFloat32(14, layer.oy, true);
        dv.setFloat32(18, layer.oz, true);
        dv.setUint32(22, q, true);
        u8[26] = wideDim | (hasDye << 1);
      });
      push(Uint8Array.from(layer.axisDirPart));
      if (hasDye) push(Uint8Array.from(layer.dyeSlot));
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
 * Fast decoder for PLSF v2 binary packs (returns { entries: Map, motionAtlas }).
 */
export function decodePlsfPack(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('Invalid PLSF magic header');
  const version = dv.getUint16(4, true);
  if (version !== VERSION) throw new Error(`Unsupported PLSF version: ${version} (expected ${VERSION})`);
  const count = dv.getUint16(6, true);
  const clipCount = dv.getUint16(8, true);
  const framesPerClip = dv.getUint16(10, true);
  let o = 12;
  const decoder = new TextDecoder();

  const take = (len) => {
    const s = u8.subarray(o, o + len);
    o += len;
    return s;
  };

  let motionAtlas = null;
  if (clipCount > 0 && framesPerClip > 0) {
    const clips = [];
    const clipIndexById = new Map();
    for (let c = 0; c < clipCount; c++) {
      const idLen = dv.getUint16(o, true);
      o += 2;
      const id = decoder.decode(u8.subarray(o, o + idLen));
      o += idLen;
      const duration = dv.getFloat32(o, true);
      o += 4;
      const flags = u8[o++];
      clipIndexById.set(id, c);
      clips.push({ id, index: c, duration, flags });
    }
    const totalRecords = clipCount * framesPerClip * 12;
    const readI16Plane = () => {
      const lo = take(totalRecords);
      const hi = take(totalRecords);
      const out = new Int16Array(totalRecords);
      for (let i = 0; i < totalRecords; i++) {
        const u = lo[i] | (hi[i] << 8);
        out[i] = u > 32767 ? u - 65536 : u;
      }
      return out;
    };
    const dx = readI16Plane();
    const dy = readI16Plane();
    const dz = readI16Plane();
    const qx = readI16Plane();
    const qy = readI16Plane();
    const qz = readI16Plane();
    const qw = readI16Plane();
    motionAtlas = { clipCount, framesPerClip, clips, clipIndexById, dx, dy, dz, qx, qy, qz, qw };
  }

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
      const layerFlags = u8[o + 26];
      const wideDim = (layerFlags & 1) !== 0;
      const hasDye = (layerFlags & 2) !== 0;
      o += 27;
      const axisDirPart = take(quadCount);
      const dyeSlot = hasDye ? take(quadCount) : null;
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
        hasDye,
        axisDirPart,
        dyeSlot,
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
  return { entries, motionAtlas };
}
