// Helium Edition Sculptural Atelier:
// - Academic oil-painting subsurface skin shader aligned to sky-360.jpg SUN_DIR
// - Clean downcast eyelids + curved lash arcs for Venus; warm hazel eyes for ensemble
// - 5-tone sculpted wavy locks & curved ringlet curls (NO dodecahedron grape clusters!)
// - Classical Greek pleated chitons + soft trailing silk sashes on putti (NO stiff hoops!)
// - Organic bronze-emerald serpentine triton sea-tails (NO hollow green bucket skirts!)
// - Painterly feathered dove wings using wingPlumageTexture() on curved arched 3D foils
// - True logarithmic spiral Charonia tritonis conch with banded tiger-shell texture & rose nacre lip
// - Hymen's glowing golden wedding torch (#14) and Cupid's golden recurve bow & arrow (#21)
import * as T from 'three';
import { vec, PI, TAU, SUN_DIR, makeRng, wingPlumageTexture } from '../immersion/art.js';
import { armature } from './rig.js';
import { poses } from './poses.js';

const S = Math.sin, C = Math.cos;
const isBrowser = typeof document !== 'undefined';

function makeMat(color, opts = {}) {
  return new T.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.04, ...opts });
}
function addMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function bead(g, m, at, dims, segs = 10) {
  const o = addMesh(g, new T.SphereGeometry(1, segs, Math.max(6, Math.floor(segs * 0.72))), m, ...at);
  o.scale.set(...dims);
  return o;
}
function surfaceGeo(U, V, fn) {
  const pos = [], uvs = [], idx = [];
  for (let j = 0; j <= V; j++) {
    const v = j / V;
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      pos.push(...fn(u, v));
      uvs.push(u, v);
    }
  }
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
function strand(group, points, widthFn, mat, segs = 18, radSegs = 6) {
  const path = new T.CatmullRomCurve3(points.map(p => vec(...p)));
  const g = new T.TubeGeometry(path, segs, 1, radSegs, false);
  const p = g.attributes.position;
  const q = vec();
  for (let i = 0; i <= segs; i++) {
    const center = path.getPointAt(i / segs);
    const w = typeof widthFn === 'number' ? widthFn : widthFn(i / segs);
    for (let j = 0; j <= radSegs; j++) {
      const k = i * (radSegs + 1) + j;
      q.fromBufferAttribute(p, k).sub(center).multiplyScalar(w).add(center);
      p.setXYZ(k, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals();
  return addMesh(group, g, mat);
}

// Merge child meshes with matching materials safely (skipping non-indexed/disjoint)
function mergeByMaterial(group) {
  const buckets = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh) continue;
    const key = child.material;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(child);
  }
  for (const [mat, list] of buckets) {
    if (list.length < 2) continue;
    const pos = [], norm = [], uv = [], idx = [];
    let vOff = 0;
    const tmp = vec(), nm = new T.Matrix3();
    for (const m of list) {
      m.updateMatrix();
      nm.getNormalMatrix(m.matrix);
      const g = m.geometry;
      const gp = g.attributes.position;
      const gn = g.attributes.normal;
      const gu = g.attributes.uv;
      for (let i = 0; i < gp.count; i++) {
        tmp.fromBufferAttribute(gp, i).applyMatrix4(m.matrix);
        pos.push(tmp.x, tmp.y, tmp.z);
        if (gn) {
          tmp.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize();
          norm.push(tmp.x, tmp.y, tmp.z);
        } else norm.push(0, 1, 0);
        if (gu) uv.push(gu.getX(i), gu.getY(i));
        else uv.push(0, 0);
      }
      if (g.index) {
        const gi = g.index.array;
        for (let i = 0; i < gi.length; i++) idx.push(gi[i] + vOff);
      } else {
        for (let i = 0; i < gp.count; i++) idx.push(i + vOff);
      }
      vOff += gp.count;
      group.remove(m);
      g.dispose();
    }
    const merged = new T.BufferGeometry();
    merged.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    merged.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    merged.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    merged.setIndex(idx);
    const mesh = new T.Mesh(merged, mat);
    group.add(mesh);
  }
}

// Shared materials
const goldMat = makeMat(0xdfb05f, { roughness: 0.28, metalness: 0.72 });
const bronzeGoldMat = makeMat(0xc89549, { roughness: 0.34, metalness: 0.62 });
const pearlMat = makeMat(0xf7efe4, { roughness: 0.16, metalness: 0.10 });
const enamelMat = makeMat(0xfaf0df, { roughness: 0.28 });
const irisMat = makeMat(0x523b2c, { roughness: 0.26 });
const onyxMat = makeMat(0x1b1614, { roughness: 0.18 });
const leafMat = makeMat(0x4c683d, { roughness: 0.56 });
const bloomMat = makeMat(0xf6ead8, { roughness: 0.42 });
const tailMat = makeMat(0x284e4c, { roughness: 0.28, metalness: 0.18, side: T.DoubleSide });
const finMat = makeMat(0x3a6a66, { roughness: 0.36, metalness: 0.12, side: T.DoubleSide });

// Lazy browser-only cached procedural textures so Node light.mjs never touches DOM
let _wingTex = null;
let _conchTex = null;
function getWingTex() {
  if (!isBrowser) return null;
  if (!_wingTex) _wingTex = wingPlumageTexture();
  return _wingTex;
}
function getConchTex() {
  if (!isBrowser) return null;
  if (_conchTex) return _conchTex;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(18794);
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#ead8c0');
  bg.addColorStop(0.55, '#dfc09e');
  bg.addColorStop(1, '#d89d86');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);
  // Characteristic Charonia tritonis tiger-mottled chevron bands
  for (let y = 0; y < 512; y += 22) {
    for (let x = 0; x < 512; x += 28) {
      g.fillStyle = rng() > 0.4 ? `rgba(116, 62, 36, ${0.22 + rng() * 0.36})` : `rgba(166, 98, 60, ${0.18 + rng() * 0.26})`;
      g.beginPath();
      g.ellipse(x + rng() * 14, y + rng() * 10, 7 + rng() * 14, 4 + rng() * 7, 0.35, 0, TAU);
      g.fill();
    }
  }
  // Spiral rib striations
  g.strokeStyle = 'rgba(255, 245, 230, 0.28)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 42; i++) {
    const yy = (i / 42) * 512;
    g.beginPath(); g.moveTo(0, yy); g.lineTo(512, yy + 10); g.stroke();
  }
  _conchTex = new T.CanvasTexture(c);
  _conchTex.colorSpace = T.SRGBColorSpace;
  _conchTex.wrapS = _conchTex.wrapT = T.RepeatWrapping;
  return _conchTex;
}

const srgb = hex => new T.Color(hex).convertLinearToSRGB();

// Academic oil-painting subsurface skin + classical pleated Greek chiton shader
function createSkinMaterial(p, base) {
  const eye = base.pts['eye.L'].a;
  const mouth = base.pts.oris01.b;
  const skinHex = p.star ? 0xffe8d2 : p.type === 'M' ? 0xbc8866 : p.type === 'A' ? 0xf6cdb0 : 0xf4ccb2;
  return new T.ShaderMaterial({
    uniforms: {
      uSkin: { value: srgb(skinHex) },
      uEye: { value: eye },
      uMouth: { value: mouth },
      uSilk: { value: srgb(p.silk || 0xbcd8d5) },
      uSunDir: { value: SUN_DIR.clone() },
      uKind: { value: p.type === 'A' ? 2 : p.type === 'M' ? 1 : 0 },
      uStar: { value: p.star ? 1 : 0 }
    },
    vertexShader: `
      attribute vec3 rest;
      attribute float visibility;
      varying vec3 vP, vN, vR;
      varying float vAo;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vR = rest;
        vAo = visibility;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSkin, uEye, uMouth, uSilk, uSunDir;
      uniform float uKind, uStar;
      varying vec3 vP, vN, vR;
      varying float vAo;

      float gauss(vec3 p, vec3 r) { p /= r; return exp(-dot(p, p)); }

      void main() {
        // Clip legs cleanly just beneath wave surface (no hollow underwater cylinders!)
        if (vP.y < -0.075 && uStar < 0.5) discard;

        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vP);
        vec3 L = normalize(uSunDir);
        vec3 B = normalize(vec3(-0.35, 0.42, -0.82)); // subtle sky-horizon fill/back rim
        vec3 H = normalize(L + V);

        vec3 albedo = uSkin;
        vec3 sym = vec3(abs(vR.x), vR.yz);
        float sc = uKind == 2.0 ? 0.72 : 1.0;
        vec3 ef = (sym - uEye) / sc;
        vec3 mf = (sym - uMouth) / sc;

        // Delicate Bouguereau blush, eyelid shadow, muted rose lips, warm temples
        float lids = gauss(ef - vec3(0.0, 0.014, 0.15), vec3(0.205, 0.105, 0.12));
        float blush = gauss(ef - vec3(0.09, -0.21, 0.10), vec3(0.28, 0.21, 0.17));
        float lips = gauss(mf - vec3(0.0, 0.018, 0.018), vec3(0.195, 0.062, 0.10));
        albedo = mix(albedo, vec3(0.68, 0.31, 0.26), lips * (uStar > 0.5 ? 0.72 : 0.78) + blush * (uKind == 1.0 ? 0.14 : 0.23));
        albedo *= 1.0 - (uStar > 0.5 ? 0.30 : 0.38) * lids - 0.12 * gauss(ef - vec3(0.0, 0.088, 0.10), vec3(0.24, 0.12, 0.16));

        // Classical soft Greek tunic top on putti (paired with real 3D flared pleated skirt mesh!)
        if (uKind == 2.0) {
          float shoulder = 2.14 - 0.34 * abs(vR.x);
          float inY = smoothstep(-0.35, -0.25, vR.y) * (1.0 - smoothstep(shoulder - 0.06, shoulder + 0.03, vR.y));
          float inX = 1.0 - smoothstep(0.88 + 0.32 * (1.0 - smoothstep(-0.9, 0.5, vR.y)), 1.08 + 0.32 * (1.0 - smoothstep(-0.9, 0.5, vR.y)), abs(vR.x));
          float fabric = clamp(inY * inX, 0.0, 1.0);
          float pleat = sin(atan(vR.x, vR.z) * 21.0 + vR.y * 0.95);
          vec3 cloth = uSilk * (0.93 + 0.07 * pleat);
          float goldBand = step(abs(vR.y - 0.50), 0.055) + step(abs(vR.y - shoulder + 0.04), 0.042);
          cloth = mix(cloth, vec3(0.92, 0.72, 0.38), clamp(goldBand, 0.0, 1.0) * 0.95);
          albedo = mix(albedo, cloth, fabric);
        }

        // Warm-cool half-Lambert + rose-coral subsurface terminator band + Aegean bounce
        float ndl = dot(N, L);
        float wrap = smoothstep(-0.18, 1.02, ndl * 0.5 + 0.5);
        float sssBand = pow(clamp(1.0 - abs(ndl + 0.08), 0.0, 1.0), 2.4) * (uKind == 1.0 ? 0.14 : 0.19);
        float rim = pow(max(0.0, 1.0 - max(0.0, dot(N, V))), 3.1);

        vec3 shadowCol = uKind == 1.0 ? vec3(0.42, 0.34, 0.38) : vec3(0.54, 0.45, 0.50);
        vec3 lit = albedo * mix(shadowCol, vec3(1.06, 1.02, 0.96), wrap);
        lit += vec3(0.95, 0.48, 0.38) * albedo * sssBand;
        // Cool turquoise Aegean bounce from water below + soft peach sky top fill
        lit += vec3(0.04, 0.11, 0.13) * max(-N.y, 0.0);
        lit += vec3(0.08, 0.07, 0.09) * max(N.y, 0.0);
        // Dawn sun golden rim backlight
        lit += vec3(1.0, 0.84, 0.62) * rim * (0.09 + 0.30 * max(dot(N, B), 0.0));
        // Soft silky specular sheen (damp sheen slightly stronger on sea-gods)
        float specPow = uKind == 1.0 ? 28.0 : 20.0;
        float specAmp = uKind == 1.0 ? 0.11 : 0.068;
        lit += vec3(1.0, 0.92, 0.82) * pow(max(0.0, dot(N, H)), specPow) * specAmp;

        // Baked 32-direction ambient occlusion + subtle damp darkening at waterline
        lit *= mix(vec3(0.54, 0.43, 0.38), vec3(1.0), smoothstep(-0.08, 1.05, vAo));
        if (uStar < 0.5) {
          lit *= 0.68 + 0.32 * smoothstep(-0.05, 0.36, vP.y);
        }

        // Gentle atmospheric aerial haze matching dawn sky horizon
        float d2 = dot(cameraPosition - vP, cameraPosition - vP);
        lit = mix(lit, vec3(0.89, 0.77, 0.72), 1.0 - exp(-0.00052 * d2));
        gl_FragColor = vec4(lit, 1.0);
      }
    `
  });
}

// Anatomical scalp cap function wrapping smoothly behind temples & ears
const capPt = (u, v, r = 1) => {
  const a = u * TAU, z = C(a);
  const phi = (1.845 - 0.694 * z - 0.138 * z * z + 0.03 * S(a * 7)) * v;
  return [0.805 * S(a) * S(phi) * r, 0.376 + 1.112 * C(phi) * r, 0.038 + 1.028 * z * S(phi) * r];
};

// Head features: expressive eyes (Venus downcast with curved lash arcs!), sculpted brows,
// sleek wavy hair locks / ringlet curls (NO sphere grape clusters!), beard, pearl diadem, myrtle wreath
function buildHeadFeatures(p, base) {
  const g = new T.Group();
  const isAngel = p.type === 'A', isMan = p.type === 'M';
  const rng = makeRng(poses.indexOf(p) * 913 + 77);
  const hairBase = new T.Color(p.hair);
  const hairMats = [0.46, 0.62, 0.82, 1.0, 1.22].map(f =>
    makeMat(hairBase.clone().multiplyScalar(f), { roughness: 0.44, metalness: 0.10, side: T.DoubleSide })
  );

  const center = base.pts.head.a;
  const eye = base.pts['eye.L'].a.clone().sub(center);
  const rad = isAngel ? 0.142 : isMan ? 0.168 : 0.16;

  // Eyes & Brows
  for (const d of [-1, 1]) {
    const cx = d * eye.x, cy = eye.y, cz = eye.z;
    if (p.star) {
      // Tender downcast warm eyelids + sculpted curved chestnut upper eyelash arcs (pure Bouguereau serenity!)
      bead(g, makeMat(0xdfc0a8, { roughness: 0.50 }), [cx, cy, cz], [rad, rad, rad], 18);
      const lash = Array.from({ length: 14 }, (_, i) => {
        const u = i / 13, x = (u - 0.5) * 0.295;
        return [cx + d * x, cy - 0.020 - 0.022 * S(u * PI) + 0.010 * u, cz + Math.sqrt(Math.max(0.004, rad * rad - x * x)) + 0.005];
      });
      strand(g, lash, t => 0.006 + 0.013 * S(t * PI), hairMats[0], 14, 5);
    } else {
      bead(g, enamelMat, [cx, cy, cz], [rad, rad, rad], 16);
      const ix = cx - rad * 0.04 * d, iy = cy - rad * 0.08;
      bead(g, irisMat, [ix, iy, cz + rad * 0.92], [rad * 0.42, rad * 0.44, rad * 0.11], 14);
      bead(g, onyxMat, [ix, iy, cz + rad * 0.985], [rad * 0.22, rad * 0.24, rad * 0.075], 10);
      bead(g, enamelMat, [ix - 0.018 * d, iy + 0.019, cz + rad * 1.04], [0.011, 0.011, 0.007], 6);
      // Soft upper lash rim
      const lid = Array.from({ length: 10 }, (_, i) => {
        const u = i / 9, x = (u - 0.5) * 0.255;
        return [cx + d * x, cy + rad * 0.28 + 0.014 * S(u * PI), cz + Math.sqrt(Math.max(0.004, rad * rad - x * x)) + 0.004];
      });
      strand(g, lid, t => 0.005 + 0.008 * S(t * PI), hairMats[0], 10, 4);
    }

    // Fitted tapered brow curving across exact forehead surface
    const brow = [];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const bx = (isAngel ? 0.094 : 0.106) + (isAngel ? 0.265 : 0.398) * t;
      const by = cy + (isAngel ? 0.13 : isMan ? 0.152 : 0.178) + (isAngel ? 0.036 : 0.062) * S(t * PI) - 0.048 * t * t;
      let bz = -9;
      const a = base.rest;
      for (let j = 0; j < a.length; j += 3) {
        const dist = Math.hypot(a[j] - bx, a[j + 1] - center.y - by);
        if (dist < 0.115) bz = Math.max(bz, a[j + 2] - center.z - 0.29 * dist);
      }
      brow.push([d * bx, by, bz + 0.025]);
    }
    strand(g, brow, t => 0.005 + (isMan ? 0.044 : isAngel ? 0.018 : 0.024) * Math.pow(S(PI * t), 0.55), hairMats[1], 14, 5);
  }

  // Scalp & Sculpted Curved Locks
  const scalp = new T.Group();
  scalp.scale.set(isAngel ? 0.79 : isMan ? 1.05 : 1.0, isAngel ? 0.80 : isMan ? 1.08 : 1.0, isAngel ? 0.77 : isMan ? 1.07 : 1.0);
  addMesh(scalp, surfaceGeo(48, 18, capPt), hairMats[0]);

  if (isMan) {
    // 64 sculpted wet swept-back curved locks (NO chunky sphere grapes!)
    for (let i = 0; i < 64; i++) {
      const u0 = (i * 0.618033) % 1;
      const v0 = 0.18 + Math.sqrt((i + 0.5) / 64) * 0.78;
      const ph = rng() * TAU;
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        const u = u0 + (u0 < 0.5 ? -0.05 : 0.05) * t + 0.022 * S(t * PI * 2 + ph);
        const v = Math.min(1.06, v0 + t * 0.26);
        pts.push(capPt(u, v, 1.015 + 0.065 * S(t * PI) + rng() * 0.025));
      }
      strand(scalp, pts, t => 0.032 + 0.056 * S(t * PI * 0.88), hairMats[i % 5], 10, 5);
    }
  } else if (isAngel) {
    // 52 delicate tapered comma-shaped ringlet curls framing forehead & nape
    for (let i = 0; i < 52; i++) {
      const u0 = (i * 0.618033) % 1;
      const v0 = 0.12 + Math.sqrt((i + 0.5) / 52) * 0.84;
      const twist = (i % 2 ? 1 : -1) * 0.065;
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        pts.push(capPt(u0 + twist * S(t * PI * 1.4), Math.min(1.04, v0 + t * 0.18), 1.01 + 0.08 * S(t * PI)));
      }
      strand(scalp, pts, t => 0.028 + 0.052 * S(t * PI), hairMats[i % 5], 9, 5);
    }
  } else {
    // Graceful center-parted flowing ribbons hugging temples & crown on Venus & Nereids
    for (const d of [-1, 1]) {
      for (let i = 0; i < 24; i++) {
        const t = i / 23;
        const pts = [];
        for (let j = 0; j <= 10; j++) {
          const u = j / 10;
          const a = d * (0.022 + u * 0.44 + 0.028 * S(u * PI * 2)) + 0.014;
          const v = (0.985 - t * 0.90) * (1 - 0.65 * u) + 0.68 * u;
          pts.push(capPt(a, v, 1.018 + 0.020 * S(u * 9 + i * 0.65)));
        }
        strand(scalp, pts, u => 0.014 + 0.060 * Math.pow(S(u * PI), 0.54), hairMats[i % 5], 16, 5);
      }
    }
  }

  // Sculpted chignon bun with coiled strands (Venus / Nereids)
  if (p.star || p.long || p.wreath || p.bun) {
    bead(scalp, hairMats[1], [0, 0.30, -0.84], [0.64, 0.62, 0.52], 18);
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * TAU;
      const pts = Array.from({ length: 6 }, (_, k) => {
        const u = k / 5, a = a0 + u * 1.1;
        return [0.56 * C(a), 0.30 + 0.54 * S(a), -0.96 - 0.22 * S(u * PI)];
      });
      strand(scalp, pts, u => 0.025 + 0.05 * S(u * PI), hairMats[i % 5], 8, 5);
    }
  }

  // Delicate pearl-gold diadem fillet for left Nereid (#03) & tiny scattered pearls in Venus's hair
  if (p.bun) {
    const band = Array.from({ length: 40 }, (_, i) => capPt(i / 39, 0.78, 1.10));
    strand(scalp, band, 0.032, goldMat, 40, 5);
    for (let i = 0; i < 11; i++) {
      const pt = capPt(0.08 + i * 0.032, 0.77, 1.12);
      bead(scalp, pearlMat, pt, [0.048, 0.048, 0.048], 8);
    }
  }
  if (p.star) {
    // Delicate golden Aphrodite forehead diadem + scattered hair pearls (GPT6.3a jewelry + Helium restraint!)
    const diadem = Array.from({ length: 34 }, (_, i) => capPt(-0.22 + (i / 33) * 0.44, 0.78, 1.09));
    strand(scalp, diadem, u => 0.016 + 0.020 * S(u * PI), goldMat, 32, 5);
    for (const [u, v] of [[0.0, 0.78], [0.14, 0.80], [0.22, 0.74], [-0.14, 0.80], [-0.22, 0.74]]) {
      bead(scalp, pearlMat, capPt(u, v, 1.11), [0.038, 0.038, 0.038], 8);
    }
  }

  // Sculpted flowing curved-lock sea-god beard for Left Triton (#02)
  if (p.beard) {
    for (let i = 0; i < 24; i++) {
      const t = (i / 23) * 2 - 1;
      const x0 = t * 0.46;
      const z0 = 0.88 - 0.38 * t * t;
      const y0 = -0.56 + 0.26 * t * t;
      const len = 0.56 - 0.18 * Math.abs(t) + rng() * 0.12;
      strand(g, [
        [x0, y0, z0],
        [x0 * 1.08, y0 - len * 0.48, z0 + 0.08],
        [x0 * 0.94 + S(i * 1.7) * 0.06, y0 - len, z0 - 0.04]
      ], u => 0.035 + 0.065 * (1 - u * 0.78), hairMats[i % 4], 8, 5);
    }
  }

  // Sacred Myrtle & Ivory Blossom Wreath for Right Nereid (#05)
  if (p.wreath) {
    const ring = Array.from({ length: 48 }, (_, i) => capPt(i / 47, 0.805, 1.13));
    strand(scalp, ring, 0.042, goldMat, 48, 5);
    for (let i = 0; i < 34; i++) {
      const pt = capPt(i / 34, 0.805, 1.148);
      const l = bead(scalp, leafMat, pt, [0.082, 0.22, 0.042], 7);
      l.rotation.set(0, (i / 34) * TAU, i % 2 ? 0.80 : -0.80, 'YXZ');
      if (i % 3 === 0) bead(scalp, bloomMat, pt.map(v => v * 1.062), [0.095, 0.098, 0.092], 7);
    }
  }

  g.add(scalp);
  mergeByMaterial(g);
  return g;
}

// Long cascading animated wavy tresses rooted smoothly from head to spine
function buildTresses(parent, p, j) {
  const g = new T.Group();
  parent.add(g);
  const rng = makeRng(p.star ? 18791 : 18792);
  const mats = [0.46, 0.62, 0.82, 1.0, 1.18].map(f =>
    makeMat(new T.Color(p.hair).multiplyScalar(f), { roughness: 0.43, metalness: 0.12 })
  );
  const init = j.head.start.clone().add(vec(0, 0.34, -0.94).applyQuaternion(j.head.q));
  const target = j.spine01.start.clone().add(vec(p.star ? -0.40 : 0, 0.50, -1.02).applyQuaternion(j.spine01.q));
  const sway = p.star ? -1.62 : p.long ? -1.72 : 0.62;
  const count = p.star ? 108 : 42;

  for (let i = 0; i < count; i++) {
    const s = i * 3.883;
    const r = Math.sqrt((i + 0.5) / count);
    const a = r * S(s), b = r * C(s);
    const len = 2.7 + rng() * 3.15;
    const ps = [];
    for (let l = 0; l <= 6; l++) {
      const t = l / 6, o = init.clone().lerp(target, t);
      ps.push([o.x + (0.44 + t * 0.94) * a - (p.star ? 0.68 : 0.22) * S(PI * t), o.y + 0.38 * b * (1 - t), o.z + 0.30 * b - 0.62 * S(PI * t) - 0.19 * t]);
    }
    for (let l = 1; l < 14; l++) {
      const t = l / 13;
      ps.push([
        target.x + a * 1.38 + S(2.35 * t) * sway + 0.15 * S(s + 13 * t) + 0.22 * S(s * 0.19 + 6 * t),
        target.y - len * t,
        target.z + 0.30 * b - 0.19 - 0.52 * t + 0.14 * S(s + 17 * t)
      ]);
    }
    const w = 0.05 + rng() * 0.145;
    strand(g, ps, t => 0.008 + w * (1 - Math.pow(t, 3.8)) * (0.84 + 0.16 * S(t * 24 + s)), mats[i % 5], p.star ? 42 : 26, 5);
  }
  mergeByMaterial(g);
  const restArrs = g.children.map(o => o.geometry.attributes.position.array.slice());
  g.userData.bend = joints => {
    const tf = k => {
      const q = joints[k].q.clone().multiply(j[k].q.clone().invert());
      const d = joints[k].start.clone().sub(j[k].start.clone().applyQuaternion(q));
      return [q, d];
    };
    const [qa, da] = tf('head'), [qc, dc] = tf('spine01');
    const v = vec(), u = vec();
    g.children.forEach((o, i) => {
      const pos = o.geometry.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        v.fromArray(restArrs[i], k * 3);
        const t = T.MathUtils.smoothstep(v.y, target.y, init.y);
        u.copy(v).applyQuaternion(qa).add(da);
        v.applyQuaternion(qc).add(dc).lerp(u, t);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      o.geometry.computeVertexNormals();
      o.geometry.computeBoundingSphere();
    });
  };
  return g;
}

// Luminous feathered dove wings using wingPlumageTexture() (warm backlit ivory-pearl glow!)
function buildWings(g) {
  const tex = getWingTex();
  const mat = tex
    ? new T.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        emissive: 0xffeada,
        emissiveMap: tex,
        emissiveIntensity: 0.58,
        roughness: 0.54,
        metalness: 0.0,
        alphaTest: 0.10,
        side: T.DoubleSide
      })
    : makeMat(0xfff6ea, { roughness: 0.58, side: T.DoubleSide });

  for (const d of [-1, 1]) {
    // Primary curved soaring pinion foil
    const mainGeo = surfaceGeo(18, 12, (u, v) => {
      const span = 3.15 * u;
      const chord = 2.05 * (v - 0.18) * (1.0 - 0.25 * u);
      const archY = 1.68 + Math.pow(u, 0.78) * 1.48 - chord * 0.56 - Math.pow(u, 1.9) * 0.42;
      const sweepZ = -0.34 - Math.pow(u, 1.15) * 1.68 - Math.sin(u * PI) * 0.28 + chord * 0.14;
      const cup = Math.sin(v * PI) * 0.16 * Math.sin(u * PI);
      return [d * (0.28 + span), archY + cup, sweepZ - cup * 0.5];
    });
    // Flip UV horizontally so wing root aligns cleanly to spine shoulder blade
    const mUv = mainGeo.attributes.uv;
    for (let i = 0; i < mUv.count; i++) mUv.setXY(i, mUv.getX(i), 1.0 - mUv.getY(i));
    addMesh(g, mainGeo, mat);

    // Subtle secondary cupped covert layer tucked slightly inward for plump 3D volume
    const secGeo = surfaceGeo(12, 8, (u, v) => {
      const span = 2.15 * u;
      const chord = 1.42 * (v - 0.15);
      const archY = 1.66 + Math.pow(u, 0.85) * 1.08 - chord * 0.52;
      const sweepZ = -0.44 - Math.pow(u, 1.1) * 1.25 - Math.sin(u * PI) * 0.18;
      return [d * (0.26 + span), archY, sweepZ];
    });
    const sUv = secGeo.attributes.uv;
    for (let i = 0; i < sUv.count; i++) sUv.setXY(i, sUv.getX(i), 1.0 - sUv.getY(i));
    addMesh(g, secGeo, mat);
  }
  mergeByMaterial(g);
}

// GPT6.3a 3D flared pleated Greek chiton skirt with gold waist & hem bands for putti
function buildChitonSkirt(g, p) {
  const cloth = makeMat(p.silk || 0xe8d5b2, { roughness: 0.76, metalness: 0.02, side: T.DoubleSide });
  const hem = (u, v) => {
    const a = u * TAU;
    const fold = 0.056 * S(a * 14 + v * 1.78) + 0.039 * S(a * 9 + v * 1.4);
    const r = 0.73 + v * 0.42 + fold * (0.43 + 0.65 * v);
    return [r * S(a), 0.56 - v * 1.32 + 0.08 * C(a + 1) + 0.09 * S(a * 5) * v, r * 0.815 * C(a) - 0.06 + 0.062 * v];
  };
  addMesh(g, surfaceGeo(64, 10, hem), cloth);
  for (const end of [0.02, 0.96]) {
    strand(g, Array.from({ length: 73 }, (_, i) => hem(i / 72, end)), 0.032, goldMat, 72, 5);
  }
  mergeByMaterial(g);
}

// Delicate sheer translucent silk scarf trailing softly behind putti shoulders
function buildSilkSash(g, p) {
  const mat = new T.MeshStandardMaterial({
    color: p.silk || 0xf4e4d0,
    emissive: p.silk || 0xf4e4d0,
    emissiveIntensity: 0.24,
    roughness: 0.50,
    metalness: 0.0,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: T.DoubleSide
  });
  const s = (poses.indexOf(p) % 2 === 0) ? 1 : -1;
  const ribbonGeo = surfaceGeo(24, 6, (u, v) => {
    const w = (v - 0.5) * (0.38 + 0.26 * Math.sin(u * PI)) * (1.0 - 0.35 * u);
    const x = s * (0.62 + Math.sin(u * PI * 1.15) * 0.92 + u * 0.65);
    const y = 0.24 + Math.sin(u * PI * 1.8) * 0.42 - u * 0.72 + w * 0.78;
    const z = -0.30 - u * 1.55 + Math.cos(u * PI * 1.4) * 0.22 + w * 0.28;
    return [x, y, z];
  });
  addMesh(g, ribbonGeo, mat);
}

// Organic wet bronze-emerald-indigo serpentine sea-tail cresting low through foam behind Triton's waist
function buildTritonTail(g, variant) {
  const dir = variant === 'right' ? 1 : variant === 'left' ? -1 : -0.55;
  const pts = variant === 'front'
    ? [vec(0, -0.78, -0.55), vec(0.35, -0.45, -1.65), vec(1.1, -0.18, -2.95), vec(1.65, -0.72, -3.95)]
    : [vec(0, -0.85, -0.45), vec(dir * 0.85, -0.48, -1.35), vec(dir * 1.75, -0.24, -2.15), vec(dir * 2.35, -0.82, -2.65)];
  const curve = new T.CatmullRomCurve3(pts);
  const segs = 28, rSegs = 12;
  const geo = new T.TubeGeometry(curve, segs, 1, rSegs, false);
  const gp = geo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPointAt(t);
    const rad = (0.74 * (1 - t * 0.72) + 0.12);
    for (let j = 0; j <= rSegs; j++) {
      const k = i * (rSegs + 1) + j;
      gp.setXYZ(k, c.x + (gp.getX(k) - c.x) * rad, c.y + (gp.getY(k) - c.y) * rad * 0.88, c.z + (gp.getZ(k) - c.z) * rad);
    }
  }
  geo.computeVertexNormals();
  addMesh(g, geo, tailMat);

  // Scalloped dorsal ridge fin arching gracefully down the serpentine crest
  const finPts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const c = curve.getPointAt(t);
    finPts.push([c.x, c.y + (0.48 * (1 - t * 0.55) + 0.10 * Math.sin(t * PI * 6)), c.z]);
  }
  const fGeo = surfaceGeo(16, 4, (u, v) => {
    const c = curve.getPointAt(u);
    const h = (0.58 * Math.sin(u * PI) + 0.14 * Math.sin(u * PI * 8)) * v;
    return [c.x + dir * 0.04 * v, c.y + 0.34 * (1 - u * 0.5) + h, c.z];
  });
  addMesh(g, fGeo, finMat);
}

// Detailed logarithmic spiral Charonia tritonis conch spanning from lips (oris01) to wrist/hand
function buildConchShell(g, j) {
  const at = (k, t) => j[k].start.clone().lerp(j[k].end, t);
  const mouth = at('oris01', 0.86);
  const hand = at('finger3-1.R', 0.32);
  const axis = hand.clone().sub(mouth);
  const len = axis.length() + 0.82;

  const shell = new T.Group();
  shell.position.copy(mouth);
  shell.quaternion.setFromUnitVectors(vec(0, 1, 0), axis.clone().normalize());
  g.add(shell);

  const tex = getConchTex();
  const outerMat = tex
    ? makeMat(0xffffff, { map: tex, roughness: 0.34, metalness: 0.06, side: T.DoubleSide })
    : makeMat(0xe2b890, { roughness: 0.38, side: T.DoubleSide });
  const roseMat = makeMat(0xcf7a68, { roughness: 0.24, metalness: 0.08, side: T.DoubleSide });

  const shape = (u, t) => {
    const a = u * TAU;
    const whorl = t * 5.6 + u;
    const knob = Math.pow(Math.max(0, S(a * 8 + t * 11)), 6);
    const flare = Math.pow(Math.max(0, t - 0.58) / 0.42, 1.8) * 0.44;
    const r = (0.092 + 0.72 * Math.pow(t, 1.05)) * (0.90 + 0.13 * S(whorl * TAU) + 0.14 * knob + flare);
    const lipOut = Math.pow(t, 5.2) * (0.38 * C(a) + 0.18 * S(a * 4));
    return [r * C(a), len * t + lipOut, r * S(a)];
  };

  addMesh(shell, surfaceGeo(64, 52, shape), outerMat);
  // Deep flared blush-rose mother-of-pearl inner cavity lip
  addMesh(shell, surfaceGeo(56, 20, (u, t) => {
    const [x, y, z] = shape(u, 0.58 + t * 0.42);
    return [x * (0.92 - t * 0.08), y + 0.03 * t, z * (0.92 - t * 0.08)];
  }), roseMat);
  // Subtle bronze-gold coiled suture ribs & scalloped margin rim
  strand(shell, Array.from({ length: 65 }, (_, i) => shape(i / 64, 1)), 0.044, bronzeGoldMat, 72, 5);
  for (let w = 0; w < 5; w++) {
    strand(shell, Array.from({ length: 48 }, (_, i) => shape(1 - i / 47, (w + 0.25 + i / 47) / 5.6)), 0.020, bronzeGoldMat, 48, 4);
  }
}

// Hymen's golden wedding torch (actor #14)
function buildTorch(g, j) {
  const hand = j['wrist.R'].end.clone();
  const dir = j['wrist.R'].end.clone().sub(j['wrist.R'].start).normalize();
  const grp = new T.Group();
  grp.position.copy(hand);
  grp.quaternion.setFromUnitVectors(vec(0, 1, 0), dir.lerp(vec(0, 1, 0), 0.72).normalize());
  const shaft = addMesh(grp, new T.CylinderGeometry(0.11, 0.065, 2.35, 10), goldMat, 0, 0.85, 0);
  const cup = addMesh(grp, new T.CylinderGeometry(0.32, 0.12, 0.44, 12), bronzeGoldMat, 0, 2.08, 0);
  const flameMat = new T.MeshBasicMaterial({ color: 0xffd076 });
  const outerFlame = addMesh(grp, new T.ConeGeometry(0.24, 0.82, 10), new T.MeshBasicMaterial({ color: 0xf48836, transparent: true, opacity: 0.82 }), 0, 2.66, 0);
  const coreFlame = addMesh(grp, new T.ConeGeometry(0.12, 0.56, 8), flameMat, 0, 2.52, 0);
  shaft.name = 'torch';
  cup.name = outerFlame.name = coreFlame.name = 'torch_part';
  g.add(grp);
}

// Cupid's golden recurve bow & arrow (actor #21)
function buildBow(g, j) {
  const hand = j['wrist.L'].end.clone();
  const grp = new T.Group();
  grp.position.copy(hand);
  grp.rotation.set(0.22, -0.4, 0.35);
  const curve = new T.CatmullRomCurve3([
    vec(0, -1.55, -0.18), vec(0.12, -0.95, 0.35), vec(0, 0, 0.12),
    vec(0.12, 0.95, 0.35), vec(0, 1.55, -0.18)
  ]);
  addMesh(grp, new T.TubeGeometry(curve, 24, 0.065, 6, false), goldMat);
  // Taut string
  const str = new T.CylinderGeometry(0.014, 0.014, 3.12, 4);
  addMesh(grp, str, enamelMat, 0, 0, -0.18);
  // Feathered golden arrow
  const arrow = new T.CylinderGeometry(0.025, 0.025, 2.55, 6);
  arrow.rotateX(PI / 2);
  addMesh(grp, arrow, bronzeGoldMat, 0, 0.05, 0.38);
  const tip = new T.ConeGeometry(0.08, 0.24, 4);
  tip.rotateX(PI / 2);
  addMesh(grp, tip, goldMat, 0, 0.05, 1.72);
  g.add(grp);
}

export function actor(base, p) {
  const group = new T.Group();
  const rig = armature(base, p);
  const j0 = rig.update();
  group.name = p.name;
  group.position.set(...p.at);
  group.quaternion.setFromEuler(new T.Euler(((p.lean?.[0] || 0) * PI) / 180, (p.yaw * PI) / 180, ((p.lean?.[2] || 0) * PI) / 180, 'YZX'));
  group.scale.setScalar(p.scale);

  const body = addMesh(group, rig.geo, createSkinMaterial(p, base));
  body.name = p.name + ' · 骨骼蒙皮';

  const head = buildHeadFeatures(p, base);
  group.add(head);

  let feathers = null, skirt = null, sash = null, hair = null, shell = null, tail = null, propGrp = null, armlets = null;
  if (p.type === 'A') {
    feathers = new T.Group();
    buildWings(feathers);
    group.add(feathers);
    skirt = new T.Group();
    buildChitonSkirt(skirt, p);
    group.add(skirt);
    sash = new T.Group();
    buildSilkSash(sash, p);
    group.add(sash);
  }
  if (p.star) {
    // Delicate golden wrist bracelets for Venus (GPT6.3a jewelry accent)
    armlets = ['.L', '.R'].map(side => {
      const m = new T.Mesh(new T.TorusGeometry(0.185, 0.024, 8, 22), goldMat);
      m.name = 'bracelet' + side;
      group.add(m);
      return [side, m];
    });
  }
  if (p.star || p.long || p.wreath) {
    hair = buildTresses(group, p, j0);
  }
  if (p.tail) {
    tail = new T.Group();
    buildTritonTail(tail, p.tail);
    group.add(tail);
  }
  if (p.horn) {
    shell = new T.Group();
    group.add(shell);
  }
  if (p.prop) {
    propGrp = new T.Group();
    group.add(propGrp);
  }

  // Live 163-bone Pose Studio overlay guide
  const guide = new T.Group();
  group.add(guide);
  const guideNodes = new T.MeshBasicMaterial({ color: 0xffe399, depthTest: false, depthWrite: false });
  const guideLinks = new T.MeshBasicMaterial({ color: 0x16645e, depthTest: false, depthWrite: false });
  const guides = [
    'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head',
    ...['.L', '.R'].flatMap(s => [
      'pelvis', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot',
      'clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02',
      'wrist', 'metacarpal2', 'finger3-1', 'finger3-2', 'finger3-3'
    ].map(k => k + s))
  ];

  let joints = j0;
  const attach = (o, k) => { if (o) { o.position.copy(joints[k].start); o.quaternion.copy(joints[k].q); } };

  function sync(refresh = false) {
    if (refresh) joints = rig.update();
    // Anchor Venus cleanly on shell center bowl
    if (p.star) group.position.y = 0.21 - p.scale * rig.geo.boundingBox.min.y;
    attach(head, 'head');
    attach(skirt, 'spine05');
    attach(sash, 'spine05');
    attach(tail, 'spine05');
    if (armlets) {
      for (const [side, m] of armlets) {
        const w = joints['wrist' + side];
        m.position.copy(w.start);
        m.quaternion.copy(w.q);
        m.rotateX(PI / 2);
      }
    }
    if (feathers) {
      feathers.position.copy(joints.spine01.d);
      feathers.quaternion.copy(joints.spine01.q);
    }
    if (hair && refresh) hair.userData.bend(joints);
    if (shell) {
      shell.traverse(o => {
        if (o.isMesh) {
          o.geometry.dispose();
          if (o.material !== bronzeGoldMat && o.material.map !== _conchTex) o.material.dispose();
        }
      });
      shell.clear();
      buildConchShell(shell, joints);
    }
    if (propGrp) {
      propGrp.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
      propGrp.clear();
      if (p.prop === 'torch') buildTorch(propGrp, joints);
      if (p.prop === 'bow') buildBow(propGrp, joints);
    }
    if (guide.visible) {
      guide.children.forEach(o => o.geometry.dispose());
      guide.clear();
      for (const k of guides) {
        const { start, end } = joints[k];
        const r = p.type === 'A' ? 0.04 : 0.075;
        bead(guide, guideNodes, start.toArray(), [r, r, r], 7);
        const v = end.clone().sub(start);
        const mid = start.clone().lerp(end, 0.5);
        addMesh(guide, new T.CylinderGeometry(r * 0.36, r * 0.52, v.length(), 6), guideLinks, ...mid.toArray())
          .quaternion.setFromUnitVectors(vec(0, 1, 0), v.normalize());
      }
      mergeByMaterial(guide);
      guide.children.forEach((gChild, i) => { gChild.renderOrder = 502 - i; });
    }
  }

  guide.visible = false;
  sync();
  return { p, group, guide, sync, rig, center: group.position.clone(), get joints() { return joints; } };
}

export function cast(scene, shell, bases) {
  const actors = poses.map(p => actor(bases[p.type], p));
  actors.forEach(({ p, group }) => (p.star ? shell : scene).add(group));
  const update = t => actors.forEach(({ p, group, center }, i) => {
    if (p.star) return;
    group.position.y = center.y + (p.sky ? 0.052 * S(0.76 * t + i * 1.7) : i === 7 || i === 8 ? 0.022 * S(t * 1.24) : 0.022 * S(t * 1.24 + i));
  });
  return { actors, update };
}
