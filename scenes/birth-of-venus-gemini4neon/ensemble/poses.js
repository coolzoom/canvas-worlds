// Choreographed 22-character Bouguereau tableau poses & spatial composition.
// Coordinates in world meters (+X right, +Y up, +Z toward viewer).
// Angles in degrees; L/R arms: [upperDir, forearmDir, palmDir, pronationDeg, fingerCurlDeg].
// Includes authentic symbolic props: Hymen's golden torch, golden bow & arrow, laurel wreath,
// pink-lipped spiral conches, merman sea-tails, and dolphin golden reins.

const figure = (name, type, at, yaw, scale, cfg) => ({ name, type, at, yaw, scale, ...cfg });

export const poses = [
  // 01 — Venus: pronounced classical contrapposto S-curve, right hip swung to viewer's left,
  // head tilted tenderly downward-right, both hands gently gathering her cascading chestnut locks.
  figure('维纳斯', 'V', [0, 0.04, -0.04], 0, 0.204, {
    star: true,
    hair: 0x8e5230,
    skinTone: 'venus',
    hips: [3, 12, 8],
    chest: [-4, -10, -5],
    head: [24, 38, -24],
    R: [[-1, 0.28, 0.66], [0.95, 0.62, -0.58], [0.85, 0.14, -0.56], -32, 22],
    L: [[0.64, 1.0, 0.46], [-0.98, 0.52, -0.25], [-0.98, -0.05, -0.38], 50, 26],
    legL: [[-0.06, -1, 0.12], [-0.15, -1, 0.04], [0, 8, 0]],
    legR: [[0.14, -1, 0.36], [-0.08, -1, -0.34], [34, -40, -6]]
  }),

  // 02–03 — Left Sea Pair: dark-bearded Triton (with aquatic tail) & embracing back-facing Nereid
  figure('左侧 · 海神', 'M', [-2.22, 0.12, -0.82], -16, 0.216, {
    hair: 0x32241f,
    beard: true,
    tail: true,
    skinTone: 'triton',
    chest: [2, 6, 4],
    head: [8, 38, -8],
    R: [[-0.72, -0.84, 0.64], [0.38, -0.56, 0.96], [0.94, -0.22, 0.62], 14, 18],
    L: [[0.74, -0.88, 0.55], [-1, 0.16, 0.28], [-1, 0.23, 0.09], -18, 22]
  }),
  figure('左侧 · 海仙女', 'V', [-2.76, 0.16, -0.26], 142, 0.215, {
    hair: 0x6e3d26,
    bun: true,
    skinTone: 'nereid',
    hips: [0, -8, -7],
    chest: [8, 12, -7],
    head: [-4, -43, 3],
    R: [[-1, -0.82, -0.07], [-0.07, 1, 0.89], [-0.49, 0.21, 0.76], -25, 18],
    L: [[0.48, -1, 0.25], [-0.61, -0.41, -1], [-0.73, -0.64, -0.25], 13, 15]
  }),

  // 04–06 — Right Sea Group: Conch-blowing Triton, Laurel-crowned Nereid, Reclining Golden-Haired Nereid
  figure('右侧 · 吹螺海神', 'M', [2.72, 0.24, -0.96], -14, 0.226, {
    hair: 0x30231e,
    horn: 'side',
    tail: true,
    skinTone: 'triton',
    chest: [-5, -7, 7],
    head: [-10, -49, 5],
    R: [[-1, 0.06, 0.22], [-0.60, 1, 0.26], [0.04, 0.96, -0.24], 60, 28],
    L: [[0.43, -1, 0.36], [-0.21, -0.70, 1], [-0.62, -0.21, 1], -34, 16]
  }),
  figure('右侧 · 花冠仙女', 'V', [3.58, 0.12, -1.26], -28, 0.216, {
    hair: 0x875f38,
    wreath: true,
    skinTone: 'nereid',
    chest: [-3, -8, 6],
    head: [-15, -14, 6],
    R: [[-0.80, -0.25, 0.78], [0.12, 1, 0.68], [-0.70, 0.35, 0.14], -20, 13],
    L: [[0.10, -0.90, 0.45], [-1, 0.04, 0.50], [-0.90, 0.54, 0.25], 13, 16]
  }),
  figure('右侧 · 伸臂仙女', 'V', [1.72, 0.10, -0.20], 29, 0.212, {
    hair: 0x8a5430,
    longHair: true,
    skinTone: 'nereid',
    hips: [0, 0, -25],
    chest: [8, 13, -21],
    head: [-5, -64, 8],
    R: [[0.48, -0.035, 1], [0.71, 0.46, 1], [0.56, 0.18, 1], -45, 12],
    L: [[0.69, -0.39, 0.65], [0.97, 0.51, -0.45], [1, 0.016, -0.02], 21, 8]
  }),

  // 07 — Foreground Left: Muscular dark-haired Triton emerging from surf blowing pink-lipped conch
  figure('前景 · 吹螺海神', 'M', [-2.34, -0.52, 2.12], 155, 0.228, {
    hair: 0x2e221e,
    horn: 'front',
    skinTone: 'tritonWarm',
    hips: [0, 0, -18],
    chest: [-21, 8, -13],
    head: [-41, -18, 7],
    R: [[-1, 0.14, 0.53], [1, 0.93, 0.60], [0.98, 0.49, 0.10], -5, 28],
    L: [[0.88, -1, 0.22], [0.47, -1, 0.40], [0.59, -1, 0.37], 9, 14]
  })
];

// Helper gesture presets for winged cherubs / putti
const lift = (s, y) => [[s, y, 0.46], [s * 0.48, y + 0.46, 0.41], [s * 0.43, y + 0.53, 0.26], s * 21, 10];
const reach = s => [[s, -0.41, 0.70], [s * 0.15, 0.35, 1], [-s * 0.21, 0.48, 1], -s * 20, 13];
const down = s => [[s * 0.34, -1, 0.21], [s * 0.27, -1, 0.38], [0.1 * s, -1, 0.25], s * 14, 12];
const fold = s => [[s * 0.66, -1, 0.56], [-s * 0.89, 0.48, 0.70], [-s * 0.90, 0.84, 0.16], s * 27, 15];
const kick = (s, n = 0) => [[s * 0.21, -0.87, 0.37 + n], [s * 0.18, -0.77, -0.72 - n], [42, s * 14, 0]];
const tuck = s => [[s * 0.51, -0.37, 1], [s * 0.08, -1, -0.82], [59, s * 13, 0]];

const CHERUB_HAIR = [0xc29154, 0x8d5533, 0x70412c, 0xa86f38, 0xd4a464];
const SASH_SILK = [0xf2dcc0, 0xd4e2e6, 0xf2c9be, 0xf8efd8, 0xd9d4eb];

function putto(name, x, y, z, yaw, roll, pitch, head, R, L, legR, legL, scale = 0.168, extra = {}) {
  const i = poses.length;
  poses.push(figure(name, 'A', [x, y, z], yaw, scale, {
    sky: i > 8,
    skinTone: 'cherub',
    lean: [pitch, 0, roll],
    head,
    chest: [-4, ((i % 3) - 1) * 10, 0],
    R, L, legR, legL,
    hair: CHERUB_HAIR[i % CHERUB_HAIR.length],
    sash: SASH_SILK[i % SASH_SILK.length],
    ...extra
  }));
}

// 08–09 — Foreground Dolphin Winged Cupids
putto('海豚 · 牵缰', 1.88, 0.64, 1.98, -10, 4, -3, [-26, -24, 8],
  fold(-1), fold(1),
  [[-0.96, -0.38, 1], [0.08, -1, 0.18], [32, -15, 2]],
  [[0.91, -0.41, 0.52], [0.56, -1, 0.29], [36, 19, -3]],
  0.198
);
putto('海豚 · 俯身', 1.24, 0.28, 2.48, 28, -42, 18, [16, -4, -15],
  [[-0.55, -0.56, 1], [1, 0.26, 0.56], [1, 0.43, 0.33], -15, 12],
  [[0.75, 0.65, 0.42], [0.70, -0.34, 0.40], [0.75, -0.53, 0.39], 10, 7],
  kick(-1), tuck(1),
  0.175
);

// 10–13 — West Morning Cloud Arc (4 cherubs huddled in pearlescent mist)
putto('西云 · 回首', -4.28, 2.90, -2.32, 55, 36, -8, [-8, -32, 7], lift(-1, 0.11), reach(1), tuck(-1), kick(1), 0.165);
putto('西云 · 牵手', -3.48, 3.30, -2.68, -12, -29, 10, [12, -28, -8], lift(-1, -0.36), lift(1, -0.24), kick(-1), tuck(1), 0.174);
putto('西云 · 侧飞', -2.68, 3.04, -2.14, -35, -42, 8, [-5, 29, 2], reach(-1), fold(1), kick(-1, 0.20), kick(1), 0.168);
putto('西云 · 随行', -1.92, 2.82, -2.38, 112, -24, 7, [13, 37, 8], lift(-1, 0.27), fold(1), tuck(-1), kick(1), 0.156);

// 14–17 — Zenith Celestial Crown (4 cherubs; #14 raises Hymen's wedding torch!)
putto('天顶 · 高举', -1.34, 4.54, -2.94, 150, -38, 2, [-5, 20, 7], lift(-1, 1.28), lift(1, 0.04), kick(-1), tuck(1), 0.182, { prop: 'torch' });
putto('天顶 · 倚云', -0.44, 5.20, -3.52, -38, 56, 2, [15, -17, -3], fold(-1), lift(1, 0.57), kick(-1), kick(1, 0.34), 0.166);
putto('天顶 · 展翼', 0.56, 4.66, -2.62, -142, 28, 5, [10, 32, 1], lift(-1, 0.21), reach(1), tuck(-1), kick(1), 0.175);
putto('天顶 · 追风', 1.54, 5.04, -3.44, 112, 38, 19, [8, 36, 14], fold(-1), lift(1, 0.43), kick(-1), tuck(1), 0.158);

// 18–22 — East Cloud Procession (5 cherubs; #21 raises Cupid's golden bow & arrow!)
putto('东云 · 低首', 1.66, 3.64, -2.44, -19, -27, 4, [22, -4, -8], lift(-1, -0.04), reach(1), kick(-1), tuck(1), 0.170);
putto('东云 · 背影', 2.54, 3.98, -3.40, 146, 23, 11, [18, 26, -11], lift(-1, 0.29), reach(1), tuck(-1), kick(1), 0.165);
putto('东云 · 俯望', 2.52, 3.04, -1.92, 15, -42, 14, [27, -35, -4], down(-1), fold(1), kick(-1), kick(1, 0.24), 0.175);
putto('东云 · 扬手', 3.38, 3.64, -2.26, -22, -9, -9, [-15, -21, 14], lift(-1, 0.86), lift(1, 1.07), kick(-1), tuck(1), 0.184, { prop: 'bow' });
putto('东云 · 远翔', 4.38, 3.16, -2.82, -68, 48, 6, [11, 32, -17], reach(-1), lift(1, 0.04), kick(-1, 0.25), tuck(1), 0.168);
