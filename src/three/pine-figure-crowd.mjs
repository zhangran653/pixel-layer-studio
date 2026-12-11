// WebGL2 GPU Articulated Crowd & Wildlife Renderer for PLSF v1 "figure" detail packs.
// Lazily decodes genuine pixel-layer-studio figure-mode meshes on demand (only archetypes present in the active
// near-field bubble upload to VRAM), drives multi-joint forward kinematics & animated shadow maps strictly on the GPU
// within 12 WebGL2 vertex attribute slots, and releases 100% of GPU memory cleanly on dispose().
import { decodePlsfPack } from './pine-figure-baker.mjs';

const LINEAR16 = Uint16Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return Math.round(65535 * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
});

/**
 * Decode a single PLSF entry (1..3 layers, e.g. figure lower body + ultra-fine face/head + optional bicycle)
 * into a ready-to-render Three.js BufferGeometry in right-handed Three coordinates (+X left, +Y up, +Z forward).
 */
export function buildPlsfBufferGeometry(THREE, entry) {
  let totalQuads = 0;
  for (const l of entry.layers) totalQuads += l.quadCount;

  const vertCount = totalQuads * 4;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Int8Array(vertCount * 3);
  const colors = new Uint16Array(vertCount * 3);
  const parts = new Float32Array(vertCount);
  const indices = vertCount > 65535 ? new Uint32Array(totalQuads * 6) : new Uint16Array(totalQuads * 6);

  const mpu = entry.metersPerUnit;
  const pal = entry.paletteRgb;
  const origin = [0, 0, 0];
  const pPine = [0, 0, 0];
  const nPine = [0, 0, 0];

  let quadCursor = 0;
  for (const layer of entry.layers) {
    const d = layer.density;
    origin[0] = layer.nx / 2 - layer.ox * d;
    origin[1] = layer.ny / 2 - layer.oy * d;
    origin[2] = -layer.oz * d;
    const invD = mpu / d;

    const { axisDirPart, planeLo, planeHi, uLo, uHi, vLo, vHi, wLo, wHi, hLo, hHi, colorLo, colorHi, quadCount } = layer;
    for (let f = 0; f < quadCount; f++, quadCursor++) {
      const adp = axisDirPart[f];
      const axis = adp & 3;
      const front = (adp & 4) !== 0;
      const partId = (adp >>> 4) & 15;
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;

      const plane = planeHi ? planeLo[f] | (planeHi[f] << 8) : planeLo[f];
      const uVal = uHi ? uLo[f] | (uHi[f] << 8) : uLo[f];
      const vVal = vHi ? vLo[f] | (vHi[f] << 8) : vLo[f];
      const wVal = wHi ? wLo[f] | (wHi[f] << 8) : wLo[f];
      const hVal = hHi ? hLo[f] | (hHi[f] << 8) : hLo[f];
      const ci = colorHi ? colorLo[f] | (colorHi[f] << 8) : colorLo[f];

      const planeCoord = (plane - origin[axis]) * invD;
      const loU = (uVal - origin[u]) * invD;
      const hiU = loU + wVal * invD;
      const loV = (vVal - origin[v]) * invD;
      const hiV = loV + hVal * invD;

      nPine[0] = 0;
      nPine[1] = 0;
      nPine[2] = 0;
      nPine[axis] = front ? 127 : -127;
      const nx3 = nPine[1];
      const ny3 = nPine[2];
      const nz3 = nPine[0];

      const cBase = ci * 3;
      const cr = LINEAR16[pal[cBase]];
      const cg = LINEAR16[pal[cBase + 1]];
      const cb = LINEAR16[pal[cBase + 2]];

      const baseV = quadCursor * 4;
      for (let corner = 0; corner < 4; corner++) {
        pPine[axis] = planeCoord;
        pPine[u] = corner === 2 || corner === (front ? 1 : 3) ? hiU : loU;
        pPine[v] = corner === 2 || corner === (front ? 3 : 1) ? hiV : loV;
        const vi = baseV + corner;
        const k3 = vi * 3;
        positions[k3] = pPine[1];
        positions[k3 + 1] = pPine[2];
        positions[k3 + 2] = pPine[0];
        normals[k3] = nx3;
        normals[k3 + 1] = ny3;
        normals[k3 + 2] = nz3;
        colors[k3] = cr;
        colors[k3 + 1] = cg;
        colors[k3 + 2] = cb;
        parts[vi] = partId;
      }
      const idxOff = quadCursor * 6;
      indices[idxOff] = baseV;
      indices[idxOff + 1] = baseV + 1;
      indices[idxOff + 2] = baseV + 2;
      indices[idxOff + 3] = baseV;
      indices[idxOff + 4] = baseV + 2;
      indices[idxOff + 5] = baseV + 3;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  geo.setAttribute('aPart', new THREE.BufferAttribute(parts, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const pivots = entry.pivots.map((p) => new THREE.Vector3(p[1] * mpu, p[2] * mpu, p[0] * mpu));
  return { geometry: geo, pivots, triangleCount: totalQuads * 2 };
}

const GLSL_KINEMATICS_PREAMBLE = /* glsl */ `
attribute float aPart;
attribute vec4 iPoseA;
attribute vec4 iPoseB;
uniform vec3 uPivots[12];
uniform int uRigKind;
uniform int uRigFlags;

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

void pineApplySkin(inout vec3 pos, inout vec3 nrm) {
  int part = int(aPart + 0.5);
  float phase = iPoseA.x;
  float amp = iPoseA.y;
  float headYaw = iPoseA.z;
  float headPitch = iPoseA.w;
  float aux = iPoseB.x;
  float breathe = iPoseB.y;
  float bob = iPoseB.z;

  if (uRigKind == 2) {
    // Prop (umbrella): gently follows pedestrian bob + subtle breeze tilt
    float breeze = sin(breathe * 1.1) * 0.025;
    pos = pineRotZ(pos, breeze);
    nrm = pineRotZ(nrm, breeze);
    pos.y += bob;
    return;
  }

  float stride = sin(phase) * amp;
  float breathY = sin(breathe) * 0.008;

  if (uRigKind == 0) {
    // Genuine pixel-layer-studio figure-mode human rig (parts 0..11)
    bool isCyclist = (uRigFlags & 2) != 0;
    float hasUmbrella = step(0.5, aux);
    float lean = aux - hasUmbrella;
    if (part == 11) {
      // Stationary bicycle frame
      pos.y += sin(phase * 2.0) * 0.004 * amp;
      return;
    }

    if (isCyclist) {
      // Rider already baked in seated handlebar pose; legs pedal smoothly!
      if (part == 7 || part == 8) {
        float th = -sin(phase) * 0.24 * amp;
        float sh = max(0.0, cos(phase)) * 0.28 * amp;
        if (part == 8) {
          pos = pineRotX(pos - uPivots[8], sh) + uPivots[8];
          nrm = pineRotX(nrm, sh);
        }
        pos = pineRotX(pos - uPivots[7], th) + uPivots[7];
        nrm = pineRotX(nrm, th);
      } else if (part == 9 || part == 10) {
        float th = sin(phase) * 0.24 * amp;
        float sh = max(0.0, -cos(phase)) * 0.28 * amp;
        if (part == 10) {
          pos = pineRotX(pos - uPivots[10], sh) + uPivots[10];
          nrm = pineRotX(nrm, sh);
        }
        pos = pineRotX(pos - uPivots[9], th) + uPivots[9];
        nrm = pineRotX(nrm, th);
      } else if (part == 2) {
        pos = pineRotX(pos - uPivots[2], headPitch);
        nrm = pineRotX(nrm, headPitch);
        pos = pineRotY(pos, headYaw) + uPivots[2];
        nrm = pineRotY(nrm, headYaw);
      }
      pos.y += breathY + sin(phase * 2.0) * 0.005 * amp;
      return;
    }

    // Walking / standing human forward kinematics
    float torsoTwist = -stride * 0.045;
    float torsoLean = lean + abs(stride) * 0.032;

    if (part == 2) {
      pos = pineRotX(pos - uPivots[2], headPitch);
      nrm = pineRotX(nrm, headPitch);
      pos = pineRotY(pos, headYaw) + uPivots[2];
      nrm = pineRotY(nrm, headYaw);
    } else if (part == 3 || part == 4) {
      // Left arm (opposite left leg)
      float shA = stride * 0.36;
      float elA = -max(0.0, -stride) * 0.24 - 0.05 * amp;
      if (part == 4) {
        pos = pineRotX(pos - uPivots[4], elA) + uPivots[4];
        nrm = pineRotX(nrm, elA);
      }
      pos = pineRotX(pos - uPivots[3], shA) + uPivots[3];
      nrm = pineRotX(nrm, shA);
    } else if (part == 5 || part == 6) {
      // Right arm (raises smoothly forward when holding umbrella!)
      float shA = mix(-stride * 0.36, -0.92, hasUmbrella);
      float elA = mix(-max(0.0, stride) * 0.24 - 0.05 * amp, -0.78, hasUmbrella);
      if (part == 6) {
        pos = pineRotX(pos - uPivots[6], elA) + uPivots[6];
        nrm = pineRotX(nrm, elA);
      }
      pos = pineRotX(pos - uPivots[5], shA) + uPivots[5];
      nrm = pineRotX(nrm, shA);
    } else if (part == 7 || part == 8) {
      // Left leg
      float thA = -stride * 0.34;
      float knA = max(0.0, -cos(phase)) * amp * 0.36;
      if (part == 8) {
        pos = pineRotX(pos - uPivots[8], knA) + uPivots[8];
        nrm = pineRotX(nrm, knA);
      }
      pos = pineRotX(pos - uPivots[7], thA) + uPivots[7];
      nrm = pineRotX(nrm, thA);
    } else if (part == 9 || part == 10) {
      // Right leg
      float thA = stride * 0.34;
      float knA = max(0.0, cos(phase)) * amp * 0.36;
      if (part == 10) {
        pos = pineRotX(pos - uPivots[10], knA) + uPivots[10];
        nrm = pineRotX(nrm, knA);
      }
      pos = pineRotX(pos - uPivots[9], thA) + uPivots[9];
      nrm = pineRotX(nrm, thA);
    }

    if (part >= 1 && part <= 6) {
      pos = pineRotX(pos - uPivots[0], torsoLean);
      nrm = pineRotX(nrm, torsoLean);
      pos = pineRotY(pos, torsoTwist) + uPivots[0];
      nrm = pineRotY(nrm, torsoTwist);
      pos.y += breathY;
    }
    pos.y += bob;
    return;
  }

  // Quadruped / Biped Animal Forward Kinematics (uRigKind == 1)
  bool isBiped = (uRigFlags & 1) != 0;
  float graze = headPitch;
  float tailWag = sin(breathe * 1.9 + phase) * 0.24;

  if (part == 2) {
    pos = pineRotX(pos - uPivots[2], graze * 0.42);
    nrm = pineRotX(nrm, graze * 0.42);
    pos = pineRotY(pos, headYaw) + uPivots[2];
    nrm = pineRotY(nrm, headYaw);
  }
  if (part == 1 || part == 2) {
    float neckA = graze * 0.58 + sin(phase * 2.0) * amp * 0.04;
    pos = pineRotX(pos - uPivots[1], neckA) + uPivots[1];
    nrm = pineRotX(nrm, neckA);
  } else if (part == 3 || part == 4) {
    float uA = -stride * 0.42;
    float lA = max(0.0, -cos(phase)) * amp * 0.42;
    if (part == 4) {
      pos = pineRotX(pos - uPivots[4], lA) + uPivots[4];
      nrm = pineRotX(nrm, lA);
    }
    pos = pineRotX(pos - uPivots[3], uA) + uPivots[3];
    nrm = pineRotX(nrm, uA);
  } else if (part == 5 || part == 6) {
    float uA = stride * 0.42;
    float lA = max(0.0, cos(phase)) * amp * 0.42;
    if (part == 6) {
      pos = pineRotX(pos - uPivots[6], lA) + uPivots[6];
      nrm = pineRotX(nrm, lA);
    }
    pos = pineRotX(pos - uPivots[5], uA) + uPivots[5];
    nrm = pineRotX(nrm, uA);
  } else if (!isBiped && (part == 7 || part == 8)) {
    float uA = stride * 0.42;
    float lA = max(0.0, cos(phase)) * amp * 0.36;
    if (part == 8) {
      pos = pineRotX(pos - uPivots[8], lA) + uPivots[8];
      nrm = pineRotX(nrm, lA);
    }
    pos = pineRotX(pos - uPivots[7], uA) + uPivots[7];
    nrm = pineRotX(nrm, uA);
  } else if (!isBiped && (part == 9 || part == 10)) {
    float uA = -stride * 0.42;
    float lA = max(0.0, -cos(phase)) * amp * 0.36;
    if (part == 10) {
      pos = pineRotX(pos - uPivots[10], lA) + uPivots[10];
      nrm = pineRotX(nrm, lA);
    }
    pos = pineRotX(pos - uPivots[9], uA) + uPivots[9];
    nrm = pineRotX(nrm, uA);
  } else if (part == 11) {
    pos = pineRotY(pos - uPivots[11], tailWag) + uPivots[11];
    nrm = pineRotY(nrm, tailWag);
  }

  if (part <= 2 || part == 11) pos.y += breathY;
  pos.y += bob;
}
`;

export function createPineFigureMaterials(THREE, pivots, rigKind, rigFlags) {
  const uniforms = {
    uPivots: { value: pivots },
    uRigKind: { value: rigKind },
    uRigFlags: { value: rigFlags }
  };

  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.customProgramCacheKey = () => `pine-figure-v1-${rigKind}-${rigFlags}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPivots = uniforms.uPivots;
    shader.uniforms.uRigKind = uniforms.uRigKind;
    shader.uniforms.uRigFlags = uniforms.uRigFlags;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${GLSL_KINEMATICS_PREAMBLE}
attribute vec3 iTint;
vec3 pineApplyTint(vec3 c, vec3 t) { return c * t; }
vec4 pineApplyTint(vec4 c, vec3 t) { return vec4(c.rgb * t, c.a); }
`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vec3 pinePos = position;
vec3 pineNrm = objectNormal;
pineApplySkin(pinePos, pineNrm);
objectNormal = normalize(pineNrm);
`
      )
      .replace('#include <begin_vertex>', `vec3 transformed = pinePos;`)
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
#if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
  vColor = pineApplyTint(vColor, iTint);
#endif
`
      );
  };

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.customProgramCacheKey = () => `pine-figure-depth-v1-${rigKind}-${rigFlags}`;
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uPivots = uniforms.uPivots;
    shader.uniforms.uRigKind = uniforms.uRigKind;
    shader.uniforms.uRigFlags = uniforms.uRigFlags;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${GLSL_KINEMATICS_PREAMBLE}
`
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 pinePos = position;
vec3 pineNrm = vec3(0.0, 1.0, 0.0);
pineApplySkin(pinePos, pineNrm);
vec3 transformed = pinePos;
`
      );
  };

  return { material, depthMaterial };
}

function hexToLinearTint(hex, out, offset) {
  if (!hex || hex.length < 7) {
    out[offset] = 1;
    out[offset + 1] = 1;
    out[offset + 2] = 1;
    return;
  }
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  out[offset] = r <= 0.04045 ? r / 12.92 : ((r + 0.055) / 1.055) ** 2.4;
  out[offset + 1] = g <= 0.04045 ? g / 12.92 : ((g + 0.055) / 1.055) ** 2.4;
  out[offset + 2] = b <= 0.04045 ? b / 12.92 : ((b + 0.055) / 1.055) ** 2.4;
}

/**
 * Create a lazy WebGL2 GPU crowd renderer backed by an uncompressed PLSF v1 Uint8Array.
 */
export function createPineFigureCrowd(THREE, plsfBytes, options = {}) {
  const maxPerArchetype = options.maxPerArchetype ?? 48;
  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;
  const entries = decodePlsfPack(plsfBytes);

  const group = new THREE.Group();
  group.name = 'PineFigureCrowd';
  const buckets = new Map();
  let disposed = false;

  function ensureBucket(id) {
    if (disposed) return null;
    const existing = buckets.get(id);
    if (existing) return existing;
    const entry = entries.get(id);
    if (!entry) return null;

    const { geometry, pivots, triangleCount } = buildPlsfBufferGeometry(THREE, entry);
    const poseA = new THREE.InstancedBufferAttribute(new Float32Array(maxPerArchetype * 4), 4);
    const poseB = new THREE.InstancedBufferAttribute(new Float32Array(maxPerArchetype * 4), 4);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(maxPerArchetype * 3), 3);
    poseA.setUsage(THREE.DynamicDrawUsage);
    poseB.setUsage(THREE.DynamicDrawUsage);
    tint.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('iPoseA', poseA);
    geometry.setAttribute('iPoseB', poseB);
    geometry.setAttribute('iTint', tint);

    const { material, depthMaterial } = createPineFigureMaterials(THREE, pivots, entry.kind, entry.flags);
    const mesh = new THREE.InstancedMesh(geometry, material, maxPerArchetype);
    mesh.customDepthMaterial = depthMaterial;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    mesh.name = `pine-figure/${id}`;
    group.add(mesh);

    const bucket = {
      id,
      entry,
      mesh,
      geometry,
      material,
      depthMaterial,
      poseA,
      poseB,
      tint,
      capacity: maxPerArchetype,
      count: 0,
      triangleCount
    };
    buckets.set(id, bucket);
    return bucket;
  }

  function writeTransform(mesh, idx, x, y, z, yaw, scale) {
    const arr = mesh.instanceMatrix.array;
    const o = idx * 16;
    const c = Math.cos(yaw) * scale;
    const s = Math.sin(yaw) * scale;
    arr[o] = c;
    arr[o + 1] = 0;
    arr[o + 2] = -s;
    arr[o + 3] = 0;
    arr[o + 4] = 0;
    arr[o + 5] = scale;
    arr[o + 6] = 0;
    arr[o + 7] = 0;
    arr[o + 8] = s;
    arr[o + 9] = 0;
    arr[o + 10] = c;
    arr[o + 11] = 0;
    arr[o + 12] = x;
    arr[o + 13] = y;
    arr[o + 14] = z;
    arr[o + 15] = 1;
  }

  function beginFrame() {
    if (disposed) return;
    for (const b of buckets.values()) b.count = 0;
  }

  function pushHuman(input) {
    if (disposed) return false;
    const arch = input.archetype && entries.has(input.archetype) ? input.archetype : 'tea_host';
    const b = ensureBucket(arch);
    if (!b || b.count >= b.capacity) return false;
    const i = b.count++;
    const scale = input.scale ?? 1;
    writeTransform(b.mesh, i, input.x, input.y, input.z, input.yaw, scale);
    const o4 = i * 4;
    const o3 = i * 3;
    const pa = b.poseA.array;
    const pb = b.poseB.array;
    const ti = b.tint.array;
    pa[o4] = input.phase ?? 0;
    pa[o4 + 1] = input.strideAmp ?? 0.65;
    pa[o4 + 2] = input.headYaw ?? 0;
    pa[o4 + 3] = input.headPitch ?? 0;
    const clampedLean = Math.max(-0.35, Math.min(0.35, input.lean ?? 0));
    pb[o4] = (input.hasUmbrella ? 1 : 0) + clampedLean;
    pb[o4 + 1] = input.breathePhase ?? 0;
    pb[o4 + 2] = input.bob ?? 0;
    pb[o4 + 3] = 0;
    const tone = input.toneScale ?? 1;
    ti[o3] = tone * (input.warmTint ?? 1);
    ti[o3 + 1] = tone;
    ti[o3 + 2] = tone * (2 - (input.warmTint ?? 1));

    if (input.hasUmbrella && (b.entry.flags & 2) === 0) {
      const ub = ensureBucket('umbrella');
      if (ub && ub.count < ub.capacity) {
        const ui = ub.count++;
        const umbScale = scale * (b.entry.rigHeight / 50);
        writeTransform(ub.mesh, ui, input.x, input.y, input.z, input.yaw, umbScale);
        const u4 = ui * 4;
        const u3 = ui * 3;
        ub.poseA.array[u4] = 0;
        ub.poseA.array[u4 + 1] = 0;
        ub.poseA.array[u4 + 2] = 0;
        ub.poseA.array[u4 + 3] = 0;
        ub.poseB.array[u4] = 0;
        ub.poseB.array[u4 + 1] = input.breathePhase ?? 0;
        ub.poseB.array[u4 + 2] = input.bob ?? 0;
        ub.poseB.array[u4 + 3] = 0;
        hexToLinearTint(input.umbrellaHex || input.accentHex || '#c86d51', ub.tint.array, u3);
      }
    }
    return true;
  }

  function pushAnimal(input) {
    if (disposed) return false;
    const b = ensureBucket(input.species);
    if (!b || b.count >= b.capacity) return false;
    const i = b.count++;
    writeTransform(b.mesh, i, input.x, input.y, input.z, input.yaw, input.scale ?? 1);
    const o4 = i * 4;
    const o3 = i * 3;
    const pa = b.poseA.array;
    const pb = b.poseB.array;
    const ti = b.tint.array;
    pa[o4] = input.phase ?? 0;
    pa[o4 + 1] = input.gaitAmp ?? 0.55;
    pa[o4 + 2] = input.headYaw ?? 0;
    pa[o4 + 3] = input.grazePitch ?? 0;
    pb[o4] = 0;
    pb[o4 + 1] = input.breathePhase ?? 0;
    pb[o4 + 2] = input.bob ?? 0;
    pb[o4 + 3] = 0;
    const tone = input.toneScale ?? 1;
    ti[o3] = tone;
    ti[o3 + 1] = tone;
    ti[o3 + 2] = tone;
    return true;
  }

  function markAttrDirty(attr, elemCount) {
    if (typeof attr.clearUpdateRanges === 'function' && typeof attr.addUpdateRange === 'function') {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, elemCount);
    }
    attr.needsUpdate = true;
  }

  function commitFrame() {
    if (disposed) return { humans: 0, animals: 0, drawCalls: 0 };
    let humans = 0;
    let animals = 0;
    let drawCalls = 0;
    for (const b of buckets.values()) {
      b.mesh.count = b.count;
      b.mesh.visible = b.count > 0;
      if (b.count === 0) continue;
      markAttrDirty(b.mesh.instanceMatrix, b.count * 16);
      markAttrDirty(b.poseA, b.count * 4);
      markAttrDirty(b.poseB, b.count * 4);
      markAttrDirty(b.tint, b.count * 3);
      drawCalls++;
      if (b.entry.kind === 0) humans += b.count;
      else if (b.entry.kind === 1) animals += b.count;
    }
    return { humans, animals, drawCalls };
  }

  function getStats() {
    let totalTemplateTriangles = 0;
    let humanArchetypes = 0;
    let animalSpecies = 0;
    for (const b of buckets.values()) {
      totalTemplateTriangles += b.triangleCount;
      if (b.entry.kind === 0) humanArchetypes++;
      else if (b.entry.kind === 1) animalSpecies++;
    }
    return {
      availableEntries: entries.size,
      activeBuckets: buckets.size,
      humanArchetypes,
      animalSpecies,
      totalTemplateTriangles
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const b of buckets.values()) {
      group.remove(b.mesh);
      b.geometry.dispose();
      b.material.dispose();
      b.depthMaterial.dispose();
    }
    buckets.clear();
  }

  return { group, beginFrame, pushHuman, pushAnimal, commitFrame, getStats, dispose };
}
