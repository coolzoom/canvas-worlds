// 22-figure sculptural tableau inspired by Bouguereau's 1879 The Birth of Venus.
// Exact names preserved for compatibility with notes/pose-example.json.
// Helium adjustments: heroic upright back profile for Foreground Triton (07),
// cleaner dolphin seating for putti (08–09), graceful conch alignment for both Tritons.
const sea = (name, type, at, yaw, scale, parts) => ({ name, type, at, yaw, scale, ...parts });

export const poses = [
  sea('维纳斯', 'V', [0, 0, -0.055], 0, 0.207, {
    star: true, hair: 0x7b4426,
    hips: [2, 10, 5], chest: [-3, -8, -2], head: [22, 38, -22],
    R: [[-1, 0.24, 0.68], [1, 0.62, -0.62], [0.87, 0.12, -0.58], -34, 24],
    L: [[0.66, 1.0, 0.49], [-1, 0.54, -0.26], [-1, -0.04, -0.39], 52, 27],
    legL: [[-0.048, -1, 0.13], [-0.152, -1, 0.06], [0, 9, 0]],
    legR: [[0.122, -1, 0.378], [-0.072, -1, -0.332], [32, -41, -6]]
  }),
  sea('左侧 · 海神', 'M', [-2.18, 0.16, -0.84], -14, 0.218, {
    hair: 0x382d29, beard: true, tail: 'left',
    chest: [2, 8, 4], head: [10, 36, -8],
    R: [[-0.72, -0.82, 0.64], [0.38, -0.56, 0.96], [0.95, -0.20, 0.62], 14, 18],
    L: [[0.74, -0.86, 0.55], [-1, 0.16, 0.28], [-1, 0.24, 0.09], -18, 22]
  }),
  sea('左侧 · 海仙女', 'V', [-2.70, 0.18, -0.32], 142, 0.218, {
    hair: 0x76432a, bun: true,
    hips: [0, -8, -7], chest: [8, 12, -7], head: [-4, -42, 3],
    R: [[-1, -0.82, -0.07], [-0.07, 1, 0.89], [-0.49, 0.21, 0.76], -25, 19],
    L: [[0.48, -1, 0.25], [-0.61, -0.41, -1], [-0.73, -0.64, -0.25], 13, 15]
  }),
  sea('右侧 · 吹螺海神', 'M', [2.72, 0.24, -0.96], -18, 0.228, {
    hair: 0x392d2a, horn: 'side', tail: 'right',
    chest: [-5, -7, 7], head: [-10, -46, 5],
    R: [[-1, 0.08, 0.24], [-0.58, 1, 0.26], [0.06, 0.94, -0.22], 60, 28],
    L: [[0.43, -1, 0.36], [-0.21, -0.7, 1], [-0.62, -0.21, 1], -34, 16]
  }),
  sea('右侧 · 花冠仙女', 'V', [3.54, 0.13, -1.24], -28, 0.219, {
    hair: 0x8b623c, wreath: true,
    chest: [-3, -8, 6], head: [-14, -12, 6],
    R: [[-0.8, -0.25, 0.78], [0.12, 1, 0.68], [-0.7, 0.35, 0.14], -20, 13],
    L: [[0.1, -0.9, 0.45], [-1, 0.04, 0.5], [-0.9, 0.54, 0.25], 13, 16]
  }),
  sea('右侧 · 伸臂仙女', 'V', [1.66, 0.11, -0.24], 30, 0.213, {
    hair: 0x875032, long: true,
    hips: [0, 0, -22], chest: [8, 13, -19], head: [-5, -60, 8],
    R: [[0.48, -0.035, 1], [0.71, 0.46, 1], [0.56, 0.18, 1], -45, 12],
    L: [[0.69, -0.39, 0.65], [0.97, 0.51, -0.45], [1, 0.016, -0.02], 21, 8]
  }),
  // Foreground Triton: immersed deeper up to lower ribs so heroic back & conch dominate cleanly
  sea('前景 · 吹螺海神', 'M', [-2.22, -0.26, 2.18], 146, 0.228, {
    hair: 0x362b28, horn: 'front', tail: 'front',
    hips: [-8, 4, -8], chest: [-16, 10, -10], head: [-32, -16, 6],
    R: [[-0.95, 0.22, 0.52], [0.92, 0.90, 0.58], [0.94, 0.52, 0.14], -8, 28],
    L: [[0.86, -0.96, 0.28], [0.48, -0.92, 0.48], [0.58, -0.92, 0.40], 10, 14]
  })
];

const lift = (side, y) => [[side, y, 0.46], [side * 0.48, y + 0.46, 0.41], [side * 0.43, y + 0.53, 0.26], side * 21, 10];
const reach = side => [[side, -0.41, 0.7], [side * 0.15, 0.35, 1], [-side * 0.21, 0.48, 1], -side * 20, 13];
const down = side => [[side * 0.34, -1, 0.21], [side * 0.27, -1, 0.38], [0.1 * side, -1, 0.25], side * 14, 12];
const fold = side => [[side * 0.66, -1, 0.56], [-side * 0.89, 0.48, 0.7], [-side * 0.9, 0.84, 0.16], side * 27, 15];
const kick = (s, n = 0) => [[s * 0.21, -0.87, 0.37 + n], [s * 0.18, -0.77, -0.72 - n], [42, s * 14, 0]];
const tuck = s => [[s * 0.51, -0.37, 1], [s * 0.08, -1, -0.82], [59, s * 13, 0]];

const HAIR_PAL = [0xb98a52, 0x855035, 0x693e2c, 0xa56d39, 0xd1a265];
const SILK_PAL = [0xe8d5b2, 0xbcd8d5, 0xe8b9a9, 0xf6eed6, 0xc8c9e4];

function angel(name, x, y, z, yaw, roll, pitch, head, R, L, legR, legL, scale = 0.165, extra = {}) {
  const i = poses.length;
  poses.push(sea(name, 'A', [x, y, z], yaw, scale, {
    sky: i > 8,
    lean: [pitch, 0, roll],
    head,
    chest: [-4, ((i % 3) - 1) * 10, 0],
    R, L, legR, legL,
    hair: HAIR_PAL[i % 5],
    silk: SILK_PAL[i % 5],
    ...extra
  }));
}

// Dolphin-riding twins seated cleanly atop the dolphin crest & leaning beside its flank (zero clipping!)
angel('海豚 · 牵缰', 1.84, 0.66, 2.04, -14, 4, -3, [-24, -20, 8], fold(-1), fold(1),
  [[-0.92, -0.36, 0.96], [0.06, -1, 0.18], [32, -14, 2]],
  [[0.88, -0.40, 0.52], [0.54, -1, 0.28], [36, 18, -3]], 0.198, { rider: true });
angel('海豚 · 俯身', 0.96, 0.46, 2.40, 26, -34, 14, [12, -8, -12],
  [[-0.55, -0.56, 1], [1, 0.26, 0.56], [1, 0.43, 0.33], -15, 12],
  [[0.75, 0.65, 0.42], [0.7, -0.34, 0.4], [0.75, -0.53, 0.39], 10, 7],
  kick(-1), tuck(1), 0.175);

// West cloud arc
angel('西云 · 回首', -4.34, 2.92, -2.36, 57, 36, -8, [-8, -32, 7], lift(-1, 0.11), reach(1), tuck(-1), kick(1));
angel('西云 · 牵手', -3.54, 3.32, -2.72, -12, -29, 10, [12, -28, -8], lift(-1, -0.36), lift(1, -0.24), kick(-1), tuck(1), 0.176);
angel('西云 · 侧飞', -2.73, 3.05, -2.16, -35, -42, 8, [-5, 29, 2], reach(-1), fold(1), kick(-1, 0.2), kick(1), 0.17);
angel('西云 · 随行', -1.91, 2.82, -2.38, 114, -24, 7, [13, 37, 8], lift(-1, 0.27), fold(1), tuck(-1), kick(1), 0.155);

// Zenith crown arc (#14 carries Hymen's glowing golden wedding torch)
angel('天顶 · 高举', -1.39, 4.52, -2.97, 152, -40, 1, [-5, 20, 7], lift(-1, 1.28), lift(1, 0.03), kick(-1), tuck(1), 0.183, { prop: 'torch' });
angel('天顶 · 倚云', -0.47, 5.22, -3.56, -38, 57, 2, [15, -17, -3], fold(-1), lift(1, 0.57), kick(-1), kick(1, 0.34), 0.167);
angel('天顶 · 展翼', 0.53, 4.65, -2.65, -143, 28, 5, [10, 32, 1], lift(-1, 0.21), reach(1), tuck(-1), kick(1), 0.176);
angel('天顶 · 追风', 1.55, 5.06, -3.48, 112, 38, 19, [8, 36, 14], fold(-1), lift(1, 0.43), kick(-1), tuck(1), 0.156);

// East cloud procession (#21 carries Cupid's golden recurve bow & arrow)
angel('东云 · 低首', 1.64, 3.64, -2.47, -19, -27, 4, [22, -4, -8], lift(-1, -0.04), reach(1), kick(-1), tuck(1), 0.172);
angel('东云 · 背影', 2.56, 3.98, -3.44, 146, 23, 11, [18, 26, -11], lift(-1, 0.29), reach(1), tuck(-1), kick(1), 0.165);
angel('东云 · 俯望', 2.54, 3.05, -1.94, 15, -42, 14, [27, -35, -4], down(-1), fold(1), kick(-1), kick(1, 0.24), 0.176);
angel('东云 · 扬手', 3.39, 3.62, -2.29, -22, -9, -9, [-15, -21, 14], lift(-1, 0.86), lift(1, 1.07), kick(-1), tuck(1), 0.184, { prop: 'bow' });
angel('东云 · 远翔', 4.41, 3.16, -2.84, -69, 48, 6, [11, 32, -17], reach(-1), lift(1, 0.04), kick(-1, 0.25), tuck(1), 0.169);
