const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { pathToFileURL } = require('node:url');

async function main() {
  const root = path.join(__dirname, '..');
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const ctx = vm.createContext({ structuredClone, crypto: webcrypto });
  for (const [, src] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)) {
    if (src === 'src/studio/preset-browser.js') break;
    vm.runInContext(read(src), ctx, { filename: src });
  }
  Object.assign(ctx, vm.runInContext('({ createSliceActor, studioProps, activityMotion })', ctx));

  const baker = await import(pathToFileURL(path.join(root, 'src/three/pine-figure-baker.mjs')).href);
  const crowdMod = await import(pathToFileURL(path.join(root, 'src/three/pine-figure-crowd.mjs')).href);

  // 1. Bake Motion Atlas (55 real studio tracks)
  const atlas = baker.bakeMotionAtlas(ctx, baker.DEFAULT_MOTION_CLIPS, 24);
  assert.ok(atlas.clips.length >= 55, `expected >= 55 motion clips, got ${atlas.clips.length}`);
  const cradleBIdx = atlas.clips.findIndex((c) => c.id === 'cradle_b');
  assert.ok(cradleBIdx >= 0);
  let maxBabyLift = 0;
  for (let f = 0; f < atlas.framesPerClip; f++) {
    maxBabyLift = Math.max(maxBabyLift, atlas.dy[(cradleBIdx * atlas.framesPerClip + f) * 12 + 1] / 4096);
  }
  assert.ok(maxBabyLift > 0.85, `cradle_b lift too small: ${maxBabyLift}`);

  // 2. Bake PLSF v3 soft-sculpted meshes (Taubin relaxation + 3D voxel AO + semantic dyeSlot)
  const human = baker.bakeFigureCharacter(ctx, { id: 'tea_host', preset: 'look_tea_host' });
  const randAdult = baker.bakeFigureCharacter(ctx, { id: 'rand_adult_01', randomSeed: 10103, base: 'adult' });
  const randBaby = baker.bakeFigureCharacter(ctx, { id: 'rand_baby_01', randomSeed: 141421, base: 'baby' });
  assert.equal(human.layers.length, 2);
  assert.equal(randAdult.layers.length, 2);
  assert.equal(randBaby.layers.length, 2);

  // Verify Taubin relaxation actually softened corners (non-zero smooth displacements) and AO varies in crevices
  let nonZeroDisp = 0;
  let minAo = 255, maxAo = 0;
  const seenParts = new Set();
  const seenDyeSlots = new Set();
  for (const l of randAdult.layers) {
    for (let i = 0; i < l.vertCount; i++) {
      if (l.dVx[i] !== 0 || l.dVy[i] !== 0 || l.dVz[i] !== 0) nonZeroDisp++;
      if (l.ao[i] < minAo) minAo = l.ao[i];
      if (l.ao[i] > maxAo) maxAo = l.ao[i];
    }
    for (const pd of l.svPartDye) {
      seenParts.add(pd & 15);
      seenDyeSlots.add((pd >>> 4) & 7);
    }
  }
  assert.ok(nonZeroDisp > 5000, `expected strong Taubin smoothing displacements, got ${nonZeroDisp}`);
  assert.ok(minAo < 180 && maxAo >= 245, `expected realistic 3D AO range, got ${minAo}..${maxAo}`);
  for (let p = 0; p <= 10; p++) assert.ok(seenParts.has(p), `missing partId ${p}`);
  assert.ok(seenDyeSlots.has(0) && seenDyeSlots.has(1) && seenDyeSlots.has(2) && seenDyeSlots.has(3));

  const deer = baker.bakeFigureAnimal(ctx, { id: 'deer', density: 1.85 });
  const bench = baker.bakeFigureWorldProp(ctx, { id: 'bench', windSway: false, architectural: true });
  const blossom = baker.bakeFigureWorldProp(ctx, { id: 'blossom', windSway: true, architectural: false });
  const umb = baker.bakeFigureUmbrella(ctx);
  assert.ok(deer.layers[0].quadCount > 3000);
  assert.ok(bench.layers[0].quadCount > 300);
  assert.ok(blossom.layers[0].quadCount > 1500);

  // 3. Round-trip PLSF v3 encode -> decode
  const packed = baker.encodePlsfPack([human, randAdult, randBaby, deer, bench, blossom, umb], atlas);
  const decoded = baker.decodePlsfPack(packed);
  assert.equal(decoded.entries.size, 7);
  assert.equal(decoded.motionAtlas.clipCount, atlas.clips.length);
  assert.equal(decoded.entries.get('rand_adult_01').layers[0].vertCount, randAdult.layers[0].vertCount);
  assert.equal(decoded.entries.get('bench').layers[0].softArch, true);

  // 4. Verify smooth geometry decode (non-axis-aligned smooth normals!), soft-clay shader, <= 11 attrs & LRU eviction
  class Vec3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
  class Vec4 { constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; } }
  class DataTexture {
    constructor(data, width, height, format, type) {
      this.data = data; this.width = width; this.height = height; this.format = format; this.type = type;
    }
    dispose() { this.disposed = true; }
  }
  class Attr {
    constructor(array, itemSize, normalized = false) {
      this.array = array; this.itemSize = itemSize; this.normalized = normalized; this.needsUpdate = false;
    }
    setUsage() { return this; }
    clearUpdateRanges() {}
    addUpdateRange() {}
  }
  class BufferGeometry {
    constructor() { this.attributes = {}; this.index = null; this.disposed = false; }
    setAttribute(name, attr) { this.attributes[name] = attr; }
    setIndex(idx) { this.index = idx; }
    computeBoundingBox() {}
    computeBoundingSphere() {}
    dispose() { this.disposed = true; }
  }
  class Mat { constructor() { this.disposed = false; } dispose() { this.disposed = true; } }
  class Group {
    constructor() { this.children = []; }
    add(c) { this.children.push(c); }
    remove(c) { this.children = this.children.filter((x) => x !== c); }
  }
  class InstancedMesh {
    constructor(geo, mat, cap) {
      this.geometry = geo; this.material = mat;
      this.instanceMatrix = new Attr(new Float32Array(cap * 16), 16);
      this.count = 0; this.visible = false;
    }
  }
  const mockThree = {
    Vector3: Vec3, Vector4: Vec4, DataTexture, BufferAttribute: Attr, InstancedBufferAttribute: Attr,
    BufferGeometry, MeshLambertMaterial: Mat, MeshDepthMaterial: Mat, Group, InstancedMesh,
    RGBAFormat: 1023, FloatType: 1015, NearestFilter: 1003, DynamicDrawUsage: 35048, RGBADepthPacking: 3201
  };

  const crowd = crowdMod.createPineFigureCrowd(mockThree, packed, { maxPerArchetype: 16, maxActiveBuckets: 4, idleEvictFrames: 2 });
  crowd.beginFrame();
  assert.equal(crowd.pushHuman({ archetype: 'rand_adult_01', x: 0, y: 0, z: 0, yaw: 0.4, clip: 'cradle_a', clipNorm: 0.52, prevClip: 'peekaboo_a', prevClipNorm: 0.1, blendAlpha: 0.65, topHex: '#5a7a62' }), true);
  assert.equal(crowd.pushHuman({ archetype: 'rand_baby_01', x: 0, y: 0, z: 0, yaw: 0.4, clip: 'cradle_b', clipTime: 1.5 }), true);
  assert.equal(crowd.pushHuman({ archetype: 'tea_host', x: 2, y: 0, z: 1, yaw: 0, hasUmbrella: true }), true);
  assert.equal(crowd.pushAnimal({ species: 'deer', x: -3, y: 0, z: 4, yaw: -0.5 }), true);
  assert.equal(crowd.pushProp({ propId: 'bench', x: 3, y: 0, z: -2, yaw: 0.2 }), true);
  assert.equal(crowd.pushProp({ propId: 'blossom', x: -4, y: 0, z: -2, swayPhase: 1.2 }), true);
  const res = crowd.commitFrame();
  assert.equal(res.humans, 3);
  assert.equal(res.animals, 1);
  assert.equal(res.props, 3);

  // Verify decoded smooth normals are truly continuous organic directions (not pure +-127 axis-aligned LEGO cube normals!)
  const adultMesh = crowd.group.children.find((m) => m.name === 'pine-figure/rand_adult_01');
  const nArr = adultMesh.geometry.attributes.normal.array;
  let diagonalNormals = 0;
  for (let i = 0; i < nArr.length; i += 3) {
    const nonZeroAxes = (Math.abs(nArr[i]) > 15 ? 1 : 0) + (Math.abs(nArr[i + 1]) > 15 ? 1 : 0) + (Math.abs(nArr[i + 2]) > 15 ? 1 : 0);
    if (nonZeroAxes >= 2) diagonalNormals++;
  }
  const totalVerts = nArr.length / 3;
  assert.ok(diagonalNormals / totalVerts > 0.65, `expected smooth organic normals > 65%, got ${(diagonalNormals / totalVerts * 100).toFixed(1)}%`);

  // Verify both vertex shader AND soft-clay fragment shader injection + <= 11 WebGL2 attributes
  for (const mesh of crowd.group.children) {
    const customAttrs = Object.keys(mesh.geometry.attributes).filter((k) => !['position', 'normal', 'color'].includes(k));
    assert.ok(customAttrs.length <= 4, `too many custom attributes on ${mesh.name}`);
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <color_vertex>',
      fragmentShader: '#include <lights_lambert_pars_fragment>'
    };
    mesh.material.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.includes('pineApplySkin(pinePos, pineNrm)'));
    assert.ok(shader.vertexShader.includes('vec4 pineApplyDyeVColor(vec4 c)'));
    assert.ok(shader.vertexShader.includes('pineSampleAtlas('), 'GPU cross-clip blend sampler must be injected');
    assert.ok(
      shader.fragmentShader.includes('studioNL') || shader.fragmentShader.includes('wrappedNL'),
      'studio/soft-clay wrapped diffuse must be injected in fragmentShader'
    );
    assert.ok(shader.fragmentShader.includes('fresnel'), 'soft Fresnel rim catchlight must be injected in fragmentShader');
  }

  for (let f = 0; f < 4; f++) {
    crowd.beginFrame();
    crowd.pushHuman({ archetype: 'rand_adult_01', x: 0, y: 0, z: 0, yaw: 0, clip: 'walk', clipTime: f * 0.2 });
    crowd.commitFrame();
  }
  assert.ok(crowd.getStats().activeBuckets <= 4);

  crowd.dispose();
  assert.equal(crowd.group.children.length, 0);
  console.log(
    `figure-baker v3 soft-sculpt check OK: clips=${atlas.clips.length}, adultVerts=${totalVerts} (smoothNrm=${(diagonalNormals / totalVerts * 100).toFixed(1)}%), ao=${minAo}..${maxAo}, packed=${(packed.byteLength / 1024).toFixed(1)}KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
