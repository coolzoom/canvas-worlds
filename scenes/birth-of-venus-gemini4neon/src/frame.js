// Sculpted 19th-century French Academic Salon gilded museum frame
// with multi-tiered cove, pearl bead-and-reel, acanthus outer molding & antique gold shader.
import * as T from 'three';
import { W, H, RIM } from './relief.js';

// Profile coordinates: [distance outward from canvas edge, elevation z]
const PROFILE = [
  [-2, -16],
  [0, 6],
  [5, 8],      // inner velvet-bronze slip
  [8, 17],     // inner gilt lip
  [12, 16],
  [15, 22],    // bead-and-reel pearl ridge
  [18, 18],
  [23, 27],    // main sweeping academic cove crest
  [27, 25],
  [RIM, 15],   // outer carved edge
  [RIM + 2, -22]
];

export function createFrame(sharedUniforms) {
  const hw = W / 2;
  const hh = H / 2;
  const corners = [
    [-hw, hh, -1, 1],
    [hw, hh, 1, 1],
    [hw, -hh, 1, -1],
    [-hw, -hh, -1, -1]
  ];

  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  const P = PROFILE.length;

  // Build 4 mitered rails with high longitudinal subdivision for subtle gilded relief beading
  const segsPerSide = [48, 64, 48, 64];
  let vertBase = 0;

  for (let side = 0; side < 4; side++) {
    const c0 = corners[side];
    const c1 = corners[(side + 1) % 4];
    const segs = segsPerSide[side];
    const isHoriz = side % 2 === 0;
    const len = isHoriz ? W : H;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const along = t * len;
      for (let p = 0; p < P; p++) {
        const [out, z0] = PROFILE[p];
        // Subtle periodic beading along profile indices 5 and 7
        const bead = (p === 5 ? Math.sin(along * 0.42) * 1.1 : p === 7 ? Math.sin(along * 0.14) * 1.4 : 0);
        const z = z0 + bead;
        const x = c0[0] + (c1[0] - c0[0]) * t + (c0[2] + (c1[2] - c0[2]) * t) * out;
        const y = c0[1] + (c1[1] - c0[1]) * t + (c0[3] + (c1[3] - c0[3]) * t) * out;
        pos.push(x, y, z);

        // Compute outward profile normal
        const prev = PROFILE[Math.max(0, p - 1)];
        const next = PROFILE[Math.min(P - 1, p + 1)];
        const do_ = next[0] - prev[0];
        const dz = next[1] - prev[1];
        const l = Math.hypot(do_, dz) || 1;
        const nOut = -dz / l;
        const nZ = do_ / l;
        const dirX = isHoriz ? 0 : (side === 1 ? 1 : -1);
        const dirY = isHoriz ? (side === 0 ? 1 : -1) : 0;
        norm.push(dirX * nOut, dirY * nOut, nZ);
        uv.push(along / 60, p / (P - 1));
      }
    }

    for (let s = 0; s < segs; s++) {
      for (let p = 0; p < P - 1; p++) {
        const a = vertBase + s * P + p;
        const b = a + 1;
        const c = a + P;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    vertBase += (segs + 1) * P;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      tilt: sharedUniforms.tilt
    },
    vertexShader: `
      varying vec3 vN;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vN = normalize(normalMatrix * normal);
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 tilt;
      varying vec3 vN;
      varying vec2 vUv;
      varying vec3 vPos;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 N = normalize(vN);
        vec3 L1 = normalize(vec3(-0.42 + tilt.x * 1.1, 0.58 - tilt.y * 0.9, 0.82));
        vec3 L2 = normalize(vec3(0.55 - tilt.x * 0.6, -0.35, 0.72));
        vec3 V = normalize(vec3(tilt.x * 0.45, -tilt.y * 0.45, 1.0));

        // Antique leaf-gilt color bands: deep bronze velvet slip -> burnished gold -> warm patina
        float slip = 1.0 - smoothstep(0.10, 0.24, vUv.y);
        float ornament = 0.5 + 0.5 * sin(vUv.x * 24.0) * sin(vUv.y * 18.0);
        float patina = hash(floor(vUv * vec2(120.0, 28.0))) * 0.06;

        vec3 darkBronze = vec3(0.18, 0.12, 0.06);
        vec3 goldBase = mix(vec3(0.58, 0.42, 0.17), vec3(0.84, 0.66, 0.30), ornament * 0.45 + 0.35);
        goldBase = mix(goldBase, darkBronze, slip * 0.72) - patina;

        float diff = max(0.0, dot(N, L1)) * 0.78 + max(0.0, dot(N, L2)) * 0.24 + 0.24;
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);
        float spec = pow(max(0.0, dot(N, H1)), 34.0) * 0.72 + pow(max(0.0, dot(N, H2)), 20.0) * 0.26;
        // Subtle corner burnish
        float cornerGlow = smoothstep(380.0, 620.0, length(vPos.xy * vec2(1.0, 0.72))) * 0.14;

        vec3 col = goldBase * diff + vec3(1.0, 0.90, 0.62) * spec * (1.0 - slip * 0.65) + goldBase * cornerGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 20;
  return mesh;
}
