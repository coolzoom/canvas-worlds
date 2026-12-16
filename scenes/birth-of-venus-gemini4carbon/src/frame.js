// Second-Empire Beaux-Arts Salon Gilded Frame (Musée d'Orsay style)
// Multi-stepped ogee, pearl astragal, fluted cavetto & burnished leaf-gold shader.
import * as T from 'three';
import { W, H, FRAME_RIM } from './relief.js';

const MOLDING = [
  [-2, -18],
  [0, 5],
  [6, 7],       // warm linen-bronze inner liner
  [9, 17],      // inner gilt astragal
  [13, 15],
  [17, 23],     // pearl bead molding
  [21, 18],     // cavetto hollow
  [26, 29],     // grand sweeping acanthus crest
  [30, 26],
  [FRAME_RIM, 15],
  [FRAME_RIM + 2, -24]
];

export function buildSalonFrame(uniforms) {
  const hw = W / 2;
  const hh = H / 2;
  const corners = [
    [-hw, hh, -1, 1],
    [hw, hh, 1, 1],
    [hw, -hh, 1, -1],
    [-hw, -hh, -1, -1]
  ];

  const pos = [];
  const nrm = [];
  const uvs = [];
  const idx = [];
  const P = MOLDING.length;
  const sideSegs = [52, 68, 52, 68];
  let baseV = 0;

  for (let side = 0; side < 4; side++) {
    const a = corners[side];
    const b = corners[(side + 1) % 4];
    const segs = sideSegs[side];
    const horiz = side % 2 === 0;
    const span = horiz ? W : H;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = t * span;
      // Corner acanthus cartouche swell near the 4 mitered corners
      const cornerProx = Math.exp(-Math.min(t, 1 - t) * 18.0);
      for (let p = 0; p < P; p++) {
        const [out, z0] = MOLDING[p];
        const pearl = p === 5 ? Math.sin(dist * 0.45) * 1.15 : p === 7 ? (Math.sin(dist * 0.16) * 1.2 + cornerProx * 2.4) : 0;
        const z = z0 + pearl;
        const x = a[0] + (b[0] - a[0]) * t + (a[2] + (b[2] - a[2]) * t) * out;
        const y = a[1] + (b[1] - a[1]) * t + (a[3] + (b[3] - a[3]) * t) * out;
        pos.push(x, y, z);

        const prev = MOLDING[Math.max(0, p - 1)];
        const next = MOLDING[Math.min(P - 1, p + 1)];
        const dOut = next[0] - prev[0];
        const dZ = next[1] - prev[1];
        const len = Math.hypot(dOut, dZ) || 1;
        const nOut = -dZ / len;
        const nZ = dOut / len;
        nrm.push(
          (horiz ? 0 : side === 1 ? 1 : -1) * nOut,
          (horiz ? (side === 0 ? 1 : -1) : 0) * nOut,
          nZ
        );
        uvs.push(dist / 56, p / (P - 1));
      }
    }

    for (let s = 0; s < segs; s++) {
      for (let p = 0; p < P - 1; p++) {
        const i0 = baseV + s * P + p;
        const i1 = i0 + 1;
        const i2 = i0 + P;
        const i3 = i2 + 1;
        idx.push(i0, i2, i1, i1, i2, i3);
      }
    }
    baseV += (segs + 1) * P;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uTilt: uniforms.uTilt },
    vertexShader: `
      varying vec3 vN;
      varying vec2 vUv;
      void main() {
        vN = normalize(normalMatrix * normal);
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 uTilt;
      varying vec3 vN;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vN);
        vec3 L1 = normalize(vec3(-0.40 + uTilt.x * 1.05, 0.60 - uTilt.y * 0.85, 0.82));
        vec3 L2 = normalize(vec3(0.52 - uTilt.x * 0.5, -0.32, 0.74));
        vec3 V = normalize(vec3(uTilt.x * 0.4, -uTilt.y * 0.4, 1.0));

        float liner = 1.0 - smoothstep(0.11, 0.25, vUv.y);
        float leaf = 0.5 + 0.5 * sin(vUv.x * 22.0) * cos(vUv.y * 16.0);
        vec3 slipCol = vec3(0.24, 0.18, 0.12);
        vec3 gilt = mix(vec3(0.56, 0.40, 0.16), vec3(0.86, 0.69, 0.33), leaf * 0.42 + 0.38);
        gilt = mix(gilt, slipCol, liner * 0.76);

        float diff = max(0.0, dot(N, L1)) * 0.80 + max(0.0, dot(N, L2)) * 0.24 + 0.24;
        float spec = pow(max(0.0, dot(N, normalize(L1 + V))), 36.0) * 0.75
                   + pow(max(0.0, dot(N, normalize(L2 + V))), 18.0) * 0.24;
        vec3 col = gilt * diff + vec3(1.0, 0.91, 0.64) * spec * (1.0 - liner * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 20;
  return mesh;
}
