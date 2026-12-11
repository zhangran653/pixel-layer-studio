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

  // 1. Bake real figure-mode character (lower body + ultra-fine face/head), figure animal, and rain umbrella
  const human = baker.bakeFigureCharacter(ctx, { id: 'tea_host', preset: 'look_tea_host' });
  assert.equal(human.layers.length, 2, 'figure-mode human must emit lower body + ultra-fine upper head layers');
  assert.ok(human.layers[0].density >= 3 && human.layers[1].density >= 4, 'figure layers must be high density');
  const seenParts = new Set();
  for (const l of human.layers) {
    for (const adp of l.axisDirPart) seenParts.add((adp >>> 4) & 15);
  }
  for (let p = 0; p <= 10; p++) {
    assert.ok(seenParts.has(p), `figure human missing anatomical partId ${p}`);
  }

  const deer = baker.bakeFigureAnimal(ctx, { id: 'deer', density: 2.0 });
  assert.ok(deer.layers[0].quadCount > 2500, 'figure deer should have rich sculpted quad density');
  const umb = baker.bakeFigureUmbrella(ctx);
  assert.ok(umb.layers[0].quadCount > 500, 'figure umbrella should have crisp canopy + handle');

  // 2. Round-trip PLSF binary encode -> decode
  const packed = baker.encodePlsfPack([human, deer, umb]);
  const decoded = baker.decodePlsfPack(packed);
  assert.equal(decoded.size, 3);
  assert.equal(decoded.get('tea_host').layers.length, 2);
  assert.equal(decoded.get('tea_host').layers[1].quadCount, human.layers[1].quadCount);
  assert.equal(decoded.get('deer').layers[0].quadCount, deer.layers[0].quadCount);

  // 3. Verify Three.js geometry build + shader compilation + <= 12 WebGL2 attributes
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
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
    BufferAttribute: Attr,
    InstancedBufferAttribute: Attr,
    BufferGeometry,
    MeshLambertMaterial: Mat,
    MeshDepthMaterial: Mat,
    Group,
    InstancedMesh,
    DynamicDrawUsage: 35048,
    RGBADepthPacking: 3201
  };

  const crowd = crowdMod.createPineFigureCrowd(mockThree, packed, { maxPerArchetype: 16 });
  crowd.beginFrame();
  assert.equal(crowd.pushHuman({ archetype: 'tea_host', x: 1, y: 0, z: 2, yaw: 0.4, hasUmbrella: true }), true);
  assert.equal(crowd.pushAnimal({ species: 'deer', x: -3, y: 0, z: 4, yaw: -0.5 }), true);
  const res = crowd.commitFrame();
  assert.equal(res.humans, 1);
  assert.equal(res.animals, 1);
  assert.equal(res.drawCalls, 3); // tea_host + umbrella + deer

  // Verify shader hooks inject valid GLSL with <= 12 total attributes (4 base + 4 instanceMatrix + 4 custom)
  for (const mesh of crowd.group.children) {
    const customAttrs = Object.keys(mesh.geometry.attributes).filter((k) => !['position', 'normal', 'color'].includes(k));
    assert.ok(customAttrs.length <= 4, `too many custom attributes on ${mesh.name}: ${customAttrs.join(',')}`);
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <color_vertex>'
    };
    mesh.material.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.includes('pineApplySkin(pinePos, pineNrm)'));
    assert.ok(shader.vertexShader.includes('vec4 pineApplyTint(vec4 c, vec3 t)'));
  }

  crowd.dispose();
  assert.equal(crowd.group.children.length, 0);
  console.log(
    `figure-baker check OK: tea_host=${human.layers[0].quadCount}+${human.layers[1].quadCount} quads, deer=${deer.layers[0].quadCount} quads, packed=${(packed.byteLength / 1024).toFixed(1)}KB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
