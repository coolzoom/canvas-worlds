// Atelier: Bouguereau academic oil-painting SSS skin shader, anatomical vertex blush/features,
// articulated eyes, lush wavy ribbon hair, multi-feather dove wings, fluttering silk sashes,
// merman aquatic drapery/tails, laurel wreath, pink-lipped spiral conches, torch & bow props.
import * as T from 'three';
import { PI, TAU, vec, makeRng } from '../immersion/art.js';
import { armature } from './rig.js';

const DEG = PI / 180;

// Academic skin palettes inspired directly by Bouguereau's 1879 pigments
const SKIN_PALETTES = {
  venus:      { base: [0.97, 0.86, 0.79], shadow: [0.76, 0.56, 0.53], sss: [0.98, 0.48, 0.36], blush: [0.94, 0.62, 0.57] },
  nereid:     { base: [0.94, 0.82, 0.75], shadow: [0.71, 0.52, 0.49], sss: [0.95, 0.46, 0.35], blush: [0.91, 0.59, 0.54] },
  cherub:     { base: [0.96, 0.83, 0.76], shadow: [0.74, 0.53, 0.50], sss: [0.99, 0.50, 0.39], blush: [0.96, 0.58, 0.54] },
  triton:     { base: [0.73, 0.53, 0.41], shadow: [0.44, 0.28, 0.22], sss: [0.82, 0.38, 0.24], blush: [0.75, 0.45, 0.36] },
  tritonWarm: { base: [0.77, 0.56, 0.43], shadow: [0.46, 0.30, 0.23], sss: [0.86, 0.40, 0.25], blush: [0.78, 0.47, 0.37] }
};

// Paint subtle anatomical vertex color warmth: rosy cheeks, soft lips, gentle brows,
// warm knees/elbows/shoulders/hands — evaluated in rest space using exact skeleton landmarks.
function paintAnatomicalColors(base, restPos, palette) {
  const count = restPos.length / 3;
  const col = new Float32Array(count * 3);
  const { pts, type } = base;
  const s = type === 'A' ? 0.52 : 1.0;

  const eyeL = pts['eye.L'].a;
  const eyeR = pts['eye.R'].a;
  const headCenter = pts.head.a;
  const jaw = pts.jaw.a;
  const mouthY = jaw.y + (eyeL.y - jaw.y) * 0.32;
  const mouthZ = Math.max(eyeL.z, jaw.z) + 0.16 * s;

  const blushPts = [
    [eyeL.x * 1.15, eyeL.y - 0.22 * s, eyeL.z + 0.08 * s, 0.46 * s, 0.34], // left cheek
    [eyeR.x * 1.15, eyeR.y - 0.22 * s, eyeR.z + 0.08 * s, 0.46 * s, 0.34], // right cheek
    [pts['lowerleg01.L'].a.x, pts['lowerleg01.L'].a.y, pts['lowerleg01.L'].a.z + 0.3 * s, 0.9 * s, 0.18],
    [pts['lowerleg01.R'].a.x, pts['lowerleg01.R'].a.y, pts['lowerleg01.R'].a.z + 0.3 * s, 0.9 * s, 0.18],
    [pts['lowerarm01.L'].a.x, pts['lowerarm01.L'].a.y, pts['lowerarm01.L'].a.z, 0.75 * s, 0.16],
    [pts['lowerarm01.R'].a.x, pts['lowerarm01.R'].a.y, pts['lowerarm01.R'].a.z, 0.75 * s, 0.16],
    [pts['shoulder01.L'].a.x, pts['shoulder01.L'].a.y, pts['shoulder01.L'].a.z, 1.1 * s, 0.12],
    [pts['shoulder01.R'].a.x, pts['shoulder01.R'].a.y, pts['shoulder01.R'].a.z, 1.1 * s, 0.12]
  ];

  const [br, bg, bb] = palette.base;
  const [rr, rg, rb] = palette.blush;

  for (let i = 0; i < count; i++) {
    const x = restPos[i * 3];
    const y = restPos[i * 3 + 1];
    const z = restPos[i * 3 + 2];

    let r = br, g = bg, b = bb;

    // Rosy anatomical warmth at cheeks, knees, elbows, shoulders
    let blush = 0;
    for (let k = 0; k < blushPts.length; k++) {
      const [bx, by, bz, rad, amt] = blushPts[k];
      const d2 = ((x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2) / (rad * rad);
      if (d2 < 2.2) blush = Math.max(blush, Math.exp(-d2 * 1.4) * amt);
    }
    r = r * (1 - blush) + rr * blush;
    g = g * (1 - blush) + rg * blush;
    b = b * (1 - blush) + rb * blush;

    // Delicate painted lips (rose-coral tint)
    if (z > mouthZ - 0.38 * s && Math.abs(x) < 0.38 * s && Math.abs(y - mouthY) < 0.22 * s) {
      const ld = Math.hypot(x / (0.26 * s), (y - mouthY) / (0.11 * s));
      const lip = Math.max(0, 1 - ld);
      const lipW = lip * lip * 0.46;
      r = r * (1 - lipW) + 0.84 * lipW;
      g = g * (1 - lipW) + 0.44 * lipW;
      b = b * (1 - lipW) + 0.42 * lipW;
    }

    // Softly arched classical eyebrows & upper-lid shadow
    if (z > eyeL.z - 0.12 * s && y > headCenter.y - 0.4 * s) {
      for (const eye of [eyeL, eyeR]) {
        const ex = (x - eye.x) / (0.28 * s);
        const browY = eye.y + (0.20 - 0.05 * ex * ex) * s;
        const bd = Math.hypot(ex, (y - browY) / (0.055 * s));
        if (bd < 1.2) {
          const bw = (1 - bd / 1.2) * 0.36;
          r *= 1 - bw * 0.58;
          g *= 1 - bw * 0.68;
          b *= 1 - bw * 0.74;
        }
        // Soft orbital lid shading
        const od = Math.hypot((x - eye.x) / (0.24 * s), (y - eye.y) / (0.14 * s));
        if (od < 1.0) {
          const ow = (1 - od) * 0.22;
          r *= 1 - ow * 0.35;
          g *= 1 - ow * 0.42;
          b *= 1 - ow * 0.44;
        }
      }
    }

    // Subtle rosy bust / chest warmth on classical female figures
    if (type === 'V' && z > 0.72 && y > 0.7 && y < 2.9 && Math.abs(x) > 0.42 && Math.abs(x) < 1.48) {
      const cx = x > 0 ? 0.94 : -0.94;
      const d = Math.hypot((x - cx) / 0.26, (y - 1.82) / 0.26);
      if (d < 1.0) {
        const w = (1 - d) * (1 - d) * 0.26;
        r = r * (1 - w) + 0.84 * w;
        g = g * (1 - w) + 0.56 * w;
        b = b * (1 - w) + 0.52 * w;
      }
    }

    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  return new T.BufferAttribute(col, 3);
}

// Bouguereau Academic Oil-Painting Skin Shader with SSS wrap lighting, baked AO,
// cool turquoise Aegean bounce, and luminous golden morning sun rim.
function makeSkinMaterial(palette) {
  return new T.ShaderMaterial({
    uniforms: {
      uSunDir: { value: vec(-0.48, 0.26, -0.84).normalize() },
      uFillDir: { value: vec(0.45, 0.52, 0.72).normalize() },
      uShadowTint: { value: new T.Color(...palette.shadow) },
      uSssTint: { value: new T.Color(...palette.sss) }
    },
    vertexShader: `
      attribute float aAo;
      attribute vec3 color;
      varying vec3 vColor;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vAo;
      void main() {
        vColor = color;
        vAo = aAo;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uFillDir;
      uniform vec3 uShadowTint;
      uniform vec3 uSssTint;
      varying vec3 vColor;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vAo;

      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        vec3 F = normalize(uFillDir);
        vec3 H1 = normalize(L + V);
        vec3 H2 = normalize(F + V);

        float ao = mix(0.42, 1.0, clamp(vAo, 0.0, 1.0));
        float ndotl = dot(N, L);
        float ndotf = dot(N, F);

        // Wrapped academic oil lighting + warm rose subsurface scattering band near terminator
        float wrapSun = clamp((ndotl + 0.55) / 1.55, 0.0, 1.0);
        float wrapFill = clamp((ndotf + 0.52) / 1.52, 0.0, 1.0);
        float terminator = pow(clamp(1.0 - abs(ndotl * 1.15 - 0.05), 0.0, 1.0), 2.2);
        float sssBack = pow(max(0.0, dot(V, -L + N * 0.42)), 2.8) * 0.24;

        // Sky dome ambient + cool emerald-turquoise sea reflection from below
        float skyUp = N.y * 0.5 + 0.5;
        float seaDown = max(0.0, -N.y);

        vec3 litBase = mix(uShadowTint, vColor, clamp(0.32 + wrapSun * 0.48 + wrapFill * 0.34, 0.0, 1.0));
        vec3 diffuse = litBase * (0.44 + wrapSun * 0.42 + wrapFill * 0.28 + skyUp * 0.16) * ao;

        // Warm blood-glow subsurface scattering + Aegean sea bounce
        vec3 sss = uSssTint * (terminator * 0.14 + sssBack) * (0.55 + 0.45 * ao);
        vec3 seaBounce = vec3(0.28, 0.56, 0.58) * seaDown * 0.14 * ao;

        // Soft oil-sheen specular + golden morning rim glow
        float spec = (pow(max(0.0, dot(N, H1)), 32.0) * 0.15 + pow(max(0.0, dot(N, H2)), 24.0) * 0.09) * ao;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * (0.35 + 0.65 * clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0)) * 0.24;

        vec3 col = diffuse + sss + seaBounce + vec3(1.0, 0.93, 0.84) * (spec + rim);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

// Build articulated sculpted eye meshes (sclera, warm iris, pupil, catchlight)
function makeEyes(base, pose) {
  const g = new T.Group();
  const s = base.type === 'A' ? 0.58 : 1.0;
  const r = 0.135 * s;
  const scleraMat = new T.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.22 });
  const irisHex = pose.skinTone === 'triton' || pose.skinTone === 'tritonWarm' ? 0x2e211b
    : pose.skinTone === 'venus' ? 0x563928 : 0x5c4432;
  const irisMat = new T.MeshStandardMaterial({ color: irisHex, roughness: 0.18 });
  const pupilMat = new T.MeshBasicMaterial({ color: 0x140f0d });

  for (const side of ['L', 'R']) {
    const eye = new T.Group();
    const ball = new T.Mesh(new T.SphereGeometry(r, 12, 10), scleraMat);
    const iris = new T.Mesh(new T.CircleGeometry(r * 0.54, 12), irisMat);
    iris.position.z = r * 0.95;
    const pupil = new T.Mesh(new T.CircleGeometry(r * 0.26, 10), pupilMat);
    pupil.position.z = r * 0.98;
    eye.add(ball, iris, pupil);
    eye.userData.bone = 'eye.' + side;
    g.add(eye);
  }
  return g;
}

// Sculpt lush tapered wavy ribbon hair strands following head & torso bones
function makeHair(base, pose) {
  const rng = makeRng(pose.name.length * 997 + (pose.hair || 1));
  const hairMat = new T.MeshStandardMaterial({
    color: pose.hair || 0x8e5230,
    emissive: pose.hair || 0x8e5230,
    emissiveIntensity: 0.12,
    roughness: 0.46,
    metalness: 0.06,
    side: T.DoubleSide
  });
  const headGroup = new T.Group();
  const cascadeStrands = [];
  const s = base.type === 'A' ? 0.56 : 1.0;

  // Snug cranial hair cap sculpted naturally behind forehead hairline
  const capGeo = new T.SphereGeometry(1.01 * s, 20, 14, 0, TAU, 0, PI * 0.62);
  const cp = capGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    if (z > 0.28 * s && y < 0.58 * s) y += 0.26 * s;
    const wave = 1 + 0.035 * Math.sin(x * 8 + y * 5);
    cp.setXYZ(i, x * 0.91 * wave, y * 0.95 + 0.10 * s, z * 1.01 - 0.18 * s);
  }
  capGeo.computeVertexNormals();
  headGroup.add(new T.Mesh(capGeo, hairMat));

  if (pose.star || pose.longHair) {
    // Lush flowing wavy locks cascading down behind shoulder & hip (Venus & Reclining Nereid)
    const count = pose.star ? 26 : 18;
    const lockLen = pose.star ? 7.4 : 5.6;
    const biasX = pose.star ? -1.15 : -0.85; // Venus's hair flows prominently to viewer's left (-X)
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const ang = -PI * 0.15 + t * PI * 1.3;
      const sx = Math.cos(ang) * 0.85;
      const sz = -0.35 - Math.abs(Math.sin(ang)) * 0.65;
      const sy = 0.55 - (i % 3) * 0.14;
      const phase = rng() * TAU;
      const amp = 0.22 + rng() * 0.26;
      const thick = (0.14 + rng() * 0.11) * (pose.star ? 1.08 : 0.96);
      const len = lockLen * (0.72 + rng() * 0.36);

      // Store parametric rest points for dynamic head/spine following
      const segs = 12;
      const localPts = [];
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const spread = Math.sin(u * PI) * (pose.star ? 0.85 : 0.55);
        const px = sx * (1 - u * 0.35) + biasX * Math.pow(u, 1.15) + Math.sin(u * 10.5 + phase) * amp + (rng() - 0.5) * 0.08;
        const py = sy - u * len;
        const pz = sz - 0.55 * Math.sin(u * PI * 0.85) + Math.cos(u * 9.0 + phase) * amp * 0.55 - spread * 0.28;
        localPts.push([px, py, pz]);
      }

      // Build tapered tube-ribbon geometry
      const curve = new T.CatmullRomCurve3(localPts.map(p => vec(...p)));
      const geo = new T.TubeGeometry(curve, 18, thick, 6, false);
      const gp = geo.attributes.position;
      // Gently taper hair tips
      for (let vi = 0; vi < gp.count; vi++) {
        const ring = Math.floor(vi / 7);
        const u = ring / 18;
        const center = curve.getPoint(Math.min(1, u));
        const taper = 1 - Math.pow(u, 1.65) * 0.78;
        gp.setXYZ(
          vi,
          center.x + (gp.getX(vi) - center.x) * taper,
          center.y + (gp.getY(vi) - center.y) * taper,
          center.z + (gp.getZ(vi) - center.z) * taper
        );
      }
      geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, hairMat);
      headGroup.add(mesh);
      cascadeStrands.push(mesh);
    }
  } else if (pose.bun) {
    // Classical Greek chignon updo + soft occipital curls
    const bun = new T.Mesh(new T.SphereGeometry(0.56, 14, 12), hairMat);
    bun.scale.set(1.0, 0.92, 0.85);
    bun.position.set(0, 0.42, -1.18);
    headGroup.add(bun);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const puff = new T.Mesh(new T.SphereGeometry(0.26 + rng() * 0.12, 8, 8), hairMat);
      puff.position.set(Math.cos(a) * 0.82, 0.35 + Math.sin(a) * 0.4, -0.58 - Math.abs(Math.cos(a)) * 0.42);
      headGroup.add(puff);
    }
  } else if (pose.wreath) {
    // Honey-brown curls + verdant classical Mediterranean olive/laurel crown
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const puff = new T.Mesh(new T.SphereGeometry(0.32 + rng() * 0.14, 8, 8), hairMat);
      puff.position.set(Math.cos(a) * 0.95, 0.18 + (rng() - 0.5) * 0.7, Math.sin(a) * 0.92 - 0.25);
      if (puff.position.z > 0.52 && puff.position.y < 0.35) continue;
      headGroup.add(puff);
    }
    const leafMat = new T.MeshStandardMaterial({ color: 0x4c6b42, roughness: 0.72, side: T.DoubleSide });
    const leafGeo = new T.ConeGeometry(0.13, 0.42, 5);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const leaf = new T.Mesh(leafGeo, leafMat);
      leaf.position.set(Math.cos(a) * 1.12, 0.62 + Math.sin(a * 2) * 0.12, Math.sin(a) * 1.06 - 0.12);
      leaf.rotation.set(Math.sin(a) * 0.6, -a, Math.cos(a) * 0.7 + 0.5);
      headGroup.add(leaf);
    }
  } else {
    // Tight, sculpted classical Mediterranean curls hugging the head (never lumpy balls)
    const nCurls = base.type === 'A' ? 32 : 42;
    for (let i = 0; i < nCurls; i++) {
      const phi = rng() * PI * 0.64;
      const theta = rng() * TAU;
      const rad = (0.92 + rng() * 0.14) * s;
      const x = Math.sin(phi) * Math.cos(theta) * rad;
      const y = Math.cos(phi) * rad + 0.14 * s;
      const z = Math.sin(phi) * Math.sin(theta) * rad - 0.16 * s;
      if (z > 0.48 * s && y < 0.52 * s) continue;
      const curl = new T.Mesh(new T.DodecahedronGeometry((0.18 + rng() * 0.09) * s, 1), hairMat);
      curl.scale.set(1.1, 0.95, 1.05);
      curl.position.set(x, y, z);
      headGroup.add(curl);
    }
    if (pose.beard) {
      for (let i = 0; i < 18; i++) {
        const u = (i / 17) - 0.5;
        const b = new T.Mesh(new T.DodecahedronGeometry(0.20 + (0.5 - Math.abs(u)) * 0.12, 1), hairMat);
        b.position.set(u * 1.28, -0.76 - (0.5 - Math.abs(u)) * 0.34, 0.56 - Math.abs(u) * 0.44);
        headGroup.add(b);
      }
    }
  }

  return { headGroup, cascadeStrands };
}

// Sculpt plush overlapping multi-feather dove wings for the 15 winged cherubs
function makeWings() {
  const root = new T.Group();
  const featherMat = new T.MeshStandardMaterial({
    color: 0xfff8f2,
    roughness: 0.44,
    metalness: 0.02,
    emissive: 0x524542,
    emissiveIntensity: 0.34,
    side: T.DoubleSide
  });

  // Broad overlapping soft dove-wing pinion shape
  const fShape = new T.Shape();
  fShape.moveTo(0, 0);
  fShape.quadraticCurveTo(0.36, 0.42, 0.18, 0.96);
  fShape.quadraticCurveTo(0.02, 1.06, -0.14, 0.94);
  fShape.quadraticCurveTo(-0.24, 0.45, 0, 0);
  const fGeo = new T.ShapeGeometry(fShape, 8);

  for (const side of [-1, 1]) {
    const wing = new T.Group();
    wing.position.set(side * 0.42, 0.45, -0.52);
    // 9 densely overlapping primary feathers
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const blade = new T.Mesh(fGeo, featherMat);
      const len = 2.45 - t * 1.05;
      blade.scale.set(side * (0.95 - t * 0.22), len, 1);
      blade.rotation.z = -side * (0.42 + t * 0.96);
      blade.rotation.y = side * (0.34 + t * 0.12);
      blade.rotation.x = -0.14 + t * 0.10;
      blade.position.set(side * (0.06 + t * 0.14), 0.10 - t * 0.24, -t * 0.03);
      wing.add(blade);
    }
    // 6 soft inner covert feathers bridging wing root smoothly
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const blade = new T.Mesh(fGeo, featherMat);
      blade.scale.set(side * 0.85, 1.48 - t * 0.42, 1);
      blade.rotation.z = -side * (0.50 + t * 0.88);
      blade.rotation.y = side * 0.40;
      blade.position.set(side * (0.04 + t * 0.12), 0.04 - t * 0.20, 0.05);
      wing.add(blade);
    }
    root.add(wing);
  }
  return root;
}

// Luminous sunlit pastel chiffon silk ribbon sash floating gracefully behind cherubs
function makeSilkSash(colorHex, seed) {
  const mat = new T.MeshStandardMaterial({
    color: colorHex || 0xf7e7cf,
    emissive: colorHex || 0xf7e7cf,
    emissiveIntensity: 0.42,
    roughness: 0.38,
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide
  });
  const pts = [];
  const sign = (seed % 2) ? 1 : -1;
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const a = u * PI * 1.35 * sign;
    const r = 0.86 + Math.pow(u, 1.6) * 2.2;
    pts.push(vec(
      Math.sin(a) * r,
      -0.35 + Math.sin(u * PI * 2.2 + seed) * 0.45 - u * 0.65,
      Math.cos(a) * r * 0.72 - u * 1.15
    ));
  }
  const curve = new T.CatmullRomCurve3(pts);
  const segs = 28;
  const pos = [];
  const idx = [];
  const up = vec(0, 1, 0);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPoint(u);
    const tan = curve.getTangent(u);
    const binorm = tan.clone().cross(up).normalize().multiplyScalar(0.32 * (0.65 + 0.55 * Math.sin(u * PI)));
    const pA = p.clone().add(binorm);
    const pB = p.clone().sub(binorm);
    pos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    if (i < segs) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new T.Mesh(geo, mat);
}

// Sculpted classical pleated sea-emerald marine hip drapery wrapping Tritons into the surf
function makeTritonTail() {
  const g = new T.Group();
  const drapeMat = new T.MeshStandardMaterial({
    color: 0x3b635a,
    emissive: 0x162925,
    emissiveIntensity: 0.24,
    roughness: 0.56,
    metalness: 0.08,
    side: T.DoubleSide
  });
  const trimMat = new T.MeshStandardMaterial({ color: 0xc9a563, roughness: 0.38, metalness: 0.55 });

  // Flowing pleated sea-cloth wrap hugging waist & hips seamlessly on both front and back
  const geo = new T.CylinderGeometry(1.78, 2.22, 4.6, 28, 10, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const v = (2.3 - y) / 4.6;
    const pleat = 1 + (0.045 + 0.055 * v) * Math.sin(a * 11 + v * 2.2);
    p.setXYZ(i, x * pleat * 1.12, y, z * pleat * 0.96);
  }
  geo.computeVertexNormals();
  const skirt = new T.Mesh(geo, drapeMat);
  skirt.position.set(0, -2.05, 0.06);
  g.add(skirt);

  // Antique gilded marine cord belt around waist
  const belt = new T.Mesh(new T.TorusGeometry(1.74, 0.11, 8, 28), trimMat);
  belt.rotation.x = PI / 2;
  belt.scale.set(1.12, 0.96, 1);
  belt.position.set(0, 0.18, 0.06);
  g.add(belt);
  return g;
}

// Sculpted organic slender spiral Triton conch shell with blush-pink mother-of-pearl lip
function makeConchShell() {
  const g = new T.Group();
  const outerMat = new T.MeshStandardMaterial({ color: 0x9f7e69, roughness: 0.62 });
  const lipMat = new T.MeshStandardMaterial({
    color: 0xeebbb0,
    emissive: 0x4e2b26,
    emissiveIntensity: 0.25,
    roughness: 0.28,
    side: T.DoubleSide
  });

  // Slender ribbed fusiform spiral along +Z (0 = mouthpiece, 1 = flared scalloped aperture)
  const segs = 22, radSegs = 14;
  const pos = [];
  const idx = [];
  for (let j = 0; j <= segs; j++) {
    const u = j / segs;
    const z = u * 1.0;
    const rBase = 0.035 + Math.sin(Math.pow(u, 0.78) * PI * 0.88) * 0.17 + Math.pow(u, 2.3) * 0.07;
    for (let i = 0; i <= radSegs; i++) {
      const a = (i / radSegs) * TAU;
      const knob = 1 + 0.18 * Math.pow(Math.sin(a * 5 + u * 12), 2) * Math.sin(u * PI);
      const r = rBase * knob;
      pos.push(Math.cos(a) * r, Math.sin(a) * r * 0.86, z);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < radSegs; i++) {
      const a = j * (radSegs + 1) + i;
      const b = a + 1;
      const c = a + radSegs + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo, outerMat));

  const lip = new T.Mesh(new T.CircleGeometry(0.18, 16), lipMat);
  lip.scale.set(1.15, 0.78, 1);
  lip.position.set(0.05, 0, 0.90);
  lip.rotation.y = 0.45;
  g.add(lip);
  return g;
}

// Authentic Bouguereau symbolic props for zenith & east cherubs
function makeSymbolicProp(kind) {
  const g = new T.Group();
  const goldMat = new T.MeshStandardMaterial({ color: 0xe3bd6d, roughness: 0.28, metalness: 0.72 });
  if (kind === 'torch') {
    // Hymen's golden marriage torch with warm glowing flame (zenith cupid)
    const staff = new T.Mesh(new T.CylinderGeometry(0.11, 0.06, 2.1, 10), goldMat);
    staff.position.y = 0.8;
    const cup = new T.Mesh(new T.ConeGeometry(0.26, 0.45, 10), goldMat);
    cup.rotation.x = PI;
    cup.position.y = 1.92;
    const flame = new T.Mesh(
      new T.ConeGeometry(0.24, 0.72, 10),
      new T.MeshBasicMaterial({ color: 0xffd080 })
    );
    flame.position.y = 2.42;
    g.add(staff, cup, flame);
  } else if (kind === 'bow') {
    // Cupid's gilded recurve bow & arrow (east cloud archer cupid)
    const bowCurve = new T.CatmullRomCurve3([
      vec(-1.4, -0.45, 0),
      vec(-0.7, 0.25, 0),
      vec(0, 0.12, 0),
      vec(0.7, 0.25, 0),
      vec(1.4, -0.45, 0)
    ]);
    g.add(new T.Mesh(new T.TubeGeometry(bowCurve, 18, 0.055, 7, false), goldMat));
    const arrow = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.2, 6), goldMat);
    arrow.position.set(0.2, 0.5, 0.1);
    arrow.rotation.z = -0.35;
    g.add(arrow);
  }
  return g;
}

export function createActor(base, pose, aoBytes = null) {
  const rig = armature(base, pose);
  const joints = rig.update();

  const palette = SKIN_PALETTES[pose.skinTone] || SKIN_PALETTES.nereid;
  const vCount = rig.geo.attributes.position.count;
  rig.geo.setAttribute('color', paintAnatomicalColors(base, rig.restPos, palette));

  // Ambient occlusion attribute (defaults to 1.0 before baking / during light.mjs pass)
  const aoArr = new Float32Array(vCount);
  if (aoBytes && aoBytes.length >= vCount) {
    for (let i = 0; i < vCount; i++) aoArr[i] = aoBytes[i] / 255;
  } else {
    aoArr.fill(1.0);
  }
  rig.geo.setAttribute('aAo', new T.BufferAttribute(aoArr, 1));

  const bodyMat = makeSkinMaterial(palette);
  const bodyMesh = new T.Mesh(rig.geo, bodyMat);
  bodyMesh.renderOrder = 3;

  const group = new T.Group();
  const root = new T.Group();
  root.scale.setScalar(pose.scale);
  if (pose.lean) {
    root.rotation.order = 'YXZ';
    root.rotation.set(pose.lean[0] * DEG, pose.lean[1] * DEG, pose.lean[2] * DEG);
  }
  root.add(bodyMesh);
  group.add(root);

  group.position.set(pose.at[0], pose.at[1], pose.at[2]);
  group.rotation.y = pose.yaw * DEG;

  // Auto-seat Venus's lowest posed foot directly onto the scallop shell floor surface!
  let baseOffsetY = 0;
  if (pose.star) {
    const pos = rig.geo.attributes.position;
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < minY) minY = y;
    }
    baseOffsetY = 0.04 - minY * pose.scale;
    group.position.y = baseOffsetY;
  } else if (pose.type !== 'A') {
    // Sea figures stand gracefully waist-deep in the Aegean surf
    group.position.y = pose.at[1] + 0.88;
  }

  // Attach articulated accessories bound to live skeleton joints
  const eyes = makeEyes(base, pose);
  const { headGroup } = makeHair(base, pose);
  root.add(eyes, headGroup);

  const wings = base.type === 'A' ? makeWings() : null;
  if (wings) root.add(wings);

  const sash = pose.sash ? makeSilkSash(pose.sash, pose.name.length * 7 + Math.round(pose.at[0] * 10)) : null;
  if (sash) root.add(sash);

  const tail = pose.tail ? makeTritonTail() : null;
  if (tail) root.add(tail);

  const conch = pose.horn ? makeConchShell() : null;
  if (conch) root.add(conch);

  const prop = pose.prop ? makeSymbolicProp(pose.prop) : null;
  if (prop) root.add(prop);

  function syncAttachments(j) {
    const headJ = j.head;
    // Place cranial hair cleanly around head bone
    const headCenter = headJ.start.clone().lerp(headJ.end, 0.48);
    headGroup.position.copy(headCenter);
    headGroup.quaternion.copy(headJ.q);

    // Sync eyeballs directly to MakeHuman eye.L / eye.R bone centers
    for (const eye of eyes.children) {
      const ej = j[eye.userData.bone];
      eye.position.copy(ej.start);
      eye.quaternion.copy(ej.q);
    }

    if (wings) {
      const sp = j.spine02;
      wings.position.copy(sp.end);
      wings.quaternion.copy(sp.q);
    }
    if (sash) {
      const rt = j.root;
      sash.position.copy(rt.start);
      sash.quaternion.copy(rt.q);
    }
    if (tail) {
      const rt = j.root;
      tail.position.copy(rt.start);
      tail.quaternion.copy(rt.q);
    }
    if (conch) {
      // Span slender spiral conch purely in root-local coordinates from lips to right hand
      const mouth = j.jaw.start.clone().add(vec(0, 0.18, 0.62).applyQuaternion(headJ.q));
      const hand = j['wrist.R'].end.clone();
      const span = hand.clone().sub(mouth);
      const len = Math.max(2.2, Math.min(4.6, span.length() * 1.12));
      const dir = span.clone().normalize();
      conch.position.copy(mouth);
      conch.quaternion.setFromUnitVectors(vec(0, 0, 1), dir);
      conch.scale.set(len * 0.72, len * 0.72, len);
    }
    if (prop) {
      const w = pose.prop === 'torch' ? j['wrist.R'] : j['wrist.L'];
      prop.position.copy(w.end);
      prop.quaternion.copy(w.q);
    }
  }

  syncAttachments(joints);

  function updatePose() {
    const j = rig.update();
    syncAttachments(j);
    return j;
  }

  return {
    name: pose.name,
    pose,
    base,
    rig,
    group,
    root,
    bodyMesh,
    updatePose,
    getWorldJoint(name) {
      const j = rig.joints[name];
      if (!j) return new T.Vector3();
      return root.localToWorld(j.end.clone());
    }
  };
}
