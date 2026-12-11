// Articulated 3D pixel animals shared by PineWorld (2D/3D Studio) and the WebGL2 GPU crowd adapter.
// Sculpted at figure-detail fidelity with multi-step directional fur/coat/feather shading, expressive glint eyes,
// cupped inner ears, tapered anatomical limbs, hooves/claws, and per-part rig tagging (parts 0..11).
// Coordinates follow PineWorld's rig convention: +X forward, +Y left, +Z up (~3.4 cm per unit).
// Part IDs: 0=torso, 1=neck, 2=head, 3=flUpper, 4=flLower, 5=frUpper, 6=frLower, 7=hlUpper, 8=hlLower, 9=hrUpper, 10=hrLower, 11=tail.
const PineAnimals = (() => {
  const allRealms = Object.keys(PineWorld.realms);

  function deerCoat(x, y, z, k) {
    if (z < 17.6 || (x > 8.6 && z < 20.6)) return k.ivory;
    if (z < 19.2) return k.linen;
    const gx = Math.sin(x * 0.88 + z * 0.34) * Math.cos(y * 1.12 - z * 0.44);
    const gx2 = Math.cos(x * 1.25 - z * 0.42) * Math.sin(y * 0.96 + z * 0.31);
    if (z > 20.0 && z < 25.4 && Math.abs(y) > 1.8 && (gx > 0.64 || gx2 > 0.72)) return k.ivory;
    if (z > 25.6 && Math.abs(y) < 1.6) return k.fawnShade; // Dark dorsal stripe
    if (z > 23.6) return k.fawnLight;
    if (z < 20.4) return k.fawnShade;
    return k.fawn;
  }

  function horseCoat(x, y, z, k) {
    const sheen = Math.sin(x * 0.32) * 0.5 + (z - 26.5) * 0.14;
    if (z > 31.0 && Math.abs(y) < 1.8) return k.chestnutLight;
    if (z < 21.8) return k.chestnutShade;
    return sheen > 0.42 ? k.chestnutLight : sheen < -0.38 ? k.chestnutShade : k.chestnut;
  }

  function giraffePatches(x, y, z, k) {
    if (z < 29.2 && Math.abs(x) < 11.2) return k.linen;
    const u = x * 0.34 + Math.sin(z * 0.24) * 0.72;
    const v = z * 0.33 + Math.cos(y * 0.4) * 0.58;
    const cellX = u - Math.round(u);
    const cellZ = v - Math.round(v);
    const edge = Math.min(0.5 - Math.abs(cellX), 0.5 - Math.abs(cellZ));
    if (edge < 0.115) return k.linen;
    if (edge < 0.165) return k.amber;
    return z > 38.5 ? k.chestnutLight : k.chestnut;
  }

  function zebraStripes(x, y, z, k) {
    const wave = Math.sin(x * 1.02 + z * 0.22 + Math.sin(z * 0.28 + Math.abs(y) * 0.15) * 0.52);
    if (wave > 0.1) return z < 20.8 ? k.woolShade : k.ivory;
    return k.espresso;
  }

  function bearFur(x, y, z, k) {
    const tuft = Math.sin(x * 1.4 + y * 1.1) * Math.cos(z * 1.3 - x * 0.7);
    if (z > 25.4) return tuft > 0.2 ? k.chestnutLight : k.chestnut;
    if (z < 14.5) return k.espresso;
    if (tuft > 0.48) return k.chestnut;
    return tuft < -0.45 ? k.espresso : k.bark;
  }

  function elephantSkin(x, y, z, k) {
    const wrinkle = Math.sin(x * 1.25 + z * 0.45) + 0.5 * Math.cos(z * 1.65);
    if (z > 37.8) return k.slateLight;
    if (z < 21.5) return k.slateShade;
    return wrinkle > 0.85 ? k.slateLight : wrinkle < -0.75 ? k.slateShade : k.slate;
  }

  function paintEye(box, cx, cy, cz, side, k, irisColor) {
    // Expressive studio figure eye: dark lash/lid, iris, pupil, and bright white catchlight glint
    box([cx, side * cy, cz], [0.82, 0.46, 0.84], k.espresso);
    box([cx + 0.16, side * (cy + 0.12), cz - 0.08], [0.46, 0.36, 0.46], irisColor || k.chestnutShade);
    box([cx + 0.28, side * (cy + 0.18), cz + 0.24], [0.32, 0.32, 0.32], k.glintWhite);
  }

  const SPECIES = {
    deer: {
      id: 'deer',
      label: '梅花鹿',
      box: [48, 22, 50],
      isBiped: false,
      metersPerUnit: 0.035,
      pivots: [
        [0, 0, 21.5],     // 0 torso
        [10.2, 0, 24.2],  // 1 neck base
        [14.6, 0, 34.4],  // 2 head pivot
        [8.6, 3.6, 18.5], // 3 FL upper
        [8.8, 3.6, 10.0], // 4 FL lower
        [8.6, -3.6, 18.5],// 5 FR upper
        [8.8, -3.6, 10.0],// 6 FR lower
        [-9.2, 3.8, 19.2],// 7 HL upper
        [-9.8, 3.8, 10.2],// 8 HL lower
        [-9.2, -3.8, 19.2],// 9 HR upper
        [-9.8, -3.8, 10.2],// 10 HR lower
        [-13.4, 0, 23.2]  // 11 tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([0, 0, 21.8], [13.4, 5.4, 5.7], (x, y, z) => deerCoat(x, y, z, k), 2.5);
          oval([8.4, 0, 21.6], [5.6, 5.0, 5.3], (x, y, z) => (z < 19.2 && x > 9.4 ? k.ivory : deerCoat(x, y, z, k)), 2.4);
          oval([-9.6, 0, 22.0], [5.4, 5.2, 5.2], (x, y, z) => (x < -12.8 && z < 23.2 ? k.ivory : deerCoat(x, y, z, k)), 2.4);
        } else if (part === 1) {
          tp([10.0, 0, 23.4], [14.6, 0, 34.6], 3.3, 2.35, (t, u) => (u > 1.05 ? k.ivory : u < -1.1 ? k.fawnShade : t > 0.5 ? k.fawnLight : k.fawn));
          tp([11.5, 0, 22.8], [15.4, 0, 33.8], 2.1, 1.35, k.ivory);
        } else if (part === 2) {
          oval([16.8, 0, 35.8], [4.3, 2.95, 2.85], (x, _y, z) => (z > 37.3 ? k.fawnLight : z < 34.0 ? k.linen : k.fawn), 2.3);
          oval([20.2, 0, 34.9], [2.75, 1.78, 1.65], (x, _y, z) => (z > 35.6 ? k.fawn : k.linen), 2.3);
          oval([22.5, 0, 35.1], [0.95, 1.1, 0.92], k.espresso);
          oval([22.7, 0, 35.4], [0.35, 0.45, 0.32], k.slateLight); // Moist nose highlight
          for (const s of [-1, 1]) {
            paintEye(box, 17.9, 2.55, 36.4, s, k, k.chestnut);
            // Cupped ears with soft pink inner shell
            tp([14.4, s * 2.0, 37.2], [12.1, s * 5.4, 39.8], 1.22, 0.72, k.fawn);
            tp([14.8, s * 2.2, 37.2], [12.7, s * 5.1, 39.5], 0.72, 0.42, k.earPink);
            // Sculpted 4-point branched antlers (dark burr -> timber beam -> ivory tines)
            oval([15.2, s * 1.45, 37.9], [0.9, 0.9, 0.65], k.bark);
            tp([15.2, s * 1.5, 38.0], [13.5, s * 3.3, 43.4], 0.76, 0.56, k.timber);
            tp([13.5, s * 3.3, 43.4], [15.6, s * 4.0, 47.2], 0.58, 0.34, k.ivory);
            tp([14.4, s * 2.3, 40.4], [17.0, s * 2.6, 42.6], 0.54, 0.32, k.ivory);
            tp([13.8, s * 3.4, 43.6], [11.6, s * 4.6, 46.2], 0.54, 0.32, k.ivory);
            tp([14.5, s * 3.7, 45.2], [16.8, s * 4.3, 45.8], 0.44, 0.28, k.ivory);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 3.6 : -3.6;
          tp([8.6, y, 19.0], [8.8, y, 10.0], 2.05, 1.32, (_t, u) => (u > 0.4 ? k.fawnLight : u < -0.5 ? k.fawnShade : k.fawn));
          oval([8.8, y, 10.0], [1.4, 1.32, 1.35], k.fawnShade); // Knee joint
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 3.6 : -3.6;
          tp([8.8, y, 10.0], [9.0, y, 2.0], 1.28, 0.98, (t) => (t > 0.7 ? k.linen : k.timber));
          oval([9.2, y, 1.15], [1.45, 1.18, 1.12], k.espresso, 2.8);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 3.8 : -3.8;
          tp([-8.6, y, 19.8], [-9.8, y, 10.2], 2.45, 1.42, (_t, u) => (u > 0.5 ? k.fawnLight : k.fawn));
          oval([-9.8, y, 10.2], [1.48, 1.35, 1.42], k.fawnShade); // Hock joint
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 3.8 : -3.8;
          tp([-9.8, y, 10.2], [-9.2, y, 2.0], 1.34, 1.0, (t) => (t > 0.72 ? k.linen : k.timber));
          oval([-9.0, y, 1.15], [1.45, 1.18, 1.12], k.espresso, 2.8);
        } else if (part === 11) {
          tp([-13.0, 0, 23.0], [-16.0, 0, 25.8], 1.65, 1.1, (_t, _u, _v, w) => (w > 0.35 ? k.fawn : k.ivory));
        }
      }
    },

    horse: {
      id: 'horse',
      label: '骏马',
      box: [60, 24, 54],
      isBiped: false,
      metersPerUnit: 0.036,
      pivots: [
        [0, 0, 26.5],      // 0 torso
        [12.2, 0, 29.0],   // 1 neck
        [18.8, 0, 41.2],   // 2 head
        [10.4, 4.1, 22.5], // 3 FL upper
        [10.6, 4.1, 11.4], // 4 FL lower
        [10.4, -4.1, 22.5],// 5 FR upper
        [10.6, -4.1, 11.4],// 6 FR lower
        [-11.2, 4.3, 23.5],// 7 HL upper
        [-12.2, 4.3, 11.8],// 8 HL lower
        [-11.2, -4.3, 23.5],// 9 HR upper
        [-12.2, -4.3, 11.8],// 10 HR lower
        [-16.2, 0, 28.0]   // 11 tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([0, 0, 26.8], [16.4, 6.4, 6.9], (x, y, z) => horseCoat(x, y, z, k), 2.5);
          oval([10.5, 0, 26.5], [6.6, 6.0, 6.6], (x, y, z) => horseCoat(x, y, z, k), 2.4);
          oval([-10.8, 0, 27.6], [6.8, 6.2, 6.5], (x, y, z) => horseCoat(x, y, z, k), 2.4);
        } else if (part === 1) {
          tp([11.6, 0, 28.2], [18.8, 0, 41.4], 4.5, 3.15, (_t, u) => (u > 1.2 ? k.chestnutLight : u < -1.3 ? k.chestnutShade : k.chestnut));
          // Flowing layered dark mane crest + side locks
          for (let i = 0; i < 9; i++) {
            const t = i / 8;
            oval([10.0 + t * 7.4, -0.3 + Math.sin(t * 5) * 0.5, 31.2 + t * 11.2], [1.7, 1.35, 1.9], i % 2 ? k.espresso : k.bark, 2.5);
          }
        } else if (part === 2) {
          oval([20.4, 0, 41.2], [4.3, 3.25, 3.35], (x, _y, z) => (z > 42.8 ? k.chestnutLight : k.chestnut), 2.4);
          tp([20.4, 0, 41.0], [26.2, 0, 36.4], 2.75, 1.85, (_t, _u, _v, w) => (w > 0.7 ? k.chestnutLight : k.chestnut));
          // Crisp white forehead blaze down nose bridge
          tp([21.4, 0, 42.6], [26.3, 0, 37.8], 0.95, 0.72, k.ivory);
          oval([26.4, 0, 36.2], [1.75, 1.95, 1.75], k.bark, 2.4);
          // Flared nostrils & forelock tuft
          for (const s of [-1, 1]) {
            box([27.4, s * 0.95, 36.4], [0.45, 0.45, 0.45], k.espresso);
            paintEye(box, 21.3, 2.95, 41.7, s, k, k.espresso);
            tp([18.4, s * 1.9, 43.4], [17.7, s * 2.7, 47.8], 1.1, 0.55, k.chestnut);
            tp([18.8, s * 2.0, 43.6], [18.1, s * 2.6, 47.2], 0.55, 0.3, k.earPink);
          }
          oval([20.8, 0, 44.2], [1.6, 1.35, 1.4], k.espresso, 2.5); // Forelock
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 4.1 : -4.1;
          tp([10.4, y, 23.0], [10.6, y, 11.4], 2.65, 1.75, (_t, u) => (u > 0.6 ? k.chestnutLight : k.chestnut));
          oval([10.6, y, 11.4], [1.85, 1.72, 1.75], k.chestnutShade);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 4.1 : -4.1;
          tp([10.6, y, 11.4], [10.8, y, 2.2], 1.65, 1.32, (t) => (t > 0.68 ? k.ivory : k.bark)); // White fetlock socks
          oval([11.2, y, 1.25], [1.82, 1.55, 1.25], k.espresso, 2.8);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.3 : -4.3;
          tp([-10.6, y, 24.0], [-12.2, y, 11.8], 2.95, 1.82, (_t, u) => (u > 0.6 ? k.chestnutLight : k.chestnut));
          oval([-12.2, y, 11.8], [1.9, 1.75, 1.85], k.chestnutShade);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.3 : -4.3;
          tp([-12.2, y, 11.8], [-11.4, y, 2.2], 1.68, 1.34, (t) => (t > 0.68 ? k.ivory : k.bark));
          oval([-11.0, y, 1.25], [1.82, 1.55, 1.25], k.espresso, 2.8);
        } else if (part === 11) {
          tp([-16.0, 0, 28.2], [-21.0, 0, 19.2], 2.0, 2.35, (_t, _u, v) => (Math.abs(v) > 1.1 ? k.bark : k.espresso));
          tp([-21.0, 0, 19.2], [-22.8, 0, 9.8], 2.2, 1.25, k.espresso);
        }
      }
    },

    sheep: {
      id: 'sheep',
      label: '绵羊',
      box: [40, 26, 34],
      isBiped: false,
      metersPerUnit: 0.034,
      pivots: [
        [-1, 0, 15.5],    // 0 fleece torso
        [8.4, 0, 17.5],   // 1 neck
        [11.6, 0, 20.6],  // 2 head
        [6.2, 4.0, 11.5], // 3 FL upper
        [6.2, 4.0, 6.0],  // 4 FL lower
        [6.2, -4.0, 11.5],// 5 FR upper
        [6.2, -4.0, 6.0], // 6 FR lower
        [-7.2, 4.2, 11.5],// 7 HL upper
        [-7.4, 4.2, 6.0], // 8 HL lower
        [-7.2, -4.2, 11.5],// 9 HR upper
        [-7.4, -4.2, 6.0],// 10 HR lower
        [-11.8, 0, 16.5]  // 11 tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        const wool = (x, y, z) => {
          const curl = Math.sin(x * 1.1 + y * 0.9) * Math.cos(z * 1.15 - x * 0.6);
          if (z < 11.6) return k.woolShade;
          if (z > 21.0 || curl > 0.55) return k.glintWhite;
          return curl < -0.45 ? k.woolShade : k.ivory;
        };
        if (part === 0) {
          oval([-0.6, 0, 16.2], [11.4, 8.3, 6.9], wool, 2.8);
          for (const [ox, oy, oz, r] of [
            [4.8, 4.4, 18.4, 4.5],
            [4.8, -4.4, 18.4, 4.5],
            [-4.8, 4.6, 18.2, 4.7],
            [-4.8, -4.6, 18.2, 4.7],
            [0, 5.4, 15.8, 4.2],
            [0, -5.4, 15.8, 4.2],
            [0.2, 0, 20.6, 5.4],
            [-7.2, 0, 19.0, 4.5]
          ]) {
            oval([ox, oy, oz], [r * 1.12, r, r * 0.92], wool, 2.5);
          }
        } else if (part === 1) {
          oval([8.8, 0, 18.4], [4.0, 4.8, 4.4], wool, 2.6);
        } else if (part === 2) {
          oval([12.6, 0, 20.4], [3.9, 2.85, 2.95], (_x, _y, z) => (z < 18.6 ? k.night : k.espresso), 2.4);
          oval([15.3, 0, 19.3], [2.2, 1.92, 1.82], k.espresso, 2.3);
          box([17.1, 0, 19.1], [0.45, 0.9, 0.45], k.earPink); // Soft pink muzzle nose
          oval([11.8, 0, 23.3], [3.0, 3.1, 1.9], wool, 2.6); // Curly wool crown tuft
          for (const s of [-1, 1]) {
            paintEye(box, 13.3, 2.55, 21.1, s, k, k.goldEye);
            tp([11.4, s * 2.4, 21.3], [10.2, s * 5.4, 19.6], 1.15, 0.72, k.espresso);
            tp([11.7, s * 2.6, 21.1], [10.6, s * 5.0, 19.7], 0.55, 0.35, k.earPink);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 4.0 : -4.0;
          tp([6.2, y, 12.2], [6.2, y, 6.0], 2.0, 1.38, (t) => (t < 0.45 ? k.woolShade : k.espresso));
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 4.0 : -4.0;
          tp([6.2, y, 6.0], [6.3, y, 1.4], 1.25, 1.0, k.espresso);
          oval([6.5, y, 0.85], [1.28, 1.12, 0.85], k.night, 2.8);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.2 : -4.2;
          tp([-7.2, y, 12.2], [-7.4, y, 6.0], 2.1, 1.42, (t) => (t < 0.45 ? k.woolShade : k.espresso));
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.2 : -4.2;
          tp([-7.4, y, 6.0], [-7.2, y, 1.4], 1.25, 1.0, k.espresso);
          oval([-7.0, y, 0.85], [1.28, 1.12, 0.85], k.night, 2.8);
        } else if (part === 11) {
          oval([-12.5, 0, 16.0], [2.6, 2.3, 2.4], wool, 2.5);
        }
      }
    },

    giraffe: {
      id: 'giraffe',
      label: '长颈鹿',
      box: [58, 24, 90],
      isBiped: false,
      metersPerUnit: 0.042,
      pivots: [
        [-1, 0, 36.0],     // 0 sloped torso
        [9.5, 0, 41.0],    // 1 long neck base
        [18.8, 0, 74.5],   // 2 head
        [8.4, 4.2, 31.0],  // 3 FL upper
        [8.6, 4.2, 16.0],  // 4 FL lower
        [8.4, -4.2, 31.0], // 5 FR upper
        [8.6, -4.2, 16.0], // 6 FR lower
        [-10.2, 4.3, 29.0],// 7 HL upper
        [-10.8, 4.3, 15.0],// 8 HL lower
        [-10.2, -4.3, 29.0],// 9 HR upper
        [-10.8, -4.3, 15.0],// 10 HR lower
        [-14.5, 0, 34.5]   // 11 tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([-1.5, 0, 35.5], [14.0, 6.3, 7.3], (x, y, z) => giraffePatches(x, y, z, k), 2.4);
          oval([7.8, 0, 38.6], [6.8, 5.9, 7.6], (x, y, z) => giraffePatches(x, y, z, k), 2.4);
        } else if (part === 1) {
          for (let i = 0; i < 11; i++) {
            const t = i / 10;
            const nx = 9.5 + t * 9.3, nz = 41.0 + t * 33.8, r = 4.0 - t * 1.5;
            oval([nx, 0, nz], [r * 1.16, r * 0.96, 3.0], (x, y, z) => giraffePatches(x, y, z, k), 2.4);
            box([nx - r * 0.98, 0, nz + 0.4], [1.0, 0.65, 1.8], i % 2 ? k.chestnutShade : k.chestnut);
          }
        } else if (part === 2) {
          oval([20.8, 0, 75.6], [4.3, 2.85, 2.95], (x, y, z) => giraffePatches(x, y, z, k), 2.4);
          oval([24.4, 0, 74.3], [2.6, 1.95, 1.85], (_x, _y, z) => (z < 73.6 ? k.woolShade : k.linen), 2.3);
          box([26.6, 0, 74.2], [0.45, 1.0, 0.5], k.bark); // Dark nostrils
          for (const s of [-1, 1]) {
            paintEye(box, 21.5, 2.55, 76.2, s, k, k.espresso);
            tp([18.4, s * 2.1, 77.0], [17.0, s * 5.1, 78.4], 1.0, 0.55, k.amber);
            tp([18.7, s * 2.3, 77.0], [17.5, s * 4.8, 78.2], 0.5, 0.3, k.linen);
            tp([19.4, s * 1.25, 78.0], [19.0, s * 1.38, 82.6], 0.72, 0.62, k.amber);
            oval([19.0, s * 1.38, 83.0], [1.02, 1.02, 1.02], k.espresso);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 4.2 : -4.2;
          tp([8.4, y, 31.8], [8.6, y, 16.0], 2.35, 1.65, (t) => (t < 0.55 ? k.amber : k.linen));
          oval([8.6, y, 16.0], [1.75, 1.65, 1.65], k.fawn);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 4.2 : -4.2;
          tp([8.6, y, 16.0], [8.8, y, 2.2], 1.52, 1.25, k.linen);
          oval([9.2, y, 1.2], [1.72, 1.48, 1.2], k.espresso, 2.8);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.3 : -4.3;
          tp([-10.2, y, 30.0], [-10.8, y, 15.0], 2.5, 1.68, (t) => (t < 0.55 ? k.amber : k.linen));
          oval([-10.8, y, 15.0], [1.78, 1.65, 1.68], k.fawn);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.3 : -4.3;
          tp([-10.8, y, 15.0], [-10.4, y, 2.2], 1.52, 1.25, k.linen);
          oval([-10.0, y, 1.2], [1.72, 1.48, 1.2], k.espresso, 2.8);
        } else if (part === 11) {
          tp([-14.4, 0, 34.5], [-16.6, 0, 19.5], 0.92, 0.72, k.amber);
          oval([-16.8, 0, 18.0], [1.3, 1.1, 2.25], k.espresso);
        }
      }
    },

    elephant: {
      id: 'elephant',
      label: '非洲象',
      box: [70, 40, 62],
      isBiped: false,
      metersPerUnit: 0.044,
      pivots: [
        [-3, 0, 29.0],     // 0 massive barrel
        [12.0, 0, 32.0],   // 1 shoulder/neck
        [17.5, 0, 34.5],   // 2 head + ears + trunk + tusks
        [10.2, 6.4, 21.5], // 3 FL upper
        [10.2, 6.4, 10.5], // 4 FL lower
        [10.2, -6.4, 21.5],// 5 FR upper
        [10.2, -6.4, 10.5],// 6 FR lower
        [-13.5, 6.4, 21.5],// 7 HL upper
        [-13.5, 6.4, 10.5],// 8 HL lower
        [-13.5, -6.4, 21.5],// 9 HR upper
        [-13.5, -6.4, 10.5],// 10 HR lower
        [-21.5, 0, 30.0]   // 11 tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([-3.2, 0, 29.8], [19.4, 10.7, 11.5], (x, y, z) => elephantSkin(x, y, z, k), 2.5);
          oval([9.0, 0, 31.2], [8.7, 9.7, 10.5], (x, y, z) => elephantSkin(x, y, z, k), 2.4);
        } else if (part === 1) {
          oval([13.2, 0, 32.8], [5.9, 7.9, 8.3], (x, y, z) => elephantSkin(x, y, z, k), 2.4);
        } else if (part === 2) {
          oval([19.2, 0, 35.6], [6.9, 6.5, 7.1], (x, y, z) => elephantSkin(x, y, z, k), 2.4);
          oval([19.6, 0, 41.0], [4.6, 4.9, 2.8], k.slateLight, 2.4); // Domed forehead crown
          for (const s of [-1, 1]) {
            // Wide sculpted African ears with wrinkled dark rim & warm inner fold
            oval([15.2, s * 11.4, 34.8], [2.45, 6.5, 8.9], (x, y, z) => {
              const ay = Math.abs(y);
              if (ay > 15.2 || z < 27.6) return k.slateShade;
              if (x > 16.0 && ay < 12.6 && z > 30.5 && z < 38.5) return k.earPink;
              return z > 39.5 ? k.slateLight : k.slate;
            }, 2.6);
            paintEye(box, 22.6, 5.4, 36.2, s, k, k.bark);
            // Smoothly tapering ivory tusks
            tp([22.8, s * 4.2, 29.4], [28.6, s * 4.9, 26.8], 1.42, 1.05, k.ivory);
            tp([28.6, s * 4.9, 26.8], [32.2, s * 5.0, 29.6], 1.02, 0.45, k.glintWhite);
          }
          // Ringed wrinkled S-curved trunk
          tp([24.0, 0, 33.4], [27.9, 0, 22.8], 2.75, 2.15, (t) => (Math.floor(t * 14) % 2 === 0 ? k.slateShade : k.slate));
          tp([27.9, 0, 22.8], [29.5, 0, 12.8], 2.12, 1.65, (t) => (Math.floor(t * 12) % 2 === 0 ? k.slateShade : k.slate));
          tp([29.5, 0, 12.8], [27.5, 0, 9.0], 1.6, 1.25, k.slateShade);
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 6.4 : -6.4;
          tp([10.2, y, 22.2], [10.2, y, 10.5], 4.05, 3.65, (t) => (Math.floor(t * 8) % 2 === 0 ? k.slate : k.slateShade));
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 6.4 : -6.4;
          tp([10.2, y, 10.5], [10.2, y, 2.2], 3.65, 3.45, k.slate);
          oval([10.5, y, 1.8], [4.0, 3.9, 1.85], k.slateShade, 2.8);
          for (const ny of [-1.7, 0, 1.7]) oval([14.1, y + ny, 1.1], [0.65, 0.65, 0.8], k.ivory);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 6.4 : -6.4;
          tp([-13.5, y, 22.2], [-13.5, y, 10.5], 4.25, 3.7, (t) => (Math.floor(t * 8) % 2 === 0 ? k.slate : k.slateShade));
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 6.4 : -6.4;
          tp([-13.5, y, 10.5], [-13.5, y, 2.2], 3.68, 3.48, k.slate);
          oval([-13.2, y, 1.8], [4.0, 3.9, 1.85], k.slateShade, 2.8);
          for (const ny of [-1.7, 0, 1.7]) oval([-9.5, y + ny, 1.1], [0.65, 0.65, 0.8], k.ivory);
        } else if (part === 11) {
          tp([-21.5, 0, 30.0], [-25.2, 0, 17.5], 1.15, 0.82, k.slate);
          oval([-25.4, 0, 16.0], [1.35, 1.15, 2.05], k.espresso);
        }
      }
    },

    zebra: {
      id: 'zebra',
      label: '斑马',
      box: [56, 22, 50],
      isBiped: false,
      metersPerUnit: 0.035,
      pivots: [
        [0, 0, 24.5],      // 0 striped barrel
        [11.2, 0, 27.0],   // 1 neck
        [17.2, 0, 37.8],   // 2 head
        [9.6, 3.9, 20.8],  // 3 FL upper
        [9.8, 3.9, 10.5],  // 4 FL lower
        [9.6, -3.9, 20.8], // 5 FR upper
        [9.8, -3.9, 10.5], // 6 FR lower
        [-10.4, 4.1, 21.5],// 7 HL upper
        [-11.2, 4.1, 10.8],// 8 HL lower
        [-10.4, -4.1, 21.5],// 9 HR upper
        [-11.2, -4.1, 10.8],// 10 HR lower
        [-15.0, 0, 25.8]   // 11 tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([0, 0, 24.8], [15.0, 6.2, 6.4], (x, y, z) => (z < 19.8 ? k.ivory : zebraStripes(x, y, z, k)), 2.5);
        } else if (part === 1) {
          oval([14.2, 0, 32.5], [4.5, 3.45, 6.9], (x, y, z) => zebraStripes(x, y, z, k), 2.4);
          for (let i = 0; i < 9; i++) {
            const t = i / 8;
            box([10.2 + t * 6.0, 0, 29.4 + t * 9.8], [1.15, 0.85, 1.5], i % 2 ? k.ivory : k.espresso);
          }
        } else if (part === 2) {
          oval([19.0, 0, 37.8], [4.0, 3.05, 3.05], (x, y, z) => zebraStripes(x, y, z, k), 2.4);
          tp([19.4, 0, 37.5], [24.0, 0, 33.9], 2.4, 1.75, (t) => (Math.floor(t * 7) % 2 === 0 ? k.ivory : k.espresso));
          oval([24.5, 0, 33.5], [1.7, 1.9, 1.7], k.espresso);
          for (const s of [-1, 1]) {
            paintEye(box, 19.9, 2.8, 38.2, s, k, k.espresso);
            tp([17.0, s * 1.8, 40.0], [16.4, s * 2.8, 43.9], 1.05, 0.55, k.espresso);
            tp([17.3, s * 2.0, 40.2], [16.8, s * 2.7, 43.2], 0.5, 0.28, k.ivory);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 3.9 : -3.9;
          oval([9.7, y, 15.6], [2.15, 1.92, 5.7], (x, yy, z) => zebraStripes(z, yy, x, k), 2.4);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 3.9 : -3.9;
          tp([9.8, y, 10.5], [10.0, y, 2.0], 1.5, 1.25, (t) => (Math.floor(t * 8) % 2 === 0 ? k.ivory : k.espresso));
          oval([10.3, y, 1.1], [1.62, 1.4, 1.1], k.espresso, 2.8);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.1 : -4.1;
          oval([-10.8, y, 16.0], [2.45, 2.05, 5.9], (x, yy, z) => zebraStripes(z, yy, x, k), 2.4);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.1 : -4.1;
          tp([-11.2, y, 10.8], [-10.6, y, 2.0], 1.55, 1.25, (t) => (Math.floor(t * 8) % 2 === 0 ? k.ivory : k.espresso));
          oval([-10.3, y, 1.1], [1.62, 1.4, 1.1], k.espresso, 2.8);
        } else if (part === 11) {
          tp([-14.8, 0, 25.8], [-18.3, 0, 16.4], 1.15, 0.85, k.ivory);
          oval([-18.6, 0, 14.6], [1.38, 1.18, 2.25], k.espresso);
        }
      }
    },

    bear: {
      id: 'bear',
      label: '棕熊',
      box: [54, 28, 42],
      isBiped: false,
      metersPerUnit: 0.038,
      pivots: [
        [-1, 0, 19.5],     // 0 heavy torso + shoulder hump
        [11.5, 0, 21.5],   // 1 thick neck
        [16.8, 0, 22.8],   // 2 broad head
        [9.2, 5.4, 15.5],  // 3 FL upper
        [9.4, 5.4, 7.8],   // 4 FL lower
        [9.2, -5.4, 15.5], // 5 FR upper
        [9.4, -5.4, 7.8],  // 6 FR lower
        [-10.5, 5.6, 16.0],// 7 HL upper
        [-10.8, 5.6, 8.0], // 8 HL lower
        [-10.5, -5.6, 16.0],// 9 HR upper
        [-10.8, -5.6, 8.0],// 10 HR lower
        [-16.8, 0, 20.5]   // 11 stub tail
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([-1.5, 0, 19.8], [15.7, 8.7, 8.5], (x, y, z) => bearFur(x, y, z, k), 2.5);
          oval([7.8, 0, 23.8], [7.0, 7.7, 6.7], (x, y, z) => bearFur(x, y, z, k), 2.5);
        } else if (part === 1) {
          oval([13.2, 0, 21.8], [4.9, 6.3, 5.9], (x, y, z) => bearFur(x, y, z, k), 2.4);
        } else if (part === 2) {
          oval([17.8, 0, 22.8], [4.9, 5.0, 4.7], (x, y, z) => bearFur(x, y, z, k), 2.4);
          oval([22.3, 0, 21.2], [3.0, 2.45, 2.35], (_x, _y, z) => (z < 20.0 ? k.fawnShade : k.timber), 2.4);
          oval([24.8, 0, 21.9], [1.1, 1.3, 1.05], k.espresso);
          oval([25.1, 0, 22.2], [0.4, 0.45, 0.35], k.slateLight);
          for (const s of [-1, 1]) {
            paintEye(box, 20.3, 3.25, 23.7, s, k, k.chestnutShade);
            oval([16.2, s * 4.3, 27.3], [1.55, 1.85, 1.85], k.bark, 2.4);
            oval([16.8, s * 4.3, 27.3], [0.85, 1.15, 1.15], k.timber, 2.4);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 5.4 : -5.4;
          tp([9.2, y, 16.4], [9.4, y, 7.8], 3.45, 2.95, (_t, u) => (u > 0.8 ? k.chestnut : k.bark));
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 5.4 : -5.4;
          tp([9.4, y, 7.8], [9.8, y, 2.0], 2.85, 2.55, k.espresso);
          oval([10.6, y, 1.45], [3.4, 3.0, 1.45], k.espresso, 2.6);
          for (const cy of [-1.4, 0, 1.4]) box([13.9, y + cy, 0.9], [0.55, 0.38, 0.55], k.timber);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 5.6 : -5.6;
          tp([-10.5, y, 17.0], [-10.8, y, 8.0], 3.65, 3.05, (_t, u) => (u > 0.8 ? k.chestnut : k.bark));
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 5.6 : -5.6;
          tp([-10.8, y, 8.0], [-10.2, y, 2.0], 2.95, 2.6, k.espresso);
          oval([-9.4, y, 1.45], [3.5, 3.0, 1.45], k.espresso, 2.6);
          for (const cy of [-1.4, 0, 1.4]) box([-6.1, y + cy, 0.9], [0.55, 0.38, 0.55], k.timber);
        } else if (part === 11) {
          oval([-17.2, 0, 20.8], [2.2, 2.1, 2.1], k.bark, 2.4);
        }
      }
    },

    flamingo: {
      id: 'flamingo',
      label: '火烈鸟',
      box: [36, 18, 48],
      isBiped: true,
      metersPerUnit: 0.036,
      pivots: [
        [-1, 0, 23.0],     // 0 plumage body + folded wings
        [4.8, 0, 24.5],    // 1 S-curved neck base
        [7.6, 0, 40.5],    // 2 head + hooked bill
        [-0.5, 2.3, 19.5], // 3 L upper stilt leg
        [-1.0, 2.3, 10.2], // 4 L lower stilt leg
        [-0.5, -2.3, 19.5],// 5 R upper stilt leg
        [-1.0, -2.3, 10.2],// 6 R lower stilt leg
        [-0.5, 2.3, 19.5], // 7 unused biped
        [-1.0, 2.3, 10.2], // 8 unused biped
        [-0.5, -2.3, 19.5],// 9 unused biped
        [-1.0, -2.3, 10.2],// 10 unused biped
        [-8.2, 0, 22.0]    // 11 tail feathers
      ],
      paintPart(part, { box, line, taper, oval, k }) {
        const tp = taper || ((a, b, r0, _r1, c) => line(a, b, r0, c));
        if (part === 0) {
          oval([-1.2, 0, 23.2], [8.0, 4.7, 4.9], (_x, _y, z) => (z > 26.2 ? k.coralLight : z < 20.0 ? k.coralShade : k.coral), 2.4);
          for (const s of [-1, 1]) {
            oval([-1.8, s * 4.0, 23.4], [6.6, 1.52, 3.45], (x, _y, z) => {
              if (x < -4.6 && z < 22.8) return k.espresso;
              const feather = Math.sin(x * 1.4 - z * 0.9);
              return feather > 0.35 ? k.coralLight : feather < -0.45 ? k.coralShade : k.rose;
            }, 2.5);
          }
        } else if (part === 1) {
          tp([4.8, 0, 24.2], [2.5, 0, 32.0], 1.65, 1.38, (_t, u) => (u > 0.4 ? k.coralLight : k.coral));
          tp([2.5, 0, 32.0], [7.6, 0, 40.6], 1.38, 1.32, (_t, u) => (u > 0.4 ? k.coralLight : k.coral));
        } else if (part === 2) {
          oval([8.4, 0, 41.4], [2.45, 2.05, 2.15], (_x, _y, z) => (z > 42.6 ? k.coralLight : k.coral), 2.4);
          tp([10.2, 0, 41.3], [12.5, 0, 40.2], 1.12, 0.96, k.ivory);
          tp([12.5, 0, 40.2], [13.3, 0, 37.6], 0.95, 0.58, k.espresso); // Hooked black tip
          for (const s of [-1, 1]) paintEye(box, 9.1, 1.72, 41.8, s, k, k.goldEye);
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 2.3 : -2.3;
          tp([-0.5, y, 19.6], [-1.0, y, 10.2], 0.92, 0.78, k.coral);
          oval([-1.0, y, 10.2], [1.1, 1.0, 1.1], k.coralShade);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 2.3 : -2.3;
          tp([-1.0, y, 10.2], [-0.4, y, 0.9], 0.78, 0.68, k.coral);
          oval([0.6, y, 0.5], [2.15, 1.45, 0.5], k.coralShade, 2.6);
        } else if (part === 11) {
          tp([-7.8, 0, 22.4], [-11.5, 0, 19.6], 1.8, 0.9, k.rose);
        }
      }
    }
  };

  for (const spec of Object.values(SPECIES)) {
    PineWorld.register(
      {
        id: spec.id,
        label: spec.label,
        family: 'animals',
        realms: allRealms,
        box: spec.box,
        lift: 0,
        anchors: { back: spec.pivots[0], head: spec.pivots[2] }
      },
      (brush) => {
        for (let part = 0; part < 12; part++) {
          brush.part?.(part);
          spec.paintPart(part, brush);
        }
        brush.part?.(0);
      }
    );
  }

  return { SPECIES };
})();
globalThis.PineAnimals = PineAnimals;
