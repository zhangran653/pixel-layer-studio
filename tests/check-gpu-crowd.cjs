// Verify the 8 new 3D pixel animals in PineWorld and the WebGL2 GPU articulated crowd/wildlife adapter.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

async function main() {
  const ctx = vm.createContext({ structuredClone, crypto: webcrypto });
  for (const [, source] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)) {
    if (source === 'src/studio/preset-browser.js') break;
    vm.runInContext(read(source), ctx, { filename: source });
  }
  const { PineWorld: world, PineAnimals: animals, LayerLocale: locale } = ctx;
  assert.ok(animals && typeof animals.SPECIES === 'object');
  assert.equal(world.families.animals, '动物与生灵');

  const expectedAnimals = ['deer', 'horse', 'sheep', 'giraffe', 'elephant', 'zebra', 'bear', 'flamingo'];
  for (const id of expectedAnimals) {
    assert.ok(world.items.has(id), 'missing PineWorld animal item: ' + id);
    const entry = world.items.get(id);
    assert.equal(entry.family, 'animals');
    assert.notEqual(locale.englishName('items', entry), entry.label, 'missing English item name for ' + id);
    const { body, model } = world.geometry(id, 'standard');
    assert.ok(body.nx > 0 && body.ny > 0 && body.nz > 0);
    assert.ok(model.colors.some((c) => c !== 0), 'empty voxel grid for ' + id);
  }

  const THREE = await import(pathToFileURL(path.join(root, 'vendor/three-r187/three.module.js')).href);
  const {
    createPineGpuCrowd,
    PINE_HUMAN_ARCHETYPES,
    PINE_ANIMAL_SPECIES
  } = await import(pathToFileURL(path.join(root, 'src/three/pine-gpu-crowd.mjs')).href);

  assert.equal(PINE_HUMAN_ARCHETYPES.length, 8);
  assert.deepEqual(PINE_ANIMAL_SPECIES, expectedAnimals);

  const crowd = createPineGpuCrowd(THREE, { eagerCompile: true });
  const stats = crowd.getStats();
  assert.equal(stats.humanArchetypes, 8);
  assert.equal(stats.animalSpecies, 8);
  assert.ok(stats.totalTemplateTriangles > 20000 && stats.totalTemplateTriangles < 120000);

  crowd.beginFrame();
  for (let i = 0; i < PINE_HUMAN_ARCHETYPES.length; i++) {
    assert.equal(
      crowd.pushHuman({
        archetype: PINE_HUMAN_ARCHETYPES[i],
        x: i * 1.5,
        y: 0,
        z: 0,
        yaw: 0.3,
        phase: i * 0.5,
        hasUmbrella: i % 2 === 0
      }),
      true
    );
  }
  for (let i = 0; i < PINE_ANIMAL_SPECIES.length; i++) {
    assert.equal(
      crowd.pushAnimal({
        species: PINE_ANIMAL_SPECIES[i],
        x: i * 2.0,
        y: 0,
        z: 4,
        yaw: -0.4,
        phase: i * 0.4,
        grazePitch: 0.35
      }),
      true
    );
  }
  const flushed = crowd.endFrame();
  assert.deepEqual(flushed, { humans: 8, animals: 8, activeBatches: 16 });

  // Verify shader onBeforeCompile hooks produce valid GLSL vertex shaders for both Lambert & Depth shadow materials
  for (const child of crowd.group.children) {
    const lambertShader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n#include <color_vertex>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n}'
    };
    child.material.onBeforeCompile(lambertShader);
    assert.ok(lambertShader.vertexShader.includes('pineEvalPart'));
    assert.ok(lambertShader.vertexShader.includes('pineResolvePalette'));
    assert.equal(lambertShader.uniforms.uPivots.value.length, 13);

    const depthShader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}'
    };
    child.customDepthMaterial.onBeforeCompile(depthShader);
    assert.ok(depthShader.vertexShader.includes('pineEvalPart'));
  }

  crowd.dispose();
  assert.equal(crowd.group.children.length, 0);
  console.log('PineGpuCrowd & 8 pixel animals verified:', stats);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
