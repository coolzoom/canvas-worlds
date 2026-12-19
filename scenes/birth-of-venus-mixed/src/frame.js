// Second-Empire Beaux-Arts Gilded Museum Frame (Musée d'Orsay salon molding)
// Features dark bronze-velvet rabbet liner, raised pearl astragal, fluted cavetto,
// ornate corner acanthus cartouches, and leaf-gold patina responding dynamically to tilt.
import * as T from 'three';
import { W, H, RIM } from './relief.js';

const PROFILE = [
  [-2, -18],
  [0, 5],
  [5.5, 7],     // inner bronze-umber velvet slip
  [8.5, 17],    // inner gilt fillet
  [12, 15],
  [16, 23],     // bead-and-reel pearl ridge
  [20, 18],     // deep fluted cavetto
  [25.5, 30],   // grand sweeping acanthus torus
  [29.5, 27],
  [RIM, 15],
  [RIM + 2, -24]
];

export function createFrame(shared) {
  const hw = W / 2, hh = H / 2;
  const corners = [
    [-hw, hh, -1, 1],
    [hw, hh, 1, 1],
    [hw, -hh, 1, -1],
    [-hw, -hh, -1, -1]
  ];

  const pos = [], nrm = [], uv = [], idx = [];
  const P = PROFILE.length;
  const segs = [56, 76, 56, 76];
  let base = 0;

  for (let side = 0; side < 4; side++) {
    const a = corners[side], b = corners[(side + 1) % 4];
    const N = segs[side];
    const horiz = side % 2 === 0;
    const len = horiz ? W : H;

    for (let s = 0; s <= N; s++) {
      const t = s / N;
      const along = t * len;
      // Richer sculptural flourish near mitered corners
      const cornerCartouche = Math.exp(-Math.min(t, 1 - t) * 16.0);
      for (let p = 0; p < P; p++) {
        const [out, z0] = PROFILE[p];
        const bead = p === 5 ? Math.sin(along * 0.48) * 1.25 :
          p === 6 ? Math.cos(along * 0.24) * 0.85 :
          p === 7 ? Math.sin(along * 0.14) * 1.3 + cornerCartouche * 3.1 : 0;
        const z = z0 + bead;
        pos.push(
          a[0] + (b[0] - a[0]) * t + (a[2] + (b[2] - a[2]) * t) * out,
          a[1] + (b[1] - a[1]) * t + (a[3] + (b[3] - a[3]) * t) * out,
          z
        );
        const pv = PROFILE[Math.max(0, p - 1)], nx = PROFILE[Math.min(P - 1, p + 1)];
        const dO = nx[0] - pv[0], dZ = nx[1] - pv[1];
        const l = Math.hypot(dO, dZ) || 1;
        nrm.push((horiz ? 0 : side === 1 ? 1 : -1) * (-dZ / l), (horiz ? (side === 0 ? 1 : -1) : 0) * (-dZ / l), dO / l);
        uv.push(along / 52, p / (P - 1));
      }
    }
    for (let s = 0; s < N; s++) {
      for (let p = 0; p < P - 1; p++) {
        const i0 = base + s * P + p, i1 = i0 + 1, i2 = i0 + P, i3 = i2 + 1;
        idx.push(i0, i2, i1, i1, i2, i3);
      }
    }
    base += (N + 1) * P;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uTilt: shared.tilt },
    vertexShader: `
      varying vec3 vN;
      varying vec2 vUv;
      varying vec3 vP;
      void main() {
        vN = normalize(normalMatrix * normal);
        vUv = uv;
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 uTilt;
      varying vec3 vN;
      varying vec2 vUv;
      varying vec3 vP;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 N = normalize(vN);
        vec3 L1 = normalize(vec3(-0.42 + uTilt.x * 1.1, 0.62 - uTilt.y * 0.9, 0.80));
        vec3 L2 = normalize(vec3(0.55 - uTilt.x * 0.55, -0.35, 0.72));
        vec3 V = normalize(vec3(uTilt.x * 0.42, -uTilt.y * 0.42, 1.0));

        float slip = 1.0 - smoothstep(0.09, 0.23, vUv.y);
        float foil = 0.5 + 0.5 * sin(vUv.x * 20.0) * cos(vUv.y * 15.0);
        float grain = hash(floor(vUv * vec2(140.0, 32.0))) * 0.055;
        // Burnished gold highlight near corners & upper moldings
        float cornerGlow = smoothstep(380.0, 680.0, length(vP.xy * vec2(1.0, 0.72))) * 0.14;

        vec3 antiqueSlip = vec3(0.20, 0.14, 0.08);
        vec3 gold = mix(vec3(0.57, 0.41, 0.15), vec3(0.89, 0.71, 0.34), foil * 0.42 + 0.38);
        gold = mix(gold, antiqueSlip, slip * 0.78) - grain + gold * cornerGlow;

        float diff = max(0.0, dot(N, L1)) * 0.82 + max(0.0, dot(N, L2)) * 0.25 + 0.24;
        float spec = pow(max(0.0, dot(N, normalize(L1 + V))), 38.0) * 0.82
                   + pow(max(0.0, dot(N, normalize(L2 + V))), 20.0) * 0.28;
        gl_FragColor = vec4(gold * diff + vec3(1.0, 0.91, 0.65) * spec * (1.0 - slip * 0.72), 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 20;
  return mesh;
}
