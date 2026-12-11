// WebGL2 GPU Soft-Sculpted Figurine Crowd, Real-Action Motion Atlas, Semantic Re-Dyeing & Pixel Prop Renderer
// for PLSF v3 packs:
// - Reconstructs Taubin-smoothed watertight surfaces with continuous area-weighted vertex normals,
//   contrast-gated smooth color blending (silky skin/cloth gradients + razor-sharp eyes/lips), and 3D baked AO.
// - Renders with Soft Clay / Miniature Figurine wrapped-diffuse lighting + warm terminator glow + velvet Fresnel rim.
// - Plays 55 real pixel-layer-studio actions via WebGL2 RGBA32F DataTexture motion atlas + smooth GPU cross-clip pose blending + LRU bucket eviction.
// - Strictly <= 11 WebGL2 vertex attribute slots (position, normal, color, instanceMatrix[4], aPartDye, iPoseA, iPoseB, iDye).
import { FACE_CORNERS, decodePlsfPack } from './pine-figure-baker.mjs';

const LINEAR16 = Uint16Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return Math.round(65535 * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
});

export function packHexRgb21(hex) {
  if (!hex || hex.length < 7) return 0;
  const r = Math.min(127, parseInt(hex.slice(1, 3), 16) >> 1);
  const g = Math.min(127, parseInt(hex.slice(3, 5), 16) >> 1);
  const b = Math.min(127, parseInt(hex.slice(5, 7), 16) >> 1);
  return Math.max(1, (r << 14) | (g << 7) | b);
}

export function buildMotionAtlasTexture(THREE, motionAtlas) {
  if (!motionAtlas || motionAtlas.clipCount <= 0 || motionAtlas.framesPerClip <= 0) {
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
 * Decode a PLSF v3 entry into a smooth-sculpted indexed Three.js BufferGeometry with:
 * - Taubin-smoothed shared vertex positions (zero 90-degree LEGO staircase silhouettes)
 * - Continuous area-weighted smooth normals (zero flat cubic lighting jumps)
 * - Contrast-gated vertex color blending (silky skin/cloth/fur gradients + crisp eyes/lips/seams)
 * - Pre-baked 3D voxel hemisphere ambient occlusion (warm contact depth in creases)
 */
export function buildPlsfBufferGeometry(THREE, entry) {
  const mpu = entry.metersPerUnit;
  const pal = entry.paletteRgb;
  const lumaSum = [0, 0, 0, 0, 0, 0];
  const lumaCnt = [0, 0, 0, 0, 0, 0];

  const posOut = [];
  const nrmOut = [];
  const colOut = [];
  const pdOut = [];
  const idxOut = [];

  for (let li = 0; li < entry.layers.length; li++) {
    const layer = entry.layers[li];
    const {
      nx, ny, nz, density: d, ox, oy, oz,
      surfVoxelCount: S, vertCount: V, softArch,
      faceMask, svXLo, svXHi, svYLo, svYHi, svZLo, svZHi,
      svPartDye, svColorLo, svColorHi, dVx, dVy, dVz, ao
    } = layer;

    if (S === 0 || V === 0) continue;

    const origX = nx / 2 - ox * d;
    const origY = ny / 2 - oy * d;
    const origZ = -oz * d;
    const invD = mpu / d;

    // 1. Deterministically assign corner vertex IDs (exact mirror of baker order) & count quads
    const strideV1 = nx + 1;
    const strideV2 = (nx + 1) * (ny + 1);
    const gridV = new Int32Array((nx + 1) * (ny + 1) * (nz + 1)).fill(-1);
    const px3 = new Float32Array(V);
    const py3 = new Float32Array(V);
    const pz3 = new Float32Array(V);
    let nextV = 0;

    let totalFaces = 0;
    for (let s = 0; s < S; s++) {
      let m = faceMask[s];
      while (m) { totalFaces++; m &= m - 1; }
    }

    const qV = new Int32Array(totalFaces * 4);
    const qR = new Uint8Array(totalFaces);
    const qG = new Uint8Array(totalFaces);
    const qB = new Uint8Array(totalFaces);
    const qPD = new Uint8Array(totalFaces);
    const qFNx = softArch ? new Float32Array(totalFaces) : null;
    const qFNy = softArch ? new Float32Array(totalFaces) : null;
    const qFNz = softArch ? new Float32Array(totalFaces) : null;
    const vDeg = new Uint16Array(V);

    let qIdx = 0;
    const inv254 = 1 / 254;
    for (let s = 0; s < S; s++) {
      const mask = faceMask[s];
      if (!mask) continue;
      const x = svXHi ? svXLo[s] | (svXHi[s] << 8) : svXLo[s];
      const y = svYHi ? svYLo[s] | (svYHi[s] << 8) : svYLo[s];
      const z = svZHi ? svZLo[s] | (svZHi[s] << 8) : svZLo[s];
      const pd = svPartDye[s];
      const slot = (pd >>> 4) & 7;
      const ci = svColorHi ? svColorLo[s] | (svColorHi[s] << 8) : svColorLo[s];
      const cBase = ci * 3;
      const r8 = pal[cBase], g8 = pal[cBase + 1], b8 = pal[cBase + 2];

      if (slot >= 1 && slot <= 4) {
        lumaSum[slot] += (0.299 * r8 + 0.587 * g8 + 0.114 * b8) / 255;
        lumaCnt[slot] += 1;
      }

      for (let f = 0; f < 6; f++) {
        if ((mask & (1 << f)) === 0) continue;
        const cs = FACE_CORNERS[f];
        const qOff = qIdx * 4;
        for (let c = 0; c < 4; c++) {
          const cx = x + cs[c][0];
          const cy = y + cs[c][1];
          const cz = z + cs[c][2];
          const k = cx + cy * strideV1 + cz * strideV2;
          let vid = gridV[k];
          if (vid < 0) {
            vid = nextV++;
            gridV[k] = vid;
            const gx = cx + dVx[vid] * inv254;
            const gy = cy + dVy[vid] * inv254;
            const gz = cz + dVz[vid] * inv254;
            // Even permutation Pine(X,Y,Z) -> Three(x=Y, y=Z, z=X)
            px3[vid] = (gy - origY) * invD;
            py3[vid] = (gz - origZ) * invD;
            pz3[vid] = (gx - origX) * invD;
          }
          qV[qOff + c] = vid;
          vDeg[vid]++;
        }
        qR[qIdx] = r8;
        qG[qIdx] = g8;
        qB[qIdx] = b8;
        qPD[qIdx] = pd;
        qIdx++;
      }
    }

    // 2. Accumulate smooth area-weighted vertex normals across smoothed quad positions
    const nrmX = new Float32Array(V);
    const nrmY = new Float32Array(V);
    const nrmZ = new Float32Array(V);
    for (let q = 0; q < totalFaces; q++) {
      const qOff = q * 4;
      const i0 = qV[qOff], i1 = qV[qOff + 1], i2 = qV[qOff + 2], i3 = qV[qOff + 3];
      const ax = px3[i2] - px3[i0], ay = py3[i2] - py3[i0], az = pz3[i2] - pz3[i0];
      const bx = px3[i3] - px3[i1], by = py3[i3] - py3[i1], bz = pz3[i3] - pz3[i1];
      const nxq = ay * bz - az * by;
      const nyq = az * bx - ax * bz;
      const nzq = ax * by - ay * bx;
      nrmX[i0] += nxq; nrmY[i0] += nyq; nrmZ[i0] += nzq;
      nrmX[i1] += nxq; nrmY[i1] += nyq; nrmZ[i1] += nzq;
      nrmX[i2] += nxq; nrmY[i2] += nyq; nrmZ[i2] += nzq;
      nrmX[i3] += nxq; nrmY[i3] += nyq; nrmZ[i3] += nzq;
      if (qFNx) {
        const l = Math.hypot(nxq, nyq, nzq) || 1;
        qFNx[q] = nxq / l; qFNy[q] = nyq / l; qFNz[q] = nzq / l;
      }
    }
    for (let v = 0; v < V; v++) {
      const l = Math.hypot(nrmX[v], nrmY[v], nrmZ[v]) || 1;
      nrmX[v] /= l; nrmY[v] /= l; nrmZ[v] /= l;
    }

    // 3. Build CSR incident face table per corner vertex v (zero object allocations)
    const vStart = new Int32Array(V + 1);
    for (let v = 0; v < V; v++) vStart[v + 1] = vStart[v] + vDeg[v];
    const vCursor = vStart.slice(0, V);
    const vIncFace = new Int32Array(totalFaces * 4);
    for (let q = 0; q < totalFaces; q++) {
      const qOff = q * 4;
      for (let c = 0; c < 4; c++) {
        const v = qV[qOff + c];
        vIncFace[vCursor[v]++] = q;
      }
    }

    // 4. Emit deduplicated smooth GPU vertices with exact 8-bit feature-preserving colors + whisper-soft AO
    const qGpuV = new Int32Array(totalFaces * 4);
    const localColor = new Int32Array(12);
    const localMeta = new Int32Array(12);
    const localGpu = new Int32Array(12);
    const isHuman = entry.kind === 0;
    const isHumanHead = isHuman && li === 1;
    // pixel-layer-studio 1.19.12 already hand-paints warm/cool skin & cloth shading; keep AO whisper-soft so faces stay luminous!
    const aoFloor = isHumanHead ? 0.94 : isHuman ? 0.89 : 0.84;
    const aoGain = 1.0 - aoFloor;

    for (let v = 0; v < V; v++) {
      const start = vStart[v];
      const end = vStart[v + 1];
      if (start === end) continue;
      const deg = end - start;
      const aoMul = aoFloor + aoGain * (ao[v] / 255);
      const vx = px3[v], vy = py3[v], vz = pz3[v];
      const snx = nrmX[v], sny = nrmY[v], snz = nrmZ[v];
      let localCount = 0;

      for (let k = start; k < end; k++) {
        const f = vIncFace[k];
        const fPD = qPD[f];
        const fSlot = (fPD >>> 4) & 7;
        const fR = qR[f], fG = qG[f], fB = qB[f];
        // Tight contrast gate on faces (<= 18) keeps eyes, lashes, blush & storybook lips 100% razor-clean!
        const threshold = isHumanHead && fSlot === 0 ? 18 : isHuman && fSlot === 0 ? 28 : softArch ? 36 : 56;

        let sumR = fR, sumG = fG, sumB = fB, cnt = 1;
        for (let j = start; j < end; j++) {
          if (j === k) continue;
          const g = vIncFace[j];
          if (qPD[g] !== fPD) continue;
          const diff = Math.abs(qR[g] - fR) + Math.abs(qG[g] - fG) + Math.abs(qB[g] - fB);
          if (diff <= threshold) {
            sumR += qR[g]; sumG += qG[g]; sumB += qB[g]; cnt++;
          }
        }
        const br = Math.round(sumR / cnt);
        const bg = Math.round(sumG / cnt);
        const bb = Math.round(sumB / cnt);

        let fnx = snx, fny = sny, fnz = snz;
        let archDirTag = 0;
        if (softArch && qFNx) {
          // Architectural wood/iron props keep gentle handcrafted sheen without looking blobby
          fnx = snx * 0.58 + qFNx[f] * 0.42;
          fny = sny * 0.58 + qFNy[f] * 0.42;
          fnz = snz * 0.58 + qFNz[f] * 0.42;
          const nl = Math.hypot(fnx, fny, fnz) || 1;
          fnx /= nl; fny /= nl; fnz /= nl;
          archDirTag = (Math.round((fnx + 1) * 3) << 4) | (Math.round((fny + 1) * 3) << 2) | Math.round((fnz + 1) * 3);
        }

        // Exact 8-bit RGB + partDye deduplication (zero 6-bit banding on delicate skin gradients!)
        const colorKey = (br << 16) | (bg << 8) | bb;
        const metaKey = (fPD & 255) | (archDirTag << 8);
        let gpuIdx = -1;
        for (let m = 0; m < localCount; m++) {
          if (localColor[m] === colorKey && localMeta[m] === metaKey) { gpuIdx = localGpu[m]; break; }
        }
        if (gpuIdx < 0) {
          gpuIdx = pdOut.length;
          posOut.push(vx, vy, vz);
          nrmOut.push(
            Math.max(-127, Math.min(127, Math.round(fnx * 127))),
            Math.max(-127, Math.min(127, Math.round(fny * 127))),
            Math.max(-127, Math.min(127, Math.round(fnz * 127)))
          );
          colOut.push(
            Math.min(65535, Math.round(LINEAR16[br] * aoMul)),
            Math.min(65535, Math.round(LINEAR16[bg] * aoMul)),
            Math.min(65535, Math.round(LINEAR16[bb] * aoMul))
          );
          pdOut.push((fPD & 15) + fSlot * 16);
          if (localCount < 12) {
            localColor[localCount] = colorKey;
            localMeta[localCount] = metaKey;
            localGpu[localCount] = gpuIdx;
            localCount++;
          }
        }

        // Attach gpuIdx to matching corner(s) of face f
        const qOff = f * 4;
        for (let c = 0; c < 4; c++) {
          if (qV[qOff + c] === v) qGpuV[qOff + c] = gpuIdx;
        }
      }
      if (deg > 0) continue;
    }

    // 5. Emit 2 triangles per smoothed quad using shortest diagonal to prevent saddle pinches
    for (let q = 0; q < totalFaces; q++) {
      const qOff = q * 4;
      const g0 = qGpuV[qOff], g1 = qGpuV[qOff + 1], g2 = qGpuV[qOff + 2], g3 = qGpuV[qOff + 3];
      const i0 = qV[qOff], i1 = qV[qOff + 1], i2 = qV[qOff + 2], i3 = qV[qOff + 3];
      const d02 = (px3[i2] - px3[i0]) ** 2 + (py3[i2] - py3[i0]) ** 2 + (pz3[i2] - pz3[i0]) ** 2;
      const d13 = (px3[i3] - px3[i1]) ** 2 + (py3[i3] - py3[i1]) ** 2 + (pz3[i3] - pz3[i1]) ** 2;
      if (d02 <= d13) {
        idxOut.push(g0, g1, g2, g0, g2, g3);
      } else {
        idxOut.push(g0, g1, g3, g1, g2, g3);
      }
    }
  }

  const vertCount = pdOut.length;
  const positions = Float32Array.from(posOut);
  const normals = Int8Array.from(nrmOut);
  const colors = Uint16Array.from(colOut);
  const partDye = Float32Array.from(pdOut);
  const indices = vertCount > 65535 ? Uint32Array.from(idxOut) : Uint16Array.from(idxOut);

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

  return { geometry: geo, pivots, dyeBaseLuma, rigScale, triangleCount: idxOut.length / 3 };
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

void pineSampleAtlas(int clipIdx, float normU, int part, out vec3 outDPos, out vec4 outQ) {
  float u = fract(normU);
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
  outQ = normalize(mix(q0, q1, frac));
  outDPos = mix(d0.xyz, d1.xyz, frac) * uRigScale;
}

void pineApplySkin(inout vec3 pos, inout vec3 nrm) {
  int packed = int(aPartDye + 0.5);
  int part = packed - (packed / 16) * 16;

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

  if (uRigKind == 0) {
    bool isCyclist = (uRigFlags & 2) != 0;
    if (part == 11) {
      pos.y += sin(iPoseA.y * 2.0) * 0.004 * iPoseB.w;
      return;
    }

    if (!isCyclist && uHasAtlas == 1 && iPoseA.x >= -0.5) {
      int clipIdx = int(iPoseA.x + 0.5);
      vec3 dPos;
      vec4 q;
      pineSampleAtlas(clipIdx, iPoseA.y, part, dPos, q);

      // Smooth cross-clip GPU pose blending (iPoseB.x = prevClipIdx, iPoseB.y = prevNorm, iPoseB.z = blendAlpha)
      if (iPoseB.x >= -0.5 && iPoseB.z < 0.999) {
        int prevClip = int(iPoseB.x + 0.5);
        vec3 prevDPos;
        vec4 prevQ;
        pineSampleAtlas(prevClip, iPoseB.y, part, prevDPos, prevQ);
        if (dot(prevQ, q) < 0.0) prevQ = -prevQ;
        float alpha = clamp(iPoseB.z, 0.0, 1.0);
        q = normalize(mix(prevQ, q, alpha));
        dPos = mix(prevDPos, dPos, alpha);
      }

      vec3 piv = uPivots[part];
      pos = piv + dPos + pineQuatRot(q, pos - piv);
      nrm = pineQuatRot(q, nrm);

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
      return;
    }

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
        if (part == 8) { pos = pineRotX(pos - uPivots[8], sh) + uPivots[8]; nrm = pineRotX(nrm, sh); }
        pos = pineRotX(pos - uPivots[7], th) + uPivots[7]; nrm = pineRotX(nrm, th);
      } else if (part == 9 || part == 10) {
        float th = sin(phase) * 0.24 * amp;
        float sh = max(0.0, -cos(phase)) * 0.28 * amp;
        if (part == 10) { pos = pineRotX(pos - uPivots[10], sh) + uPivots[10]; nrm = pineRotX(nrm, sh); }
        pos = pineRotX(pos - uPivots[9], th) + uPivots[9]; nrm = pineRotX(nrm, th);
      } else if (part == 2) {
        pos = pineRotX(pos - uPivots[2], headPitch); nrm = pineRotX(nrm, headPitch);
        pos = pineRotY(pos, headYaw) + uPivots[2]; nrm = pineRotY(nrm, headYaw);
      }
      pos.y += breathY + sin(phase * 2.0) * 0.005 * amp;
      return;
    }

    float hasUmbrella = step(0.5, aux);
    float lean = aux - hasUmbrella;
    float torsoTwist = -stride * 0.045;
    float torsoLean = lean + abs(stride) * 0.032;

    if (part == 2) {
      pos = pineRotX(pos - uPivots[2], headPitch); nrm = pineRotX(nrm, headPitch);
      pos = pineRotY(pos, headYaw) + uPivots[2]; nrm = pineRotY(nrm, headYaw);
    } else if (part == 3 || part == 4) {
      float shA = stride * 0.36;
      float elA = -max(0.0, -stride) * 0.24 - 0.05 * amp;
      if (part == 4) { pos = pineRotX(pos - uPivots[4], elA) + uPivots[4]; nrm = pineRotX(nrm, elA); }
      pos = pineRotX(pos - uPivots[3], shA) + uPivots[3]; nrm = pineRotX(nrm, shA);
    } else if (part == 5 || part == 6) {
      float shA = mix(-stride * 0.36, -0.92, hasUmbrella);
      float elA = mix(-max(0.0, stride) * 0.24 - 0.05 * amp, -0.78, hasUmbrella);
      if (part == 6) { pos = pineRotX(pos - uPivots[6], elA) + uPivots[6]; nrm = pineRotX(nrm, elA); }
      pos = pineRotX(pos - uPivots[5], shA) + uPivots[5]; nrm = pineRotX(nrm, shA);
    } else if (part == 7 || part == 8) {
      float thA = -stride * 0.34;
      float knA = max(0.0, -cos(phase)) * amp * 0.36;
      if (part == 8) { pos = pineRotX(pos - uPivots[8], knA) + uPivots[8]; nrm = pineRotX(nrm, knA); }
      pos = pineRotX(pos - uPivots[7], thA) + uPivots[7]; nrm = pineRotX(nrm, thA);
    } else if (part == 9 || part == 10) {
      float thA = stride * 0.34;
      float knA = max(0.0, cos(phase)) * amp * 0.36;
      if (part == 10) { pos = pineRotX(pos - uPivots[10], knA) + uPivots[10]; nrm = pineRotX(nrm, knA); }
      pos = pineRotX(pos - uPivots[9], thA) + uPivots[9]; nrm = pineRotX(nrm, thA);
    }
    if (part >= 1 && part <= 6) {
      pos = pineRotX(pos - uPivots[0], torsoLean); nrm = pineRotX(nrm, torsoLean);
      pos = pineRotY(pos, torsoTwist) + uPivots[0]; nrm = pineRotY(nrm, torsoTwist);
      pos.y += breathY;
    }
    pos.y += bob;
    return;
  }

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
    pos = pineRotX(pos - uPivots[2], graze * 0.42); nrm = pineRotX(nrm, graze * 0.42);
    pos = pineRotY(pos, headYaw) + uPivots[2]; nrm = pineRotY(nrm, headYaw);
  }
  if (part == 1 || part == 2) {
    float neckA = graze * 0.58 + sin(phase * 2.0) * amp * 0.04;
    pos = pineRotX(pos - uPivots[1], neckA) + uPivots[1]; nrm = pineRotX(nrm, neckA);
  } else if (part == 3 || part == 4) {
    float uA = -stride * 0.42, lA = max(0.0, -cos(phase)) * amp * 0.42;
    if (part == 4) { pos = pineRotX(pos - uPivots[4], lA) + uPivots[4]; nrm = pineRotX(nrm, lA); }
    pos = pineRotX(pos - uPivots[3], uA) + uPivots[3]; nrm = pineRotX(nrm, uA);
  } else if (part == 5 || part == 6) {
    float uA = stride * 0.42, lA = max(0.0, cos(phase)) * amp * 0.42;
    if (part == 6) { pos = pineRotX(pos - uPivots[6], lA) + uPivots[6]; nrm = pineRotX(nrm, lA); }
    pos = pineRotX(pos - uPivots[5], uA) + uPivots[5]; nrm = pineRotX(nrm, uA);
  } else if (!isBiped && (part == 7 || part == 8)) {
    float uA = stride * 0.42, lA = max(0.0, cos(phase)) * amp * 0.36;
    if (part == 8) { pos = pineRotX(pos - uPivots[8], lA) + uPivots[8]; nrm = pineRotX(nrm, lA); }
    pos = pineRotX(pos - uPivots[7], uA) + uPivots[7]; nrm = pineRotX(nrm, uA);
  } else if (!isBiped && (part == 9 || part == 10)) {
    float uA = -stride * 0.42, lA = max(0.0, -cos(phase)) * amp * 0.36;
    if (part == 10) { pos = pineRotX(pos - uPivots[10], lA) + uPivots[10]; nrm = pineRotX(nrm, lA); }
    pos = pineRotX(pos - uPivots[9], uA) + uPivots[9]; nrm = pineRotX(nrm, uA);
  } else if (part == 11) {
    pos = pineRotY(pos - uPivots[11], tailWag) + uPivots[11]; nrm = pineRotY(nrm, tailWag);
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

  if (uRigKind == 2) {
    if (iDye.x > 0.5) {
      vec3 tintLin = pow(pineUnpackRgb21(iDye.x), vec3(2.2));
      return linCol * tintLin * tone;
    }
    return linCol * tone;
  }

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

const GLSL_HUMAN_STUDIO_LAMBERT = /* glsl */ `
varying vec3 vViewPosition;
struct LambertMaterial {
  vec3 diffuseColor;
  float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  // pixel-layer-studio 1.19.12 already paints analytic 3D cheek, nose, hair & cloth shading into vertex colors;
  // ultra-gentle directional weighting (0.82..1.0) eliminates voxel-staircase normal ripples on cheeks while preserving full world day/dusk/night light tint!
  float halfNL = saturate( dot( geometryNormal, directLight.direction ) * 0.5 + 0.5 );
  float studioNL = 0.82 + 0.18 * halfNL;
  reflectedLight.directDiffuse += studioNL * 0.86 * directLight.color * BRDF_Lambert( material.diffuseColor );
  float fresnel = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.2 );
  reflectedLight.indirectDiffuse += fresnel * 0.06 * directLight.color * material.diffuseColor * 0.32;
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * 1.28 * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;

const GLSL_SOFT_CLAY_LAMBERT = /* glsl */ `
varying vec3 vViewPosition;
struct LambertMaterial {
  vec3 diffuseColor;
  float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float rawNL = dot( geometryNormal, directLight.direction );
  float wrappedNL = clamp( ( rawNL + 0.52 ) / 1.52, 0.0, 1.0 );
  float softNL = mix( wrappedNL, wrappedNL * wrappedNL, 0.10 );
  float sssBand = pow( clamp( 1.0 - abs( rawNL ), 0.0, 1.0 ), 2.2 ) * 0.07;
  vec3 irradiance = ( softNL + sssBand * vec3( 1.06, 0.96, 0.88 ) ) * directLight.color;
  reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
  float fresnel = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.9 );
  float rimLight = fresnel * ( 0.08 + 0.11 * saturate( rawNL * 0.5 + 0.5 ) );
  reflectedLight.indirectDiffuse += rimLight * directLight.color * material.diffuseColor * 0.36;
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * 1.18 * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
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
  material.customProgramCacheKey = () => `pine-figure-v3-softclay-${rigKind}-${rigFlags}-${atlasInfo.hasAtlas}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_KINEMATICS_PREAMBLE}\n${GLSL_DYE_PREAMBLE}\n`)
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
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_lambert_pars_fragment>',
      rigKind === 0 ? GLSL_HUMAN_STUDIO_LAMBERT : GLSL_SOFT_CLAY_LAMBERT
    );
  };

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.customProgramCacheKey = () => `pine-figure-depth-v3-${rigKind}-${rigFlags}-${atlasInfo.hasAtlas}`;
  depthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_KINEMATICS_PREAMBLE}\n`)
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

export function createPineFigureCrowd(THREE, plsfBytes, options = {}) {
  const maxPerArchetype = options.maxPerArchetype ?? 48;
  const maxActiveBuckets = options.maxActiveBuckets ?? 26;
  const idleEvictFrames = options.idleEvictFrames ?? 360;
  const castShadow = options.castShadow ?? true;
  // Default receiveShadow=false so coarse world shadow maps never paint black self-shadowing acne on faces!
  const receiveShadow = options.receiveShadow ?? false;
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
      THREE, pivots, dyeBaseLuma, rigScale, entry.kind, entry.flags, atlasInfo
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
      id, entry, mesh, geometry, material, depthMaterial,
      poseA, poseB, dye, capacity: maxPerArchetype, count: 0, lastUsedFrame: frameSeq, triangleCount
    };
    buckets.set(id, bucket);
    return bucket;
  }

  function writeTransform(mesh, idx, x, y, z, yaw, scale) {
    const arr = mesh.instanceMatrix.array;
    const o = idx * 16;
    const c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
    arr[o] = c; arr[o + 1] = 0; arr[o + 2] = -s; arr[o + 3] = 0;
    arr[o + 4] = 0; arr[o + 5] = scale; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = s; arr[o + 9] = 0; arr[o + 10] = c; arr[o + 11] = 0;
    arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
  }

  function getClipInfo(clipId) {
    if (!motionAtlas) return null;
    const idx = motionAtlas.clipIndexById.get(clipId);
    return idx === undefined ? null : motionAtlas.clips[idx];
  }

  function getArchetypeIds(kind = null) {
    const out = [];
    for (const e of entries.values()) if (kind === null || e.kind === kind) out.push(e.id);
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
    const pa = b.poseA.array, pb = b.poseB.array, dy = b.dye.array;

    const isCyclist = (b.entry.flags & 2) !== 0;
    let clipIdx = -1, clipNorm = 0;
    if (!isCyclist && !input.hasUmbrella && motionAtlas) {
      if (typeof input.clip === 'string') {
        const info = getClipInfo(input.clip);
        if (info) {
          clipIdx = info.index;
          clipNorm = input.clipNorm !== undefined ? input.clipNorm : ((input.clipTime ?? 0) / Math.max(0.1, info.duration)) % 1;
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
      let prevIdx = -1, prevNorm = 0, blendAlpha = 1;
      if (input.prevClip && input.blendAlpha !== undefined && input.blendAlpha < 0.999) {
        const pInfo = getClipInfo(input.prevClip);
        if (pInfo) {
          prevIdx = pInfo.index;
          prevNorm = input.prevClipNorm !== undefined ? input.prevClipNorm : 0;
          blendAlpha = Math.max(0, Math.min(1, input.blendAlpha));
        }
      }
      pa[o4] = clipIdx; pa[o4 + 1] = clipNorm; pa[o4 + 2] = input.headYaw ?? 0; pa[o4 + 3] = input.headPitch ?? 0;
      pb[o4] = prevIdx; pb[o4 + 1] = prevNorm; pb[o4 + 2] = blendAlpha; pb[o4 + 3] = input.toneScale ?? 1;
    } else {
      pa[o4] = -1; pa[o4 + 1] = input.phase ?? 0; pa[o4 + 2] = input.headYaw ?? 0; pa[o4 + 3] = input.headPitch ?? 0;
      const clampedLean = Math.max(-0.35, Math.min(0.35, input.lean ?? 0));
      pb[o4] = (input.hasUmbrella ? 1 : 0) + clampedLean; pb[o4 + 1] = input.breathePhase ?? 0;
      pb[o4 + 2] = input.bob ?? 0; pb[o4 + 3] = input.strideAmp ?? 0.65;
    }

    dy[o4] = input.topHex ? packHexRgb21(input.topHex) : 0;
    dy[o4 + 1] = input.bottomHex ? packHexRgb21(input.bottomHex) : 0;
    dy[o4 + 2] = input.hairHex ? packHexRgb21(input.hairHex) : 0;
    dy[o4 + 3] = input.accentHex ? packHexRgb21(input.accentHex) : 0;

    if (input.hasUmbrella && !isCyclist) {
      const ub = ensureBucket('umbrella');
      if (ub && ub.count < ub.capacity) {
        const ui = ub.count++;
        writeTransform(ub.mesh, ui, input.x, input.y, input.z, input.yaw, scale * (b.entry.rigHeight / 50));
        const u4 = ui * 4;
        ub.poseA.array[u4] = 0; ub.poseA.array[u4 + 1] = 0; ub.poseA.array[u4 + 2] = 0; ub.poseA.array[u4 + 3] = 0;
        ub.poseB.array[u4] = 0; ub.poseB.array[u4 + 1] = input.breathePhase ?? 0;
        ub.poseB.array[u4 + 2] = input.bob ?? 0; ub.poseB.array[u4 + 3] = input.toneScale ?? 1;
        ub.dye.array[u4] = packHexRgb21(input.umbrellaHex || input.accentHex || '#c86d51');
        ub.dye.array[u4 + 1] = 0; ub.dye.array[u4 + 2] = 0; ub.dye.array[u4 + 3] = 0;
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
    const pa = b.poseA.array, pb = b.poseB.array, dy = b.dye.array;
    pa[o4] = input.phase ?? 0; pa[o4 + 1] = input.gaitAmp ?? 0.55;
    pa[o4 + 2] = input.headYaw ?? 0; pa[o4 + 3] = input.grazePitch ?? 0;
    pb[o4] = 0; pb[o4 + 1] = input.breathePhase ?? 0; pb[o4 + 2] = input.bob ?? 0; pb[o4 + 3] = input.toneScale ?? 1;
    dy[o4] = 0; dy[o4 + 1] = 0; dy[o4 + 2] = 0; dy[o4 + 3] = 0;
    return true;
  }

  function pushProp(input) {
    if (disposed) return false;
    const b = ensureBucket(input.propId);
    if (!b || b.count >= b.capacity) return false;
    const i = b.count++;
    writeTransform(b.mesh, i, input.x, input.y, input.z, input.yaw ?? 0, input.scale ?? 1);
    const o4 = i * 4;
    const pa = b.poseA.array, pb = b.poseB.array, dy = b.dye.array;
    pa[o4] = input.swayPhase ?? 0; pa[o4 + 1] = input.swayAmp ?? 0.04; pa[o4 + 2] = 0; pa[o4 + 3] = 0;
    pb[o4] = 0; pb[o4 + 1] = input.swayPhase ?? 0; pb[o4 + 2] = 0; pb[o4 + 3] = input.toneScale ?? 1;
    dy[o4] = input.tintHex ? packHexRgb21(input.tintHex) : 0; dy[o4 + 1] = 0; dy[o4 + 2] = 0; dy[o4 + 3] = 0;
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
    let humans = 0, animals = 0, props = 0, drawCalls = 0;
    const evictCandidates = [];
    for (const b of buckets.values()) {
      b.mesh.count = b.count;
      b.mesh.visible = b.count > 0;
      if (b.count === 0) {
        if (buckets.size > maxActiveBuckets && frameSeq - b.lastUsedFrame > idleEvictFrames) evictCandidates.push(b);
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
    for (const b of evictCandidates) {
      if (buckets.size <= maxActiveBuckets) break;
      disposeBucket(b);
    }
    return { humans, animals, props, drawCalls };
  }

  function getStats() {
    let totalTemplateTriangles = 0, humanArchetypes = 0, animalSpecies = 0, propTypes = 0;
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
    if (atlasInfo.texture && typeof atlasInfo.texture.dispose === 'function') atlasInfo.texture.dispose();
  }

  return { group, beginFrame, pushHuman, pushAnimal, pushProp, commitFrame, getClipInfo, getArchetypeIds, getStats, dispose };
}
