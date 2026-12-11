// WebGL2 GPU Articulated Crowd, Real-Action Motion Atlas, Semantic Re-Dyeing & Pixel Prop Renderer
// for PLSF v2 "figure" detail packs.
// - Lazily decodes genuine pixel-layer-studio figure-mode meshes on demand and evicts idle GPU buckets (LRU)
//   so walking indefinitely through a streaming world keeps VRAM strictly bounded.
// - Plays real studio actions (walk, run, jump, dance, swim, parent+baby cradle/peekaboo, 2-person highfive/chat/selfie)
//   via a single WebGL2 RGBA32F DataTexture motion atlas using quaternion nlerp skinning in the vertex shader.
// - Re-dyes clothing & hair across 4 semantic slots (top, bottom, hair, accent) with luminance-preserving cloth folds
//   while keeping sculpted faces/eyes/lips/skin (slot 0) 100% authentic.
// - Strictly <= 11 WebGL2 vertex attribute slots (position, normal, color, instanceMatrix[4], aPartDye, iPoseA, iPoseB, iDye).
import { decodePlsfPack } from './pine-figure-baker.mjs';

const LINEAR16 = Uint16Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return Math.round(65535 * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
});

/**
 * Pack '#rrggbb' into a 21-bit integer (7 bits/channel, 0..2,097,151) exact in IEEE-754 float32.
 * Returns 0 when hex is empty/null (meaning "preserve original baked color").
 */
export function packHexRgb21(hex) {
  if (!hex || hex.length < 7) return 0;
  const r = Math.min(127, parseInt(hex.slice(1, 3), 16) >> 1);
  const g = Math.min(127, parseInt(hex.slice(3, 5), 16) >> 1);
  const b = Math.min(127, parseInt(hex.slice(5, 7), 16) >> 1);
  // Guarantee non-zero if a valid color was supplied (even pure black -> 1)
  return Math.max(1, (r << 14) | (g << 7) | b);
}

/**
 * Build a Three.js RGBA FloatType DataTexture from a decoded PLSF v2 motionAtlas.
 * Layout: width = framesPerClip * 12 * 2 texels, height = clipCount rows.
 *   texel (col)     = (dPosX, dPosY, dPosZ, 0) normalized by sourceRigHeight
 *   texel (col + 1) = (qx, qy, qz, qw) unit quaternion in Three.js coordinates
 */
export function buildMotionAtlasTexture(THREE, motionAtlas) {
  if (!motionAtlas || motionAtlas.clipCount <= 0 || motionAtlas.framesPerClip <= 0) {
    // 1x1 dummy identity texture so shader uniform is always valid
    const dummy = new Float32Array([0, 0, 0, 0]);
    const tex = new THREE.DataTexture(dummy, 1, 1, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;
    return { texture: tex, width: 1, height: 1, framesPerClip: 1, hasAtlas: 0 };
  }
  const { clipCount, framesPerClip, dx, dy, dz, qx, qy, qz, qw } = motionAtlas;
  const width = framesPerClip * 12 * 2;
  const height = clipCount;
  const data = new Float32Array(width * height * 4);
  const invD = 1 / 4096;
  const invQ = 1 / 32767;

  for (let c = 0; c < clipCount; c++) {
    for (let f = 0; f < framesPerClip; f++) {
      for (let p = 0; p < 12; p++) {
        const rec = (c * framesPerClip + f) * 12 + p;
        const texelIdx = (c * width + (f * 12 + p) * 2) * 4;
        data[texelIdx] = dx[rec] * invD;
        data[texelIdx + 1] = dy[rec] * invD;
        data[texelIdx + 2] = dz[rec] * invD;
        data[texelIdx + 3] = 0;
        data[texelIdx + 4] = qx[rec] * invQ;
        data[texelIdx + 5] = qy[rec] * invQ;
        data[texelIdx + 6] = qz[rec] * invQ;
        data[texelIdx + 7] = qw[rec] * invQ;
      }
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return { texture: tex, width, height, framesPerClip, hasAtlas: 1 };
}

/**
 * Decode a single PLSF v2 entry into a ready-to-render Three.js BufferGeometry
 * in right-handed Three coordinates (+X left, +Y up, +Z forward), plus per-slot base luminance.
 */
export function buildPlsfBufferGeometry(THREE, entry) {
  let totalQuads = 0;
  for (const l of entry.layers) totalQuads += l.quadCount;

  const vertCount = totalQuads * 4;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Int8Array(vertCount * 3);
  const colors = new Uint16Array(vertCount * 3);
  const partDye = new Float32Array(vertCount);
  const indices = vertCount > 65535 ? new Uint32Array(totalQuads * 6) : new Uint16Array(totalQuads * 6);

  const mpu = entry.metersPerUnit;
  const pal = entry.paletteRgb;
  const origin = [0, 0, 0];
  const pPine = [0, 0, 0];
  const nPine = [0, 0, 0];

  const lumaSum = [0, 0, 0, 0, 0, 0];
  const lumaCnt = [0, 0, 0, 0, 0, 0];

  let quadCursor = 0;
  for (const layer of entry.layers) {
    const d = layer.density;
    origin[0] = layer.nx / 2 - layer.ox * d;
    origin[1] = layer.ny / 2 - layer.oy * d;
    origin[2] = -layer.oz * d;
    const invD = mpu / d;

    const {
      axisDirPart,
      dyeSlot: dyePlane,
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
      colorHi,
      quadCount
    } = layer;

    for (let f = 0; f < quadCount; f++, quadCursor++) {
      const adp = axisDirPart[f];
      const axis = adp & 3;
      const front = (adp & 4) !== 0;
      const partId = (adp >>> 4) & 15;
      const slot = dyePlane ? dyePlane[f] & 7 : 0;
      const packedPartDye = partId + slot * 16;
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
      const r8 = pal[cBase];
      const g8 = pal[cBase + 1];
      const b8 = pal[cBase + 2];
      const cr = LINEAR16[r8];
      const cg = LINEAR16[g8];
      const cb = LINEAR16[b8];

      if (slot >= 1 && slot <= 4) {
        const weight = wVal * hVal;
        lumaSum[slot] += ((0.299 * r8 + 0.587 * g8 + 0.114 * b8) / 255) * weight;
        lumaCnt[slot] += weight;
      }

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
        partDye[vi] = packedPartDye;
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
  geo.setAttribute('aPartDye', new THREE.BufferAttribute(partDye, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const pivots = entry.pivots.map((p) => new THREE.Vector3(p[1] * mpu, p[2] * mpu, p[0] * mpu));
  const avg = (s) => (lumaCnt[s] > 0 ? Math.max(0.14, Math.min(0.88, lumaSum[s] / lumaCnt[s])) : 0.45);
  const dyeBaseLuma = new THREE.Vector4(avg(1), avg(2), avg(3), avg(4));
  const rigScale = entry.rigHeight * mpu;

  return { geometry: geo, pivots, dyeBaseLuma, rigScale, triangleCount: totalQuads * 2 };
}

const GLSL_KINEMATICS_PREAMBLE = /* glsl */ `
attribute float aPartDye;
attribute vec4 iPoseA;
attribute vec4 iPoseB;
uniform vec3 uPivots[12];
uniform int uRigKind;
uniform int uRigFlags;
uniform float uRigScale;
uniform sampler2D uMotionAtlas;
uniform int uAtlasFrames;
uniform int uHasAtlas;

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
vec3 pineQuatRot(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

void pineApplySkin(inout vec3 pos, inout vec3 nrm) {
  int packed = int(aPartDye + 0.5);
  int part = packed - (packed / 16) * 16;

  // Scenery & carried props (uRigKind == 2)
  if (uRigKind == 2) {
    bool isUmbrella = (uRigFlags & 8) != 0;
    bool isWindFoliage = (uRigFlags & 4) != 0;
    if (isUmbrella) {
      float breeze = sin(iPoseB.y * 1.1) * 0.025;
      pos = pineRotZ(pos, breeze);
      nrm = pineRotZ(nrm, breeze);
      pos.y += iPoseB.z;
    } else if (isWindFoliage) {
      float sway = sin(iPoseA.x + pos.x * 1.3 + pos.z * 1.1) * iPoseA.y;
      float hFactor = clamp(pos.y * 0.45, 0.0, 1.35);
      pos.x += sway * hFactor;
      pos.z += sway * 0.42 * hFactor;
    }
    return;
  }

  // Genuine pixel-layer-studio figure-mode human rig (uRigKind == 0)
  if (uRigKind == 0) {
    bool isCyclist = (uRigFlags & 2) != 0;
    if (part == 11) {
      pos.y += sin(iPoseA.y * 2.0) * 0.004 * iPoseB.w;
      return;
    }

    // Real Motion Atlas GPU skinning (when iPoseA.x >= -0.5 and atlas available)
    if (!isCyclist && uHasAtlas == 1 && iPoseA.x >= -0.5) {
      int clipIdx = int(iPoseA.x + 0.5);
      float u = fract(iPoseA.y);
      float fFloat = u * float(uAtlasFrames);
      int f0 = int(floor(fFloat));
      if (f0 >= uAtlasFrames) f0 = 0;
      int f1 = f0 + 1;
      if (f1 >= uAtlasFrames) f1 = 0;
      float frac = fract(fFloat);

      int col0 = (f0 * 12 + part) * 2;
      int col1 = (f1 * 12 + part) * 2;
      vec4 d0 = texelFetch(uMotionAtlas, ivec2(col0, clipIdx), 0);
      vec4 q0 = texelFetch(uMotionAtlas, ivec2(col0 + 1, clipIdx), 0);
      vec4 d1 = texelFetch(uMotionAtlas, ivec2(col1, clipIdx), 0);
      vec4 q1 = texelFetch(uMotionAtlas, ivec2(col1 + 1, clipIdx), 0);
      if (dot(q0, q1) < 0.0) q1 = -q1;
      vec4 q = normalize(mix(q0, q1, frac));
      vec3 dPos = mix(d0.xyz, d1.xyz, frac) * uRigScale;
      vec3 piv = uPivots[part];
      pos = piv + dPos + pineQuatRot(q, pos - piv);
      nrm = pineQuatRot(q, nrm);

      // Subtle additive head glance for lively awareness
      if (part == 2) {
        float hy = iPoseA.z;
        float hp = iPoseA.w;
        if (abs(hy) + abs(hp) > 0.002) {
          vec3 headOrigin = piv + dPos;
          vec3 rel = pos - headOrigin;
          rel = pineRotX(rel, hp);
          nrm = pineRotX(nrm, hp);
          rel = pineRotY(rel, hy);
          nrm = pineRotY(nrm, hy);
          pos = headOrigin + rel;
        }
      }
      pos.y += iPoseB.z;
      return;
    }

    // Procedural fallback for cyclists & umbrella rain-walkers (iPoseA.x < -0.5)
    float phase = iPoseA.y;
    float amp = iPoseB.w;
    float headYaw = iPoseA.z;
    float headPitch = iPoseA.w;
    float aux = iPoseB.x;
    float breathe = iPoseB.y;
    float bob = iPoseB.z;
    float stride = sin(phase) * amp;
    float breathY = sin(breathe) * 0.008;

    if (isCyclist) {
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

    float hasUmbrella = step(0.5, aux);
    float lean = aux - hasUmbrella;
    float torsoTwist = -stride * 0.045;
    float torsoLean = lean + abs(stride) * 0.032;

    if (part == 2) {
      pos = pineRotX(pos - uPivots[2], headPitch);
      nrm = pineRotX(nrm, headPitch);
      pos = pineRotY(pos, headYaw) + uPivots[2];
      nrm = pineRotY(nrm, headYaw);
    } else if (part == 3 || part == 4) {
      float shA = stride * 0.36;
      float elA = -max(0.0, -stride) * 0.24 - 0.05 * amp;
      if (part == 4) {
        pos = pineRotX(pos - uPivots[4], elA) + uPivots[4];
        nrm = pineRotX(nrm, elA);
      }
      pos = pineRotX(pos - uPivots[3], shA) + uPivots[3];
      nrm = pineRotX(nrm, shA);
    } else if (part == 5 || part == 6) {
      float shA = mix(-stride * 0.36, -0.92, hasUmbrella);
      float elA = mix(-max(0.0, stride) * 0.24 - 0.05 * amp, -0.78, hasUmbrella);
      if (part == 6) {
        pos = pineRotX(pos - uPivots[6], elA) + uPivots[6];
        nrm = pineRotX(nrm, elA);
      }
      pos = pineRotX(pos - uPivots[5], shA) + uPivots[5];
      nrm = pineRotX(nrm, shA);
    } else if (part == 7 || part == 8) {
      float thA = -stride * 0.34;
      float knA = max(0.0, -cos(phase)) * amp * 0.36;
      if (part == 8) {
        pos = pineRotX(pos - uPivots[8], knA) + uPivots[8];
        nrm = pineRotX(nrm, knA);
      }
      pos = pineRotX(pos - uPivots[7], thA) + uPivots[7];
      nrm = pineRotX(nrm, thA);
    } else if (part == 9 || part == 10) {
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
  float phase = iPoseA.x;
  float amp = iPoseA.y;
  float headYaw = iPoseA.z;
  float graze = iPoseA.w;
  float breathe = iPoseB.y;
  float bob = iPoseB.z;
  float stride = sin(phase) * amp;
  float breathY = sin(breathe) * 0.008;
  bool isBiped = (uRigFlags & 1) != 0;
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

const GLSL_DYE_PREAMBLE = /* glsl */ `
attribute vec4 iDye;
uniform vec4 uDyeBaseLuma;

vec3 pineUnpackRgb21(float packed) {
  float r = floor(packed / 16384.0);
  float rem = packed - r * 16384.0;
  float g = floor(rem / 128.0);
  float b = rem - g * 128.0;
  return clamp(vec3(r, g, b) / 127.0, 0.0, 1.0);
}

vec3 pineShadeRgb(vec3 linCol) {
  int packed = int(aPartDye + 0.5);
  int dyeSlot = packed / 16;
  float tone = (uRigKind == 0 && iPoseA.x < -0.5) ? 1.0 : max(0.25, iPoseB.w);

  // Umbrella / prop tint via iDye.x
  if (uRigKind == 2) {
    if (iDye.x > 0.5) {
      vec3 tintLin = pow(pineUnpackRgb21(iDye.x), vec3(2.2));
      return linCol * tintLin * tone;
    }
    return linCol * tone;
  }

  // Human 4-slot semantic luminance-preserving cloth/hair re-dyeing (slot 0 = face/skin ALWAYS preserved!)
  if (uRigKind == 0 && dyeSlot >= 1 && dyeSlot <= 4) {
    float targetPack = 0.0;
    float refLuma = 0.45;
    if (dyeSlot == 1) { targetPack = iDye.x; refLuma = uDyeBaseLuma.x; }
    else if (dyeSlot == 2) { targetPack = iDye.y; refLuma = uDyeBaseLuma.y; }
    else if (dyeSlot == 3) { targetPack = iDye.z; refLuma = uDyeBaseLuma.z; }
    else if (dyeSlot == 4) { targetPack = iDye.w; refLuma = uDyeBaseLuma.w; }
    if (targetPack > 0.5) {
      vec3 targetSrgb = pineUnpackRgb21(targetPack);
      float srgbLuma = dot(pow(max(linCol, vec3(0.0)), vec3(1.0 / 2.2)), vec3(0.299, 0.587, 0.114));
      float fold = clamp(srgbLuma / max(refLuma, 0.12), 0.34, 1.52);
      vec3 dyedSrgb = clamp(targetSrgb * fold, 0.0, 1.0);
      return pow(dyedSrgb, vec3(2.2)) * tone;
    }
  }
  return linCol * tone;
}

vec3 pineApplyDyeVColor(vec3 c) { return pineShadeRgb(c); }
vec4 pineApplyDyeVColor(vec4 c) { return vec4(pineShadeRgb(c.rgb), c.a); }
`;

export function createPineFigureMaterials(THREE, pivots, dyeBaseLuma, rigScale, rigKind, rigFlags, atlasInfo) {
  const uniforms = {
    uPivots: { value: pivots },
    uDyeBaseLuma: { value: dyeBaseLuma },
    uRigKind: { value: rigKind },
    uRigFlags: { value: rigFlags },
    uRigScale: { value: rigScale },
    uMotionAtlas: { value: atlasInfo.texture },
    uAtlasFrames: { value: atlasInfo.framesPerClip },
    uHasAtlas: { value: atlasInfo.hasAtlas }
  };

  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.customProgramCacheKey = () => `pine-figure-v2-${rigKind}-${rigFlags}-${atlasInfo.hasAtlas}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${GLSL_KINEMATICS_PREAMBLE}
${GLSL_DYE_PREAMBLE}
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
  vColor = pineApplyDyeVColor(vColor);
#endif
`
      );
  };

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.customProgramCacheKey = () => `pine-figure-depth-v2-${rigKind}-${rigFlags}-${atlasInfo.hasAtlas}`;
  depthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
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

/**
 * Create a lazy WebGL2 GPU crowd renderer backed by an uncompressed PLSF v2 Uint8Array.
 */
export function createPineFigureCrowd(THREE, plsfBytes, options = {}) {
  const maxPerArchetype = options.maxPerArchetype ?? 48;
  const maxActiveBuckets = options.maxActiveBuckets ?? 26;
  const idleEvictFrames = options.idleEvictFrames ?? 360;
  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;
  const { entries, motionAtlas } = decodePlsfPack(plsfBytes);
  const atlasInfo = buildMotionAtlasTexture(THREE, motionAtlas);

  const group = new THREE.Group();
  group.name = 'PineFigureCrowd';
  const buckets = new Map();
  let disposed = false;
  let frameSeq = 0;

  function disposeBucket(b) {
    group.remove(b.mesh);
    b.geometry.dispose();
    b.material.dispose();
    b.depthMaterial.dispose();
    buckets.delete(b.id);
  }

  function ensureBucket(id) {
    if (disposed) return null;
    const existing = buckets.get(id);
    if (existing) return existing;
    const entry = entries.get(id);
    if (!entry) return null;

    const { geometry, pivots, dyeBaseLuma, rigScale, triangleCount } = buildPlsfBufferGeometry(THREE, entry);
    const poseA = new THREE.InstancedBufferAttribute(new Float32Array(maxPerArchetype * 4), 4);
    const poseB = new THREE.InstancedBufferAttribute(new Float32Array(maxPerArchetype * 4), 4);
    const dye = new THREE.InstancedBufferAttribute(new Float32Array(maxPerArchetype * 4), 4);
    poseA.setUsage(THREE.DynamicDrawUsage);
    poseB.setUsage(THREE.DynamicDrawUsage);
    dye.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('iPoseA', poseA);
    geometry.setAttribute('iPoseB', poseB);
    geometry.setAttribute('iDye', dye);

    const { material, depthMaterial } = createPineFigureMaterials(
      THREE,
      pivots,
      dyeBaseLuma,
      rigScale,
      entry.kind,
      entry.flags,
      atlasInfo
    );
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
      dye,
      capacity: maxPerArchetype,
      count: 0,
      lastUsedFrame: frameSeq,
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

  function getClipInfo(clipId) {
    if (!motionAtlas) return null;
    const idx = motionAtlas.clipIndexById.get(clipId);
    if (idx === undefined) return null;
    return motionAtlas.clips[idx];
  }

  function getArchetypeIds(kind = null) {
    const out = [];
    for (const e of entries.values()) {
      if (kind === null || e.kind === kind) out.push(e.id);
    }
    return out;
  }

  function beginFrame() {
    if (disposed) return;
    frameSeq++;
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
    const pa = b.poseA.array;
    const pb = b.poseB.array;
    const dy = b.dye.array;

    const isCyclist = (b.entry.flags & 2) !== 0;
    let clipIdx = -1;
    let clipNorm = 0;
    if (!isCyclist && !input.hasUmbrella && motionAtlas) {
      if (typeof input.clip === 'string') {
        const info = getClipInfo(input.clip);
        if (info) {
          clipIdx = info.index;
          clipNorm =
            input.clipNorm !== undefined
              ? input.clipNorm
              : ((input.clipTime ?? 0) / Math.max(0.1, info.duration)) % 1;
          if (clipNorm < 0) clipNorm += 1;
        }
      } else if (typeof input.clipIndex === 'number' && input.clipIndex >= 0 && input.clipIndex < motionAtlas.clipCount) {
        clipIdx = input.clipIndex;
        const dur = motionAtlas.clips[clipIdx].duration;
        clipNorm = input.clipNorm !== undefined ? input.clipNorm : ((input.clipTime ?? 0) / Math.max(0.1, dur)) % 1;
        if (clipNorm < 0) clipNorm += 1;
      }
    }

    if (clipIdx >= 0) {
      pa[o4] = clipIdx;
      pa[o4 + 1] = clipNorm;
      pa[o4 + 2] = input.headYaw ?? 0;
      pa[o4 + 3] = input.headPitch ?? 0;
      pb[o4] = 0;
      pb[o4 + 1] = input.breathePhase ?? 0;
      pb[o4 + 2] = input.bob ?? 0;
      pb[o4 + 3] = input.toneScale ?? 1;
    } else {
      pa[o4] = -1;
      pa[o4 + 1] = input.phase ?? 0;
      pa[o4 + 2] = input.headYaw ?? 0;
      pa[o4 + 3] = input.headPitch ?? 0;
      const clampedLean = Math.max(-0.35, Math.min(0.35, input.lean ?? 0));
      pb[o4] = (input.hasUmbrella ? 1 : 0) + clampedLean;
      pb[o4 + 1] = input.breathePhase ?? 0;
      pb[o4 + 2] = input.bob ?? 0;
      pb[o4 + 3] = input.strideAmp ?? 0.65;
    }

    dy[o4] = input.topHex ? packHexRgb21(input.topHex) : 0;
    dy[o4 + 1] = input.bottomHex ? packHexRgb21(input.bottomHex) : 0;
    dy[o4 + 2] = input.hairHex ? packHexRgb21(input.hairHex) : 0;
    dy[o4 + 3] = input.accentHex ? packHexRgb21(input.accentHex) : 0;

    if (input.hasUmbrella && !isCyclist) {
      const ub = ensureBucket('umbrella');
      if (ub && ub.count < ub.capacity) {
        const ui = ub.count++;
        const umbScale = scale * (b.entry.rigHeight / 50);
        writeTransform(ub.mesh, ui, input.x, input.y, input.z, input.yaw, umbScale);
        const u4 = ui * 4;
        ub.poseA.array[u4] = 0;
        ub.poseA.array[u4 + 1] = 0;
        ub.poseA.array[u4 + 2] = 0;
        ub.poseA.array[u4 + 3] = 0;
        ub.poseB.array[u4] = 0;
        ub.poseB.array[u4 + 1] = input.breathePhase ?? 0;
        ub.poseB.array[u4 + 2] = input.bob ?? 0;
        ub.poseB.array[u4 + 3] = input.toneScale ?? 1;
        ub.dye.array[u4] = packHexRgb21(input.umbrellaHex || input.accentHex || '#c86d51');
        ub.dye.array[u4 + 1] = 0;
        ub.dye.array[u4 + 2] = 0;
        ub.dye.array[u4 + 3] = 0;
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
    const pa = b.poseA.array;
    const pb = b.poseB.array;
    const dy = b.dye.array;
    pa[o4] = input.phase ?? 0;
    pa[o4 + 1] = input.gaitAmp ?? 0.55;
    pa[o4 + 2] = input.headYaw ?? 0;
    pa[o4 + 3] = input.grazePitch ?? 0;
    pb[o4] = 0;
    pb[o4 + 1] = input.breathePhase ?? 0;
    pb[o4 + 2] = input.bob ?? 0;
    pb[o4 + 3] = input.toneScale ?? 1;
    dy[o4] = 0;
    dy[o4 + 1] = 0;
    dy[o4 + 2] = 0;
    dy[o4 + 3] = 0;
    return true;
  }

  function pushProp(input) {
    if (disposed) return false;
    const b = ensureBucket(input.propId);
    if (!b || b.count >= b.capacity) return false;
    const i = b.count++;
    writeTransform(b.mesh, i, input.x, input.y, input.z, input.yaw ?? 0, input.scale ?? 1);
    const o4 = i * 4;
    const pa = b.poseA.array;
    const pb = b.poseB.array;
    const dy = b.dye.array;
    pa[o4] = input.swayPhase ?? 0;
    pa[o4 + 1] = input.swayAmp ?? 0.04;
    pa[o4 + 2] = 0;
    pa[o4 + 3] = 0;
    pb[o4] = 0;
    pb[o4 + 1] = input.swayPhase ?? 0;
    pb[o4 + 2] = 0;
    pb[o4 + 3] = input.toneScale ?? 1;
    dy[o4] = input.tintHex ? packHexRgb21(input.tintHex) : 0;
    dy[o4 + 1] = 0;
    dy[o4 + 2] = 0;
    dy[o4 + 3] = 0;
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
    if (disposed) return { humans: 0, animals: 0, props: 0, drawCalls: 0 };
    let humans = 0;
    let animals = 0;
    let props = 0;
    let drawCalls = 0;
    const evictCandidates = [];

    for (const b of buckets.values()) {
      b.mesh.count = b.count;
      b.mesh.visible = b.count > 0;
      if (b.count === 0) {
        if (buckets.size > maxActiveBuckets && frameSeq - b.lastUsedFrame > idleEvictFrames) {
          evictCandidates.push(b);
        }
        continue;
      }
      b.lastUsedFrame = frameSeq;
      markAttrDirty(b.mesh.instanceMatrix, b.count * 16);
      markAttrDirty(b.poseA, b.count * 4);
      markAttrDirty(b.poseB, b.count * 4);
      markAttrDirty(b.dye, b.count * 4);
      drawCalls++;
      if (b.entry.kind === 0) humans += b.count;
      else if (b.entry.kind === 1) animals += b.count;
      else props += b.count;
    }

    // Evict stale unused archetypes past capacity so infinite walking keeps VRAM bounded
    for (const b of evictCandidates) {
      if (buckets.size <= maxActiveBuckets) break;
      disposeBucket(b);
    }

    return { humans, animals, props, drawCalls };
  }

  function getStats() {
    let totalTemplateTriangles = 0;
    let humanArchetypes = 0;
    let animalSpecies = 0;
    let propTypes = 0;
    for (const b of buckets.values()) {
      totalTemplateTriangles += b.triangleCount;
      if (b.entry.kind === 0) humanArchetypes++;
      else if (b.entry.kind === 1) animalSpecies++;
      else propTypes++;
    }
    return {
      availableEntries: entries.size,
      motionClips: motionAtlas ? motionAtlas.clipCount : 0,
      activeBuckets: buckets.size,
      humanArchetypes,
      animalSpecies,
      propTypes,
      totalTemplateTriangles
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const b of Array.from(buckets.values())) disposeBucket(b);
    buckets.clear();
    if (atlasInfo.texture && typeof atlasInfo.texture.dispose === 'function') {
      atlasInfo.texture.dispose();
    }
  }

  return {
    group,
    beginFrame,
    pushHuman,
    pushAnimal,
    pushProp,
    commitFrame,
    getClipInfo,
    getArchetypeIds,
    getStats,
    dispose
  };
}
