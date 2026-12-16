// Atelier for birth-of-venus-gemini4carbon:
// - Academic Chiaroscuro + Subsurface Scattering Oil-Skin Shader + Baked 32-Dir AO
// - Multi-layered expressive eyes (sclera, limbal ring, iris, pupil, corneal catchlight)
// - Sculpted wavy Titian hair, pearl hairpin chignon, myrtle-flower crown, dove wings,
//   sunlit chiffon silk scarves, pleated bronze-emerald Triton wraps, Charonia conches, torch & bow.
import * as T from 'three';
import { PI, TAU, vec, seeded } from '../immersion/art.js';
import { armature } from './rig.js';

const DEG = PI / 180;

const TONES = {
  venus:      { base: [0.97, 0.86, 0.80], shade: [0.75, 0.55, 0.52], sss: [0.98, 0.47, 0.36], rose: [0.94, 0.61, 0.56] },
  nereid:     { base: [0.94, 0.82, 0.75], shade: [0.71, 0.52, 0.49], sss: [0.95, 0.46, 0.35], rose: [0.91, 0.59, 0.54] },
  cherub:     { base: [0.96, 0.83, 0.76], shade: [0.74, 0.53, 0.50], sss: [0.99, 0.50, 0.39], rose: [0.96, 0.58, 0.54] },
  triton:     { base: [0.73, 0.53, 0.41], shade: [0.43, 0.28, 0.22], sss: [0.82, 0.38, 0.24], rose: [0.75, 0.45, 0.36] },
  tritonWarm: { base: [0.77, 0.56, 0.43], shade: [0.46, 0.30, 0.23], sss: [0.86, 0.40, 0.25], rose: [0.78, 0.47, 0.37] }
};

function buildAnatomicalVertexTint(base, restPos, pal) {
  const n = restPos.length / 3;
  const out = new Float32Array(n * 3);
  const { pts, type } = base;
  const s = type === 'A' ? 0.52 : 1.0;

  const eL = pts['eye.L'].a, eR = pts['eye.R'].a, jaw = pts.jaw.a, hd = pts.head.a;
  const lipY = jaw.y + (eL.y - jaw.y) * 0.32;
  const lipZ = Math.max(eL.z, jaw.z) + 0.16 * s;

  const warmZones = [
    [eL.x * 1.15, eL.y - 0.22 * s, eL.z + 0.08 * s, 0.46 * s, 0.35],
    [eR.x * 1.15, eR.y - 0.22 * s, eR.z + 0.08 * s, 0.46 * s, 0.35],
    [pts['lowerleg01.L'].a.x, pts['lowerleg01.L'].a.y, pts['lowerleg01.L'].a.z + 0.3 * s, 0.9 * s, 0.18],
    [pts['lowerleg01.R'].a.x, pts['lowerleg01.R'].a.y, pts['lowerleg01.R'].a.z + 0.3 * s, 0.9 * s, 0.18],
    [pts['lowerarm01.L'].a.x, pts['lowerarm01.L'].a.y, pts['lowerarm01.L'].a.z, 0.75 * s, 0.16],
    [pts['lowerarm01.R'].a.x, pts['lowerarm01.R'].a.y, pts['lowerarm01.R'].a.z, 0.75 * s, 0.16],
    [pts['shoulder01.L'].a.x, pts['shoulder01.L'].a.y, pts['shoulder01.L'].a.z, 1.1 * s, 0.12],
    [pts['shoulder01.R'].a.x, pts['shoulder01.R'].a.y, pts['shoulder01.R'].a.z, 1.1 * s, 0.12]
  ];

  const [br, bg, bb] = pal.base;
  const [rr, rg, rb] = pal.rose;

  for (let i = 0; i < n; i++) {
    const x = restPos[i * 3], y = restPos[i * 3 + 1], z = restPos[i * 3 + 2];
    let r = br, g = bg, b = bb;

    let w = 0;
    for (let k = 0; k < warmZones.length; k++) {
      const [zx, zy, zz, rad, str] = warmZones[k];
      const d2 = ((x - zx) ** 2 + (y - zy) ** 2 + (z - zz) ** 2) / (rad * rad);
      if (d2 < 2.2) w = Math.max(w, Math.exp(-d2 * 1.4) * str);
    }
    r = r * (1 - w) + rr * w;
    g = g * (1 - w) + rg * w;
    b = b * (1 - w) + rb * w;

    if (z > lipZ - 0.38 * s && Math.abs(x) < 0.38 * s && Math.abs(y - lipY) < 0.22 * s) {
      const d = Math.hypot(x / (0.26 * s), (y - lipY) / (0.11 * s));
      if (d < 1) {
        const lw = (1 - d) * (1 - d) * 0.48;
        r = r * (1 - lw) + 0.83 * lw;
        g = g * (1 - lw) + 0.43 * lw;
        b = b * (1 - lw) + 0.42 * lw;
      }
    }

    if (z > eL.z - 0.12 * s && y > hd.y - 0.4 * s) {
      for (const e of [eL, eR]) {
        const ex = (x - e.x) / (0.28 * s);
        const by = e.y + (0.20 - 0.05 * ex * ex) * s;
        const bd = Math.hypot(ex, (y - by) / (0.055 * s));
        if (bd < 1.2) {
          const bw = (1 - bd / 1.2) * 0.37;
          r *= 1 - bw * 0.58; g *= 1 - bw * 0.68; b *= 1 - bw * 0.74;
        }
        const od = Math.hypot((x - e.x) / (0.24 * s), (y - e.y) / (0.14 * s));
        if (od < 1) {
          const ow = (1 - od) * 0.22;
          r *= 1 - ow * 0.34; g *= 1 - ow * 0.42; b *= 1 - ow * 0.44;
        }
      }
    }

    if (type === 'V' && z > 0.72 && y > 0.7 && y < 2.9 && Math.abs(x) > 0.42 && Math.abs(x) < 1.48) {
      const cx = x > 0 ? 0.94 : -0.94;
      const d = Math.hypot((x - cx) / 0.26, (y - 1.82) / 0.26);
      if (d < 1) {
        const tw = (1 - d) * (1 - d) * 0.26;
        r = r * (1 - tw) + 0.84 * tw;
        g = g * (1 - tw) + 0.56 * tw;
        b = b * (1 - tw) + 0.52 * tw;
      }
    }

    out[i * 3] = r; out[i * 3 + 1] = g; out[i * 3 + 2] = b;
  }
  return new T.BufferAttribute(out, 3);
}

function buildAcademicSkinShader(pal) {
  return new T.ShaderMaterial({
    uniforms: {
      uKey: { value: vec(-0.44, 0.26, -0.86).normalize() },
      uFill: { value: vec(0.45, 0.52, 0.72).normalize() },
      uShade: { value: new T.Color(...pal.shade) },
      uSss: { value: new T.Color(...pal.sss) }
    },
    vertexShader: `
      attribute float aAo;
      attribute vec3 color;
      varying vec3 vCol;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vAo;
      void main() {
        vCol = color;
        vAo = aAo;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uKey;
      uniform vec3 uFill;
      uniform vec3 uShade;
      uniform vec3 uSss;
      varying vec3 vCol;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vAo;
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 K = normalize(uKey);
        vec3 F = normalize(uFill);

        float ao = mix(0.42, 1.0, clamp(vAo, 0.0, 1.0));
        float nk = dot(N, K);
        float nf = dot(N, F);
        float wKey = clamp((nk + 0.55) / 1.55, 0.0, 1.0);
        float wFill = clamp((nf + 0.52) / 1.52, 0.0, 1.0);

        float term = pow(clamp(1.0 - abs(nk * 1.15 - 0.05), 0.0, 1.0), 2.2);
        float backGlow = pow(max(0.0, dot(V, -K + N * 0.42)), 2.8) * 0.24;

        vec3 base = mix(uShade, vCol, clamp(0.32 + wKey * 0.48 + wFill * 0.34, 0.0, 1.0));
        vec3 diff = base * (0.44 + wKey * 0.42 + wFill * 0.28 + (N.y * 0.5 + 0.5) * 0.16) * ao;
        vec3 sss = uSss * (term * 0.14 + backGlow) * (0.55 + 0.45 * ao);
        vec3 seaRefl = vec3(0.28, 0.56, 0.58) * max(0.0, -N.y) * 0.14 * ao;

        float spec = (pow(max(0.0, dot(N, normalize(K + V))), 32.0) * 0.15
                    + pow(max(0.0, dot(N, normalize(F + V))), 24.0) * 0.09) * ao;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * (0.35 + 0.65 * clamp(nk * 0.5 + 0.5, 0.0, 1.0)) * 0.24;

        gl_FragColor = vec4(diff + sss + seaRefl + vec3(1.0, 0.93, 0.84) * (spec + rim), 1.0);
      }
    `
  });
}

function buildEyes(base, pose) {
  const g = new T.Group();
  const s = base.type === 'A' ? 0.58 : 1.0;
  const r = 0.135 * s;
  const sclera = new T.MeshStandardMaterial({ color: 0xf5efe8, roughness: 0.20 });
  const irisCol = (pose.tone === 'triton' || pose.tone === 'tritonWarm') ? 0x2e211b : pose.tone === 'venus' ? 0x583b29 : 0x5d4533;
  const iris = new T.MeshStandardMaterial({ color: irisCol, roughness: 0.16 });
  const dark = new T.MeshBasicMaterial({ color: 0x130e0c });
  const glint = new T.MeshBasicMaterial({ color: 0xffffff });

  for (const side of ['L', 'R']) {
    const e = new T.Group();
    const ball = new T.Mesh(new T.SphereGeometry(r, 12, 10), sclera);
    const ir = new T.Mesh(new T.CircleGeometry(r * 0.54, 12), iris);
    ir.position.z = r * 0.95;
    const pu = new T.Mesh(new T.CircleGeometry(r * 0.25, 10), dark);
    pu.position.z = r * 0.98;
    const hl = new T.Mesh(new T.CircleGeometry(r * 0.09, 6), glint);
    hl.position.set(r * 0.16, r * 0.16, r * 0.995);
    e.add(ball, ir, pu, hl);
    e.userData.bone = 'eye.' + side;
    g.add(e);
  }
  return g;
}

function buildHairAndHeadpiece(base, pose) {
  const rng = seeded(pose.name.length * 991 + (pose.hair || 7));
  const hairMat = new T.MeshStandardMaterial({
    color: pose.hair || 0x8f5331,
    emissive: pose.hair || 0x8f5331,
    emissiveIntensity: 0.12,
    roughness: 0.45,
    metalness: 0.06,
    side: T.DoubleSide
  });
  const headGrp = new T.Group();
  const s = base.type === 'A' ? 0.56 : 1.0;

  const capGeo = new T.SphereGeometry(1.01 * s, 20, 14, 0, TAU, 0, PI * 0.62);
  const cp = capGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    if (z > 0.28 * s && y < 0.58 * s) y += 0.26 * s;
    const w = 1 + 0.035 * Math.sin(x * 8 + y * 5);
    cp.setXYZ(i, x * 0.91 * w, y * 0.95 + 0.10 * s, z * 1.01 - 0.18 * s);
  }
  capGeo.computeVertexNormals();
  headGrp.add(new T.Mesh(capGeo, hairMat));

  if (pose.star || pose.flowingHair) {
    const nLocks = pose.star ? 28 : 18;
    const maxLen = pose.star ? 7.5 : 5.6;
    const swayX = pose.star ? -1.16 : -0.85;
    for (let i = 0; i < nLocks; i++) {
      const t = i / (nLocks - 1);
      const ang = -PI * 0.15 + t * PI * 1.3;
      const sx = Math.cos(ang) * 0.85;
      const sz = -0.35 - Math.abs(Math.sin(ang)) * 0.65;
      const sy = 0.55 - (i % 3) * 0.14;
      const ph = rng() * TAU;
      const amp = 0.22 + rng() * 0.26;
      const rad = (0.14 + rng() * 0.11) * (pose.star ? 1.08 : 0.96);
      const len = maxLen * (0.72 + rng() * 0.36);

      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        const fan = Math.sin(u * PI) * (pose.star ? 0.85 : 0.55);
        pts.push(vec(
          sx * (1 - u * 0.35) + swayX * Math.pow(u, 1.15) + Math.sin(u * 10.5 + ph) * amp + (rng() - 0.5) * 0.08,
          sy - u * len,
          sz - 0.55 * Math.sin(u * PI * 0.85) + Math.cos(u * 9.0 + ph) * amp * 0.55 - fan * 0.28
        ));
      }
      const curve = new T.CatmullRomCurve3(pts);
      const geo = new T.TubeGeometry(curve, 18, rad, 6, false);
      const gp = geo.attributes.position;
      for (let vi = 0; vi < gp.count; vi++) {
        const u = Math.floor(vi / 7) / 18;
        const c = curve.getPoint(Math.min(1, u));
        const tap = 1 - Math.pow(u, 1.65) * 0.78;
        gp.setXYZ(vi, c.x + (gp.getX(vi) - c.x) * tap, c.y + (gp.getY(vi) - c.y) * tap, c.z + (gp.getZ(vi) - c.z) * tap);
      }
      geo.computeVertexNormals();
      headGrp.add(new T.Mesh(geo, hairMat));
    }
  } else if (pose.chignon) {
    const bun = new T.Mesh(new T.SphereGeometry(0.56, 14, 12), hairMat);
    bun.scale.set(1.0, 0.92, 0.85);
    bun.position.set(0, 0.42, -1.18);
    headGrp.add(bun);
    // Classical pearl-and-gold fillet encircling the chignon
    const pearlMat = new T.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.2 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      const pr = new T.Mesh(new T.SphereGeometry(0.08, 8, 8), pearlMat);
      pr.position.set(Math.cos(a) * 0.52, 0.42 + Math.sin(a) * 0.48, -0.82);
      headGrp.add(pr);
    }
  } else if (pose.myrtleCrown) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const lock = new T.Mesh(new T.SphereGeometry(0.30 + rng() * 0.12, 8, 8), hairMat);
      lock.position.set(Math.cos(a) * 0.94, 0.16 + (rng() - 0.5) * 0.65, Math.sin(a) * 0.90 - 0.24);
      if (lock.position.z > 0.50 && lock.position.y < 0.35) continue;
      headGrp.add(lock);
    }
    // Sacred Myrtle & White Blossom Crown of Aphrodite
    const leafMat = new T.MeshStandardMaterial({ color: 0x4a6b40, roughness: 0.70, side: T.DoubleSide });
    const bloomMat = new T.MeshStandardMaterial({ color: 0xfff5ec, roughness: 0.4 });
    const leafGeo = new T.ConeGeometry(0.13, 0.42, 5);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const lf = new T.Mesh(leafGeo, leafMat);
      lf.position.set(Math.cos(a) * 1.12, 0.62 + Math.sin(a * 2) * 0.11, Math.sin(a) * 1.06 - 0.12);
      lf.rotation.set(Math.sin(a) * 0.6, -a, Math.cos(a) * 0.7 + 0.5);
      headGrp.add(lf);
      if (i % 4 === 0) {
        const fl = new T.Mesh(new T.SphereGeometry(0.075, 8, 6), bloomMat);
        fl.position.set(Math.cos(a) * 1.16, 0.66, Math.sin(a) * 1.10 - 0.12);
        headGrp.add(fl);
      }
    }
  } else {
    const nCurls = base.type === 'A' ? 32 : 42;
    for (let i = 0; i < nCurls; i++) {
      const phi = rng() * PI * 0.64, th = rng() * TAU;
      const rad = (0.92 + rng() * 0.14) * s;
      const x = Math.sin(phi) * Math.cos(th) * rad;
      const y = Math.cos(phi) * rad + 0.14 * s;
      const z = Math.sin(phi) * Math.sin(th) * rad - 0.16 * s;
      if (z > 0.48 * s && y < 0.52 * s) continue;
      const c = new T.Mesh(new T.DodecahedronGeometry((0.18 + rng() * 0.09) * s, 1), hairMat);
      c.scale.set(1.1, 0.95, 1.05);
      c.position.set(x, y, z);
      headGrp.add(c);
    }
    if (pose.beard) {
      for (let i = 0; i < 18; i++) {
        const u = (i / 17) - 0.5;
        const b = new T.Mesh(new T.DodecahedronGeometry(0.20 + (0.5 - Math.abs(u)) * 0.12, 1), hairMat);
        b.position.set(u * 1.28, -0.76 - (0.5 - Math.abs(u)) * 0.34, 0.56 - Math.abs(u) * 0.44);
        headGrp.add(b);
      }
    }
  }
  return headGrp;
}

function buildDoveWings() {
  const root = new T.Group();
  const plumage = new T.MeshStandardMaterial({
    color: 0xfff8f2,
    roughness: 0.44,
    metalness: 0.02,
    emissive: 0x524542,
    emissiveIntensity: 0.34,
    side: T.DoubleSide
  });

  const shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.36, 0.42, 0.18, 0.96);
  shape.quadraticCurveTo(0.02, 1.06, -0.14, 0.94);
  shape.quadraticCurveTo(-0.24, 0.45, 0, 0);
  const fGeo = new T.ShapeGeometry(shape, 8);

  for (const s of [-1, 1]) {
    const w = new T.Group();
    w.position.set(s * 0.42, 0.45, -0.52);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const f = new T.Mesh(fGeo, plumage);
      f.scale.set(s * (0.95 - t * 0.22), 2.45 - t * 1.05, 1);
      f.rotation.set(-0.14 + t * 0.10, s * (0.34 + t * 0.12), -s * (0.42 + t * 0.96));
      f.position.set(s * (0.06 + t * 0.14), 0.10 - t * 0.24, -t * 0.03);
      w.add(f);
    }
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const f = new T.Mesh(fGeo, plumage);
      f.scale.set(s * 0.85, 1.48 - t * 0.42, 1);
      f.rotation.set(0, s * 0.40, -s * (0.50 + t * 0.88));
      f.position.set(s * (0.04 + t * 0.12), 0.04 - t * 0.20, 0.05);
      w.add(f);
    }
    root.add(w);
  }
  return root;
}

function buildChiffonScarf(hex, seed) {
  const mat = new T.MeshStandardMaterial({
    color: hex || 0xf7e7cf,
    emissive: hex || 0xf7e7cf,
    emissiveIntensity: 0.42,
    roughness: 0.38,
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide
  });
  const sgn = (seed % 2) ? 1 : -1;
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const a = u * PI * 1.35 * sgn;
    const r = 0.86 + Math.pow(u, 1.6) * 2.2;
    pts.push(vec(Math.sin(a) * r, -0.35 + Math.sin(u * PI * 2.2 + seed) * 0.45 - u * 0.65, Math.cos(a) * r * 0.72 - u * 1.15));
  }
  const curve = new T.CatmullRomCurve3(pts);
  const segs = 28;
  const pos = [], idx = [], up = vec(0, 1, 0);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPoint(u);
    const bn = curve.getTangent(u).cross(up).normalize().multiplyScalar(0.32 * (0.65 + 0.55 * Math.sin(u * PI)));
    pos.push(p.x + bn.x, p.y + bn.y, p.z + bn.z, p.x - bn.x, p.y - bn.y, p.z - bn.z);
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

function buildTritonDrape() {
  const g = new T.Group();
  const clothMat = new T.MeshStandardMaterial({
    color: 0x396259,
    emissive: 0x152824,
    emissiveIntensity: 0.24,
    roughness: 0.55,
    metalness: 0.08,
    side: T.DoubleSide
  });
  const cordMat = new T.MeshStandardMaterial({ color: 0xcaa663, roughness: 0.36, metalness: 0.56 });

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
  const wrap = new T.Mesh(geo, clothMat);
  wrap.position.set(0, -2.05, 0.06);
  g.add(wrap);

  const belt = new T.Mesh(new T.TorusGeometry(1.74, 0.11, 8, 28), cordMat);
  belt.rotation.x = PI / 2;
  belt.scale.set(1.12, 0.96, 1);
  belt.position.set(0, 0.18, 0.06);
  g.add(belt);
  return g;
}

function buildCharoniaConch() {
  const g = new T.Group();
  const shellMat = new T.MeshStandardMaterial({ color: 0xa07f6a, roughness: 0.60 });
  const nacreLip = new T.MeshStandardMaterial({
    color: 0xf0bcb1,
    emissive: 0x4f2c27,
    emissiveIntensity: 0.25,
    roughness: 0.28,
    side: T.DoubleSide
  });

  const segs = 22, rad = 14;
  const pos = [], idx = [];
  for (let j = 0; j <= segs; j++) {
    const u = j / segs;
    const r0 = 0.035 + Math.sin(Math.pow(u, 0.78) * PI * 0.88) * 0.17 + Math.pow(u, 2.3) * 0.07;
    for (let i = 0; i <= rad; i++) {
      const a = (i / rad) * TAU;
      const rib = 1 + 0.18 * Math.pow(Math.sin(a * 5 + u * 12), 2) * Math.sin(u * PI);
      pos.push(Math.cos(a) * r0 * rib, Math.sin(a) * r0 * rib * 0.86, u);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < rad; i++) {
      const a = j * (rad + 1) + i, b = a + 1, c = a + rad + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo, shellMat));

  const lip = new T.Mesh(new T.CircleGeometry(0.18, 16), nacreLip);
  lip.scale.set(1.15, 0.78, 1);
  lip.position.set(0.05, 0, 0.90);
  lip.rotation.y = 0.45;
  g.add(lip);
  return g;
}

function buildCherubRelic(kind) {
  const g = new T.Group();
  const gilt = new T.MeshStandardMaterial({ color: 0xe4be6e, roughness: 0.28, metalness: 0.72 });
  if (kind === 'torch') {
    const shaft = new T.Mesh(new T.CylinderGeometry(0.11, 0.06, 2.1, 10), gilt);
    shaft.position.y = 0.8;
    const brazier = new T.Mesh(new T.ConeGeometry(0.26, 0.45, 10), gilt);
    brazier.rotation.x = PI;
    brazier.position.y = 1.92;
    const flame = new T.Mesh(new T.ConeGeometry(0.24, 0.72, 10), new T.MeshBasicMaterial({ color: 0xffd282 }));
    flame.position.y = 2.42;
    g.add(shaft, brazier, flame);
  } else if (kind === 'bow') {
    const arc = new T.CatmullRomCurve3([vec(-1.4, -0.45, 0), vec(-0.7, 0.25, 0), vec(0, 0.12, 0), vec(0.7, 0.25, 0), vec(1.4, -0.45, 0)]);
    g.add(new T.Mesh(new T.TubeGeometry(arc, 18, 0.055, 7, false), gilt));
    const arr = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.2, 6), gilt);
    arr.position.set(0.2, 0.5, 0.1);
    arr.rotation.z = -0.35;
    g.add(arr);
  }
  return g;
}

export function createActor(base, pose, aoSlice = null) {
  const rig = armature(base, pose);
  const j0 = rig.update();

  const pal = TONES[pose.tone] || TONES.nereid;
  const vCount = rig.geo.attributes.position.count;
  rig.geo.setAttribute('color', buildAnatomicalVertexTint(base, rig.restPos, pal));

  const aoF32 = new Float32Array(vCount);
  if (aoSlice && aoSlice.length >= vCount) {
    for (let i = 0; i < vCount; i++) aoF32[i] = aoSlice[i] / 255;
  } else {
    aoF32.fill(1.0);
  }
  rig.geo.setAttribute('aAo', new T.BufferAttribute(aoF32, 1));

  const bodyMesh = new T.Mesh(rig.geo, buildAcademicSkinShader(pal));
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

  if (pose.star) {
    const p = rig.geo.attributes.position;
    let minY = Infinity;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < minY) minY = p.getY(i);
    group.position.y = 0.04 - minY * pose.scale;
  } else if (pose.type !== 'A') {
    group.position.y = pose.at[1] + 0.88;
  }

  const eyes = buildEyes(base, pose);
  const hair = buildHairAndHeadpiece(base, pose);
  root.add(eyes, hair);

  const wings = base.type === 'A' ? buildDoveWings() : null;
  if (wings) root.add(wings);
  const scarf = pose.scarf ? buildChiffonScarf(pose.scarf, pose.name.length * 7 + Math.round(pose.at[0] * 10)) : null;
  if (scarf) root.add(scarf);
  const drape = pose.drape ? buildTritonDrape() : null;
  if (drape) root.add(drape);
  const conch = pose.conch ? buildCharoniaConch() : null;
  if (conch) root.add(conch);
  const relic = pose.relic ? buildCherubRelic(pose.relic) : null;
  if (relic) root.add(relic);

  function bindToJoints(j) {
    const hj = j.head;
    hair.position.copy(hj.start.clone().lerp(hj.end, 0.48));
    hair.quaternion.copy(hj.q);
    for (const e of eyes.children) {
      const ej = j[e.userData.bone];
      e.position.copy(ej.start);
      e.quaternion.copy(ej.q);
    }
    if (wings) { wings.position.copy(j.spine02.end); wings.quaternion.copy(j.spine02.q); }
    if (scarf) { scarf.position.copy(j.root.start); scarf.quaternion.copy(j.root.q); }
    if (drape) { drape.position.copy(j.root.start); drape.quaternion.copy(j.root.q); }
    if (conch) {
      const lips = j.jaw.start.clone().add(vec(0, 0.18, 0.62).applyQuaternion(hj.q));
      const wrist = j['wrist.R'].end.clone();
      const span = wrist.clone().sub(lips);
      const len = Math.max(2.2, Math.min(4.6, span.length() * 1.12));
      conch.position.copy(lips);
      conch.quaternion.setFromUnitVectors(vec(0, 0, 1), span.normalize());
      conch.scale.set(len * 0.72, len * 0.72, len);
    }
    if (relic) {
      const wj = pose.relic === 'torch' ? j['wrist.R'] : j['wrist.L'];
      relic.position.copy(wj.end);
      relic.quaternion.copy(wj.q);
    }
  }
  bindToJoints(j0);

  return {
    name: pose.name,
    pose,
    base,
    rig,
    group,
    root,
    bodyMesh,
    updatePose() {
      const j = rig.update();
      bindToJoints(j);
      return j;
    },
    worldJoint(bn) {
      const j = rig.joints[bn];
      return j ? root.localToWorld(j.end.clone()) : new T.Vector3();
    }
  };
}
