// Articulated 3D pixel animals shared by PineWorld (2D/3D Studio) and the WebGL2 GPU crowd adapter.
// Coordinates follow PineWorld's rig convention: +X forward, +Y left, +Z up (~3.4 cm per unit).
// Part IDs: 0=torso, 1=neck, 2=head, 3=flUpper, 4=flLower, 5=frUpper, 6=frLower, 7=hlUpper, 8=hlLower, 9=hrUpper, 10=hrLower, 11=tail.
const PineAnimals = (() => {
  const allRealms = Object.keys(PineWorld.realms);

  function deerSpots(x, y, z, fawn, ivory, linen) {
    if (z < 18.2 || (x > 8.5 && z < 21)) return linen;
    const gx = Math.sin(x * 0.92 + z * 0.35) * Math.cos(y * 1.15 - z * 0.48);
    if (z > 20.2 && Math.abs(y) > 2.1 && gx > 0.62) return ivory;
    return z > 23.8 ? fawn : fawn;
  }

  function giraffePatches(x, y, z, amber, chestnut, linen) {
    if (z < 29.5 && Math.abs(x) < 11) return linen;
    const u = x * 0.36 + Math.sin(z * 0.25) * 0.7;
    const v = z * 0.34 + Math.cos(y * 0.42) * 0.6;
    const cellX = u - Math.round(u);
    const cellZ = v - Math.round(v);
    const edge = Math.min(0.5 - Math.abs(cellX), 0.5 - Math.abs(cellZ));
    return edge < 0.12 ? amber : chestnut;
  }

  function zebraStripes(x, y, z, ivory, espresso) {
    const wave = Math.sin(x * 1.05 + z * 0.24 + Math.sin(z * 0.3) * 0.5);
    return wave > 0.08 ? ivory : espresso;
  }

  const SPECIES = {
    deer: {
      id: 'deer',
      label: '梅花鹿',
      box: [46, 20, 48],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([0, 0, 21.6], [13.2, 5.4, 5.6], (x, y, z) => deerSpots(x, y, z, k.fawn, k.ivory, k.linen), 2.5);
          oval([8.4, 0, 21.4], [5.4, 4.9, 5.2], (x, y, z) => (z < 19.4 && x > 10 ? k.ivory : k.fawn), 2.4);
        } else if (part === 1) {
          line([10.2, 0, 23.8], [14.6, 0, 34.6], 2.95, k.fawn);
          line([11.4, 0, 23.2], [15.3, 0, 33.8], 1.85, k.ivory);
        } else if (part === 2) {
          oval([16.8, 0, 35.8], [4.2, 2.9, 2.8], k.fawn, 2.3);
          oval([20.2, 0, 34.9], [2.6, 1.75, 1.65], k.linen, 2.3);
          oval([22.3, 0, 35.1], [0.9, 1.05, 0.9], k.espresso);
          for (const s of [-1, 1]) {
            box([17.8, s * 2.55, 36.4], [0.65, 0.45, 0.65], k.espresso);
            line([14.5, s * 2.1, 37.2], [12.4, s * 5.2, 39.6], 1.05, k.fawn);
            // Branched 3-point pixel antlers
            line([15.2, s * 1.5, 37.8], [13.6, s * 3.2, 43.2], 0.68, k.timber);
            line([13.6, s * 3.2, 43.2], [15.4, s * 3.8, 46.4], 0.58, k.ivory);
            line([14.2, s * 2.5, 40.8], [16.5, s * 2.8, 42.6], 0.54, k.ivory);
            line([13.9, s * 3.4, 43.6], [11.8, s * 4.3, 45.8], 0.54, k.ivory);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 3.6 : -3.6;
          line([8.6, y, 18.8], [8.8, y, 10.0], 1.75, k.fawn);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 3.6 : -3.6;
          line([8.8, y, 10.0], [9.0, y, 1.8], 1.25, k.timber);
          box([9.2, y, 0.95], [1.35, 1.15, 0.95], k.espresso);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 3.8 : -3.8;
          line([-8.8, y, 19.6], [-9.8, y, 10.2], 2.05, k.fawn);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 3.8 : -3.8;
          line([-9.8, y, 10.2], [-9.2, y, 1.8], 1.3, k.timber);
          box([-9.0, y, 0.95], [1.35, 1.15, 0.95], k.espresso);
        } else if (part === 11) {
          line([-13.0, 0, 23.2], [-15.8, 0, 25.4], 1.45, k.ivory);
          oval([-15.2, 0, 25.8], [1.5, 1.2, 1.3], k.fawn);
        }
      }
    },

    horse: {
      id: 'horse',
      label: '骏马',
      box: [58, 22, 52],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([0, 0, 26.8], [16.2, 6.4, 6.8], (x, _y, z) => (z > 31.2 && Math.abs(x) < 5 ? k.bark : k.chestnut), 2.5);
          oval([10.5, 0, 26.5], [6.4, 5.9, 6.5], k.chestnut, 2.4);
          oval([-10.8, 0, 27.4], [6.5, 6.1, 6.4], k.chestnut, 2.4);
        } else if (part === 1) {
          line([11.8, 0, 28.5], [18.8, 0, 41.4], 3.9, k.chestnut);
          // Flowing dark pixel mane along neck crest
          for (let i = 0; i < 6; i++) {
            const t = i / 5;
            box([10.2 + t * 6.8, 0, 31.2 + t * 10.6], [1.5, 1.05, 1.8], k.espresso);
          }
        } else if (part === 2) {
          oval([20.4, 0, 41.2], [4.2, 3.2, 3.3], k.chestnut, 2.4);
          line([20.6, 0, 41.0], [25.8, 0, 36.8], 2.35, k.chestnut);
          line([21.4, 0, 42.4], [25.8, 0, 38.0], 0.85, k.ivory); // Forehead white blaze
          oval([26.2, 0, 36.5], [1.7, 1.9, 1.7], k.bark);
          for (const s of [-1, 1]) {
            box([21.2, s * 2.95, 41.6], [0.75, 0.45, 0.75], k.espresso);
            line([18.4, s * 1.9, 43.4], [17.8, s * 2.6, 47.4], 0.95, k.chestnut);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 4.1 : -4.1;
          line([10.4, y, 22.8], [10.6, y, 11.4], 2.25, k.chestnut);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 4.1 : -4.1;
          line([10.6, y, 11.4], [10.8, y, 2.2], 1.55, k.bark);
          box([11.1, y, 1.15], [1.65, 1.45, 1.15], k.espresso);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.3 : -4.3;
          line([-10.8, y, 23.8], [-12.2, y, 11.8], 2.55, k.chestnut);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.3 : -4.3;
          line([-12.2, y, 11.8], [-11.4, y, 2.2], 1.6, k.bark);
          box([-11.1, y, 1.15], [1.65, 1.45, 1.15], k.espresso);
        } else if (part === 11) {
          line([-16.0, 0, 28.0], [-20.8, 0, 19.5], 1.85, k.espresso);
          line([-20.8, 0, 19.5], [-22.4, 0, 10.5], 1.55, k.espresso);
        }
      }
    },

    sheep: {
      id: 'sheep',
      label: '绵羊',
      box: [38, 24, 32],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-0.6, 0, 16.2], [11.2, 8.2, 6.8], (_x, _y, z) => (z < 12.2 ? k.linen : k.ivory), 2.8);
          for (const [ox, oy, oz, r] of [
            [4.5, 4.2, 18.2, 4.4],
            [4.5, -4.2, 18.2, 4.4],
            [-4.8, 4.4, 18.0, 4.6],
            [-4.8, -4.4, 18.0, 4.6],
            [0, 0, 20.4, 5.2]
          ]) {
            oval([ox, oy, oz], [r * 1.15, r, r * 0.9], k.ivory, 2.6);
          }
        } else if (part === 1) {
          oval([8.8, 0, 18.2], [3.8, 4.6, 4.2], k.ivory, 2.6);
        } else if (part === 2) {
          oval([12.6, 0, 20.4], [3.8, 2.8, 2.9], k.espresso, 2.4);
          oval([15.2, 0, 19.3], [2.1, 1.9, 1.8], k.espresso, 2.3);
          oval([11.8, 0, 23.2], [2.8, 2.9, 1.8], k.ivory, 2.6); // Fluffy wool cap
          for (const s of [-1, 1]) {
            box([13.2, s * 2.5, 21.0], [0.55, 0.45, 0.55], k.amber);
            line([11.4, s * 2.4, 21.2], [10.4, s * 5.2, 19.8], 1.05, k.espresso);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 4.0 : -4.0;
          line([6.2, y, 12.0], [6.2, y, 6.0], 1.75, k.linen);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 4.0 : -4.0;
          line([6.2, y, 6.0], [6.3, y, 1.4], 1.2, k.espresso);
          box([6.5, y, 0.8], [1.2, 1.05, 0.8], k.night);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.2 : -4.2;
          line([-7.2, y, 12.0], [-7.4, y, 6.0], 1.85, k.linen);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.2 : -4.2;
          line([-7.4, y, 6.0], [-7.2, y, 1.4], 1.2, k.espresso);
          box([-7.0, y, 0.8], [1.2, 1.05, 0.8], k.night);
        } else if (part === 11) {
          oval([-12.4, 0, 16.0], [2.4, 2.1, 2.2], k.ivory, 2.5);
        }
      }
    },

    giraffe: {
      id: 'giraffe',
      label: '长颈鹿',
      box: [56, 24, 88],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-1.5, 0, 35.5], [13.8, 6.2, 7.2], (x, y, z) => giraffePatches(x, y, z, k.amber, k.chestnut, k.linen), 2.4);
          oval([7.6, 0, 38.4], [6.6, 5.8, 7.4], (x, y, z) => giraffePatches(x, y, z, k.amber, k.chestnut, k.linen), 2.4);
        } else if (part === 1) {
          for (let i = 0; i < 9; i++) {
            const t = i / 8;
            const nx = 9.5 + t * 9.3, nz = 41.0 + t * 33.8, r = 3.9 - t * 1.45;
            oval([nx, 0, nz], [r * 1.15, r * 0.95, 3.1], (x, y, z) => giraffePatches(x, y, z, k.amber, k.chestnut, k.linen), 2.4);
            box([nx - r * 0.95, 0, nz + 0.4], [0.95, 0.65, 1.9], i % 2 ? k.chestnut : k.bark);
          }
        } else if (part === 2) {
          oval([20.8, 0, 75.6], [4.2, 2.8, 2.9], k.amber, 2.4);
          oval([24.2, 0, 74.4], [2.4, 1.9, 1.8], k.linen, 2.3);
          for (const s of [-1, 1]) {
            box([21.4, s * 2.55, 76.2], [0.7, 0.45, 0.7], k.espresso);
            line([18.4, s * 2.1, 77.0], [17.2, s * 4.9, 78.2], 0.9, k.amber);
            // Twin ossicones (giraffe horn knobs)
            line([19.4, s * 1.25, 78.0], [19.0, s * 1.35, 82.4], 0.68, k.amber);
            oval([19.0, s * 1.35, 82.8], [0.95, 0.95, 0.95], k.espresso);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 4.2 : -4.2;
          line([8.4, y, 31.5], [8.6, y, 16.0], 2.1, k.amber);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 4.2 : -4.2;
          line([8.6, y, 16.0], [8.8, y, 2.2], 1.45, k.linen);
          box([9.1, y, 1.15], [1.65, 1.4, 1.15], k.espresso);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.3 : -4.3;
          line([-10.2, y, 29.8], [-10.8, y, 15.0], 2.25, k.amber);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.3 : -4.3;
          line([-10.8, y, 15.0], [-10.4, y, 2.2], 1.45, k.linen);
          box([-10.1, y, 1.15], [1.65, 1.4, 1.15], k.espresso);
        } else if (part === 11) {
          line([-14.4, 0, 34.5], [-16.6, 0, 19.5], 0.85, k.amber);
          oval([-16.8, 0, 18.2], [1.2, 1.0, 2.1], k.espresso);
        }
      }
    },

    elephant: {
      id: 'elephant',
      label: '非洲象',
      box: [68, 38, 60],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-3.2, 0, 29.8], [19.2, 10.6, 11.4], (_x, _y, z) => (z > 38.5 ? k.iron : k.slate), 2.5);
          oval([9.0, 0, 31.0], [8.5, 9.6, 10.4], k.slate, 2.4);
        } else if (part === 1) {
          oval([13.2, 0, 32.8], [5.8, 7.8, 8.2], k.slate, 2.4);
        } else if (part === 2) {
          oval([19.2, 0, 35.4], [6.8, 6.4, 6.9], k.slate, 2.4);
          // Wide fanning African ears
          for (const s of [-1, 1]) {
            oval([15.2, s * 11.2, 34.8], [2.4, 6.2, 8.6], (_x, y) => (Math.abs(y) > 14.5 ? k.iron : k.slate), 2.6);
            box([22.4, s * 5.3, 36.2], [0.85, 0.55, 0.85], k.espresso);
            // Upward-curving ivory tusks
            line([23.0, s * 4.2, 29.2], [28.4, s * 4.9, 26.8], 1.25, k.ivory);
            line([28.4, s * 4.9, 26.8], [31.6, s * 5.0, 29.2], 0.95, k.ivory);
          }
          // Articulated S-curved trunk
          line([24.2, 0, 33.2], [27.8, 0, 23.0], 2.55, k.slate);
          line([27.8, 0, 23.0], [29.4, 0, 12.8], 2.0, k.slate);
          line([29.4, 0, 12.8], [27.6, 0, 9.2], 1.55, k.iron);
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 6.4 : -6.4;
          line([10.2, y, 22.0], [10.2, y, 10.5], 3.85, k.slate);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 6.4 : -6.4;
          line([10.2, y, 10.5], [10.2, y, 2.2], 3.55, k.slate);
          oval([10.5, y, 1.8], [3.9, 3.8, 1.8], k.iron, 2.8);
          for (const ny of [-1.6, 0, 1.6]) box([14.0, y + ny, 1.0], [0.55, 0.55, 0.75], k.ivory);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 6.4 : -6.4;
          line([-13.5, y, 22.0], [-13.5, y, 10.5], 4.05, k.slate);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 6.4 : -6.4;
          line([-13.5, y, 10.5], [-13.5, y, 2.2], 3.6, k.slate);
          oval([-13.2, y, 1.8], [3.9, 3.8, 1.8], k.iron, 2.8);
          for (const ny of [-1.6, 0, 1.6]) box([-9.6, y + ny, 1.0], [0.55, 0.55, 0.75], k.ivory);
        } else if (part === 11) {
          line([-21.5, 0, 30.0], [-25.0, 0, 17.5], 1.05, k.slate);
          oval([-25.2, 0, 16.2], [1.2, 1.0, 1.9], k.espresso);
        }
      }
    },

    zebra: {
      id: 'zebra',
      label: '斑马',
      box: [54, 22, 48],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([0, 0, 24.8], [14.8, 6.1, 6.3], (x, y, z) => (z < 20.0 ? k.ivory : zebraStripes(x, y, z, k.ivory, k.espresso)), 2.5);
        } else if (part === 1) {
          oval([14.2, 0, 32.5], [4.4, 3.4, 6.8], (x, y, z) => zebraStripes(x, y, z, k.ivory, k.espresso), 2.4);
          // Upright striped mohawk mane
          for (let i = 0; i < 7; i++) {
            const t = i / 6;
            box([10.4 + t * 5.8, 0, 29.5 + t * 9.5], [1.1, 0.85, 1.5], i % 2 ? k.ivory : k.espresso);
          }
        } else if (part === 2) {
          oval([19.0, 0, 37.8], [3.9, 3.0, 3.0], (x, y, z) => zebraStripes(x, y, z, k.ivory, k.espresso), 2.4);
          line([19.5, 0, 37.4], [23.8, 0, 34.0], 2.15, k.ivory);
          oval([24.4, 0, 33.6], [1.65, 1.85, 1.65], k.espresso); // Velvet dark muzzle
          for (const s of [-1, 1]) {
            box([19.8, s * 2.8, 38.2], [0.7, 0.45, 0.7], k.espresso);
            line([17.0, s * 1.8, 40.0], [16.5, s * 2.7, 43.6], 0.95, k.espresso);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 3.9 : -3.9;
          oval([9.7, y, 15.6], [2.1, 1.9, 5.6], (x, yy, z) => zebraStripes(z, yy, x, k.ivory, k.espresso), 2.4);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 3.9 : -3.9;
          line([9.8, y, 10.5], [10.0, y, 2.0], 1.45, k.ivory);
          box([10.2, y, 1.05], [1.55, 1.35, 1.05], k.espresso);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 4.1 : -4.1;
          oval([-10.8, y, 16.0], [2.4, 2.0, 5.8], (x, yy, z) => zebraStripes(z, yy, x, k.ivory, k.espresso), 2.4);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 4.1 : -4.1;
          line([-11.2, y, 10.8], [-10.6, y, 2.0], 1.5, k.ivory);
          box([-10.4, y, 1.05], [1.55, 1.35, 1.05], k.espresso);
        } else if (part === 11) {
          line([-14.8, 0, 25.8], [-18.2, 0, 16.5], 1.1, k.ivory);
          oval([-18.5, 0, 14.8], [1.3, 1.1, 2.1], k.espresso);
        }
      }
    },

    bear: {
      id: 'bear',
      label: '棕熊',
      box: [52, 28, 40],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-1.5, 0, 19.8], [15.5, 8.6, 8.4], (_x, _y, z) => (z < 14.2 ? k.espresso : k.bark), 2.5);
          oval([7.8, 0, 23.6], [6.8, 7.6, 6.5], k.chestnut, 2.5); // Signature grizzly shoulder hump
        } else if (part === 1) {
          oval([13.2, 0, 21.8], [4.8, 6.2, 5.8], k.bark, 2.4);
        } else if (part === 2) {
          oval([17.8, 0, 22.8], [4.8, 4.9, 4.6], k.bark, 2.4);
          oval([22.2, 0, 21.2], [2.9, 2.4, 2.3], k.timber, 2.4);
          oval([24.6, 0, 21.8], [1.05, 1.25, 1.0], k.espresso);
          for (const s of [-1, 1]) {
            box([20.2, s * 3.2, 23.6], [0.7, 0.5, 0.7], k.espresso);
            oval([16.2, s * 4.2, 27.2], [1.45, 1.75, 1.75], k.bark, 2.4);
          }
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 5.4 : -5.4;
          line([9.2, y, 16.2], [9.4, y, 7.8], 3.25, k.bark);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 5.4 : -5.4;
          line([9.4, y, 7.8], [9.8, y, 2.0], 2.75, k.espresso);
          oval([10.5, y, 1.4], [3.3, 2.9, 1.4], k.espresso, 2.6);
        } else if (part === 7 || part === 9) {
          const y = part === 7 ? 5.6 : -5.6;
          line([-10.5, y, 16.8], [-10.8, y, 8.0], 3.45, k.bark);
        } else if (part === 8 || part === 10) {
          const y = part === 8 ? 5.6 : -5.6;
          line([-10.8, y, 8.0], [-10.2, y, 2.0], 2.85, k.espresso);
          oval([-9.5, y, 1.4], [3.4, 2.9, 1.4], k.espresso, 2.6);
        } else if (part === 11) {
          oval([-17.2, 0, 20.8], [2.1, 2.0, 2.0], k.bark, 2.4);
        }
      }
    },

    flamingo: {
      id: 'flamingo',
      label: '火烈鸟',
      box: [34, 18, 46],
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
      paintPart(part, { box, line, oval, k }) {
        if (part === 0) {
          oval([-1.2, 0, 23.2], [7.8, 4.6, 4.8], k.coral, 2.4);
          for (const s of [-1, 1]) {
            oval([-1.8, s * 3.9, 23.4], [6.4, 1.45, 3.3], (x, _y, z) => (x < -4.8 && z < 22.6 ? k.espresso : k.rose), 2.5);
          }
        } else if (part === 1) {
          line([4.8, 0, 24.2], [2.6, 0, 31.8], 1.45, k.coral);
          line([2.6, 0, 31.8], [7.6, 0, 40.6], 1.35, k.coral);
        } else if (part === 2) {
          oval([8.4, 0, 41.4], [2.4, 2.0, 2.1], k.coral, 2.4);
          line([10.2, 0, 41.2], [12.4, 0, 40.2], 1.05, k.ivory);
          line([12.4, 0, 40.2], [13.2, 0, 37.8], 0.9, k.espresso); // Signature black-tipped hooked bill
          for (const s of [-1, 1]) box([9.1, s * 1.7, 41.8], [0.45, 0.35, 0.45], k.espresso);
        } else if (part === 3 || part === 5) {
          const y = part === 3 ? 2.3 : -2.3;
          line([-0.5, y, 19.5], [-1.0, y, 10.2], 0.85, k.coral);
          oval([-1.0, y, 10.2], [1.05, 0.95, 1.05], k.rose);
        } else if (part === 4 || part === 6) {
          const y = part === 4 ? 2.3 : -2.3;
          line([-1.0, y, 10.2], [-0.4, y, 0.9], 0.72, k.coral);
          box([0.6, y, 0.45], [2.1, 1.35, 0.45], k.coral);
        } else if (part === 11) {
          line([-7.8, 0, 22.4], [-11.2, 0, 19.8], 1.65, k.rose);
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
        for (let part = 0; part < 12; part++) spec.paintPart(part, brush);
      }
    );
  }

  return { SPECIES };
})();
globalThis.PineAnimals = PineAnimals;
