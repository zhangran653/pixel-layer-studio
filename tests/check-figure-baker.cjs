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

  // 1. Bake Motion Atlas (all default solo + swimming + pair/family tracks)
  const atlas = baker.bakeMotionAtlas(ctx, baker.DEFAULT_MOTION_CLIPS, 24);
  assert.ok(atlas.clips.length >= 40, `expected >= 40 baked motion clips, got ${atlas.clips.length}`);
  // Verify cradle_b lifts baby upward in Three +Y (Pine +Z > 20 units -> dy/rigH > 0.85)
  const cradleBIdx = atlas.clips.findIndex((c) => c.id === 'cradle_b');
  assert.ok(cradleBIdx >= 0, 'cradle_b clip must exist in motion atlas');
  let maxBabyLift = 0;
  for (let f = 0; f < atlas.framesPerClip; f++) {
    const rec = (cradleBIdx * atlas.framesPerClip + f) * 12 + 1; // torso
    maxBabyLift = Math.max(maxBabyLift, atlas.dy[rec] / 4096);
  }
  assert.ok(maxBabyLift > 0.85, `cradle_b should lift baby up to parent arms (got dy/rigH=${maxBabyLift.toFixed(2)})`);

  // Verify every baked quaternion is normalized
  for (let i = 0; i < atlas.qx.length; i++) {
    const len = Math.hypot(atlas.qx[i], atlas.qy[i], atlas.qz[i], atlas.qw[i]) / 32767;
    assert.ok(len > 0.98 && len < 1.02, `unnormalized quaternion at record ${i}: len=${len}`);
  }

  // 2. Bake preset human, random PineLooks adult, random baby, figure animal, PineWorld prop, and umbrella
  const human = baker.bakeFigureCharacter(ctx, { id: 'tea_host', preset: 'look_tea_host' });
  const randAdult = baker.bakeFigureCharacter(ctx, { id: 'rand_adult_01', randomSeed: 10103, base: 'adult' });
  const randBaby = baker.bakeFigureCharacter(ctx, { id: 'rand_baby_01', randomSeed: 141421, base: 'baby' });
  assert.equal(human.layers.length, 2, 'figure-mode human must emit lower body + ultra-fine upper head layers');
  assert.equal(randAdult.layers.length, 2, 'random figure adult must emit 2 figure layers');
  assert.equal(randBaby.layers.length, 2, 'random figure baby must emit 2 figure layers');

  const seenParts = new Set();
  const seenDyeSlots = new Set();
  for (const l of randAdult.layers) {
    for (const adp of l.axisDirPart) seenParts.add((adp >>> 4) & 15);
    for (const ds of l.dyeSlot) seenDyeSlots.add(ds);
  }
  for (let p = 0; p <= 10; p++) {
    assert.ok(seenParts.has(p), `random adult missing anatomical partId ${p}`);
  }
  assert.ok(seenDyeSlots.has(0) && seenDyeSlots.has(1) && seenDyeSlots.has(2) && seenDyeSlots.has(3),
    `expected semantic dyeSlots 0,1,2,3 (got ${Array.from(seenDyeSlots).join(',')})`);

  const deer = baker.bakeFigureAnimal(ctx, { id: 'deer', density: 2.0 });
  const bench = baker.bakeFigureWorldProp(ctx, { id: 'bench', windSway: false });
  const blossom = baker.bakeFigureWorldProp(ctx, { id: 'blossom', windSway: true });
  const umb = baker.bakeFigureUmbrella(ctx);
  assert.ok(deer.layers[0].quadCount > 2500);
  assert.ok(bench.layers[0].quadCount > 200);
  assert.ok(blossom.layers[0].quadCount > 800);

  // 3. Round-trip PLSF v2 binary encode -> decode (entries + motionAtlas)
  const packed = baker.encodePlsfPack([human, randAdult, randBaby, deer, bench, blossom, umb], atlas);
  const decoded = baker.decodePlsfPack(packed);
  assert.equal(decoded.entries.size, 7);
  assert.equal(decoded.motionAtlas.clipCount, atlas.clips.length);
  assert.equal(decoded.motionAtlas.framesPerClip, 24);
  assert.equal(decoded.entries.get('rand_adult_01').layers[0].dyeSlot.length, randAdult.layers[0].quadCount);
  assert.equal(decoded.entries.get('blossom').flags, 4);

  // 4. Verify Three.js geometry build, DataTexture atlas, LRU eviction, shader hooks, and <= 11 WebGL2 attributes
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  }
  class Vec4 {
    constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; }
  }
  class DataTexture {
    constructor(data, width, height, format, type) {
      this.data = data;
      this.width = width;
      this.height = height;
      this.format = format;
      this.type = type;
      this.disposed = false;
    }
    dispose() { this.disposed = true; }
  }
  class Attr {
    constructor(array, itemSize, normalized = false) {
      this.array = array;
      this.itemSize = itemSize;
      this.normalized = normalized;
      this.needsUpdate = false;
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
  class Mat {
    constructor() { this.disposed = false; }
    dispose() { this.disposed = true; }
  }
  class Group {
    constructor() { this.children = []; }
    add(c) { this.children.push(c); }
    remove(c) { this.children = this.children.filter((x) => x !== c); }
  }
  class InstancedMesh {
    constructor(geo, mat, cap) {
      this.geometry = geo;
      this.material = mat;
      this.instanceMatrix = new Attr(new Float32Array(cap * 16), 16);
      this.count = 0;
      this.visible = false;
    }
  }
  const mockThree = {
    Vector3: Vec3,
    Vector4: Vec4,
    DataTexture,
    BufferAttribute: Attr,
    InstancedBufferAttribute: Attr,
    BufferGeometry,
    MeshLambertMaterial: Mat,
    MeshDepthMaterial: Mat,
    Group,
    InstancedMesh,
    RGBAFormat: 1023,
    FloatType: 1015,
    NearestFilter: 1003,
    DynamicDrawUsage: 35048,
    RGBADepthPacking: 3201
  };

  const crowd = crowdMod.createPineFigureCrowd(mockThree, packed, {
    maxPerArchetype: 16,
    maxActiveBuckets: 4,
    idleEvictFrames: 2
  });
  crowd.beginFrame();
  assert.equal(crowd.pushHuman({
    archetype: 'rand_adult_01', x: 0, y: 0, z: 0, yaw: 0.4,
    clip: 'cradle_a', clipTime: 1.5, topHex: '#5a7a62', bottomHex: '#3c4352', hairHex: '#3e2d24'
  }), true);
  assert.equal(crowd.pushHuman({
    archetype: 'rand_baby_01', x: 0, y: 0, z: 0, yaw: 0.4,
    clip: 'cradle_b', clipTime: 1.5, topHex: '#d49a74'
  }), true);
  assert.equal(crowd.pushHuman({ archetype: 'tea_host', x: 2, y: 0, z: 1, yaw: 0, hasUmbrella: true }), true);
  assert.equal(crowd.pushAnimal({ species: 'deer', x: -3, y: 0, z: 4, yaw: -0.5 }), true);
  assert.equal(crowd.pushProp({ propId: 'bench', x: 3, y: 0, z: -2, yaw: 0.2 }), true);
  assert.equal(crowd.pushProp({ propId: 'blossom', x: -4, y: 0, z: -2, swayPhase: 1.2 }), true);
  const res = crowd.commitFrame();
  assert.equal(res.humans, 3);
  assert.equal(res.animals, 1);
  assert.equal(res.props, 3); // umbrella + bench + blossom
  assert.equal(res.drawCalls, 7);

  // Verify shader hooks inject valid GLSL with <= 11 total WebGL2 attributes (3 base + 4 instanceMatrix + 4 custom)
  for (const mesh of crowd.group.children) {
    const customAttrs = Object.keys(mesh.geometry.attributes).filter((k) => !['position', 'normal', 'color'].includes(k));
    assert.ok(customAttrs.length <= 4, `too many custom attributes on ${mesh.name}: ${customAttrs.join(',')}`);
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <color_vertex>'
    };
    mesh.material.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.includes('pineApplySkin(pinePos, pineNrm)'));
    assert.ok(shader.vertexShader.includes('vec4 pineApplyDyeVColor(vec4 c)'));
    assert.ok(shader.vertexShader.includes('texelFetch(uMotionAtlas'));
  }

  // Verify LRU bucket eviction disposes unused buckets when exceeding maxActiveBuckets
  for (let f = 0; f < 4; f++) {
    crowd.beginFrame();
    crowd.pushHuman({ archetype: 'rand_adult_01', x: 0, y: 0, z: 0, yaw: 0, clip: 'walk', clipTime: f * 0.2 });
    crowd.commitFrame();
  }
  assert.ok(crowd.getStats().activeBuckets <= 4, `LRU eviction failed, activeBuckets=${crowd.getStats().activeBuckets}`);

  crowd.dispose();
  assert.equal(crowd.group.children.length, 0);
  console.log(
    `figure-baker v2 check OK: clips=${atlas.clips.length}, cradleLift=${maxBabyLift.toFixed(2)}, randAdult=${randAdult.layers[0].quadCount}+${randAdult.layers[1].quadCount} quads, packed=${(packed.byteLength / 1024).toFixed(1)}KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
